# Syntax-only check using our isolated UBT target's generated includes.
param([string]$Units = "IndustryProviderRegistry", [string]$Engine = 'D:/UECSS87/Engine')
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path "$PSScriptRoot/..").Path
& "$PSScriptRoot/stage-check.ps1"
$stage = "$root/.qa/Author"
$work = "$root/.qa/syntax"
$null = New-Item -ItemType Directory -Path "$work/UHT" -Force
$manifest = Get-Content "$stage/Intermediate/Build/Win64/FactoryEditor/Development/FactoryEditor.uhtmanifest" -Raw | ConvertFrom-Json
$unit = $manifest.Modules | Where-Object Name -eq 'FactoryIndustry'
$src = $unit.BaseDirectory
if ([IO.Path]::GetFullPath($src).TrimEnd('\') -ne [IO.Path]::GetFullPath("$stage/Mods/FactoryIndustry/Source/FactoryIndustry")) {throw 'Unexpected UHT source directory'}
Copy-Item -LiteralPath "$root/Source/FactoryIndustry/Public" -Destination $src -Recurse -Force
Copy-Item -LiteralPath "$root/Source/FactoryIndustry/Private" -Destination $src -Recurse -Force
$unit.PublicHeaders = @(Get-ChildItem "$src/Public/" -Filter '*.h' -File | ForEach-Object FullName)
$unit.PrivateHeaders = @(Get-ChildItem "$src/Private/" -Filter '*.h' -File | ForEach-Object FullName)
$manifest.ExternalDependenciesFile = "$work/syntax.deps"
$manifest | ConvertTo-Json -Depth 20 | Set-Content -Encoding utf8NoBOM "$work/syntax.uhtmanifest"
& "$Engine/Binaries/DotNET/UnrealBuildTool/UnrealBuildTool.exe" -Mode=UnrealHeaderTool "$stage/FactoryGame.uproject" "$work/syntax.uhtmanifest" -NoMutex
if ($LASTEXITCODE) { throw 'UHT failed' }
$folder = "$stage/Mods/FactoryIndustry/Intermediate/Build/Win64/x64/UnrealEditor/Development/FactoryIndustry"
$opts = Get-Content "$folder/IndustryArtwork.cpp.obj.rsp" | Where-Object { $_ -cnotmatch '^("|/Fo|/sourceDependencies|/Fd|/experimental:log)' }
$cl = (Get-ChildItem "C:/Program Files/Microsoft Visual Studio/2022/*/VC/Tools/MSVC/*/bin/Hostx64/x64/cl.exe" | Select-Object -Last 1).FullName
Push-Location "$Engine/Source"
try {
    [string[]]$inputs = $Units.Split(',') | ForEach-Object { "$root/Source/FactoryIndustry/Private/$_.cpp" }
    $opts | Set-Content -Encoding utf8NoBOM "$work/check.rsp"
    & $cl "/I$work/UHT" "/I$root/Source/FactoryIndustry/Public" "/I$root/Source/FactoryIndustry/Private" "@$work/check.rsp" "/Fo$work/" /c @inputs 2>&1 | Tee-Object -FilePath "$work/compiler-$($Units.Split(',')[0]).log" | Select-String "error [A-Z]|warning C|fatal error" | Select-Object -First 15
    if ($LASTEXITCODE) { throw 'C++ syntax check failed' }
} finally { Pop-Location }
