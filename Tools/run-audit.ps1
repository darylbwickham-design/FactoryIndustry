param([string]$Engine = 'D:/UECSS87/Engine')
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path "$PSScriptRoot/..").Path
$stage = "$root/.qa/Author"
$binary = 'Mods/FactoryIndustry/Binaries/Win64/UnrealEditor-FactoryIndustry.dll'
Copy-Item -LiteralPath "$root/.qa/SDK/$binary" -Destination "$stage/$binary"
$started = Get-Date
$options = @(
    ('"{0}/FactoryGame.uproject"' -f $stage), '-run=IndustryAudit','-InspectGeometry',
    ('-AbsLog="{0}/audit.log"' -f $stage), '-Unattended','-NullRHI','-NoSplash','-NoSound','-NoAudio',
    '-NoCrashDialog','-NoLiveCoding','-NoAnalytics','-NoP4','-NoZenAutoLaunch','-ddc=InstalledNoZenLocalFallback',
    '-NoAssetRegistryCache','-NoWriteLocalCache','-NoSaveConfig','-NoShaderCompile','-NoLoadingScreen','-stdout','-FullStdOutLogOutput'
)
$job = Start-Process -FilePath "$Engine/Binaries/Win64/UnrealEditor-Cmd.exe" -RedirectStandardOutput "$stage/audit-stdout.log" -RedirectStandardError "$stage/audit-stderr.log" -WindowStyle Hidden -ArgumentList $options -WorkingDirectory $stage -Wait -PassThru
$report = "$stage/Saved/IndustryAudit.txt"
if (Test-Path $report) {
    Get-Content $report | Select-String '^FAIL|^PASS fresh|^PASS explicit|^PASS factory'
}
if ($job.ExitCode -ne 0) { throw "Industry audit failed ($($job.ExitCode)). Inspect audit.log." }
if (Select-String -LiteralPath "$stage/audit.log" -Pattern 'CDO Constructor \(Industry[^)]*\): Failed to find|LogIndustryEquipment: Error:' -Quiet) { throw 'Industry reported a missing class-default dependency or assembly error.' }
if (!(Test-Path $report) -or (Get-Item $report).LastWriteTime -lt $started) { throw 'No IndustryAudit.txt' }
