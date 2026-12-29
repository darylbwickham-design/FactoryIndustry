# Check the existing single project, without copying binaries, content or dependencies.
[CmdletBinding()]
param()
$ErrorActionPreference='Stop'
& "$PSScriptRoot/stage-check.ps1"
$root = (Resolve-Path -LiteralPath "$PSScriptRoot/..").Path
if (!(Test-Path -LiteralPath "$root/.qa/Author/Mods/FactoryIndustry/Binaries/Win64/UnrealEditor-FactoryIndustry.dll")) {
    throw 'Industry editor binary missing in the existing project'
}
