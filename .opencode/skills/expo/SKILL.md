---
name: Expo
description: Build, prebuild, sign, verify, and publish FocusFlow's Expo/React Native Android APK and iOS EAS builds; use for version bumps, signing, ABIs, EAS login, or APK publication.
---

# Expo (FocusFlow)

Use this skill for any Expo / React Native build task in this repository: Android
release APKs, iOS EAS builds, version bumps, code signing, ABI checks, or
publishing the APK on the FocusFlow website.

## Project facts

- Mobile app root: `apps/mobile` (Expo SDK 57, React Native 0.86.3).
- API URL: `https://focusflow-api-6a4f.onrender.com/api/v1` — set in
  `apps/mobile/.env` (gitignored) and in `apps/mobile/eas.json`.
- `apps/mobile/android` and `apps/mobile/ios` are **gitignored** and generated
  by Expo prebuild. Source of truth is `apps/mobile/app.json` plus:
  - `plugins/with-focusblock.js` — permissions; keeps `SYSTEM_ALERT_WINDOW` out.
  - `plugins/with-release-signing.js` — production signing via `FOCUSFLOW_RELEASE_*`.
  - `plugins/with-cleartext-traffic.js` — narrow cleartext allowlist.
- Production keystore is **outside the repo**:
  `C:\Users\DM09\FocusFlow-keys\focusflow-release.keystore`, with passwords in
  `C:\Users\DM09\FocusFlow-keys\release-signing.properties`. Never commit or
  print those secrets.
- Website APK: `D:\xampp\htdocs\FocusFlow Website\downloads\FocusFlow.apk`
  (separate git repository).
- iOS focus blocking is intentionally a no-op stub
  (`modules/focus-block/ios/FocusBlock.m`); only Android has the accessibility
  blocker.

## Android release checklist

1. Bump the version in `apps/mobile/app.json` (`version`, `android.versionCode`,
   `ios.buildNumber`), `apps/mobile/package.json`, and the `apps/mobile` entry
   in root `package-lock.json`.
2. Regenerate native Android files:
   `npx expo prebuild --platform android --no-install --clean`.
3. Run `scripts/build-android-release.ps1` from this skill directory (or read
   `references/build-and-verify.md` for the manual command). It loads the
   signing credentials without printing them and builds a universal APK.
4. Run `scripts/verify-apk.ps1 <path-to-apk>` and confirm:
   - `versionCode` / `versionName` match the bump;
   - native code includes `arm64-v8a`, `armeabi-v7a`, `x86`, `x86_64`;
   - signer DN is `CN=FocusFlow, OU=Mobile, O=FocusFlow, L=Lisbon, ST=Lisbon, C=PT`;
   - `SYSTEM_ALERT_WINDOW` is absent;
   - bundle contains the production API URL.
5. Copy APK to `D:\xampp\htdocs\FocusFlow Website\downloads\FocusFlow.apk`,
   update `?v=<version>` and version text in `index.html`, and the SHA256 in
   `README.md`.
6. Commit the project repo and the website repo separately.

## iOS build workflow

This environment is Windows, so `npx expo prebuild --platform ios` is not
supported locally (requires macOS/Xcode/CocoaPods). Use EAS:

1. Check `npx eas-cli@latest whoami`.
2. If not logged in, ask the user to run `npx eas-cli@latest login` themselves
   (interactive auth and Apple credentials). Do not retry-loop a blocked login.
3. Build for a physical device:
   `npx eas-cli@latest build --platform ios --profile preview`
   or for simulator:
   `npx eas-cli@latest build --platform ios --profile preview-simulator`.

## Validation

Before publishing, run:

- `npm run type-check --workspace=apps/mobile`
- `npm test --workspace=apps/api -- --runInBand` (if API code changed)
- `npm run build --workspace=apps/web` (if web code changed)

See `references/build-and-verify.md` for exact commands and troubleshooting.
