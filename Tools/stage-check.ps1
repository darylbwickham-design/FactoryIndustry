# Reuse only an existing, isolated development project. Never clone an SDK or game.
[CmdletBinding()]
param([string]$Engine = 'D:/UECSS87/Engine', [switch]$Content, [switch]$Build)
$ErrorActionPreference = 'Stop'
$module = (Resolve-Path -LiteralPath "$PSScriptRoot/..").Path
$stage = "$module/.qa/Author"
$target = "$stage/Mods/FactoryIndustry"
foreach ($part in @("$module/.qa",$stage,"$stage/Mods",$target,"$stage/FactoryGame.uproject",
                    "$stage/Mods/SML/SML.uplugin","$stage/Mods/FactoryParts/FactoryParts.uplugin")) {
    if (!(Test-Path -LiteralPath $part) -or ((Get-Item -Force -LiteralPath $part).Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        throw 'Existing isolated .qa/Author project with matching dependencies required. No installation created.'
    }
}
if (Get-ChildItem -LiteralPath $target -Recurse -Force -Attributes ReparsePoint | Select-Object -First 1) {throw 'Redirected module target'}
function Sync-IndustryInputs([string]$Folder) {
    & robocopy "$module/$Folder" "$target/$Folder" /E /XJ /R:0 /W:0 /NP /NFL /NDL /NJH /NJS
    if ($LASTEXITCODE -ge 8) {throw "Industry $Folder sync failed ($LASTEXITCODE)"}
}
if ($Build -or $Content) {
    Sync-IndustryInputs 'Source'
    Copy-Item -LiteralPath "$module/FactoryIndustry.uplugin" -Destination $target
}
if ($Content) {Sync-IndustryInputs 'Content'}
if ($Build) {
    & "$Engine/Binaries/DotNET/UnrealBuildTool/UnrealBuildTool.exe" FactoryEditor Win64 Development "-Project=$stage/FactoryGame.uproject" -NoHotReload -NoEngineChanges -NoUBTMakefiles -NoUBA -MaxParallelActions=4 "-Log=$stage/check.log"
    if ($LASTEXITCODE) { throw "Industry compilation failed ($LASTEXITCODE)" }
}
