# Factory Industry

Development build for CL 588266, SML 3.12.1 and Factory Parts 0.4.1. This pass is **not qualified for live saves**.

The new standalone path preserves stock build entitlements and production recipes. It targets the eleven approved manufacturing roles and nine additional power and extraction roles through a world-specific presentation adapter. It does not publish a second starter production chain. The Crafting Bench, Equipment Workshop, MAM, all biomass burners and native miners remain outside the substitution table.

Use [the provider guide](Developer/PROVIDERS.md) for the typed profile API, registration timing and example tuning patch. The campaign still consumes the deprecated 838-row recipe view. Full separation needs a coordinated campaign cutover. No consumer code is generated into another module.

Read the [current handoff and unresolved acceptance gates](Developer/IMPLEMENTATION-STATUS.md) and [reproduction instructions](Developer/REPRODUCING.md). The older pause file is historical. Open the [local comparison viewer](.qa/review.html) for the earlier and current Industry meshes. Do not launch a game on this desktop for QA. Steam previously redirected the private process outside its isolation.

## Local checks

Run the following from the module directory with Node 24. Supply the matching installed CommunityResources Docs file. Generated images stay under `.qa`. Accepted manifests and verification records live under `Developer`.

```powershell
node Tools/native-catalog.cjs 'path/to/CommunityResources/Docs/en-US.json'
node Tools/audit-motion.cjs
node Tools/export-handoff.cjs
node Tools/process-map.cjs
node Tools/process-tracks.cjs
node Tools/check-decks.cjs
```

The checks compare the [approved mappings](../../QA/factory-building-mappings-corrected.json), fixed socket transforms, native recipe and gate references, packed motion samples, [art inputs](../../Reference/PreGrid/mods/OvertimeDev/Tools/Art) and the compiled legacy data. The generator uses its own output directory. See [the active artwork register](Developer/inspection-register.json) for individual checks and [the named operations](Developer/motion-presets.json) for playback selections. Never run historical scripts against the live SDK.

For an isolated editor target use `Tools/stage-check.ps1 -Sdk <matching SDK> -Prepare -Content -Build`. The private target includes Factory Parts and Industry only, plus SDK dependencies. Use `Tools/run-audit.ps1` to run the hidden, silent NullRHI commandlet. The import script uses the same restrictions and writes new assets to the private stage. Review imports before using its separate Accept step. Run `node Tools/native-volumes.cjs`, `node Tools/check-access.cjs` and `node Tools/check-editor-results.cjs` against the finished stage. After rebuilding `Tools/inspect.cjs`, run `node Tools/check-sweeps.cjs`, `node Tools/build-viewer.cjs` and `node Tools/review.cjs`. The comparison player reads the preserved pre-refit inspection under `.qa/before-ultra`.

`Tools/package-local.py` checks source equality, build receipts, the content inventory, shader targets, IoStore exports and each archive member. Modes are `record`, `cook`, `pack`, `review` and `source`. The output folder is `.qa/handoff`. Private runtime QA copies go under `.qa/Runtime`. `Tools/PrivateReview.cpp` is a disposable test translation unit, excluded from the normal plugin build. Never put this file into the distributed Source tree.

See the [owner clarification](OWNER-CLARIFICATION.md), [execution plan](IMPLEMENTATION-PLAN.md), [repair register](REPAIR-TODO.md) and [visual acceptance criteria](VISUAL-OVERHAUL-TODO.md). Offline images and commandlet assertions cannot establish gameplay, visual parity, multiplayer readiness or performance.
