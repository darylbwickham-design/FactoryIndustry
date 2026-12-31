# Recovering the Factory Industry development inputs

For normal plugin development, use the checked-in Source and Content trees directly. The [API wiki](https://github.com/darylbwickham-design/FactoryIndustry/wiki) covers consumers. Restoring authoring inputs is only necessary to work on the machinery itself.

For routine verification use [the offline checks](VERIFYING.md). The optional reconstruction below expands the compressed source and duplicates content. Skip it for audits.

## Reconstruct a disposable workspace

Use a short checkout path. Install Python 3.12 and Node.js 24. Run these PowerShell commands in the repository root with room for a few GB. Choose a destination that does not exist.

```powershell
py -3 Tools/restore-authoring.py ../Industry-work
Set-Location ../Industry-work/Modules/FactoryIndustry
node Tools/generate_equipment.cjs
node Tools/grid_layout.cjs full
node Tools/process-tracks.cjs --write
node Tools/process-tracks.cjs
node Tools/audit-motion.cjs --check-only
```

The first command verifies each decompressed CAD input against [GridSources.json](Authoring/GridSources.json). It writes only to the new workspace. The three generator commands rewrite files there. Compare Source and Tools/grid_layout.json to the checkout after all three steps. Ignore only platform newline differences. The test snapshot reproduced the 83 equipment classes, 80 grid assemblies, 229 belt positions and 140 pipe positions. The motion audit checked 1,129 moving parts and 359,332 packed samples.

## What is preserved

- [Grid](Authoring/Grid) holds 78 individually gzipped original editable JSON bodies for the port-bearing machines. Each is a standalone gzip stream. The remaining two grid machines are wind generators. The three field tools are outside the grid.
- [Buildings](Authoring/buildings.json) is an Industry-only reconstruction of the generator input from the checked-in class definitions, dimensions, roles and verified grid. It deliberately excludes campaign content. The restore script supplies it under the old import name in the empty workspace. The baseline includes the six updated Rollstand recipe filters. Run process-tracks after grid_layout to restore the later motion changes.
- [Art](Authoring/Art) contains the shared mesh, finish, service access, render and port helpers used by the Industry generators. [Clearance](Authoring/clearance.json) and [native mappings](Authoring/factory-building-mappings-corrected.json) are authoring inputs. The actual runtime role table is [IndustryNativeRoles.inl](../Source/FactoryIndustry/Private/IndustryNativeRoles.inl).
- The uncooked packages in [Content/Works](../Content/Works) are the current result. Use the [base](asset-manifest.json), [UV corrections](Verification/uv-precision.json), [process](process-assets.json), [frames](frame-assets.json), [walks](walk-assets.json) and [distance](distance-assets.json) manifests as successive layers. Later entries supersede older entries for the same mesh. See [distance rendering](DISTANCE.md) for the impostor bake and LOD workflow. The three files under Verification are inputs for the historical UV precision and surface checks.
- Tools/foundry.cjs and the process generators describe the base machinery. Tools/early.cjs handles later tooling. Tools/decks.cjs, frame.cjs, catwalks.cjs and link-steel.cjs build the access geometry. [Route decisions](catwalk-routes.json) cover all 80 assemblies. Connectors and attachment positions are separate from the decorative meshes.

## Where the offline reconstruction ends

The command sequence verifies authoring inputs, code and layout. It does not recreate a full Unreal project, reimport meshes or guarantee byte-identical editor serialization. Editor-only inspection, historical comparison, import, release checks and packaging tools depend on additional local inputs. These include a matching licensed game SDK, FactoryParts sources and content, and intermediate editor readbacks. Those are intentionally excluded. The earliest module source and packages remain at [the preceding public revision](https://github.com/darylbwickham-design/FactoryIndustry/tree/e1c4efdef7e553e6f89fd206f4b3a7b5d82966a2). The isolated reconstruction is not a replacement for the wider historical authoring environment.

Keep import and acceptance scripts away from a live installation. Several authoring scripts write output and enforce exact stage paths. The old cross-module recipe generator is retired. Historical campaign definitions can be recovered from the [previous development snapshot](https://github.com/darylbwickham-design/FactoryIndustry/blob/6ce25f073aac99a1e51ad7d7cf663bcdbbbc4201/Source/FactoryIndustry/Private/IndustryRecipeValues.inl). The migration reader accepts that file on standard input with `node Tools/export-handoff.cjs --stdin` and sends JSON to standard output. Runtime review instrumentation belongs outside Source.
