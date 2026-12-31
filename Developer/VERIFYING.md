# Factory Industry verification

## Routine checks

From the module directory with Python 3.10 or later and Node.js 24, run the following without an SDK or game.

    py -3 -B Tools/package-local.py verify
    py -3 -B Tools/test-inputs.py

Compare the first result with [offline.json](Verification/offline.json). The verifier streams compressed CAD and reads the tracked source and packages. It calls the motion audit in memory. Neither command creates a workspace. In a Visual Studio developer PowerShell, run the optional drill test with a C++17 compiler.

    ./Tools/test-drill.ps1

MSVC checks the actual selection, attachment, release and charge methods using simulated nodes and inventories. The test writes a small temporary source file and removes it on exit. It produces no executable. It cannot test Unreal serialization, the factory thread, real node selection or a player menu.

## What the hashes cover

[content.json](Verification/content.json) records the development content inventory. The original [0.4.5-dev release](https://github.com/darylbwickham-design/FactoryIndustry/tree/e190dac414c38422640f573eb36622c81043a5ac/Content) has 2,818 packages. The [distance pass](DISTANCE.md) adds 162 packages and updates 272 existing meshes. Its digest is SHA-256 over compact sorted JSON mapping each Content-relative path with forward slashes to the hex SHA-256 of its file. Source uses the same method with newlines normalized to LF. Update a fingerprint only after reviewing a deliberate change. Packaging checks the base, UV, process, frame, walkway and distance manifests in that order. The newest record wins for a repeated name across stages. Duplicate names within a layer fail.

The historical 466-assertion report and 2,738-package cook predate the final art. A later report described 791 assertions but the raw logs were discarded during cleanup. Neither qualifies this source. The 0.4.5-dev release audit passed all 792 assertions, including the new check for an empty global recipe list. The editor reported zero errors and 73 warnings, including the expected legacy recipe warning. For the new distance assets and the 875-assertion audit, use the [0.4.6-dev package and checksums](https://github.com/darylbwickham-design/FactoryIndustry/releases/tag/v0.4.6-dev). The offline receipt describes only the checks run by the verify command.

## Native replacements after 0.4.6-dev

These source changes postdate the published 0.4.6-dev ZIP. They apply when the vanilla profile fits a native actor. The adapter leaves unmatched buildings, separate Industry machines and custom replacement profiles alone.

Run IndustryAudit with both geometry and distance inspection enabled. In addition to the release checks, it verifies the following against the build 588266 templates.

- All 20 roles have a shell and valid idle hardware. Previews use the native hologram setup and connection guides. Product stock and production effects stay out of the preview.
- Fourteen roles have 39 pooled conveyor fog planes in total. Their stock masks would remain at the original openings. Only pools made entirely of these masks are retired. The Constructor also has shared fog locations. The replacement receives its own copy without the old planes. The test checks that the original remains intact.
- The eleven production machines use their authored power insulators. Eight utilities use the top of the terminal cabinet. The Resource Well Extractor has no separate power connection. The test measures distance to the highest-detail mesh and exercises power and port transforms at 0, 45, 90, 180 and 270 degrees.

The guide test attaches transient scene components to the same parent as each fitted socket. It applies a sample arrow offset and compares world transforms at all five rotations for 53 transport and 19 power connections. On the Constructor the active input and output must stay at local coordinates (-700, -400, 100) and (700, -200, 100) cm. Applying their poses twice would put the markers at (0, 0, 200) and (1400, -400, 200). Spare openings get no guides.

The game supplies AbstractInstance. The plugin declares it as a base dependency alongside the existing mod requirements for SML and Factory Parts. The construction hook fits the actor before native BeginPlay collects geometry. The audit checks each class's instance data remains intact, and simulates revealing a retired mesh on a transient component. The SDK has stubbed native drawing functions and the editor does not run the shipping hooks. In an authorized game test, record placement from the last preview frame through the final reveal, including a blueprint with an unrelated vanilla building and a joining client. Check for a single Industry silhouette, working construction effects and no stock flash. Confirm the unrelated building still builds normally.

The native hologram, construction effect and wire rendering still need visual checks. Before visual sign-off in a running game, check each mapped building from both ends and both sides. Verify the placement silhouette and arrows through valid, warning and blocked states, rotation, nudging and snapping. Compare the final shell with the preview. Inspect the former stock openings at close range, then leave and return to test pooled effects. Connect belts and pipes and check the port lights. On each powered machine check a new cable, a previously wired save and a joining client. Confirm the line reaches the terminal without changing the circuit or the other endpoint. Check that existing saves with incompatible connected ports keep the original building.

## Reproducing the handoff

The tools require a single existing isolated project under .qa/Author with matching SML and FactoryParts already present. They cannot provision an SDK or install a game. Stage-check validates the project without writing by default. Explicit -Content or -Build synchronizes Industry inputs only. Authoring and compilation share that project, so run them sequentially. Never use a live installation. Keep offscreen editor jobs muted. An existing cook or archive is retained and blocks a duplicate.

For a separately authorized handoff, sync final content, build both clean targets, record them with package-local.py record, run the editor audit with both -InspectGeometry and -InspectDistance, then use cook and pack. The current preflight requires at least 1,015 passing assertions, the 80-assembly distance check, all 72 active guide checks and both geometry and alignment results for every native role. The editor report must match the current DLL and content. The full historical art review also requires the original comparison data. The hold-point tool calls verify-handoff before recording editor and package evidence. Missing evidence fails the check.

Still required in a playable environment are standalone placement and progression, independent providers, campaign integration, occupied and streamed ore switches, save and reload, workshop teardown, Boiler interaction, real walkway snaps, X swatches, full-cycle art comparisons and frame-time profiling. No offline count establishes gameplay or visual acceptance.
