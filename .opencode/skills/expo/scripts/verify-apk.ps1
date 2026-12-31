param(
  [Parameter(Mandatory = $true)][string]$ApkPath
)

$ErrorActionPreference = 'Stop'
$apk = (Resolve-Path $ApkPath).Path
$sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { 'D:\Android\Sdk' }
$bt = Join-Path $sdk 'build-tools\36.0.0'
$aapt = Join-Path $bt 'aapt.exe'
$apksigner = Join-Path $bt 'apksigner.bat'

Write-Output "APK: $apk"
Write-Output ("SHA256: " + (Get-FileHash $apk -Algorithm SHA256).Hash)
Write-Output '--- badging ---'
& $aapt dump badging $apk 2>&1 | Select-String -Pattern 'package:|native-code:|sdkVersion|targetSdkVersion' | ForEach-Object { $_.Line }
Write-Output '--- permissions ---'
$perms = & $aapt dump permissions $apk 2>&1
$perms | Select-String -Pattern 'INTERNET|VIBRATE|FOREGROUND_SERVICE|SYSTEM_ALERT_WINDOW' | ForEach-Object { $_.Line }
if ($perms -match 'SYSTEM_ALERT_WINDOW') {
  Write-Error 'SYSTEM_ALERT_WINDOW is still present in the APK.'
}
Write-Output '--- signature ---'
& $apksigner verify --print-certs $apk 2>&1 | Select-String -Pattern 'Signer #1 certificate DN|Signer #1 certificate SHA-256 digest' | ForEach-Object { $_.Line }
& $apksigner verify --verbose $apk 2>&1 | Select-String -Pattern 'Verified using|Verifies' | ForEach-Object { $_.Line }

$tmp = Join-Path $env:TEMP 'opencode\focusflow-apk-check'
if (Test-Path $tmp) { Remove-Item -Recurse -Force $tmp }
New-Item -ItemType Directory -Force -Path $tmp | Out-Null
try {
  tar -xf $apk -C $tmp assets/index.android.bundle
  $bundle = Join-Path $tmp 'assets\index.android.bundle'
  if (Test-Path $bundle) {
    $text = [System.Text.Encoding]::UTF8.GetString([System.IO.File]::ReadAllBytes($bundle))
    Write-Output '--- bundle ---'
    Write-Output ("Production API URL present: " + $text.Contains('https://focusflow-api-6a4f.onrender.com/api/v1'))
    Write-Output ("Emulator API URL present: " + $text.Contains('http://10.0.2.2'))
  }
} finally {
  Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
}
