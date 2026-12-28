from pathlib import Path
import re
root=Path('Developer/Wiki')
sha='6ce25f073aac99a1e51ad7d7cf663bcdbbbc4201'
repo='https://github.com/darylbwickham-design/FactoryIndustry'
branch=repo+'/tree/development-0.4.5'
wiki=repo+'/wiki/'
commit=repo+'/commit/'+sha
blob=repo+'/blob/'+sha+'/'
src=blob+'Source/FactoryIndustry/'
def docs(s):return s.replace('~',chr(96)).replace('WIKI/',wiki).replace('SRC/',src).replace('BLOB/',blob).replace('COMMITURL',commit).replace('BRANCHURL',branch).replace('PINNEDSHA',sha)
def update(page,changes):
 f=root/(page+'.md')
 s=f.read_text(encoding='utf8')
 for a,b in changes:
  a=docs(a)
  b=docs(b)
  if b and b in s:continue
  assert a in s,a[:100]
  s=s.replace(a,b,1)
 f.write_bytes(s.encode())
home=(root/'Home.md').read_text(encoding='utf8')
update('Home',[(home.splitlines()[2],"""**Factory Industry 0.4.5-dev · API 1.1 · schema 1.** The implementation is public on [development-0.4.5](BRANCHURL). These pages target [commit 6ce25f0](COMMITURL). This is development source. No packaged release or live-save qualification is implied. Earlier snapshots with the same version string may lack the registry.

**First time here?** Start with [installation and a minimal extension](WIKI/Setup). An ordinary installation preserves vanilla recipes. A mod can add its own recipes, replace the placement policy or provide tuning. Only explicitly requested profiles participate. FactoryParts is required. A campaign is optional.

[Plugin requirements](BLOB/FactoryIndustry.uplugin) · [Registry](SRC/Public/IndustryProviderRegistry.h) · [Profile types](SRC/Public/IndustryProviderTypes.h) · [Implementation](SRC/Private/IndustryProviderRegistry.cpp) · [Setup examples](BLOB/Developer/PROVIDERS.md) · [Editable assets](BLOB/Developer/AUTHORING.md)"""),
(home.splitlines()[-1],"""Use **Find a page or section** in the wiki or search a local wiki clone with ~git grep -n EquipmentId~. The ~examples/api-1.1~ directory contains Cpp-1 through Cpp-3 (query, header members and method bodies), Compatibility-1 (routing), Symbols-1 and Symbols-2 (recipe and rope helpers), the [example JSON](BLOB/Developer/Example.Profile.Mill.json) and its [schema](BLOB/Developer/industry-settings.schema.json). Use page History or the wiki Git log to pin the documentation separately from the source.

Read [test coverage](WIKI/Operations) before integrating. The examples passed C++ syntax or data checks where applicable. No cooked example mod is distributed.""")])
update('Setup',[('## Prepare a consuming plugin',"""## Get the right source first

Use a separate Satisfactory modding workspace for build 588266. Follow the [official modding setup](https://docs.ficsit.app/satisfactory-modding/latest/index.html) for your SDK. This is a developer checkout, not an SMM download. Git, a matching Unreal C++ toolchain and the SML development environment must already work. Install matching SML and FactoryParts developer sources for that environment. A cooked plugin alone will not provide C++ headers.

From the directory containing FactoryGame.uproject, with an unused Mods/FactoryIndustry directory, run the following in PowerShell. If you already have a working copy with changes, use a separate clean workspace. The detached checkout below selects the exact tested source for reading and integration.

~~~powershell
git clone --branch development-0.4.5 https://github.com/darylbwickham-design/FactoryIndustry.git Mods/FactoryIndustry
git -C Mods/FactoryIndustry switch --detach PINNEDSHA
git -C Mods/FactoryIndustry rev-parse HEAD
Get-Content Mods/FactoryIndustry/FactoryIndustry.uplugin
Select-String -Path Mods/FactoryIndustry/Source/FactoryIndustry/Public/IndustryProviderRegistry.h -Pattern 'constexpr int32 Api'
~~~

Expect the exact commit above, version 0.4.5-dev and API constants 1 and 1. Check that Mods/FactoryParts and Mods/SML resolve to compatible plugins. Regenerate your SDK project files, build the matching FactoryEditor target for your development platform and open the project in the matching editor. Enable plugin content in the Content Browser. Check for the IndustryProfileAsset data asset class and the IndustryProviderRegistry subsystem. A missing class usually means a stale module binary, disabled plugin, absent dependency or different source revision. [Inspect the descriptor](BLOB/FactoryIndustry.uplugin) and the first module load error before troubleshooting registration.

## Prepare a consuming plugin"""),
('Use the installed SDK for signatures.',"""For Blueprint, create a Blueprint subclass of GameWorldModule in Example or reuse its existing one. In Class Defaults enable Root Module on exactly one Game World Module. If using a C++ base and Blueprint child, set this flag only on the child. Duplicate roots can prevent startup. Use the installed SDK for signatures."""),
('Override Dispatch Lifecycle Event, keep parent processing and switch on Lifecycle Phase.',"""Add **Event On Lifecycle Event** to the Event Graph and connect its Phase pin to Switch on ELifecyclePhase. In this SML version the Blueprint event is K2_OnLifecycleEvent. DispatchLifecycleEvent is the C++ override."""),
('During **Construction**, get World Subsystem of class IndustryProviderRegistry.',"""Use the **Construction** phase output of that event. This is a module event, separate from an actor Construction Script. Find the Industry Provider Registry world subsystem getter by searching for its class in the graph. Use the current game world as context."""),
('## Add an alternate product without replacing the Assembler',"""## Check the result

Compile and save all Example assets. Confirm the Example plugin and its root module are included in your test environment. Include every asset referenced by soft class in the cook manifest and verify it in the packaged asset registry. For each peer install the same builds. In a disposable fresh world, record the ready event, base ID, Vanilla flag, number of placements and jobs, and the Toolbench setting. For the speed-only extension expect 20 placements, zero jobs, Speed 0.75 and PowerMW -1. Compare against an independent fresh run with discovery off and no explicit registration. The control has no settings override. A missing callback can indicate an existing unmarked save, failed plan or a listener bound too late. See [diagnostics](WIKI/Operations).

## Add an alternate product without replacing the Assembler"""),
('Author a concrete FGRecipe class in Example, e.g. Recipe_Pins.',"""Use a copy of the extension configuration for this exercise. In Example create a Blueprint class with FGRecipe as parent. Name it Recipe_Pins and set its display name in Class Defaults. Add entries to Ingredients and Products using item **descriptor classes** and integer amounts."""),
('Configure its cost, tier, type and prerequisites to make it reachable.',"""In the schematic defaults add an FGUnlockRecipe entry to Unlocks and select Recipe_Pins in its recipes array. Use a milestone type and a tier accessible to the test world. Set a small reachable cost, for example one Iron Plate. Keep unrelated unlocks and prerequisites out of this test. Save and compile both classes before selecting them in DA_Mill."""),
('Get Jobs should return one entry.',"""This example adds a separate gated production recipe, without injecting it into the hard-drive alternate pool. Get Jobs should return one entry.""")])
update('Cpp',[('## Consumer module',"""## Consumer module

Use the [published headers](SRC/Public/IndustryProviderRegistry.h). This example assumes an Example C++ module generated by the SML development tooling. Add ~ExampleWorldModule.h~ and ~ExampleWorldModule.cpp~ to that module. The query below can stand alone in the .cpp. For the event example place the second fragment inside this header shell, then include ~ExampleWorldModule.h~ first in your .cpp, followed by the includes and definitions below.

~~~cpp
#pragma once
#include "CoreMinimal.h"
#include "Module/GameWorldModule.h"
#include "IndustryProviderRegistry.h"
#include "ExampleWorldModule.generated.h"

UCLASS(Blueprintable)
class EXAMPLE_API UExampleWorldModule : public UGameWorldModule
{
    GENERATED_BODY()
public:
    // Insert the Profile, DispatchLifecycleEvent and IndustryReady declarations here.
};
~~~

Replace EXAMPLE_API if your module uses another export macro. Use one Blueprint child as the root and assign its Profile default to DA_Mill. Leave the native parent unmarked. The generated header and Super alias are provided by UnrealHeaderTool in a real module. The shell illustrates the required placement of the fragments. It has not been run through UHT."""),
('~UExampleWorldModule~. Keep','~UExampleWorldModule~. These are the contents of Cpp-2.cpp.txt in the wiki clone. Keep')])
update('Catalogue',[('## Native roles',"""## Connection behaviour

The [presentation adapter](SRC/Private/IndustryBinding.cpp) checks the four lane counts and sorts components within lanes. On mapped production roles it can reposition unconnected sockets to the Industry layout. It leaves a building unchanged if a connected endpoint would have to move or if the role’s lanes do not match. Consequently, catalogue poses cannot substitute for inspecting a particular placed actor. The [role table](SRC/Private/IndustryNativeRoles.inl), [native-only port data](SRC/Private/IndustryNativePorts.inl) and [equipment definitions](SRC/Private/IndustryEquipmentValues.inl) underlie these tables. Verify 92 entries in ListEquipment, comprising 83 Industry classes and nine native-only roles.

## Native roles""")])
update('Operations',[('Verify the two preview headers and matching module binaries. Public e1c4efd lacks the profile system.', 'Check [the pinned source](COMMITURL), both provider headers and matching module binaries. Legacy snapshots such as e1c4efd predate the registry.'),
('The documentation examples were checked against the source declarations, catalogue and settings schema. The C++ snippets are integration fragments. They were not separately compiled. The Blueprint walkthroughs and example assets were not cooked or run.',"""The examples were checked against [the public implementation](SRC/Private/IndustryProviderRegistry.cpp) and [editor tests](SRC/Private/IndustryAuditCommandlet.cpp). MSVC /Zs checked four translation units against the isolated SDK. The six wiki C++ fragments were combined into one module example, one compatibility helper and two independent low-level examples. The module test used a plain C++ wrapper with a Super alias. This checks C++ syntax and types only. No generated consumer reflection, linking, Blueprint compilation, cook or runtime was tested. PowerShell Test-Json accepted the example against the published schema and rejected zero speed, an unknown field and a merge operation. The Blueprint walkthroughs and example assets were not cooked or run."""),
('First Prepare closes registration,','First Prepare closes registration, orders requests by profile name,')])
update('Settings',[('## Apply the Example mill tuning',"""## Published files

[Example.Profile.Mill.json](BLOB/Developer/Example.Profile.Mill.json) and [industry-settings.schema.json](BLOB/Developer/industry-settings.schema.json) are available in the development source. The example uses the same profile name as the separate replacement demonstration in the source provider guide. Only one asset may claim that profile ID per scope. Here the example is an extension to the built-in profile.

From the Industry checkout, validate the shipped file with PowerShell 7 before copying it to your mod.

~~~powershell
Test-Json -Path Developer/Example.Profile.Mill.json -SchemaFile Developer/industry-settings.schema.json
~~~

Expect True. Repeat with your actual edited file. Validation also occurs in [the runtime reader](SRC/Private/IndustryProviderRegistry.cpp), which can reject a schema-valid file for an invalid ID or conflict.

## Apply the Example mill tuning"""),
('Use the Example.Profile.Mill extension','In a fresh configuration, use the Example.Profile.Mill extension'),
('A native plugin can add this line','The JSON alone does not register anything. Blueprint-only mods still need the file included in the staged plugin mount. With no staging rule, leave ReadSettingsPatch false and use typed Settings instead. A native plugin can add this line')])
update('Reference',[('## UIndustryProviderRegistry',"""[Registry header](SRC/Public/IndustryProviderRegistry.h) · [Types and defaults](SRC/Public/IndustryProviderTypes.h) · [Validation and activation](SRC/Private/IndustryProviderRegistry.cpp) · [Save binding](SRC/Private/IndustryBinding.cpp)

## UIndustryProviderRegistry""")])
update('Profiles',[('## Choose the smallest policy',"""Compare the [native role keys](SRC/Private/IndustryNativeRoles.inl) and [runtime placement checks](SRC/Private/IndustryProviderRegistry.cpp) to your defaults. All examples here require your own cooked data assets. They are authoring exercises, not prepackaged mods.

## Choose the smallest policy"""),
('Create BP_Mill deriving from ~AIndustryPlantToolbench~. Configure a building descriptor for that class with a production build category and icon.',"""Create a buildable Blueprint BP_Mill deriving from the Machining Center class ~AIndustryPlantToolbench~. In Example create a second Blueprint deriving from FGBuildingDescriptor, set Buildable Class to BP_Mill, and assign a production build category, display name and icon. Use that descriptor as the build recipe product. Never use the buildable actor as an item descriptor."""),
('Add an AdditionalBuildings row to the replacement.',"""Start from the working Assembler replacement above. Preserve the Pins job and the 19 KeepNative entries. Increment the base content revision for this variant. Add an AdditionalBuildings row to the replacement."""),
('same Campaign and RequestActivation true.',"""same Campaign and RequestActivation true. For example, if the new base ContentRevision is 2, set BaseRevision to 2 on the extension. The extension can have its own ContentRevision of 1.""")])
update('Motion',[('Set the optional FName','See the [versioned preset list](BLOB/Developer/motion-presets.json), [operation map](SRC/Private/IndustryOperations.inl) and [motion selector](SRC/Private/IndustryMachineMotion.cpp).\n\nSet the optional FName')])
old='e1c4efdef7e553e6f89fd206f4b3a7b5d82966a2'
for title in ['Compatibility','Symbols']:
 p=root/(title+'.md')
 s=p.read_text(encoding='utf8').replace(old,sha).replace('for the older development snapshot','for the pinned development revision').replace('match the reviewed preview','are pinned to the published development checkpoint')
 p.write_bytes(s.encode())
update('Compatibility',[('Use ~if (Routes)', """For example, declare the strong reference in a provider class that lives for the active world. Call ~ConnectRoutes(this, GetWorld(), RetiredClass, AvailableClass, Routes, Failure)~ after verifying both classes and authority. Substitute your plugin reference for Example. A test with one retired producer and one external solid recipe should append exactly one producer. Calling Start again on the same active binding fails. Verify Stop removes only the appended route.

Use ~if (Routes)""")])
update('Symbols',[('## IndustryEquipment.h',"""[Equipment](SRC/Public/IndustryEquipment.h) · [Recipe definitions](SRC/Public/IndustryRecipeDefinitions.h) · [Production recipe](SRC/Public/IndustryCatalogue.h) · [Shared drives](SRC/Public/IndustryDriveService.h) · [Machinery](SRC/Public/IndustryMachinery.h) · [Resource machines](SRC/Public/IndustryResourceMachines.h) · [Stockyard](SRC/Public/IndustryStockyard.h) · [Workshop](SRC/Public/IndustryWorkshop.h)

## IndustryEquipment.h""")])

