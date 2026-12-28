# Factory Industry 0.4.5 development handoff

This is a local engineering and art review build. Gameplay, art direction and release sign-off remain open. This document supersedes the status at the earlier [pause](../PAUSE-CHECKPOINT.md). The modular checkout is development-8.7.13 at 5e57af883b34b6553444db30261451fd6bf6e766. The Industry package is 0.4.5-dev, targeting Steam CL 588266, SML 3.12.1 and FactoryParts 0.4.1. No commit, push, release, live install or edits to another module were made by this pass.

## What to open

- Open [the local comparison register](../.qa/review.html) or extract the separate Review archive and open review.html. Select any of the 108 configurations. Compare gives both revisions a shared camera, zoom and phase. Use Play, the phase slider, recipe selector and Hide housing to inspect the mechanism. The old version is the previous Industry artwork. Stock means the Industry presentation in a vanilla role. Neither is a capture of the original game's art.
- Look first at [the Machining Center](../.qa/inspection/index.html#Toolbench), [Mixer](../.qa/inspection/index.html#Mixer), [the coal plant](../.qa/inspection/index.html#Native.GeneratorCoal), [the saw](../.qa/inspection/index.html#DPTimberSplitter), [the furnace](../.qa/inspection/index.html#Hearth) and [the cooler](../.qa/inspection/index.html#DPClinkerCooler). The viewer uses loaded Industry geometry with approximate shading and normalized tracks. Exact gameplay timing, materials, sounds, output signals, environmental effects and power transitions cannot be inferred from it.
- The [asset manifest](asset-manifest.json), [per-assembly register](inspection-register.json), [provider guide](PROVIDERS.md) and [rebuild instructions](REPRODUCING.md) accompany the source. The .qa/handoff folder contains the private archives and their SHA-256 manifests. Uncooked source and the local test copy are separate. Only the development Steam archive is an Industry mod payload. Its dependency packages are separate.

## Standalone behavior implemented in source

A fresh standalone world selects the native policy through the Industry registry. The native recipe, buildable identity, unlock and progression remain with the game. The scoped hologram and actor presentation changes the visible machine, associates its sockets, covers unused openings and keeps stock gameplay paths. It does not grant a duplicate Industry build list. The nine utility designs retain the native service layout. A provider must opt in explicitly. Presence of another mod alone does not change this policy. Existing unmarked worlds are excluded from automatic conversion. Do not rely on a silent migration.

| Vanilla building | Industry identity |
| --- | --- |
| Smelter | Hearth |
| Foundry | Alloypot |
| Constructor | Rollstand |
| Assembler | Toolbench, Machining Center |
| Manufacturer | Fittingtable, Mechanical Assembler |
| Packager | Filler |
| Refinery | DPSlagGranulator |
| Blender | Reactor |
| Particle Accelerator | Accelerator |
| Converter | Transmuter |
| Quantum Encoder | Imprinter |
| Water Extractor | Native.WaterPump |
| Oil Extractor | Native.OilPump |
| Resource Well Pressurizer | Native.FrackingSmasher |
| Resource Well Extractor | Native.FrackingExtractor |
| Coal-Powered Generator | Native.GeneratorCoal |
| Fuel-Powered Generator | Native.GeneratorFuel |
| Geothermal Generator | Native.GeneratorGeoThermal |
| Nuclear Power Plant | Native.GeneratorNuclear |
| Alien Power Augmenter | Native.AlienPowerBuilding |

The later instruction to keep biomass burners removed one previously proposed utility role. Both HUB and free-standing biomass equipment, the three stock miners, Craft Bench, Equipment Workshop and MAM retain their original roles. The mod's own drills and bench attachments remain separate.

## Engineering and model work

- The 78 grid-machine source bodies were compared with their pre-refit LOD0 streams. Existing process shapes were retained where appropriate. The 75 body updates include 74 access routes and a replacement machining head, column and working station. The gallery geometry includes vessel arcs, braced bays, landing gates, different service widths and separate higher stations. The dock lip and ladder hardware meet the original grid face across the 4 cm inset. The clearance check restricts this exception to that hardware below the landing.
- The 183-entry foundry manifest includes fixed services, compact transfer mounts, nine utility bodies and their drives, new rotating and moving parts, casting meshes and materials. Utility changes include separate boiler and turbine trains, gas intake and combustion stages, the nuclear enclosure, well machinery and a floating pump. The natural-draft tower has no driven fan. The compact field bodies retain their appearance. Sample Crusher, Crucible and Press retain workshop connections and use shorter transfer fittings.
- Changes to the motion and materials include swept fan blades, a separated clinker hopper and blower path, connected piston travel, saw feed and separated halves, shaft-supported rotor foils, travelling accelerator effects and a molten fill to rigid casting transition. The color path isolates painted panels from status, port and process signals. Rendering and significance influence polling intervals. Visual inspection of earlier/current mesh pairs, independent of game rendering, is only one gate.
- A separate UV repair addressed 1,098 point or line UVs on 54 existing drive or workpiece meshes. Increasing precision alone had no effect. The final pass preserved local positions, oriented triangles, normals and material references and repaired UV0. Original files are retained for regeneration. The [surface report](Verification/surfaces.json) also records high aspect ratio faces. Long ribs and tie rods can legitimately contain these faces. Their counts do not establish surface finish.
- The Water-Tube Boiler has interaction and native widget binding checks. Drill selection avoids overriding a retained or ambiguous job. Atomic workshop ownership and grid corrections were retained. The existing fixes need the live regressions below.

## Evidence and limits

Read [the verification record](Verification/evidence.json), [editor results](Verification/IndustryAudit.txt), [deck measurements](Verification/deck-check.json), [motion checks](Verification/sweep-check.json), [selected stock operations](Verification/stock-cycles.json), [utility clearances](Verification/volume-sweep.json) and [cook inventory](Verification/cook.json). These are measurements of specific representations. No assertion count establishes live playability.

The private Editor and Steam Shipping C++ targets built. Unreal passed 466 editor assertions. The 237 changed packages consist of 162 existing and 75 new assets. The final geometry scan covered 1,226 meshes and 10,703,768 triangles. It found no collapsed UV0 faces, zero-area triangles, non-unit normals beyond tolerance or faces with opposing normal signs. It also flagged 9,616 thin triangles for contextual inspection. The final cook reports zero warnings and zero errors. It contains 2,738 Industry packages and ten base materials with DX12 and Vulkan SM5 and SM6 payloads. The clean binary excludes PrivateReview.cpp. The audit covers fresh and rejected profiles, actor defaults, workshop and Boiler class defaults, access and the 369 existing fitting transforms. The installed stock catalogue checks 20 roles, 291 jobs and 112 alternate unlocks. The offline verifier compares 53 native port templates. The 46 fixed service sets and nine utility structures were measured against their respective envelopes. The clearance checks sampled 3,761,366 deck points and 11,486,204 utility body and drive points. The motion sweep exercised 1,078,286 track samples and 684,199 further operation samples across all 291 stock jobs. The latter include shared process machinery when there is no separate workpiece. Sampled trajectories do not prove collision-free interactions for all geometry.

**Runtime probe rejected.** The earlier local package was mounted by the isolated diagnostic process on a private Windows desktop. Its log reports all audio disabled. At 01:51:38 UTC on 27 December 2026 it requested a restart via Steam despite the offline and NoSteam flags. Steam started the installed copy separately at 01:51:42. That instance had a window and could have been visible or audible. The instance was closed and its exit verified. The isolated process also exited. No world test results or vanilla comparison frames were obtained. No subsequent game launches were attempted. The local runtime log is under .qa/Runtime/inspect-1798336270693953800. The log verifier rejects this result even though the original process exited with code zero. Tools/playtest.py now contains no launch capability. The diagnostic source and old logs stay separate from the distributable game package. Use a genuinely isolated, muted environment that also contains any launcher redirection before trying gameplay.

## Remaining acceptance gates

1. Verify fresh standalone placement and research in a real world, including exactly one menu entry for each role, valid holograms, clearance, snapping, rotations, belt and pipe transfer, power, throughput, stock recipes, alternates, operator interfaces, dismantle and refunds. Inspect existing unmarked and marked save behavior on copies only. Test network join, rejection, reload and competing provider combinations. Check for stock visuals reappearing through native instancing or significance changes.
2. Show every assembly in motion next to the relevant original at the same scale. Review material response, wear, shadows, full-cycle clearance, idle and blocked transitions, and the rising and responsive lights. Several machines still share port trims, lower frames and service hardware. Evaluate those choices in context. Test X swatches, protected parts, save persistence and replicated color changes. Confirm the view from walking and climbing routes. Keep visual acceptance open for each machine until then.
3. Operate the Boiler with water, fuel and a steam sink. Check reopening after power loss and reload. Regress workshop duplicate placement, rejected occupancy, drive refund, unload and teardown. Verify drill output and selected ore, chalk handling, miner rotation, grid snap and placement at different heights.
4. Profile a warm and cold factory at representative densities under DX12 and Vulkan. Capture frame-time percentiles and spikes for running, parked, near and distant machines with and without the module. No frame-time claims follow from the distance rules or shader compilation.
5. Test a separately cooked independent mod that supplies its own recipes, schematics, settings and replacement profile. The editor exercises isolated registry cases. It has no end-to-end provider session. Confirm both stock suppression and absence of unintended Industry unlocks.
6. Overtime still reads the deprecated table through GetIndustryRecipeDefinitions. The [migration exporter](../Tools/export-handoff.cjs) checked 838 recipe identities and 579 bindings against the existing consumer. The export is local at .qa/legacy-recipe-handoff.json. Do not remove the bridge until that consumer can supply the same data and its own progression through the public interface. That requires a separately authorized Overtime change. This Industry-only pass cannot establish campaign ownership or combined-world compatibility.
