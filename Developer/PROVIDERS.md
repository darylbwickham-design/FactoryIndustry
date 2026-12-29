# Factory Industry provider API 1.1

Use the public headers [IndustryProviderTypes.h](../Source/FactoryIndustry/Public/IndustryProviderTypes.h) and [IndustryProviderRegistry.h](../Source/FactoryIndustry/Public/IndustryProviderRegistry.h). See the [public examples](https://github.com/darylbwickham-design/FactoryIndustry/wiki/Setup) and the [profile guide](https://github.com/darylbwickham-design/FactoryIndustry/wiki/Profiles). This document uses Example.Profile.Mill as a replacement. The wiki uses it as an extension in a separate example. Use only one configuration at a time. This is a development contract. Qualification on a packaged host, a client and an independent cooked consumer remains outstanding.

## Registration

1. Declare FactoryIndustry as a dependency of your plugin and module. Cook a data asset of class `UIndustryProfileAsset` under your own content mount. Keep its plugin, provider and profile names stable. For example, use plugin `Example`, provider `Example.Mill` and profile `Example.Profile.Mill`.
2. Either set `RequestActivation` on the asset or pass it to the world subsystem during your SML world module's CONSTRUCTION event. Discovery reads asset registry records, so the asset must actually be cooked. Explicit registration is appropriate when asset indexing is incomplete. Do not put the same conditional schematic in SML's unconditional list.
3. Leave Campaign empty to request an ordinary world. A named scope matches only the exact FactoryParts campaign selection. An unrelated installed plugin does nothing. Registering the same object twice is idempotent. Distinct objects with the same ID fail. Registration closes in the Industry handler's Prepare step at the first plan application.
4. Subscribe to `OnProfileReady` before initialization. Use `GetEffectiveProfile`, `GetPlacements`, `GetJobs`, `GetMachineSettings` and `GetDiagnostics` for snapshots. A successfully queued request may be out of scope. An independent FactoryParts activation handler can require `FactoryIndustry.Resolve`. The event fires after the world identity matches and the registry activates. A queued or resolved profile alone does not grant anything. Never grant content again in response to it.

```cpp
// In your own UGameWorldModule during CONSTRUCTION
FString Error;
auto* Registry = GetWorld()->GetSubsystem<UIndustryProviderRegistry>();
if (!Registry || !Registry->RegisterProfile(this, MyCookedAsset, Error))
{
    UE_LOG(LogTemp, Error, TEXT("Mill profile registration failed %s"), *Error);
}
```

Blueprint authors can use Get World Subsystem, Register Profile or Register Extension, and the same queries and event.

## Example replacement

Author `Example.Profile.Mill` with API major 1, minimum minor 1, schema 1 and revision 1. Set Mode to Replace. In `Placements`, give each of the 20 native descriptors in [the role table](../Source/FactoryIndustry/Private/IndustryNativeRoles.inl) one disposition. The public `ListEquipment` query returns these descriptor names too. Biomass burners are outside this table. Use KeepNative for roles you intentionally leave intact, Suppress to withhold a build entitlement, or Replace with an equipment ID, your cooked building recipe and your schematic. Suppress and KeepNative take no other fields.

For the Assembler role use `Desc_AssemblerMk1_C` and `FactoryIndustry.Equipment.Toolbench`. Supply a build recipe that makes one descriptor pointing at your subclass of `AIndustryPlantToolbench`. Its schematic must unlock it. Author your production recipe with this actor as a producer. Supply a job such as `Example.Job.Washers` in `Example.Set.Mill` and add the set to EnabledSets. Use one solid input, one solid output, two units per batch and a six second duration for this example. The job also needs a gate referencing it. All recipes referenced by each gate must be declared and enabled. The registry validates the cooked bill, duration, producer and port counts. SML registers the gates with their actual owner. The consumer controls how its progression makes those gates obtainable.

Set `ReadSettingsPatch` and stage [Example.Profile.Mill.json](Example.Profile.Mill.json) as a UFS file under `Content/Industry/Profiles/` in the Example plugin. The file is opt-in and limited to 65,536 decoded string units. It changes the machine to 0.75 speed and 9 MW. A six-second two-item batch at that speed yields 15 units/minute. Edit a field only once, in the typed asset or the patch. [The JSON schema](industry-settings.schema.json) describes supported operations. Cook different recipe or schematic identities for incompatible bills. Patches cannot create Unreal classes, make arbitrary property writes or change geometry.

## More machines and playback

Use `AdditionalBuildings` for a separate machine without a vanilla counterpart. For example, register `FactoryIndustry.Equipment.DPWheelLathe`, an empty NativeDescriptor, disposition Replace, and a build recipe and schematic owned by your mod. The build recipe must use the build gun and yield exactly one descriptor for the matching class or a subclass. Each job must list the actual buildable class as a producer, and each producer must be reachable. An ordinary vanilla extension routes jobs to the stock actor on the matching native role. Do not try to add a second building for one of those roles.

Use `FIndustryJob.MotionPreset` to request a named operation. See [the preset catalogue](motion-presets.json) for stable per-machine tokens and stock examples. Industry selects the tool using the active job. A preset has no effect on crafting mathematics. Your mod supplies the actual recipe, item and schematic assets. No campaign or external patching plugin is required.

## Extension rules

Use Register Extension, Mode Extend, no changes to the native Placements array, and the exact BaseProfileId and BaseRevision. The native profile is `FactoryIndustry.Profile.Vanilla` revision 1. A custom base must allow your profile ID. A second replacement or competing writes to a field reject the request set. Canonical IDs ignore case. Equipment aliases such as Toolbench resolve to their namespaced identity. Use full names in new assets. Supported tuning is fixed MW and manufacturing speed on Industry manufacturer classes. A zero speed or negative-one MW in a typed record means inherit. Avoid overrides on jobs with variable power. Generator fuels, resource grade rules, drive economics, and custom extraction policies are still outside this API.

A pack author can require one explicitly registered replacement in the game's configuration. This optional setting prevents a fresh world silently falling back to the stock profile when a required provider is missing.

```ini
[FactoryIndustry.Startup]
RequiredProfile=Example.Profile.Mill
```

Keep this unset for normal standalone use. A named campaign alone never requests an Industry replacement. An extension with the wrong base or a job whose gate unlocks an undeclared recipe is rejected. All peers must load the same packages and settings.

## Save and transition limits

Actors retain their stock identities under the default presentation. Industry saves the selected ID, content revision, native policy flag and a deterministic settings and job fingerprint. An unmarked load is excluded from automatic presentation. A mismatch withholds activation and a client receiving a mismatched replicated identity requests a return to the main menu. This does not yet provide a pre-login rejection or a complete game-load veto. Avoid changing provider combinations on an existing world. Keep a matching backup and plugin set. Registration is distinct from granting. Custom placement suppression currently reconciles the available list on the next authority tick, which needs packaged testing for hotbar, batch, restore and replication behavior.

Version a gameplay change by incrementing ContentRevision. Minor API versions may add fields with inheritable defaults. Incompatible serialization or behavior requires a new major and explicit conversion. Do not depend on generated track numbers or the deprecated global campaign table.

### Migration from the embedded catalogue

The compatibility symbol `GetIndustryRecipeDefinitions()` returns an empty view. It cannot identify a world. Do not upgrade a legacy consumer that still expects the embedded list. Move the definitions and balancing into that consumer, use `ResolveIndustryRecipe` with its own bindings if needed, then register its profile, recipes and progression as described above. Read `GetJobs()` from the world registry after `OnProfileReady`. Vanilla jobs stay with the game and do not appear in this provider list. No save is automatically migrated. The old snapshot remains [recoverable](AUTHORING.md).
