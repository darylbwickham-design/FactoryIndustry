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
if ($manifest.Count -ne ($index.Count+10) -or $index.Count -ne 173) { throw 'Incomplete import' }
$bodies = (Get-Content "$PSScriptRoot/grid_layout.json" -Raw | ConvertFrom-Json).plans | Where-Object { $_.slots.Count -gt 0 } | ForEach-Object { $_.name }
if (($index.key | Sort-Object -Unique).Count -ne $index.Count) { throw 'Duplicate mesh key' }
if (($manifest.name | Sort-Object -Unique).Count -ne $manifest.Count) { throw 'Duplicate package name' }
foreach ($asset in $manifest) {
    $name = $asset.name
    if ($name -match '^M_FI_(Beam|Pour)$') {
        if ((Get-FileHash "$stage/Mods/FactoryIndustry/Content/Works/$name.uasset").Hash -ne $asset.asset -or
            $asset.material -ne "/FactoryIndustry/Works/$name.$name") { throw "Effect mismatch $name" }
        continue
    }
    if ($name -match '^(M_Billet|SM_Drive_Hearth_)(9|10|11|12)$') {
        if ((Get-FileHash "$stage/Mods/FactoryIndustry/Content/Works/$name.uasset").Hash -ne $asset.asset -or
            $asset.material -notlike '/FactoryIndustry/Works/M_Billet*') { throw "Material mismatch $name" }
        continue
    }
    if (($name -notmatch '^SM_(FI_\w+|Drive_Hearth_[3678]|Drive_(Accelerator|HighMast|RidgeRotor|DP\w+)_\d+)$' -and $bodies -notcontains $name) -or $index.key -notcontains $name.Substring(3)) { throw "Unexpected asset $name" }
    $expected = '/FactoryParts/Works/MI_EarlyPaint.*'
    if ($name -match '^SM_Drive_Hearth_[678]$') { $expected = '/FactoryIndustry/Works/M_FI_Pour.M_FI_Pour' }
    if ($name -match '^SM_Drive_Accelerator_(7|8|9|10)$') { $expected = '/FactoryIndustry/Works/M_FI_Beam.M_FI_Beam' }
    if ((Get-FileHash "$work/Raw/$name.json").Hash -ne $asset.source -or
        (Get-FileHash "$stage/Mods/FactoryIndustry/Content/Works/$name.uasset").Hash -ne $asset.asset -or
        $asset.material -notlike $expected) { throw "Import mismatch $name" }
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
