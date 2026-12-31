param(
  [switch]$Prebuild,
  [string]$CredentialsFile = (Join-Path $env:USERPROFILE 'FocusFlow-keys\release-signing.properties'),
  [string]$LogFile
)

$ErrorActionPreference = 'Stop'

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..\..\..')).Path
$appDir = Join-Path $repoRoot 'apps\mobile'
$androidDir = Join-Path $appDir 'android'

if (-not (Test-Path $androidDir)) {
  $Prebuild = $true
}

if ($Prebuild) {
  Push-Location $appDir
  try {
    & npx expo prebuild --platform android --no-install --clean
    if ($LASTEXITCODE -ne 0) { throw "expo prebuild failed with exit code $LASTEXITCODE" }
  } finally {
    Pop-Location
  }
}

if (Test-Path $CredentialsFile) {
  $cfg = @{}
  Get-Content $CredentialsFile | ForEach-Object {
    if ($_ -match '^([^#=]+)=(.*)$') { $cfg[$matches[1].Trim()] = $matches[2].Trim() }
  }
  foreach ($key in @('FOCUSFLOW_RELEASE_STORE_FILE', 'FOCUSFLOW_RELEASE_STORE_PASSWORD', 'FOCUSFLOW_RELEASE_KEY_ALIAS', 'FOCUSFLOW_RELEASE_KEY_PASSWORD')) {
    if ($cfg.ContainsKey($key)) {
      Set-Item -Path "env:$key" -Value $cfg[$key]
    }
  }
  Write-Output "Loaded signing credentials from $CredentialsFile (values hidden)."
} else {
  Write-Warning "No credentials file at $CredentialsFile; release build will fall back to the debug keystore."
}

$env:NODE_OPTIONS = '--max-old-space-size=4096'

$gradleArgs = @(
  ':app:assembleRelease'
  '-PreactNativeArchitectures=arm64-v8a,armeabi-v7a,x86,x86_64'
  '--no-daemon'
  '--no-parallel'
  '--max-workers=1'
  '-Dorg.gradle.jvmargs=-Xmx4096m -XX:MaxMetaspaceSize=1024m'
  '--console=plain'
)

Push-Location $androidDir
try {
  if ($LogFile) {
    & .\gradlew.bat @gradleArgs 2>&1 | Tee-Object -FilePath $LogFile
  } else {
    & .\gradlew.bat @gradleArgs 2>&1 | ForEach-Object { $_ }
  }
  $code = $LASTEXITCODE
  if ($code -ne 0) { throw "gradlew assembleRelease failed with exit code $code" }
} finally {
  Pop-Location
}

$apk = Join-Path $androidDir 'app\build\outputs\apk\release\app-release.apk'
Write-Output "APK: $apk"
Write-Output ("SHA256: " + (Get-FileHash $apk -Algorithm SHA256).Hash)
