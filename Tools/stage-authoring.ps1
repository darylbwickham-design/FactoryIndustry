# Isolate commandlets from UBT writing to the compile tree.
param([Parameter(Mandatory)][string]$Sdk)
$ErrorActionPreference='Stop'
$root = (Resolve-Path "$PSScriptRoot/..").Path
$build="$root/.qa/SDK"
$dst="$root/.qa/Author"
if (!(Test-Path "$build/Mods/FactoryIndustry/Binaries/Win64/UnrealEditor-FactoryIndustry.dll")) { throw 'Build the module first' }
foreach ($dir in @('Content','Config','Binaries','Plugins','Mods/SML')) {
    & robocopy "$Sdk/$dir" "$dst/$dir" /E /XJ /R:0 /W:0 /NP /NFL /NDL /NJH /NJS /XD Intermediate Saved .git /XF *.pdb
    if ($LASTEXITCODE -ge 8) { throw "Copy failed for $dir" }
}
Copy-Item "$build/FactoryGame.uproject" -Destination $dst
foreach ($mod in @('FactoryParts','FactoryIndustry')) {
    & robocopy "$build/Mods/$mod" "$dst/Mods/$mod" /E /XJ /R:0 /W:0 /NP /NFL /NDL /NJH /NJS /XD Intermediate Saved .git /XF *.pdb
    if ($LASTEXITCODE -ge 8) { throw "Copy failed for $mod" }
    $path="Mods/$mod/Binaries/Win64/UnrealEditor.modules"
    $meta=Get-Content "$Sdk/$path" -Raw | ConvertFrom-Json
    if ($meta.BuildId -ne (Get-Content "$build/Binaries/Win64/UnrealEditor.modules" -Raw | ConvertFrom-Json).BuildId -or
        $meta.Modules.$mod -ne "UnrealEditor-$mod.dll") { throw "Mismatched engine metadata for $mod" }
    Copy-Item "$Sdk/$path" -Destination "$dst/$path"
}
