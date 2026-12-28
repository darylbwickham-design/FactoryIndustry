# Factory Industry walkway extensions

This record predates the [connected catwalks](CONNECTED-CATWALKS.md). The latest access routes supersede the separate-platform counts below.

This file records the first return study. The [frame revision](FRAME-REVIEW.md) supersedes the front-deck geometry and integrates the support points. Use the [combined review](../.qa/frame/index.html) for the current assemblies.

The visual review is in [.qa/walk/index.html](../.qa/walk/index.html) in the local workspace. Select a machine to compare the pre-extension and reloaded assemblies. Use Overhead to show snap directions. Grey is the original connection and cyan marks each new one. Drag to orbit or use shift and drag to pan. The two views share the camera and animation clock.

## Where the decks go

The 80 grid assemblies include 75 with a pre-existing front landing. All 75 original points and ladders remain. There are 73 additional load-bearing meshes with 198 additional walkway attachments. A 4 m receiver has a 2.1 m opening on the machine side. Treat the new routes as separate access from the original front galleries. The new steel stays in the existing stepped clearance and uses the existing paint palette. No port or grid coordinate changed.

| Location | Access |
| --- | --- |
| HighMast, Settler, Fractionator, Filler and Accelerator | A through route passes inboard of the rear electrical connection and opens on both sides. |
| Shaker, Cylindermill, MineHead, Ropeway, Coke Oven Battery and Process Reactor | Shorter service bays fit the strip left by the body or manifolds. |
| 62 further machines | Side and end returns use straight or curved cutouts, following the clearance available above the port approaches. |
| Forging Hammer and Tunnel Kiln | Kept the original landing. A return would put the handrail above the stepped clearance or the tread in the pipe bank. |
| Breaker, Hearth, Rollstand, Toolbench and RidgeRotor | Kept their existing arrangements. These five had no prior front dock. |

51 of the extensions have dedicated climbing access from below, with 53 additional ladders. 22 need an attached external walkway or another independent access from the player's factory. 21 decks are at 4 m, 51 at 3 m and the Castingwheel landing at 2 m. The chosen elevations leave the handrails inside the existing placement boxes. They can require a height transition in a player's 4 m network.

## Verification

The isolated Factory Industry editor module compiled and the asset commandlet saved the new packages with four LODs. A fresh editor load passed 791 assertions. The editor dump retained the 369 belt and pipe poses, 1,129 motion meshes and 53 stock port templates. The catwalk tests compare the actual dock and ladder component transforms, attachment type, usage, owner, pawn collision and loaded geometry to the source. The cloned stock presentations use the same attachment templates and load-bearing meshes.

The independent geometric check samples occupied cells at 10 cm spacing, including moving envelopes sampled at 97 phases. It tests every new sill and floods the walkable surface from each landing using a 40 cm radius and at least 230 cm of overhead space. This is an offline approximation. The editor SDK returns an empty structure from CreateAttachmentPoint. The tests inspect the configured templates. They cannot certify runtime attachment registration.

No game was launched. The live checks still needed are placing, rotating, linking and dismantling actual walkway pieces, using the ladders and dismounting between their handles, passing cargo and power cables, testing standing and jumping near rails and checking the result on save reload and on a remote client. Confirm that handrails, sill and socket orientation work in both Industry and stock presentations. Test 2 m and 3 m returns against sloped or stepped external connections. Also check existing saves for player-built walkways already inside these spaces. Profile the extra component and collision per building in a dense factory.

## Regeneration in the private workspace

1. Keep the pre-extension viewer in `.qa/early/preview` and the original editor inspection dump. The mask reader excludes AccessExtension when loading a newer dump. Run `node Tools/catwalk-space.cjs`, then `node Tools/catwalks.cjs`. The sources are `Tools/route-catwalks.cjs` and `Tools/catwalks.cjs`. The latter writes the raw panels, route data and `IndustryCatwalks.inl`.
2. Run `Tools/author_walk.py` only with the isolated .qa/Author Python commandlet. Preserve and reuse the local hash cache. The destination is restricted to new SM_FI_Walk_ assets. The script uses an existing Industry mesh as a settings template and replaces the geometry, palette assignment and collision setting.
3. Sync the Industry sources and generated include to the private SDK, compile only the editor module and run `Tools/run-audit.ps1` in the isolated stage. Keep all commandlets hidden, unattended, NullRHI and muted. Use `node Tools/check-editor-results.cjs` and `node Tools/check-walk.cjs` to verify. After review, `node Tools/check-walk.cjs --accept` copies only the verified walkway packages and records their hashes in `Developer/walk-assets.json`. Recheck without the flag.
4. Rebuild the local proof with `node Tools/inspect.cjs --walk --loaded`, `node Tools/build-viewer.cjs --walk`, `node Tools/compare-process.cjs --walk` and `node Tools/walk-review.cjs`. The paired layouts at `preview/compare.html#directions` and `preview/compare.html#walk` show the orientation and the close views. The remaining groups are access0 through access72 in steps of four.

