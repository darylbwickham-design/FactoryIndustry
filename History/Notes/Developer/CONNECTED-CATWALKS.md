# Connected catwalks

Use the [80-machine gallery](../.qa/links/index.html) to inspect these models. The left view is the previous Industry assembly with two separate decks. The right view loads the connected revision. Both cameras follow the same controls. The green trace is one route found by the offline clearance test. Turn it off to see a handrail or stair in profile. The overlay is visible through other geometry.

[Industrial Mixer](../.qa/links/preview/index.html?plan&route&compare#Mixer) · [Glass Furnace](../.qa/links/preview/index.html?plan&route&compare#DPGlassFurnace) · [Mine Head](../.qa/links/preview/index.html?plan&route&compare#MineHead) · [Clinker Cooler](../.qa/links/preview/index.html?plan&route&compare#DPClinkerCooler)

## Access decisions

Of 80 grid assemblies, 73 had a pair of galleries. 62 now link the front and secondary landings within the existing machine clearance. The 238 walkway points on these 62 machines comprise 62 original docks and 176 extension sockets. The other 11 pairs retain separate access. Five machines have no original gallery and two have only a front landing.

The 273 walkway attachment transforms remain fixed. Sixteen secondary ladders move along their own edge to give the new stairs a clear dismount. The front ladder positions and all 369 factory connections remain fixed. The bridge and steps are part of the existing static access mesh. The body mesh opens the rail where the route enters. No new component, tick, material slot or provider setting is needed.

| Layout | Design and limits |
| --- | --- |
| Industrial Mixer | A clipped turn descends from the 4 m apron onto a 3.8 m walk above the outlets, then steps down to the 3 m rear gallery. A low yellow curb fits below the existing upper clearance. The secondary ladder moves away from the stair foot. |
| Fractionating Column | An outlet-side return serves the rear gallery and passes the two vessels. The rear power connection and the original rear crossing stay clear. |
| Clinker Cooler | A 4.6 m bridge clears the feed. Its stair lands beside the ladder. The route leaves the fan intakes open. |
| Glass Furnace | The first belt prevents a straight route. An opening on the inner elbow lets a player cross behind the belt and reach the long gallery. |
| Mine Head | Two turns reach the short rear platform between the mast and the drive. |
| Other joined machines | The [per-machine record](catwalk-routes.json) identifies the connection side, changes in height, limited edges and relocated secondary ladders. Fourteen routes recess the tread to fit a curb. Some sections use flush edge bands where the upper clearance cannot contain a rail. These remain open edges. |

### Separate access retained

These are design decisions for the current footprint. They do not rule out a different layout with changes to the process equipment. In particular, the working area of a moving bridge can look empty in a still image.

| Machine | Obstruction observed | Secondary access |
| --- | --- | --- |
| Ore Separator | Vibrating screen and bearings | Ladder and snap |
| Rotary Kiln | Drum drive and end frame | Ladder and snaps |
| Assembly Gantry | Supports and carriage path | Ladder and snaps |
| Precision Assembler | Enclosed tool bay at the outer frame | Ladder and snaps |
| Ropeway Terminal | Side sheave and tower bracing | Ladder and snap |
| Timber Splitter | Narrow gap at the saw feed guard | Ladder and snaps |
| Assembly Line | Working area under the travelling bridge | External walkway |
| Clarifier | Piping at the second connection | External walkway |
| Coke Oven Battery | Oven end frame and discharge equipment | External walkway |
| Gas Scrubber | Branch near the inlet | External walkway |
| Recovery Boiler | Side header at the pipe bank | External walkway |

The Forging Hammer and Tunnel Kiln retain a single front deck. Ore Crusher, Smelting Furnace, Rolling Mill, Machining Center and Wind Turbine Mk.1 had no deck pair. Compact field equipment is outside this 80-machine grid register.

## Offline verification

The hidden editor reloaded the saved packages. All 791 editor assertions passed. The commandlet logged 72 warnings from SDK assets and reflected names and no errors. The oriented triangle checks matched the generated surfaces across 75 bodies and 73 catwalk meshes. On the reloaded assemblies the offline route test reached all 238 dock approaches and 109 ladder approaches on the 62 joined layouts. It checked for obstruction at the deck, through the stair runs and above the landings. Of these layouts, 30 use flush yellow markings on at least one edge segment where the placement limit prevents a raised guard. This includes short transitions and longer edge runs. The green trace shows one of the possible paths.

[Measured routes](../.qa/links/checked.json) · [Geometry report](../.qa/links/verified.json) · [Editor assertions](../.qa/Author/Saved/IndustryAudit.txt)

[Industrial Mixer](../.qa/links/Mixer.png) · [Three crossings](../.qa/links/Crossings.png) · [Overhead comparisons](../.qa/links/Overheads.png) · [Rear steps](../.qa/links/Details.png) · [Separate access](../.qa/links/Separate.png)

## Reproduction in the isolated Industry workspace

Keep the two-gallery reference, the previous process layers and the generated source files. All commands below run from Factory Industry. No game launch, live installation or publication is involved.

1. The input to [link-space.cjs](../Tools/link-space.cjs) is the previous two-deck editor readback in `.qa/links/before`. Use `node Tools/link-space.cjs --freeze` once when starting from that earlier gallery in a fresh workspace. The copy refuses to overwrite an existing reference. Use `node Tools/link-space.cjs` to regenerate the height maps from an existing reference. For isolated reconstruction the legacy front and extension generators accept `--separate`. Keep those historical results out of the active asset directories.
2. Use [link-plan.cjs](../Tools/link-plan.cjs) to set the side, turn, span and landing. [decks.cjs](../Tools/decks.cjs) opens the front gallery. [catwalks.cjs](../Tools/catwalks.cjs) clips the other rail, preserves dock coordinates and emits the ladder register. [link-steel.cjs](../Tools/link-steel.cjs) generates grating, risers, stringers, edge finishes and supports. Run `node Tools/catwalks.cjs`, then `node Tools/frame.cjs`, `node Tools/check-frame.cjs --draft`, `node Tools/check-walk.cjs --draft` and `node Tools/link-proof.cjs --draft`. If the ladder register changes, compile the private editor module with the isolated SDK as described in [Reproducing](REPRODUCING.md).
3. Start only the hidden, muted editor commandlet against `.qa/Author` with `-run=pythonscript`, [author_links.py](../Tools/author_links.py), NullRHI, NoSound, NoAudio, NoSplash, NoLoadingScreen, NoCrashDialog and Unattended. The two authoring scripts verify the staged packages before changing them. Run [run-audit.ps1](../Tools/run-audit.ps1) for a fresh hidden editor readback.
4. Run `node Tools/verify-process-geometry.cjs --frame`, `node Tools/accept-process.cjs --frame --loaded`, `node Tools/check-frame.cjs` and `node Tools/check-walk.cjs`. The last command verifies all oriented walkway triangles and runs [check-link.cjs](../Tools/check-link.cjs) on the combined surfaces. The 5 cm grid uses an 80 cm diameter, 230 cm headroom and a 20 cm maximum step. The route must reach each dock and ladder approach from the original dock. The headroom mask includes the fixed auxiliary equipment, fittings and moving bounds sampled over 97 phases. The movement model is an offline approximation.
5. Rebuild the visual evidence with `node Tools/inspect.cjs --loaded --frame --links`, `node Tools/build-viewer.cjs --frame --links`, `node Tools/frame-sheets.cjs --links`, `node Tools/check-sweeps.cjs --frame --links` and `node Tools/link-review.cjs`. The comparison sheets take the fragments mixer, decks, elbows, split and routes-1 through routes-10. Run `node Tools/link-proof.cjs --staged` to verify the assembled models, surface mapping, package hashes and component positions. Review the actual meshes and the front and rear approaches before transferring them.
6. After the isolated checks, `node Tools/accept-process.cjs --frame --accept` and `node Tools/check-walk.cjs --accept` back up previous packages and copy the verified changes. Run `node Tools/check-editor-results.cjs`, `node Tools/frame-proof.cjs --links` and `node Tools/link-proof.cjs` against the final files.

Live climbing, pawn collision at step edges, held-item and cable clearance, snapping a player-built walkway, existing saves, multiplayer and performance still require gameplay testing. A computed route does not test player input or game physics.
