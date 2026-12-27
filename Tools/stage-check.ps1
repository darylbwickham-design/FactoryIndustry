# Private compilation only. Never build or sync into the original SDK.
param([string]$Sdk, [string]$Engine = 'D:/UECSS87/Engine', [switch]$Prepare, [switch]$Content, [switch]$Build)
$ErrorActionPreference = 'Stop'
$module = (Resolve-Path "$PSScriptRoot/..").Path
$stage = "$module/.qa/SDK"
function Copy-CheckInputs([string]$From,[string]$To,[string[]]$Filters) {
    $null = New-Item -ItemType Directory -Force -Path $To
    $argsList = @($From,$To,'/E','/XJ','/R:0','/W:0','/NP','/NFL','/NDL','/NJH') + $Filters
    & robocopy @argsList
    if ($LASTEXITCODE -ge 8) { throw "Copy from $From failed ($LASTEXITCODE)" }
}
if ($Prepare) {
    if (!$Sdk -or !(Test-Path "$Sdk/FactoryGame.uproject")) { throw 'Provide -Sdk with FactoryGame.uproject' }
    foreach ($dir in @('Source','Config','Build','Plugins','Binaries','Mods/SML')) {
        Copy-CheckInputs "$Sdk/$dir" "$stage/$dir" @('/XD','Intermediate','Saved','.git')
    }
    $project = Get-Content -LiteralPath "$Sdk/FactoryGame.uproject" -Raw | ConvertFrom-Json
    $project.Plugins = @($project.Plugins | Where-Object { $_.Name -notin @('FactoryOutpost','FactoryAnomalies','FactorySounds','Highwater','OutpostExample') })
    $project | ConvertTo-Json -Depth 32 | Set-Content -Encoding utf8NoBOM -LiteralPath "$stage/FactoryGame.uproject"
}
foreach ($mod in @('FactoryParts','FactoryIndustry')) {
    $from = (Resolve-Path "$module/../$mod").Path
    Copy-CheckInputs "$from/Source" "$stage/Mods/$mod/Source" @()
    Copy-Item -LiteralPath "$from/$mod.uplugin" -Destination "$stage/Mods/$mod"
}
if ($Content) {
    if (!$Sdk -or !(Test-Path "$Sdk/FactoryGame.uproject")) { throw 'Provide the same SDK root as preparation' }
    Copy-CheckInputs "$Sdk/Content" "$stage/Content" @()
    foreach ($mod in @('FactoryParts','FactoryIndustry')) {
        Copy-CheckInputs "$module/../$mod/Content" "$stage/Mods/$mod/Content" @()
    }
}
if ($Build) {
    & "$Engine/Binaries/DotNET/UnrealBuildTool/UnrealBuildTool.exe" FactoryEditor Win64 Development "-Project=$stage/FactoryGame.uproject" -NoHotReload -NoEngineChanges -NoUBTMakefiles -NoUBA -MaxParallelActions=4 "-Log=$stage/check.log"
    if ($LASTEXITCODE) { throw "Industry compilation failed ($LASTEXITCODE)" }
}
