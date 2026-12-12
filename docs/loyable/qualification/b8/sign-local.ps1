# Local Windows release qualification only. Never commit private material.
[CmdletBinding()]
param(
    [Parameter(Mandatory=$true)][string]$Keystore,
    [Parameter(Mandatory=$true)][string]$FirebaseJson,
    [string]$OutputDirectory = (Join-Path $env:USERPROFILE 'LOYABLE-release'),
    [switch]$InstallMissingTools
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
if (-not (Test-Path (Join-Path $root 'apps\android\loyable-navigation3\settings.gradle.kts') -PathType Leaf)) { throw 'Repository root not found.' }
# Identify exact revision before installing tools or handling credentials.
$git = (Get-Command git -ErrorAction Stop).Source
$revision = (& $git -C $root rev-parse HEAD | Out-String).Trim()
if ($LASTEXITCODE -ne 0 -or $revision -notmatch '^[a-f0-9]{40}$') { throw 'Use a Git checkout of the LOYABLE branch.' }
$branch = (& $git -C $root branch --show-current | Out-String).Trim()
if ($LASTEXITCODE -ne 0 -or $branch -ne 'work/loyable-android-precommercial') { throw 'Checkout the active LOYABLE branch.' }
$dirty = (& $git -C $root status --porcelain --untracked-files=normal | Out-String).Trim()
if ($LASTEXITCODE -ne 0 -or $dirty) { throw 'Use a clean checkout (tracked and untracked files).' }

# Dedicated user-local tools, no machine-wide PATH changes or admin rights.
$toolHome = Join-Path $env:LOCALAPPDATA 'LOYABLE-BUILD-TOOLS'
Assert-OutsideRepo $toolHome
New-Item -ItemType Directory -Path $toolHome -Force | Out-Null
function Expand-VerifiedZip([string]$url,[string]$sha,[string]$target,[string]$sourceDir) {
    if (Test-Path -LiteralPath $target) { throw "Incomplete tool directory: $target. Inspect it before retrying." }
    $stage = Join-Path $toolHome ([Guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $stage | Out-Null
    try {
        $zip = Join-Path $stage 'download.zip'
        Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $zip
        if ((Get-FileHash -Algorithm SHA256 -LiteralPath $zip).Hash -ne $sha) { throw 'Official archive SHA256 mismatch.' }
        $unpack = Join-Path $stage 'unpack'
        Expand-Archive -LiteralPath $zip -DestinationPath $unpack
        $source = Join-Path $unpack $sourceDir
        if (-not (Test-Path -LiteralPath $source -PathType Container)) { throw 'Unexpected tool archive structure.' }
        New-Item -ItemType Directory -Path (Split-Path -Parent $target) -Force | Out-Null
        Move-Item -LiteralPath $source -Destination $target
    } finally { Remove-Item -LiteralPath $stage -Recurse -Force }
}

# Locate the JDK, including a standard Temurin installation when JAVA_HOME is empty.
$jdkCandidates = @($env:JAVA_HOME)
$javacCommand = Get-Command javac.exe -ErrorAction SilentlyContinue
if ($javacCommand) { $jdkCandidates += Split-Path -Parent (Split-Path -Parent $javacCommand.Source) }
$jdkCandidates += @(Get-ChildItem -Path (Join-Path $env:ProgramFiles 'Eclipse Adoptium\jdk-17*') -Directory -ErrorAction SilentlyContinue | ForEach-Object FullName)
$jdk = $null
foreach ($candidate in $jdkCandidates) {
    if (-not $candidate) { continue }
    $javaExe = Join-Path $candidate 'bin\java.exe'
    if (-not (Test-Path -LiteralPath $javaExe -PathType Leaf) -or -not (Test-Path -LiteralPath (Join-Path $candidate 'bin\javac.exe') -PathType Leaf)) { continue }
    $javaVersion = (& $javaExe --version | Out-String)
    if ($LASTEXITCODE -eq 0 -and $javaVersion -match '(?m)^(java|openjdk) 17\.') { $jdk = $candidate; break }
}
if (-not $jdk) { throw 'JDK 17 not found: set JAVA_HOME to the installed JDK directory.' }
$env:JAVA_HOME = $jdk

$gradleHome = Join-Path $toolHome 'gradle-8.11.1'
$gradle = Join-Path $gradleHome 'bin\gradle.bat'
if (-not (Test-Path -LiteralPath $gradle -PathType Leaf)) {
    $cmd = Get-Command gradle.bat -ErrorAction SilentlyContinue
    if ($cmd) {
        $version = (& $cmd.Source --version | Out-String)
        if ($LASTEXITCODE -eq 0 -and $version -match '(?m)^Gradle 8\.11\.1\s*$') { $gradle = $cmd.Source }
    }
}
if (-not (Test-Path -LiteralPath $gradle -PathType Leaf)) {
    if (-not $InstallMissingTools) { throw 'Gradle 8.11.1 missing; rerun with -InstallMissingTools.' }
    Expand-VerifiedZip 'https://services.gradle.org/distributions/gradle-8.11.1-bin.zip' 'f397b287023acdba1e9f6fc5ea72d22dd63669d59ed4a289a29b1a76eee151c6' $gradleHome 'gradle-8.11.1'
}
$version = (& $gradle --version | Out-String)
if ($LASTEXITCODE -ne 0 -or $version -notmatch '(?m)^Gradle 8\.11\.1\s*$') { throw 'Gradle 8.11.1 required.' }

function Test-NavigationSdk([string]$dir) {
    if (-not $dir) { return $false }
    foreach ($relative in @('platforms\android-36\android.jar','build-tools\35.0.0\apksigner.bat','build-tools\35.0.0\aapt.exe','build-tools\35.0.0\aapt2.exe')) {
        if (-not (Test-Path -LiteralPath (Join-Path $dir $relative) -PathType Leaf)) { return $false }
    }
    return $true
}
$sdk = $null
$dedicatedSdk = Join-Path $toolHome 'android-sdk'
foreach ($candidate in @($env:ANDROID_HOME,$env:ANDROID_SDK_ROOT,(Join-Path $env:LOCALAPPDATA 'Android\Sdk'),$dedicatedSdk)) {
    if (Test-NavigationSdk $candidate) { $sdk = $candidate; break }
}
if (-not $sdk) {
    if (-not $InstallMissingTools) { throw 'SDK API36/Build Tools 35.0.0 missing; rerun with -InstallMissingTools.' }
    # Do not modify a shared incomplete SDK. Use a dedicated LOYABLE SDK.
    $sdk = $dedicatedSdk
    $cli = Join-Path $sdk 'cmdline-tools\15859902'
    $manager = Join-Path $cli 'bin\sdkmanager.bat'
    if (-not (Test-Path -LiteralPath $manager -PathType Leaf)) {
        Write-Host 'Android SDK terms: https://developer.android.com/studio#terms-and-conditions'
        if ((Read-Host 'Have you read and accepted the Android SDK terms? Type YES to download') -cne 'YES') { throw 'Android SDK download not authorised.' }
        Expand-VerifiedZip 'https://dl.google.com/android/repository/commandlinetools-win-15859902_latest.zip' '90ae805d20434428bffcb699c290860f19bb5f66a67e6b330067e3de801fb04a' $cli 'cmdline-tools'
    }
    # Interactive license decisions belong to the user. Never pipe automatic yes.
    & $manager "--sdk_root=$sdk" --licenses
    if ($LASTEXITCODE -ne 0) { throw 'Android SDK licenses not completed.' }
    & $manager "--sdk_root=$sdk" 'platforms;android-36' 'build-tools;35.0.0' 'platform-tools'
    if ($LASTEXITCODE -ne 0 -or -not (Test-NavigationSdk $sdk)) { throw 'Android SDK installation incomplete.' }
}
$env:ANDROID_HOME = $sdk
$env:ANDROID_SDK_ROOT = $sdk
Write-Host 'LOYABLE prerequisites verified: JDK 17, Gradle 8.11.1, Android SDK 36, Build Tools 35.0.0.'
$tools = Join-Path $sdk 'build-tools\35.0.0'
$signer = Join-Path $tools 'apksigner.bat'
$aapt = Join-Path $tools 'aapt.exe'
$aapt2 = Join-Path $tools 'aapt2.exe'
foreach ($p in @($signer,$aapt,$aapt2,(Join-Path $sdk 'platforms\android-36\android.jar'))) {
    if (-not (Test-Path -LiteralPath $p -PathType Leaf)) { throw 'Install Android SDK Platform 36 and Build Tools 35.0.0.' }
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
    # Verify the existing public certificate before compiling. Never export the private key.
    $keytool = Join-Path $env:JAVA_HOME 'bin\keytool.exe'
    $certFile = Join-Path $toolHome ([Guid]::NewGuid().ToString('N') + '.cer')
    try {
        & $keytool -exportcert -storetype PKCS12 -keystore $keystorePath -alias loyable -storepass:env LOYABLE_SIGNING_STORE_PASSWORD -file $certFile
        if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $certFile -PathType Leaf)) { throw 'Cannot read existing certificate. Check password and alias; do not regenerate.' }
        $expectedSha1 = 'B9A6139939A30BA808A0098FE7BA6366E2EADE44'
        $expectedSha256 = 'EE4AE58CEED87FDD9576F037F2BD3B2DEADC0135051A2258000C31B77B86F493'
        if ((Get-FileHash -LiteralPath $certFile -Algorithm SHA1).Hash -ne $expectedSha1 -or
            (Get-FileHash -LiteralPath $certFile -Algorithm SHA256).Hash -ne $expectedSha256) {
            throw 'Existing certificate fingerprint mismatch. Stop; never replace the permanent key.'
        }
        Write-Host 'LOYABLE permanent certificate verified before build.'
    } finally {
        if (Test-Path -LiteralPath $certFile) { Remove-Item -LiteralPath $certFile -Force }
    }
    $env:LOYABLE_HOSTED_BUILD = 'true'
    $env:LOYABLE_AUTH_URL = 'https://idupfjbkwjcavyisxteo.supabase.co/functions/v1/loyable-auth'
    $env:LOYABLE_PUBLIC_KEY = Read-Private 'Supabase legacy anon client key (NEVER service_role)'
    # Reject the wrong JWT before invoking Gradle or downloading dependencies.
    try {
        $parts = $env:LOYABLE_PUBLIC_KEY.Split('.')
        if ($parts.Count -ne 3) { throw 'Invalid JWT' }
        $payload = $parts[1].Replace('-','+').Replace('_','/')
        $payload = $payload.PadRight($payload.Length + ((4 - $payload.Length % 4) % 4),'=')
        $claims = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($payload)) | ConvertFrom-Json
        if ($claims.role -cne 'anon' -or $claims.ref -cne 'idupfjbkwjcavyisxteo') { throw 'Wrong JWT role or project' }
    } catch { throw 'A legacy anon client key for the LOYABLE project is required; never service_role.' }
    $env:LOYABLE_MARKETPLACE_URL = 'https://loyable.naxa.cm/marketplace'
    $env:LOYABLE_FIREBASE_PROJECT = 'loyable-5a66e'
    $env:LOYABLE_FIREBASE_SENDER = '389109647265'
    $env:LOYABLE_FIREBASE_APP_ID = '1:389109647265:android:fb43e02c37dcf0f3042de0'
    $env:LOYABLE_FIREBASE_API_KEY = $apiKeys[0]
    Push-Location $root
    $locationPushed = $true
    & $gradle -p 'apps\android\loyable-navigation3' --no-daemon --no-build-cache --no-configuration-cache --rerun-tasks :loyable:assembleRelease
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
    $afterDirty = (& $git -C $root status --porcelain --untracked-files=normal | Out-String).Trim()
    if ($LASTEXITCODE -ne 0 -or $afterDirty) { throw 'Source changed during qualification.' }
    $hash = (Get-FileHash -Algorithm SHA256 -LiteralPath $apk).Hash
    $destination = Join-Path $outputPath ('qualification-'+[DateTime]::UtcNow.ToString('yyyyMMdd-HHmmss')+'-'+[Guid]::NewGuid().ToString('N').Substring(0,8))
    New-Item -ItemType Directory -Path $destination | Out-Null
    Copy-Item -LiteralPath $apk -Destination (Join-Path $destination 'loyable-release.apk')
    @('LOYABLE_RELEASE_LOCAL_PASS','Package: cm.naxa.loyable',"Revision: $revision","Certificate SHA1: $sha1","Certificate SHA256: $sha256","APK SHA256: $hash",'Firebase identity: verified','Hosted configuration: build validated','Marketplace: https://loyable.naxa.cm/marketplace','Physical device and provider delivery: not tested') |
        Set-Content -LiteralPath (Join-Path $destination 'loyable-release-proof.txt') -Encoding UTF8
    Write-Host "Private output: $destination"
    Write-Host 'LOYABLE_RELEASE_LOCAL_PASS'
    Start-Process notepad.exe -ArgumentList ('"' + (Join-Path $destination 'loyable-release-proof.txt') + '"') -ErrorAction SilentlyContinue
}
finally {
    if ($locationPushed) { Pop-Location }
    foreach ($name in $names) { [Environment]::SetEnvironmentVariable($name,$null,'Process') }
}
