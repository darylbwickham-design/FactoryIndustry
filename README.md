# Factory Industry

Development build for CL 588266, SML 3.12.1 and Factory Parts 0.4.1. This pass is **not qualified for live saves**.

The new standalone path preserves stock build entitlements and production recipes. It targets the eleven approved manufacturing roles and nine additional power and extraction roles through a world-specific presentation adapter. It does not publish a second starter production chain. The Crafting Bench, Equipment Workshop, MAM, all biomass burners and native miners remain outside the substitution table.

Use [the provider guide](Developer/PROVIDERS.md) for the typed profile API, registration timing and example tuning patch. The consuming mod supplies its own recipes and progression. The legacy global recipe function returns an empty view. Older consumers that read the built-in table must migrate before upgrading.

## Distance rendering in 0.4.6-dev

The [LOD and impostor pass](Developer/DISTANCE.md) targets the 80-machine roster. It uses the existing mesh LODs, additional reductions for moving parts and a paintable distant representation baked from each machine. The 0.4.6-dev Steam ZIP includes 80 paintable impostors and 272 updated meshes. The provider API remains at 1.1.

## Check the current checkout

Run `py -3 -B Tools/package-local.py verify` with Python 3 and Node.js. This checks content, authoring inputs, mappings, ports, access and motion without installing anything or writing a test workspace. Compare the output with [the offline receipt](Developer/Verification/offline.json). [Verification and packaging](Developer/VERIFYING.md) explains the limits of these checks and the remaining runtime tests.

## Using the development branch

Start with the [public wiki](https://github.com/darylbwickham-design/FactoryIndustry/wiki), [API 1.1 reference](https://github.com/darylbwickham-design/FactoryIndustry/wiki/Reference) and [setup walkthrough](https://github.com/darylbwickham-design/FactoryIndustry/wiki/Setup). The [plugin descriptor](FactoryIndustry.uplugin) gives the dependency ranges. Use this branch with a matching SDK and FactoryParts. For the packaged Windows Steam build, use [the 0.4.6-dev release](https://github.com/darylbwickham-design/FactoryIndustry/releases/tag/v0.4.6-dev). The source archives contain uncooked content. Keep pinned campaign distributions together and back up existing worlds before testing.

- [Public headers](Source/FactoryIndustry/Public) and [provider implementation](Source/FactoryIndustry/Private/IndustryProviderRegistry.cpp)
- [Settings schema](Developer/industry-settings.schema.json), [sample patch](Developer/Example.Profile.Mill.json) and [motion presets](Developer/motion-presets.json)
- [Restore editable assets and verify the layout](Developer/AUTHORING.md)
- [Industry editor audit](Source/FactoryIndustry/Private/IndustryAuditCommandlet.cpp)

The distance audit covers 875 assertions, including the model, material and view checks for the 80-machine roster. The access pass joined 62 of 73 paired galleries and preserved all 273 walkway snap positions. These are editor and offline results. In-game placement, traversal, recipes, customization, save compatibility, multiplayer, performance and visual parity still need qualification. Back up worlds and use disposable saves for testing.
