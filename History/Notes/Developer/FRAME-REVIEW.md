# Service access and machine frames

This is the two-deck reference. See [connected catwalks](CONNECTED-CATWALKS.md) for the current layouts and final access checks.

This revision supersedes the first [separate return study](CATWALK-REVIEW.md). The 80 production assemblies include 75 front galleries. Their original deck geometry was baked into the body. Adding a return did nothing to correct the distortion on that existing surface. The new body pass removes that geometry and rebuilds it on the same front dock and ladder axes. The five compact or previously undecked machines retain their previous arrangement.

## Inspection

[Overhead snap locations](../.qa/frame/Snap-map.png) · [Grating close-ups](../.qa/frame/Before-after.png) · [Whole machines](../.qa/frame/Whole-machines.png) · [Rail Service Depot](../.qa/frame/Rail-depot.png)

The gallery's **External walkway access** filter isolates the 22 new landings that need a connection from the player's factory. The other 51 extensions have 53 additional ladders. These are separate routes from the front decks. The old and new connections total 273 across the 80 production models.

Use the [local gallery](../.qa/frame/index.html) for paired Industry views. Open a building and use Front, Rear, Left, Right and Overhead. The camera, clock and selected recipe are shared. Play runs a complete normalized cycle. Shift-drag pans. The original receiver is grey. New ones are cyan. The separate steel remains a collidable component and its machine-side bearing plates and braces are part of the body. This allows the game to retain the same attachment and mounting scheme on the independent and provider presentations.

The measured vanilla clearance overlay is available for direct stock counterparts. It uses the native buildable templates in IndustryNativeVolumes.txt in centimetres at the same origin. These boxes describe placement space. The local SDK supplied 24-vertex placeholder boxes for all 34 static factory reference meshes queried by [frame-references.py](../Tools/frame-references.py). Neither side of the paired artwork is an actual vanilla mesh. A same-scale, powered vanilla visual comparison remains outstanding.

### Design checks

- The Industrial Mixer needs clearance around the drive, top entry and vessel closure. Check the gland, service-side pipe approaches and return ladder in plan and side views. The drive arrangement is informed by [EKATO's industrial agitators](https://www.ekato.com/products/agitators/industrial-agitators-em/).
- The Fractionating Column has an existing curved vessel gallery. Keep maintenance access distinct from the connection to the auxiliary column and the route to the power terminal. Compare process placement to [Sulzer's tray and column internals](https://www.sulzer.com/-/media/files/products/separation-technology/distillation-and-absorption/brochures/leading_tray_technology.pdf).
- For the Clinker Cooler, inspect grate travel, the air path below the bed, fan intake space, the feed end and the return support together. Compare the cooling path to the [FLSmidth cross-bar cooler](https://www.flsmidth-cement.com/files/e91f1d2da97f3102b43ce2f61a095103b46a5d94.pdf/Cross-Bar-Cooler.pdf).
- On the Rolling Mill, compare the pinch and exit areas at each recipe setting to a [hot strip rolling line](https://www.primetals.com/en/portfolio/solutions/hot-rolling/hot-strip-mill/). The rolling equipment, compact field machines, electrical indicators and job tracks were not changed by the frame work.
- The Rail Service Depot had a physical return idler at the dismount. The paired bearings, end cover and guide were moved together along the same bed by five 31 cm pitches. The actual conveyor and ladder transforms are unchanged.
- The Forging Hammer and Tunnel Kiln receive the front rebuild only. The return solver found no safe second landing with the present clearance above their port banks.

## Geometry and validation

The source layer reuses the current bodies in .qa/early and .qa/foundry. The Wind Turbine Mk.2 uses the retained original editor buffer. [frame-source.cjs](../Tools/frame-source.cjs) reconstructs the previous deck triangles and verifies their removal. [decks.cjs](../Tools/decks.cjs) keeps the original recipe available for that operation. [deck-panel.cjs](../Tools/deck-panel.cjs) cuts the replacement grating from planar stock at constant pitch. Each cell is clipped to the deck boundary with the same material scale through the bend.

[frame-steel.cjs](../Tools/frame-steel.cjs) measures bearing patches against the stripped body. The longitudinal stringers and transverse ties sit under the tread. Plates carry their own fasteners. Where no suitable front mounting face exists, the design retains a braced vertical support. The return legs and approach clearances are measured separately. The new static components do not tick. Source LOD counts, collision profile and shared palette assignment must survive the editor round trip. Shared rendering and actor behavior follow the [SML modeling workflow](https://docs.ficsit.app/satisfactory-modding/latest/Development/Modeling/setup.html), [materials guide](https://docs.ficsit.app/satisfactory-modding/latest/Development/Modeling/MainMaterials.html) and [hologram lifecycle](https://docs.ficsit.app/satisfactory-modding/latest/Development/Satisfactory/BuildableHolograms.html). Check the installed SDK before applying version-dependent guidance from the [3.12 update page](https://docs.ficsit.app/satisfactory-modding/latest/Development/UpdatingFromSml311.html).

Run the following from the module in the private workspace, retaining the pre-extension viewer, previous source layers and editor readback. First regenerate and check the returns as documented in [the catwalk record](CATWALK-REVIEW.md). Preserve the original packages and the private hash caches.

1. Run `node Tools/frame.cjs` and `node Tools/check-frame.cjs --draft`. Use `--trial` for an isolated single-machine revision before promoting its raw input.
2. Import via the hidden, muted .qa/Author commandlet using `Tools/author_frame.py`. Reload the private editor audit using `Tools/run-audit.ps1`. No live installation is required.
3. Run `node Tools/verify-process-geometry.cjs --frame`, `node Tools/accept-process.cjs --frame --loaded`, `node Tools/check-frame.cjs` and `node Tools/check-walk.cjs`. The first compares all oriented triangle positions. The floor test compares projected grating scale and checks a 40 cm radius route between the front dock and ladder. The return test checks each added receiver and dismount. Both use a 10 cm grid. Three crowded front approaches use the more precise 97-phase moving triangle sweep in frame-sweep.cjs.
4. Use `node Tools/inspect.cjs --frame --loaded` followed by `node Tools/build-viewer.cjs --frame`, `node Tools/frame-sheets.cjs` and `node Tools/walk-review.cjs --frame`. Run `node Tools/check-sweeps.cjs --frame` and `node Tools/frame-proof.cjs`. The review must use the same loaded mesh buffers. The sheet renderer accepts a machine ID, cycle- followed by the ID, decks, angles or steel as a fragment in preview/compare.html.
5. After review, run `node Tools/accept-process.cjs --frame --accept` and `node Tools/check-editor-results.cjs`. The transfer checks the known previous package hashes, backs them up under the private frame folder and changes only the listed Industry bodies. The frame manifest takes precedence over the earlier process manifest.

### Reload results

The fresh editor audit passed 791 assertions. All 369 belt and pipe poses matched. The audit also checked 1,129 motion meshes and 53 stock port templates. The [75 rebuilt bodies](frame-assets.json) and [73 extensions](walk-assets.json) matched the staged package hashes after transfer. All retained four detail levels and the shared MI_EarlyPaint material.

The [front floor check](../.qa/frame/floor.json) found a clear path on each of the 75 front galleries and no collapsed or distorted projections among 16,325 grating triangles. The separate return test passed all 73 extensions. The [viewer check](../.qa/frame/proof.json) covers the revised bodies and eight additional stock presentations. On the production models the new framing has 268 front bearing locations and 174 return mounts.

The checks do not exercise a running game. Actual walkway snapping, traversal, character clearance, docking against other buildings, placement previews, recipes in a powered line, stock-vs-Industry art comparison, multiplayer, color persistence, existing saves and dense-factory performance remain live checks. No game should be launched for the current request.

