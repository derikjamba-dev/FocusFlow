# Android build, signing, and verification reference

## Paths

- Project root: `D:\xampp\htdocs\FocusFlow`
- Mobile app: `apps/mobile`
- Generated Android project: `apps/mobile/android` (gitignored)
- Production keystore: `C:\Users\DM09\FocusFlow-keys\focusflow-release.keystore`
- Signing credentials: `C:\Users\DM09\FocusFlow-keys\release-signing.properties`
- Android SDK: `D:\Android\Sdk` (`local.properties` points here)
- Build tools: `D:\Android\Sdk\build-tools\36.0.0`
- Website APK: `D:\xampp\htdocs\FocusFlow Website\downloads\FocusFlow.apk`

## Version bump

Update all of these together:

1. `apps/mobile/app.json` → `expo.version`, `expo.android.versionCode`,
   `expo.ios.buildNumber`.
2. `apps/mobile/package.json` → `version`.
3. `package-lock.json` → `packages["apps/mobile"].version`.

## Regenerate Android native project

```powershell
cd D:\xampp\htdocs\FocusFlow\apps\mobile
npx expo prebuild --platform android --no-install --clean
```

Check `android/app/build.gradle` contains `def releaseStoreFile` and
`signingConfig signingConfigs.release`, and that
`android/app/src/main/AndroidManifest.xml` does **not** contain
`SYSTEM_ALERT_WINDOW`.

## Build universal release APK

Set signing variables without printing passwords:

```powershell
$cfg = @{}
Get-Content 'C:\Users\DM09\FocusFlow-keys\release-signing.properties' | ForEach-Object {
  if ($_ -match '^([^#=]+)=(.*)$') { $cfg[$matches[1].Trim()] = $matches[2].Trim() }
}
$env:FOCUSFLOW_RELEASE_STORE_FILE = $cfg['FOCUSFLOW_RELEASE_STORE_FILE']
$env:FOCUSFLOW_RELEASE_STORE_PASSWORD = $cfg['FOCUSFLOW_RELEASE_STORE_PASSWORD']
$env:FOCUSFLOW_RELEASE_KEY_ALIAS = $cfg['FOCUSFLOW_RELEASE_KEY_ALIAS']
$env:FOCUSFLOW_RELEASE_KEY_PASSWORD = $cfg['FOCUSFLOW_RELEASE_KEY_PASSWORD']
$env:NODE_OPTIONS = '--max-old-space-size=4096'

cd D:\xampp\htdocs\FocusFlow\apps\mobile\android
.\gradlew.bat :app:assembleRelease '-PreactNativeArchitectures=arm64-v8a,armeabi-v7a,x86,x86_64' `
  --no-daemon --no-parallel --max-workers=1 `
  '-Dorg.gradle.jvmargs=-Xmx4096m -XX:MaxMetaspaceSize=1024m' --console=plain
```

The prebuilt script `.opencode/skills/expo/scripts/build-android-release.ps1`
does exactly this. A clean prebuild can take 20–40 minutes; an incremental
build usually finishes in a few minutes. Long builds should be launched in the
background with output redirected to a log file instead of being killed by a
foreground timeout.

## Verify APK

```powershell
$apk = 'D:\xampp\htdocs\FocusFlow\apps\mobile\android\app\build\outputs\apk\release\app-release.apk'
$bt = 'D:\Android\Sdk\build-tools\36.0.0'
Get-FileHash $apk -Algorithm SHA256
& "$bt\aapt.exe" dump badging $apk
& "$bt\aapt.exe" dump permissions $apk
& "$bt\apksigner.bat" verify --print-certs $apk
& "$bt\apksigner.bat" verify --verbose $apk
```

Expected:
- `versionCode` / `versionName` match `app.json`.
- `native-code: 'arm64-v8a' 'armeabi-v7a' 'x86' 'x86_64'`.
- v2 signing scheme verified; signer DN `CN=FocusFlow, OU=Mobile, O=FocusFlow, L=Lisbon, ST=Lisbon, C=PT`.
- No `SYSTEM_ALERT_WINDOW`.
- Extract `assets/index.android.bundle` (`tar -xf`) and confirm it contains
  `https://focusflow-api-6a4f.onrender.com/api/v1` and no `http://10.0.2.2`.

The script `.opencode/skills/expo/scripts/verify-apk.ps1 <apk>` performs these checks.

## Publish to website

```powershell
Copy-Item '<build>\app-release.apk' 'D:\xampp\htdocs\FocusFlow Website\downloads\FocusFlow.apk' -Force
```

Then in `D:\xampp\htdocs\FocusFlow Website`:
- `index.html`: update every `downloads/FocusFlow.apk?v=<version>` and the
  download hint text.
- `README.md`: update version and SHA256.
- Commit project repo and website repo separately.

## iOS / EAS

```powershell
cd D:\xampp\htdocs\FocusFlow\apps\mobile
npx eas-cli@latest whoami
npx eas-cli@latest login
npx eas-cli@latest build --platform ios --profile preview
npx eas-cli@latest build --platform ios --profile preview-simulator
```

EAS login and Apple credentials are interactive; ask the user to complete them.
`eas init` links the project to `@dm09_l/focusflow-mobile` and writes
`extra.eas.projectId` into `app.json`. The `preview-simulator` build produces a
simulator `.app.tar.gz`; `preview` (Ad Hoc / physical device) and `production`
(TestFlight / App Store) require interactive Apple credentials setup.
iOS does not have real focus blocking — `modules/focus-block/ios/FocusBlock.m`
is a no-op stub.

## Troubleshooting

- **`Invalid react-native-focus-block.podspec: unexpected token at '\uFEFF{'`**:
  files written on Windows can carry a UTF-8 BOM, which Ruby's `JSON.parse`
  rejects. Keep `.podspec`, `package.json`, `.h`, and `.m` under
  `modules/focus-block/` BOM-free (UTF-8 without BOM). This caused the first
  EAS iOS build to fail at `INSTALL_PODS`; fixed in commit `6acdd38`.
- **EAS `preview` fails with "couldn't find any credentials suitable for internal distribution"**:
  run `eas build --platform ios --profile preview` interactively to register the
  Apple device and create the Ad Hoc provisioning profile.

- **`Cannot convert provided notation to a File` in `build.gradle`**: caused by
  wrapping `release { ... }` inside an `if` in a second `signingConfigs` block.
  Keep the unconditional `release` config generated by `with-release-signing.js`.
- **Variables inserted inside a Gradle block comment**: `with-release-signing.js`
  must anchor on `^def jscFlavor =` (multiline), not a comment example.
- **Missing `SYSTEM_ALERT_WINDOW` fix lost after prebuild**: `with-focusblock.js`
  must filter out `android.permission.SYSTEM_ALERT_WINDOW` from the main manifest.
- **Build too slow / OOM**: use `--no-daemon --no-parallel --max-workers=1`,
  `-Xmx4096m`, `NODE_OPTIONS=--max-old-space-size=4096`, and a background run
  with a log file.
