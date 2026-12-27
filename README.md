# Factory Industry

Development build for CL 588266, SML 3.12.1 and Factory Parts 0.4.1. This pass is **not qualified for live saves**.

The new standalone path preserves stock build entitlements and production recipes. It targets the eleven approved manufacturing roles and nine additional power and extraction roles through a world-specific presentation adapter. It does not publish a second starter production chain. The Crafting Bench, Equipment Workshop, MAM, all biomass burners and native miners remain outside the substitution table.

Use [the provider guide](Developer/PROVIDERS.md) for the typed profile API, registration timing and example tuning patch. The campaign still consumes the deprecated 838-row recipe view. Full separation needs a coordinated campaign cutover. No consumer code is generated into another module.

## Using the development branch

Start with the [public wiki](https://github.com/darylbwickham-design/FactoryIndustry/wiki), [API 1.1 reference](https://github.com/darylbwickham-design/FactoryIndustry/wiki/Reference) and [setup walkthrough](https://github.com/darylbwickham-design/FactoryIndustry/wiki/Setup). The [plugin descriptor](FactoryIndustry.uplugin) gives the dependency ranges. Use this branch with a matching SDK and FactoryParts. This repository is source and uncooked content. It is not a packaged mod.

- [Public headers](Source/FactoryIndustry/Public) and [provider implementation](Source/FactoryIndustry/Private/IndustryProviderRegistry.cpp)
- [Settings schema](Developer/industry-settings.schema.json), [sample patch](Developer/Example.Profile.Mill.json) and [motion presets](Developer/motion-presets.json)
- [Restore editable assets and verify the layout](Developer/AUTHORING.md)
- [Industry editor audit](Source/FactoryIndustry/Private/IndustryAuditCommandlet.cpp)

The development editor recorded 791 passing assertions. The access pass joined 62 of 73 paired galleries and preserved all 273 walkway snap positions. These are editor and offline results. In-game placement, traversal, recipes, customization, save compatibility, multiplayer, performance and visual parity still need qualification. Back up worlds and use disposable saves for testing.
