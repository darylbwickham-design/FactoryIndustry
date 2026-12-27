param([string]$Engine = 'D:/UECSS87/Engine')
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path "$PSScriptRoot/..").Path
$stage = "$root/.qa/Author"
$work = "$root/.qa/foundry"
& {
    $options = @(
        ('"{0}/FactoryGame.uproject"' -f $stage), '-run=pythonscript',
        ('-script="{0}/author_precision.py"' -f $PSScriptRoot),
        ('-AbsLog="{0}/precision.log"' -f $work),
        '-Unattended','-NullRHI','-NoSplash','-NoSound','-NoAudio','-NoCrashDialog',
        '-NoLiveCoding','-NoAnalytics','-NoP4','-NoZenAutoLaunch','-ddc=InstalledNoZenLocalFallback',
        '-NoAssetRegistryCache','-NoWriteLocalCache','-NoSaveConfig','-NoShaderCompile','-NoLoadingScreen','-stdout','-FullStdOutLogOutput'
    )
    $job = Start-Process -FilePath "$Engine/Binaries/Win64/UnrealEditor-Cmd.exe" -RedirectStandardOutput "$stage/precision-stdout.log" -RedirectStandardError "$stage/precision-stderr.log" -WindowStyle Hidden -ArgumentList $options -WorkingDirectory $stage -Wait -PassThru
    if ($job.ExitCode -ne 0) { throw "Private asset import failed ($($job.ExitCode)). Inspect precision.log." }
}
