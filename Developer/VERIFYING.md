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

## Reproducing the handoff

The tools require a single existing isolated project under .qa/Author with matching SML and FactoryParts already present. They cannot provision an SDK or install a game. Stage-check validates the project without writing by default. Explicit -Content or -Build synchronizes Industry inputs only. Authoring and compilation share that project, so run them sequentially. Never use a live installation. Keep offscreen editor jobs muted. An existing cook or archive is retained and blocks a duplicate.

For a separately authorized handoff, sync final content, build both clean targets, record them with package-local.py record, run the editor audit with both -InspectGeometry and -InspectDistance, then use cook and pack. The current preflight requires 875 or more passing assertions and an explicit 80-assembly distance check. The editor report must match the current DLL and content. The full historical art review also requires the original comparison data. The hold-point tool calls verify-handoff before recording editor and package evidence. Missing evidence fails the check.

Still required in a playable environment are standalone placement and progression, independent providers, campaign integration, occupied and streamed ore switches, save and reload, workshop teardown, Boiler interaction, real walkway snaps, X swatches, full-cycle art comparisons and frame-time profiling. No offline count establishes gameplay or visual acceptance.
