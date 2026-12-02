# Local Windows release qualification only. Never commit private material.
[CmdletBinding()]
param(
    [Parameter(Mandatory=$true)][string]$Keystore,
    [Parameter(Mandatory=$true)][string]$FirebaseJson,
    [string]$OutputDirectory = (Join-Path $env:USERPROFILE 'LOYABLE-release')
)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..\..\..\..')).Path
$keystorePath = (Resolve-Path -LiteralPath $Keystore).Path
$firebasePath = (Resolve-Path -LiteralPath $FirebaseJson).Path
$outputPath = [IO.Path]::GetFullPath($OutputDirectory)
function Assert-OutsideRepo([string]$path) {
    if ($path.Equals($root,[StringComparison]::OrdinalIgnoreCase) -or
        $path.StartsWith($root.TrimEnd('\')+'\',[StringComparison]::OrdinalIgnoreCase)) {
        throw 'Keep private inputs and release output outside the repository.'
    }
}
Assert-OutsideRepo $keystorePath
Assert-OutsideRepo $firebasePath
Assert-OutsideRepo $outputPath
if (-not (Test-Path (Join-Path $root 'settings.gradle.kts') -PathType Leaf)) { throw 'Repository root not found.' }
# A qualification report must identify the exact committed source used for the APK.
$git = (Get-Command git -ErrorAction Stop).Source
$revision = (& $git -C $root rev-parse HEAD | Out-String).Trim()
if ($LASTEXITCODE -ne 0 -or $revision -notmatch '^[a-f0-9]{40}
$gradle = (Get-Command gradle -ErrorAction Stop).Source
$version = (& $gradle --version | Out-String)
if ($LASTEXITCODE -ne 0 -or $version -notmatch '(?m)^Gradle 8\.7\s*$') { throw 'Gradle 8.7 required.' }
if (-not $env:JAVA_HOME) { throw 'Set JAVA_HOME to JDK 17.' }
$java = Join-Path $env:JAVA_HOME 'bin\java.exe'
$javaVersion = (& $java --version | Out-String)
if ($LASTEXITCODE -ne 0 -or $javaVersion -notmatch '(?m)^(java|openjdk) 17\.') { throw 'JDK 17 required.' }
$sdk = $env:ANDROID_HOME
if (-not $sdk) { $sdk = $env:ANDROID_SDK_ROOT }
if (-not $sdk) { throw 'ANDROID_HOME must point to the Android SDK.' }
$tools = Join-Path $sdk 'build-tools\35.0.0'
$signer = Join-Path $tools 'apksigner.bat'
$aapt = Join-Path $tools 'aapt.exe'
$aapt2 = Join-Path $tools 'aapt2.exe'
foreach ($p in @($signer,$aapt,$aapt2,(Join-Path $sdk 'platforms\android-35\android.jar'))) {
    if (-not (Test-Path -LiteralPath $p -PathType Leaf)) { throw 'Install Android SDK Platform 35 and Build Tools 35.0.0.' }
}
$config = Get-Content -LiteralPath $firebasePath -Raw | ConvertFrom-Json
$clients = @($config.client | Where-Object {$_.client_info.android_client_info.package_name -eq 'cm.naxa.loyable'})
if ($clients.Count -ne 1 -or $config.project_info.project_id -ne 'loyable-5a66e' -or
    [string]$config.project_info.project_number -ne '389109647265' -or
    $clients[0].client_info.mobilesdk_app_id -ne '1:389109647265:android:fb43e02c37dcf0f3042de0') {
    throw 'Firebase project/package mismatch.'
}
$apiKeys = @($clients[0].api_key | ForEach-Object {$_.current_key} | Where-Object {$_ -match '^AIza[0-9A-Za-z_-]{35}$'})
if ($apiKeys.Count -ne 1) { throw 'Expected one Firebase client API key.' }
function Read-Private([string]$prompt) {
    $secure = Read-Host $prompt -AsSecureString
    $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
    try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr); $secure.Dispose() }
}
$names = @('LOYABLE_SIGNING_STORE_FILE','LOYABLE_SIGNING_STORE_PASSWORD','LOYABLE_SIGNING_KEY_ALIAS','LOYABLE_SIGNING_KEY_PASSWORD','LOYABLE_HOSTED_BUILD','LOYABLE_AUTH_URL','LOYABLE_PUBLIC_KEY','LOYABLE_MARKETPLACE_URL','LOYABLE_FIREBASE_PROJECT','LOYABLE_FIREBASE_SENDER','LOYABLE_FIREBASE_APP_ID','LOYABLE_FIREBASE_API_KEY')
foreach ($name in $names) {
    if ($null -ne [Environment]::GetEnvironmentVariable($name,'Process')) { throw "Start in a fresh PowerShell session: $name already set." }
}
$locationPushed = $false
try {
    $env:LOYABLE_SIGNING_STORE_FILE = $keystorePath
    $env:LOYABLE_SIGNING_STORE_PASSWORD = Read-Private 'Existing PKCS12 password'
    $env:LOYABLE_SIGNING_KEY_ALIAS = 'loyable'
    # PKCS12 uses the same store and key password.
    $env:LOYABLE_SIGNING_KEY_PASSWORD = $env:LOYABLE_SIGNING_STORE_PASSWORD
    $env:LOYABLE_HOSTED_BUILD = 'true'
    $env:LOYABLE_AUTH_URL = 'https://idupfjbkwjcavyisxteo.supabase.co/functions/v1/loyable-auth'
    $env:LOYABLE_PUBLIC_KEY = Read-Private 'Supabase legacy anon client key (NEVER service_role)'
    $env:LOYABLE_MARKETPLACE_URL = 'https://loyable.naxa.cm/marketplace'
    $env:LOYABLE_FIREBASE_PROJECT = 'loyable-5a66e'
    $env:LOYABLE_FIREBASE_SENDER = '389109647265'
    $env:LOYABLE_FIREBASE_APP_ID = '1:389109647265:android:fb43e02c37dcf0f3042de0'
    $env:LOYABLE_FIREBASE_API_KEY = $apiKeys[0]
    Push-Location $root
    $locationPushed = $true
    & $gradle --no-daemon --no-build-cache --no-configuration-cache --rerun-tasks :loyable:assembleRelease
    if ($LASTEXITCODE -ne 0) { throw 'Release build failed.' }
    $apk = Join-Path $root 'apps\android\loyable\build\outputs\apk\release\loyable-release.apk'
    if (-not (Test-Path -LiteralPath $apk -PathType Leaf)) { throw 'Release APK missing.' }
    $cert = (& $signer verify --print-certs $apk | Out-String)
    if ($LASTEXITCODE -ne 0) { throw 'APK signature verification failed.' }
    $sha1 = [regex]::Match($cert,'(?m)^Signer #1 certificate SHA-1 digest:\s*([a-fA-F0-9:]+)').Groups[1].Value.Replace(':','').ToUpperInvariant()
    $sha256 = [regex]::Match($cert,'(?m)^Signer #1 certificate SHA-256 digest:\s*([a-fA-F0-9:]+)').Groups[1].Value.Replace(':','').ToUpperInvariant()
    if ($sha1 -ne 'B9A6139939A30BA808A0098FE7BA6366E2EADE44' -or $sha256 -ne 'EE4AE58CEED87FDD9576F037F2BD3B2DEADC0135051A2258000C31B77B86F493') {
        throw 'Permanent certificate does not match. Do not distribute.'
    }
    $badging = (& $aapt dump badging $apk | Out-String)
    if ($LASTEXITCODE -ne 0 -or $badging -notmatch "(?m)^package: name='cm\.naxa\.loyable'") { throw 'APK package mismatch.' }
    $resources = (& $aapt2 dump resources $apk | Out-String)
    if ($LASTEXITCODE -ne 0) { throw 'Cannot verify packaged resources.' }
    foreach ($pair in @(
        @{Name='google_app_id'; Value=$env:LOYABLE_FIREBASE_APP_ID},
        @{Name='gcm_defaultSenderId'; Value=$env:LOYABLE_FIREBASE_SENDER},
        @{Name='project_id'; Value=$env:LOYABLE_FIREBASE_PROJECT},
        @{Name='google_api_key'; Value=$env:LOYABLE_FIREBASE_API_KEY}
    )) {
        if (-not $resources.Contains('string/'+$pair.Name) -or -not $resources.Contains($pair.Value)) { throw 'Firebase packaged resources mismatch.' }
    }
    $afterRevision = (& $git -C $root rev-parse HEAD | Out-String).Trim()
    if ($LASTEXITCODE -ne 0 -or $afterRevision -ne $revision) { throw 'Source revision changed during qualification.' }
    $afterDirty = (& $git -C $root status --porcelain --untracked-files=no | Out-String).Trim()
    if ($LASTEXITCODE -ne 0 -or $afterDirty) { throw 'Tracked source changed during qualification.' }
    $hash = (Get-FileHash -Algorithm SHA256 -LiteralPath $apk).Hash
    $destination = Join-Path $outputPath ('qualification-'+[DateTime]::UtcNow.ToString('yyyyMMdd-HHmmss')+'-'+[Guid]::NewGuid().ToString('N').Substring(0,8))
    New-Item -ItemType Directory -Path $destination | Out-Null
    Copy-Item -LiteralPath $apk -Destination (Join-Path $destination 'loyable-release.apk')
    @('LOYABLE_RELEASE_LOCAL_PASS','Package: cm.naxa.loyable',"Revision: $revision","Certificate SHA1: $sha1","Certificate SHA256: $sha256","APK SHA256: $hash",'Firebase identity: verified','Hosted configuration: build validated','Marketplace: https://loyable.naxa.cm/marketplace','Physical device and provider delivery: not tested') |
        Set-Content -LiteralPath (Join-Path $destination 'loyable-release-proof.txt') -Encoding UTF8
    Write-Host "Private output: $destination"
    Write-Host 'LOYABLE_RELEASE_LOCAL_PASS'
}
finally {
    if ($locationPushed) { Pop-Location }
    foreach ($name in $names) { [Environment]::SetEnvironmentVariable($name,$null,'Process') }
}
) { throw 'Use a Git checkout of the LOYABLE branch.' }
$branch = (& $git -C $root branch --show-current | Out-String).Trim()
if ($LASTEXITCODE -ne 0 -or $branch -ne 'work/loyable-capitalisation-20261129') { throw 'Checkout the active LOYABLE branch before qualification.' }
$dirty = (& $git -C $root status --porcelain --untracked-files=no | Out-String).Trim()
if ($LASTEXITCODE -ne 0 -or $dirty) { throw 'Commit or discard tracked changes before building the qualification APK.' }

$gradle = (Get-Command gradle -ErrorAction Stop).Source
$version = (& $gradle --version | Out-String)
if ($LASTEXITCODE -ne 0 -or $version -notmatch '(?m)^Gradle 8\.7\s*$') { throw 'Gradle 8.7 required.' }
if (-not $env:JAVA_HOME) { throw 'Set JAVA_HOME to JDK 17.' }
$java = Join-Path $env:JAVA_HOME 'bin\java.exe'
$javaVersion = (& $java --version | Out-String)
if ($LASTEXITCODE -ne 0 -or $javaVersion -notmatch '(?m)^(java|openjdk) 17\.') { throw 'JDK 17 required.' }
$sdk = $env:ANDROID_HOME
if (-not $sdk) { $sdk = $env:ANDROID_SDK_ROOT }
if (-not $sdk) { throw 'ANDROID_HOME must point to the Android SDK.' }
$tools = Join-Path $sdk 'build-tools\35.0.0'
$signer = Join-Path $tools 'apksigner.bat'
$aapt = Join-Path $tools 'aapt.exe'
$aapt2 = Join-Path $tools 'aapt2.exe'
foreach ($p in @($signer,$aapt,$aapt2,(Join-Path $sdk 'platforms\android-35\android.jar'))) {
    if (-not (Test-Path -LiteralPath $p -PathType Leaf)) { throw 'Install Android SDK Platform 35 and Build Tools 35.0.0.' }
}
$config = Get-Content -LiteralPath $firebasePath -Raw | ConvertFrom-Json
$clients = @($config.client | Where-Object {$_.client_info.android_client_info.package_name -eq 'cm.naxa.loyable'})
if ($clients.Count -ne 1 -or $config.project_info.project_id -ne 'loyable-5a66e' -or
    [string]$config.project_info.project_number -ne '389109647265' -or
    $clients[0].client_info.mobilesdk_app_id -ne '1:389109647265:android:fb43e02c37dcf0f3042de0') {
    throw 'Firebase project/package mismatch.'
}
$apiKeys = @($clients[0].api_key | ForEach-Object {$_.current_key} | Where-Object {$_ -match '^AIza[0-9A-Za-z_-]{35}$'})
if ($apiKeys.Count -ne 1) { throw 'Expected one Firebase client API key.' }
function Read-Private([string]$prompt) {
    $secure = Read-Host $prompt -AsSecureString
    $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
    try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr); $secure.Dispose() }
}
$names = @('LOYABLE_SIGNING_STORE_FILE','LOYABLE_SIGNING_STORE_PASSWORD','LOYABLE_SIGNING_KEY_ALIAS','LOYABLE_SIGNING_KEY_PASSWORD','LOYABLE_HOSTED_BUILD','LOYABLE_AUTH_URL','LOYABLE_PUBLIC_KEY','LOYABLE_MARKETPLACE_URL','LOYABLE_FIREBASE_PROJECT','LOYABLE_FIREBASE_SENDER','LOYABLE_FIREBASE_APP_ID','LOYABLE_FIREBASE_API_KEY')
foreach ($name in $names) {
    if ($null -ne [Environment]::GetEnvironmentVariable($name,'Process')) { throw "Start in a fresh PowerShell session: $name already set." }
}
$locationPushed = $false
try {
    $env:LOYABLE_SIGNING_STORE_FILE = $keystorePath
    $env:LOYABLE_SIGNING_STORE_PASSWORD = Read-Private 'Existing PKCS12 password'
    $env:LOYABLE_SIGNING_KEY_ALIAS = 'loyable'
    # PKCS12 uses the same store and key password.
    $env:LOYABLE_SIGNING_KEY_PASSWORD = $env:LOYABLE_SIGNING_STORE_PASSWORD
    $env:LOYABLE_HOSTED_BUILD = 'true'
    $env:LOYABLE_AUTH_URL = 'https://idupfjbkwjcavyisxteo.supabase.co/functions/v1/loyable-auth'
    $env:LOYABLE_PUBLIC_KEY = Read-Private 'Supabase legacy anon client key (NEVER service_role)'
    $env:LOYABLE_MARKETPLACE_URL = 'https://loyable.naxa.cm/marketplace'
    $env:LOYABLE_FIREBASE_PROJECT = 'loyable-5a66e'
    $env:LOYABLE_FIREBASE_SENDER = '389109647265'
    $env:LOYABLE_FIREBASE_APP_ID = '1:389109647265:android:fb43e02c37dcf0f3042de0'
    $env:LOYABLE_FIREBASE_API_KEY = $apiKeys[0]
    Push-Location $root
    $locationPushed = $true
    & $gradle --no-daemon --no-build-cache --no-configuration-cache :loyable:assembleRelease
    if ($LASTEXITCODE -ne 0) { throw 'Release build failed.' }
    $apk = Join-Path $root 'apps\android\loyable\build\outputs\apk\release\loyable-release.apk'
    if (-not (Test-Path -LiteralPath $apk -PathType Leaf)) { throw 'Release APK missing.' }
    $cert = (& $signer verify --print-certs $apk | Out-String)
    if ($LASTEXITCODE -ne 0) { throw 'APK signature verification failed.' }
    $sha1 = [regex]::Match($cert,'(?m)^Signer #1 certificate SHA-1 digest:\s*([a-fA-F0-9:]+)').Groups[1].Value.Replace(':','').ToUpperInvariant()
    $sha256 = [regex]::Match($cert,'(?m)^Signer #1 certificate SHA-256 digest:\s*([a-fA-F0-9:]+)').Groups[1].Value.Replace(':','').ToUpperInvariant()
    if ($sha1 -ne 'B9A6139939A30BA808A0098FE7BA6366E2EADE44' -or $sha256 -ne 'EE4AE58CEED87FDD9576F037F2BD3B2DEADC0135051A2258000C31B77B86F493') {
        throw 'Permanent certificate does not match. Do not distribute.'
    }
    $badging = (& $aapt dump badging $apk | Out-String)
    if ($LASTEXITCODE -ne 0 -or $badging -notmatch "(?m)^package: name='cm\.naxa\.loyable'") { throw 'APK package mismatch.' }
    $resources = (& $aapt2 dump resources $apk | Out-String)
    if ($LASTEXITCODE -ne 0) { throw 'Cannot verify packaged resources.' }
    foreach ($pair in @(
        @{Name='google_app_id'; Value=$env:LOYABLE_FIREBASE_APP_ID},
        @{Name='gcm_defaultSenderId'; Value=$env:LOYABLE_FIREBASE_SENDER},
        @{Name='project_id'; Value=$env:LOYABLE_FIREBASE_PROJECT},
        @{Name='google_api_key'; Value=$env:LOYABLE_FIREBASE_API_KEY}
    )) {
        if (-not $resources.Contains('string/'+$pair.Name) -or -not $resources.Contains($pair.Value)) { throw 'Firebase packaged resources mismatch.' }
    }
    $hash = (Get-FileHash -Algorithm SHA256 -LiteralPath $apk).Hash
    $destination = Join-Path $outputPath ('qualification-'+[DateTime]::UtcNow.ToString('yyyyMMdd-HHmmss')+'-'+[Guid]::NewGuid().ToString('N').Substring(0,8))
    New-Item -ItemType Directory -Path $destination | Out-Null
    Copy-Item -LiteralPath $apk -Destination (Join-Path $destination 'loyable-release.apk')
    @('LOYABLE_RELEASE_LOCAL_PASS','Package: cm.naxa.loyable',"Certificate SHA1: $sha1","Certificate SHA256: $sha256","APK SHA256: $hash",'Firebase identity: verified','Hosted configuration: build validated','Marketplace: https://loyable.naxa.cm/marketplace','Physical device and provider delivery: not tested') |
        Set-Content -LiteralPath (Join-Path $destination 'loyable-release-proof.txt') -Encoding UTF8
    Write-Host "Private output: $destination"
    Write-Host 'LOYABLE_RELEASE_LOCAL_PASS'
}
finally {
    if ($locationPushed) { Pop-Location }
    foreach ($name in $names) { [Environment]::SetEnvironmentVariable($name,$null,'Process') }
}
