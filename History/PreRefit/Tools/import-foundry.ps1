param([string]$Engine = 'D:/UECSS87/Engine',[switch]$Accept)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path "$PSScriptRoot/..").Path
$stage = "$root/.qa/Author"
$work = "$root/.qa/foundry"
if (!$Accept) {
    $options = @(
        ('"{0}/FactoryGame.uproject"' -f $stage), '-run=pythonscript',
        ('-script="{0}/author_foundry.py"' -f $PSScriptRoot),
        ('-AbsLog="{0}/author.log"' -f $work),
        '-Unattended','-NullRHI','-NoSplash','-NoSound','-NoAudio','-NoCrashDialog',
        '-NoLiveCoding','-NoAnalytics','-NoP4','-NoZenAutoLaunch','-ddc=InstalledNoZenLocalFallback',
        '-NoAssetRegistryCache','-NoWriteLocalCache','-NoSaveConfig','-NoShaderCompile','-NoLoadingScreen','-stdout','-FullStdOutLogOutput'
    )
    $job = Start-Process -FilePath "$Engine/Binaries/Win64/UnrealEditor-Cmd.exe" -RedirectStandardOutput "$stage/author-stdout.log" -RedirectStandardError "$stage/author-stderr.log" -WindowStyle Hidden -ArgumentList $options -WorkingDirectory $stage -Wait -PassThru
    if ($job.ExitCode -ne 0) { throw "Private asset import failed ($($job.ExitCode)). Inspect author.log." }
}
$manifest = Get-Content "$work/import.json" -Raw | ConvertFrom-Json
$index = Get-Content "$work/index.json" -Raw | ConvertFrom-Json
if ($manifest.Count -ne 65 -or $index.Count -ne 57) { throw 'Incomplete import' }
if (($manifest.name | Sort-Object -Unique).Count -ne $manifest.Count) { throw 'Duplicate package name' }
foreach ($asset in $manifest) {
    $name = $asset.name
    if ($name -match '^(M_Billet|SM_Drive_Hearth_)(9|10|11|12)$') {
        if ((Get-FileHash "$stage/Mods/FactoryIndustry/Content/Works/$name.uasset").Hash -ne $asset.asset -or
            $asset.material -notlike '/FactoryIndustry/Works/M_Billet*') { throw "Material mismatch $name" }
        continue
    }
    if ($name -notmatch '^SM_(FI_\w+|Drive_Hearth_3|Drive_DP\w+_\d+)$' -or $index.key -notcontains $name.Substring(3)) { throw "Unexpected asset $name" }
    if ((Get-FileHash "$work/Raw/$name.json").Hash -ne $asset.source -or
        (Get-FileHash "$stage/Mods/FactoryIndustry/Content/Works/$name.uasset").Hash -ne $asset.asset -or
        $asset.material -notlike '/FactoryParts/Works/MI_EarlyPaint.*') { throw "Import mismatch $name" }
}
if ($Accept) {
    foreach ($asset in $manifest) {
        $name = $asset.name
        $dest = "$root/Content/Works/$name.uasset"
        if ((Test-Path $dest) -and (Get-FileHash $dest).Hash -eq $asset.asset) { continue }
        Copy-Item -LiteralPath "$stage/Mods/FactoryIndustry/Content/Works/$name.uasset" -Destination $dest
        if ((Get-FileHash $dest).Hash -ne $asset.asset) { throw "Copy mismatch $name" }
    }
}
"Verified $($manifest.Count) assets."
