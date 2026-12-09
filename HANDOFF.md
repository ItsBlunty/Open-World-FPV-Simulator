# Handoff: where the work stands

The current state only. Rewrite it in place: don't add to it. Detail from finished work goes in the topic note under
`docs/notes/` (see the list at the end); this file keeps one line per item and a link to its note.

## State (2026-11-17)

- **Live build:** https://itsblunty.github.io/Open-World-FPV-Simulator/ (CI publishes every push to `main`; if a run sits queued for good, as on 2026-10-19, a new push starts a fresh one).
- **Milestones:** M0 done, M1 flown, M2 review done (`docs/physics-review.md`) and its first fix built (rotor inflow,
  sim-core/0.6.0). M3 started (owner): 56 golden props to collect, built. Freestyle grading researched and answered (owner). Saved flights built (replay check passes in Chrome and Node);
  replay viewer built (Saved flights > Watch); a downloaded flight opens again with Saved flights > Open a flight file. [saved-flights] Grader v1 built: flips, rolls, power loops, split-S, dives, marked out
  of 10 with reasons, listed in the replay viewer; the owner is happy with it for now (2026-10-24).
  Low spec mode built (Settings > Graphics, or `?lowspec`): classic WebGL renderer, same physics. [low-spec §0v]
  Low spec fisheye (owner; on main 2026-10-24): the lens from one wide view; free on a weak GPU, ~1/3 of the fps with
  none; Settings > Camera shows an amber "lower quality on purpose" warning box and "LOW SPEC ·" on each lens. [low-spec]
  Report screen built (menu > Report or suggest): opens a GitHub issue with the game's state. [feedback §0w]
  Extra and super low spec built (Settings > Graphics, `?lowspec=extra|super`): no traffic, half / quarter resolution,
  300 / 200 m view; super holds 60 fps with no GPU on 2 cores. [low-spec]
  Chase camera see-through circle built: a wall between the camera and the quad shows it through a soft circle. [camera §0x]
  Railway built (map v9): a 3.6 km loop round the whole map, over the city on a viaduct with a city station, a tunnel,
  the fields station and goods yard; two solid steam trains half a lap apart, open coaches with side doors, people
  inside and room under them; billowing smoke; a footbridge and stair from the city station down to a new garden,
  walkers who board and get off there; one Settings switch; graphics settings grouped. [railway §0y, §0z, §1a]
  Wall bounces and blade strikes built (sim-core/0.7.0): side, prop and top hits bounce as measured (0.53, falling
  with speed), a prop edge-on to a surface stalls; free flight unchanged. [contacts §1b, physics-review F6]
  Forest and yard built (map v10): a forest with thickets, open woods, a track and a clearing where the hay bales were;
  trees with limbs and gaps to fly through; tree lines and the border broken up; the yard's containers stacked loosely,
  some opened; the grain plant, trailers, racking, sheds; 7 new golden props (63). [map §1c]
  Shadow distance built: 110 m, 250 m or 500 m, applies live. [browsers-input-performance §1d] Graphics settings laid out
  as games do: a quality preset (High, Medium, Low, Very low, Super low; Custom), then Renderer, Resolution, Shadows; long tick box labels wrap beside the box. [camera §1e]
  Title card (Start flying, Settings, Collection, Flight replay, the radio), Esc pause popup, Settings in tabs. [camera §1f]
  Map joined up (map v11): city edge a kerb and sidewalk (no road stubs), a road to the bando and the yard over a level
  crossing, the fields station's forecourt and lane, park paths carried on (foot crossings over the railway, a farm track
  to the forest), power line wired on square crossarms from a substation to a riser pole. [map §1g]
  Time trials built (map v12): three courses (park, bando, grain plant) of gates through windows and gaps, a checkered
  arch, pad and flag each; rest 3 s on the pad, accept with the sticks, 3-2-1-GO with false starts, times saved and
  listed in Esc > Time trials. [time-trials §1h] Clearer gates (thick pulsing frame, tinted pane, a floating arrow seen
  through walls that keeps its size on screen, distance on the HUD) and a 3D "TIME TRIAL" arrow over each pad. [§1i]
  Pads 4.6 m (map v13); the arrow under the arch over the pad and LAND HERE TO START until the course has a time. [§1j]
  Start at on the title card, Pause > Back to main menu, Settings > Help and about > Default settings / Clear all data. [camera §1k]
  Sound built (first pass): motors from each rotor's speed, calibrated against a real 5" recording; hits, prop strikes,
  steam trains, city and park ambience, race beeps, prop chime; Settings > Sound, M mutes; CC0 sources. [sound §1l]
  Sound fixes: strikes start at the hit, low latency buffer (19 vs 66 ms, falls back if it crackles), harmonics
  re-measured (less tinny), own phase per rotor (no flanger echo), rush quieter and chopped (no static), Ambience slider at 50 %. [sound §1m]
  Latency: Chrome on Windows offers only the device's minimum buffer or its default (Chromium source); the owner's
  Voicemeeter crackles at the minimum, other outputs lack it. [sound §1n]
  Crackle fixed: §1n's one-frame ramps stepped (the audio thread is often past currentTime); back to Chrome's documented
  way, setTargetAtTime, at 10 ms (was 20 ms): no steps measured. [sound §1s]
  Battery simulation switch (off by default: the pack never drains), a full pack on every pad, THROTTLE DOWN before 3-2-1. [time-trials §1o]
  People keep apart (traffic v8): a kerb spot each when waiting, followers keep 0.75 m back; touching 96 % less. [traffic §1p]
  Flickering faces fixed (map v14: stacked containers, trusses, beams, decks); a test finds coplanar faces. [map §1q]
  Shadow ring fixed: the shadow bias was 24 cm (a lit strip at every object's foot), now 1.2 cm. [browsers-input-performance §1r]
  Vehicle variety (traffic v9): toy cars, saloons, SUVs, vans, pickups with loads, semis (53 ft vans shut or open with
  pallets, pups, flatbeds), all solid to their boxes; 24 street vendors' carts: sidewalks, tree plazas, the station
  garden, the park (map v16; a cart inside a building fixed). [traffic §1t]
  Duga radar built (map v17): both curtains at real size (541 x 150 m, 276 x 100 m) north of the city; spawn "Duga radar". [map §1u]
  Duga remade (map v18-19, owner): separate wide towers, end masts, staggered dipole rows every 6.25 m on ochre feed
  pipes bent as in the owner's photos, no wires across (no open model found); 159 k triangles, no measurable frame cost. [map §1w, §1x]
  Duga dipoles halved (map v20, owner's photo): one per bay on each row, in front of each tower then mid-bay, 0.7 bay long; 108 k triangles. [map §2a]
  CI fixed: an armed quad's contact asks scanned every mover each time; now once a tick (4x faster, hashes unchanged). [traffic §1v]
  Quad trapped inside a car fixed (traffic v10): a vehicle's boxes are one solid, a quad inside is pushed out the shortest way out of the whole car. [traffic §1z]
  Respawns avoid cars (owner): a rewind skips spots a car, person or train is on now; R with one on the spawn goes above it. [traffic §1z]
  Arming angle setting (owner): Settings > World > Physics, 0-180 deg, default 180 (any tilt arms; Betaflight's is 25). [contacts §2b]
  Course creator built (owner): courses are `owfpv-course/1` JSON (the 3 built-in ones in `packages/maps/courses/`, map
  unchanged); make, change, fly, save as file, open, propose for the game (GitHub new-file link) from the title card, pause
  menu or Time Trials; free-camera editor with a flown line; race gates solid only during their race (sim-core log
  format /4 solid layers). [time-trials §2c]
  Airport built (map v21, air v1, owner): east of the railway, runway 09/27 (1.4 km, landings over the park), taxiway,
  three hangars, a tower with open cab windows and controllers, terminal; ten planes (Cub to ATR 72) land, are pushed into
  their hangar by a tug, pulled out and take off again; the EC135 air ambulance flies to "City General Hospital"'s roof pad
  where medics wheel a stretcher in; all solid; Settings > World > Airport traffic. [airport §2d]
  City tours (owner, air v2): the Cub, 172 and SR22 never leave: after take-off each flies laps of its own racetrack over
  the city (110 / 130 / 150 m, 65 / 90 / 110 kn, 30 deg turns) until it lands again. [airport §2h]
  Aircraft sounds (owner): synthesised props, exhaust, turbine whine, the jet's roar, the EC135's rotor and Fenestron,
  the tugs' diesels, from real prop speeds and blade counts; four voices for the loudest, Doppler, distance; Settings >
  Sound > Trains and airport. [sound §2e]
  Crane at work (owner, map v23, crane v1): the jib turns, the trolley and hook carry five crates between the ground and
  the frame's top deck at the Liebherr's speeds; an operator in a glazed cab; all solid and moving. [map §2n]
  Airport props and lights (owner, air v3, map v22): turning props and rotors are solid discs, stopped ones solid blades;
  runway, end, threshold and taxiway lights, a PAPI that reads your glide path, the tower's beacon. [airport §2l, §2m]
  Replay radio controls finished (owner): the controls written out, the wind speed shown; tried with a stand-in radio. [replay-viewer]
  No GPU (owner): a browser drawing in software drops to Super low by itself with a warning box saying why (acceleration
  off and no GPU driver look the same to a page); a GPU again puts the old level back. [low-spec §2k]
  View distance (owner, map v24): Settings > Graphics, Medium 1.6 km, High 3 km, Ultra 6 km; grass out to 10 km. Clouds
  (owner: "lower stylized clouds ... fly through"): heaps of soft puffs 180-280 m up round the map, the view whiting out
  inside one, drifting with the wind, casting soft shadows across the map; airport lights hazed by the fog; Settings >
  Graphics > Clouds, on by default; +0.1-0.65 ms. Shadow block from high up fixed
  (the shadow range now centred on the ground under the camera). [browsers-input-performance §2o]
  Ultra preset (owner): shadows to 1000 m on a 16384² map (~1 GB) where the GPU allows; shadow depth range fixed (a
  dark wedge on the ground from high up). [browsers-input-performance §2j]
  Semis pull away slower (traffic v11, owner): 0.095 g for 3 s then 0.047 g, as measured trucks; they keep off the
  6 m right turns where they can (their trailer's tail swung into oncoming traffic). [traffic §2i]
  Motor idle (owner): zero-throttle rolls do rev the motors (mixer right); the sound's flat idle floor hid it, now a
  rising whirr; Betaflight's dynamic idle built (sim-core `dynIdle`, off by default, game picks 3400 rpm), Settings >
  World and physics > Motor idle. [physics §2f]
- **Tests:** `pnpm test`: 75 files, 668 tests pass (2026-11-17) in 36 s (was 114 s; trimmed 2026-10-20; `FlightSession` `startTick` lets tests skip waiting for trains). [traffic §1y] `pnpm typecheck` clean (run it without `-s`: pnpm's silent flag hides tsc errors).
- **Pinned hashes** (re-pin them on purpose when a change is meant to alter them):
  - flight self-test `1eb33767…`; classic physics `c1c4280b…` (`apps/fly/src/selftest.ts`, both new in 0.7.0)
  - traffic self-test `d157f30a…` (traffic v11: semis' acceleration and turns; the trains v3)
  - map v24 `9afdca43…` (545 800 triangles, `packages/maps/test/first-map.test.ts`)
- **Versions:** `SIM_CORE_VERSION` sim-core/0.7.0 (log format /4 written), `MAP_VERSION` 24, `CRANE_VERSION` 1, `TRAFFIC_VERSION` 11, `TRAIN_VERSION` 3, `AIR_VERSION` 3, `GRADE_VERSION` 1.
- **Browsers:** Chrome / Edge first. Firefox reviewed 2026-10-25 [§2p]: WebGL without `EXT_clip_control` uses log depth
  [§2q]; Lens drawing: Exact by default in every browser, Fast if picked (owner) [§2r, §2u]; fewer draws for all: level merged (26 -> 3 draws a
  pass, shadow casters 20 -> 1), clouds drift in the shader, lens views 32-bit depth (far paths no longer vanish) [§2s].
  Firefox CPU a frame: fast lens 3.5 ms, exact 5.7 ms (was 4.5 / 7.8). Picture frozen with sound on in Firefox fixed (no
  AudioListener parameters there; a page error no longer stops the engine's frame) [§2t]. `?selftest` matches. [browsers-input-performance §2p-§2u]
  The engine runs on the page; `?render=worker` is opt-in. Low spec mode needs WebGL 2 only (works with GPU off, on WARP).
  The exact lens in one pass (contributor, PR #3, merged by the owner 2026-12-09): three r187, and on
  WebGPU the lens's faces drawn into one target by one ArrayCamera; the same picture. Firefox CPU a frame 5.8 -> 2.9 ms
  (no lens 2.4), Chrome 3.8 -> 1.6, on the contributor's PC; `?facepasses` draws it as before. Traffic the camera cannot see is
  left out (not placed, sent or drawn; `?alltraffic` to compare): Firefox 2.6 -> 1.3 ms in the scripted flight. A frame graph on F2
  (or Settings > Graphics): frame rate, average, 1 % and 0.1 % lows, frame time, a bar per frame. [browsers-input-performance §2y]
  Flown by the contributor in Firefox (gamepad path): "performance is good, it feels very reactive". A performance log: a row a
  second while flying, kept per visit, Settings > Graphics > Performance log > Download (CSV). [§2z]
- **Accepted by the owner:** contacts, turtle mode, traffic, the free-fly camera, map v4, fisheye lenses, the menu,
  the replay viewer; on 2026-10-24: the city pass, golden props (count and 1 m reach),
  grader v1, low spec modes, chase see-through, railway, flight files, forest and yard, graphics layout, title card and
  defaults, map joined up, time trials, course creator, sound (no device picker, the American chime stays), battery
  (sag without drain, as now), shadows, people, vehicles, Duga (facing the city), respawns, airport, aircraft sounds,
  city tours. The owner will ask for more on time trials, the creator and traffic; no new roads for now.

## Parked (owner, 2026-10-24)

- **Throttle-chop physics:** "The physics dont solve the instability in throttle chops that I wanted": it stays on branch
  `main-bng8wu` (sim-core/0.8.0, flyable at /next/), not merged, not worked on. HANDOFF there has its state. [physics §2g]

## Next up

- Nothing from the owner's list of 2026-10-24 left: all six built. Ask the owner what's next.
  Owner's quad measured from its blackbox log and built as a preset (2026-11-08): Settings > World and physics > Quad > Red one; squashed X, measured lag, thrust, inertia, yaw, sag, the owner's rates and PIDs. [physics §2v]
  Red one's drag from tracked flights (2026-12-07): body and rotor drag x 0.44 (median of 7 fitted shots); faster, longer coasting. [physics §2w]
  Red one's collider and camera from its CAD model (Krhomv's PR #4, merged 2026-12-09): 12 capsules + crossed prop capsules (192 spheres, gated) instead of the Nazgul's duct spheres; FPV camera at the O4 Pro lens with a matching near plane. Its cost fixed before merging (2.1 ms a tick at rest -> 0.02 ms asleep, 0.1 ms scraping): mesh leaf cache, nearSegment through the traffic worlds, resting (capsule colliders only). [physics §2x]

## Waiting for the owner

0c. **The lens in one pass (contributor, PR #3, merged 2026-12-09):** fly Firefox and Chrome with a lens on Pages: frame rate, stutters,
   anything drawn wrong (the seams between the lens's faces left and right of centre, clouds, glass, shadows)? `?facepasses` is the
   old way, to compare. Traffic: turn fast in the city: does a car, a person or a shadow pop in at the picture's edge? `?alltraffic`
   draws it all. Then Settings > Graphics > Performance log > Download and attach the CSV. [browsers-input-performance §2y, §2z]
0. **Red one:** Settings > World and physics > Quad > Red one, fly it on Pages: flips, rolls, punch-outs, hover throttle (the model hovers at ~35 % motor, your quad at 30 %). Feels like your quad? Drag is now 0.44x (coasts further, ~40 m/s top). Now on a collider of its own frame with the camera at its lens: sits 29 mm lower, props catch rails, view at the nose. Gaps, wall taps, prop strikes and landings right? Sitting still it now rests (the body sleeps until the throttle, sticks or wind change it): anything that should slide or tip and does not? Frame rate while scraping along walls and the ground OK? [physics §2v, §2w, §2x; physics-review F9]
1. **Report screen:** Esc > Settings > Help and about > Report or suggest, write a test report, Open on GitHub, look at the
   filled-in issue. Format right? Anything missing for replicating bugs? [feedback §0w]
2. **Wall hits (sim-core/0.7.0):** fly into walls at speed, lean a prop on a wall, blip the bando ceiling. Bounce right?
   Motors stall as on your quad? [contacts §1b]
3. **Arming angle:** set it to 25 and check it refuses past 25 with the TILTED hint. [contacts §2b]
4. **Motor idle:** the idle slider and Dynamic idle (3400 rpm): drops, dives, zero-throttle flips. Feels like your quad? [physics §2f]
5. **Semis:** spawn "City street", watch semis pull away at a green (slower than cars now) and turn. Right? [traffic §2i]
6. **Ultra preset:** Settings > Graphics > Ultra, fly high over the city: shadows far enough, fps OK? [browsers-input-performance §2j]
7. **No GPU:** turn Chrome's "Use graphics acceleration when available" off, relaunch, open the game: Super low and the
   warning box? Text clear? Turn it on again: back to your level? [low-spec §2k]
8. **Replay radio controls:** Flight replay > Watch, tick Radio controls: roll winds, a full pitch push plays / pauses.
   Thresholds and speeds right on your radio? [replay-viewer]
9. **Airport props and lights:** fly into a taxiing plane's prop and a parked one's blades; should a hit throw the quad
   harder (a real blade strike)? Fly the approach to runway 09 and watch the PAPI (2 red 2 white on the path), the
   beacon on the tower, the runway and taxiway lights. Right? Approach lights or apron floodlights wanted? [airport §2l, §2m]
10. **Crane:** spawn "City street", find the construction site: watch a crate go up, over and down; fly under the jib,
   through it, into a crate's way; look at the operator through the cab glass. Speeds and waits right? Crane sounds? [map §2n]
11. **Clouds and view distance:** climb into a cloud and through it: whiteout right, lights hazy enough? Height
   (180-280 m), size, how many, drift speed (5 m/s) right? Cloud shadows dark and sharp enough? fps on vs off? View far enough at High and Ultra? Shadow block gone from
   high up? [browsers-input-performance §2o]
12. **Firefox and fewer draws (§2r, §2s):** fly Firefox and Chrome on Pages: frame rate, the fast lens's look, and anything
   drawn wrong since the merge (surfaces' colours, shadows, clouds, park paths now visible from high up)? `?nomerge` shows
   the old way. Sound on in Firefox: picture moves, sounds placed right? [browsers-input-performance §2s, §2t]

## Left open (not started)

- Airport: a prop hit bounces as a wall (no blade-strike throw); SR22 and Cub props under 7 in / 9 in of ground room; no
  approach, centreline or apron lights; planes ignore the quad; arrivals (not the touring three) appear 4.26 km out; medics
  never come back out; tug waits can be minutes; frame cost not measured on a weak machine. [airport §2d]
- **Sound:** no hit sounds in replays; no car sounds; mix levels, rush chop and loudness
  exponents are estimates; nothing heard by Claude, only measured; aircraft: no rollout, reverse or brake sounds, one engine place per twin. [sound §1n, §2e]

- Freestyle grading: Matty flip, Rubik's cube, yaw spins, orbit not built; challenges (spots, pars, stars, ghost)
  not built and need owner questions first; long carving (> 8 s turning) hides tricks inside it. [freestyle-grading §11]
- `?selftest` on the Pages build since map v5 / traffic v6 (Node hashes are pinned; Chrome not re-run).
- Golden props: billboards are blank, no minimap. Renumbering props breaks saved
  collections. [collectibles]
- Low spec: not tried on a real old laptop; super stays under 60 fps on 1 core (54-55); no view-distance slider; the
  lens costs ~1/3 of the fps with no GPU and its centre is softer; signal poles and lamps still drawn city-wide in low spec. [low-spec]
- Time trials: saved flights keep no race results (the replay viewer shows no gates or splits); no per-gate splits; no
  ghost; no arrow or map to the pads. Creator: no undo, no clicking gates in the scene, pads not checked against
  buildings, the draft's arch has no checks. [time-trials §1h, §2c]
- Railway: the hill reads flat from above; people on the platform don't queue (they can overlap at a door); no stair on the north platform; the yard's wagons never move; a puff can
  pass through the hill at a portal; the train ignores the quad; look-around doesn't run the sim (the train stands). [railway]
- Chase see-through: one ray to the quad's centre (a thin pole can flick it on; a part-hidden quad doesn't); cars don't
  trigger it. [camera §0x]
- Physics: G3 inertia may be 20-50 % high (waits for blackbox logs); inflow gaps (idle props in a fast fall, rotor
  speed not rising as props unload, so dynamic idle never sees a dive's rpm drop, no inflow lag, no vortex-ring
  model); sound between idle and hover not measured; "(to read)" claims in the review are not
  yet checked against their sources. [physics]
- Traffic: saved flights with traffic from v10 no longer open; the crash toast's "back N s" doesn't know a car will push the rewind further back; train vehicles not checked for the inside-a-car trap. [traffic §1z]
- Damage is shelved, off by default (owner, 2026-10-24: not a concern now). Before bringing it back, ask what a 5" survives. [contacts §0a]
- Reverse prop thrust 0.73 is an estimate from a 7" test. Wall restitution measured at 1.85 m/s only (its fall-off
  with speed is an estimate); blade-strike brake time is an estimate; no sideways prop-strike kick, no broken props;
  saved flights from 0.6.0 that touched something no longer check as matching. [contacts §1b, physics F6]
- People: walk through people standing (waiting, platform) and briefly through each other at corners; no sidestep. [traffic §1p]
- Vehicles: cost +0.55 ms full / +0.3 ms low spec on this PC (toy cars: +0.4 / under 0.1), not tried on a weak laptop; trailers don't off-track; no semis with signals off; vendors serve nobody. [traffic §1t]
- Traffic: mean car speed 1.81 m/s with left-turn arrows; left alone until the owner asks (2026-10-24). Cars don't react to the quad. Turning traffic on in Settings may hitch once (its meshes aren't warmed). [traffic]
- Map v11: no cars on the roads out (owner: none for now); level-crossing lights and barriers don't react to the train; no lights at the yard
  road's T. [map §1g]
- Map: frame time after the 5x triangle count (map v4) and the forest (v10) not measured; no tree LOD in low spec; slab undersides render very dark; the crane's operator sits still and it has no sounds; no interiors; the car park, plaza and parking blocks have no names or doors. [map]
- Loading glTF levels into `MeshContactWorld` (needed when CC0 assets replace the blockout); the Boxer's HID
  descriptor as a test fixture. [foundation]
- Shelved with Firefox: render-worker stutter cause, the remaining GC stutter. The measuring tools are in
  `docs/evidence/2026-10-18-firefox-stutter/` and `docs/evidence/2026-10-25-firefox-review/`. [browsers-input-performance §0l, §2p]
- Left open on purpose until levels have content: progression, challenge design. Crashes cost nothing (owner).

## Gotchas worth knowing before you start

- Every change that alters traces: follow `.claude/rules/sim-core.md`, re-pin the hashes above, and the owner flies it.
- Map layout changes: bump `MAP_VERSION`. New random choices get their own `Rng` stream, so the rest of the map
  stays the same.
- Traffic positions come from the sim tick alone (replays). Rule for cars: they only follow their lights, with no
  give-way logic, and they take natural paths, never diagonals (owner). [traffic]
- `docs/physics-review.md` holds the physics findings (G1-G8, F1-F7). Add new ones there.
- Upstream provenance: `packages/sim-core/UPSTREAM.md`, `packages/input/UPSTREAM.md`, `apps/fly/UPSTREAM.md`. Commit
  `cbf6a4a` is sim-core exactly as upstream had it.
- Console: `__fly.engine`, `__fly.ask(code)` runs code in the engine (`fly.renderer`, `fly.session`, `fly.sun`, ...).

## Topic notes (`docs/notes/`, read only the one you need)

| Note | Covers |
|---|---|
| `foundation.md` | sim-core's origin and why it was picked, what M0 and M1 built, Betaflight SITL plan, rejected options |
| `contacts.md` | §0a-0c: contact solver, damage (shelved), prop strikes, turtle mode, camera near plane; §1b: wall bounces, blade strikes; §2b: arming angle setting |
| `map.md` | §0d, §0g, §0q: look pass, world pass (beams, windows, ramps), crane, names, doors; §2n: the crane at work; §1c: forest, trees, the yard filled out; §1g: the map joined up (city edge, roads out, paths, power line); §1q: flickering faces, the z-fight test; §1u: the Duga radar; §1w: the Duga remade; §1x: its dipoles and pipes; §2a: one dipole per bay |
| `traffic.md` | §0e: solid traffic, signals, the junction network, left-turn arrows; §1p: people keeping apart, kerb waiting spots; §1t: vehicle kinds, pickups, semis and trailers, street vendors; §1v: contact asks scan the movers once a tick; §1y: the test suite trimmed; §1z: the quad trapped inside an SUV; §2i: semis' acceleration, right turns |
| `camera-and-menu.md` | §0f free-fly camera, §0m fisheye lenses, §0n main menu and settings, §0x chase see-through circle, §1e graphics presets, §1f title card, pause menu, Settings tabs, §1k start point on the title card, back to main menu, data reset |
| `browsers-input-performance.md` | §0h-0l: Firefox gamepad, input clock, render worker, warm-up, stutters, shadows; §1d: shadow distance; §1r: the shadow ring (bias); §2j: Ultra preset, shadow depth range; §2o: clouds, view distance, the far grass; §2p: Firefox review (what Firefox gives, how other engines handle it, wrong turns, options); §2q: log depth without EXT_clip_control, WebGPU vs WebGL 2 in Firefox; §2r: the fast fisheye lens (Lens drawing); §2s: level merged, clouds drift in the shader, lens 32-bit depth; §2t: Firefox frozen picture with sound on; §2u: Firefox back on the exact lens; §2y: the exact lens in one pass (ArrayCamera), three r187, what still writes buffers |
| `physics.md` | §0o-0p: the M2 review and rotor inflow (sim-core/0.6.0), NeuroBEM check; §2f: motor idle, dynamic idle, the zero-throttle roll sound |
| `collectibles.md` | §0r: golden props, bus shelters, billboards, dumpsters, the collection screen |
| `saved-flights.md` | §0t: flights kept in the browser as stick logs, the replay check, the flights screen, opening a flight file |
| `replay-viewer.md` | §0u: watching a saved flight: the track, cameras, path line, timeline, radio control; radio controls finished and tried (2026-10-24) |
| `low-spec.md` | §0v: low spec mode for weak GPUs: where frame time went, the classic renderer, tiles, measurements; §2k: no GPU, super low by itself |
| `feedback.md` | §0w: the Report screen: GitHub issue links, the report format, the game state it carries |
| `railway.md` | §0y: the first railway and the steam train; §0z: round the whole map, the viaduct, open coaches; §1a: the city walkway, people taking the train, the second train |
| `freestyle-grading.md` | §0s: how sims, games, judges grade freestyle; trick definitions; §11 the grader v1 |
| `sound.md` | §1l: the sound: rotor model and its calibration, trains, ambience, sources, what is unchecked; §1m: fixes for late, tinny, echoey, static sound, low latency, ambience slider; §1n: Chrome's latency limits, the owner's audio setup; §1s: the ramp crackle, how Chrome applies parameter changes; §2e: the airport's sounds |
| `airport.md` | §2d: the airport (runway, taxiways, hangars, tower, terminal), the hospital pad, the ten planes, tugs, the air ambulance and medics, the schedule and runway booking, its collision and drawing; §2h: city tours; §2l: solid props and rotors; §2m: airport lights, PAPI, beacon |
| `time-trials.md` | §1h: the three courses and their gates, the start arch and pad, the race on sim ticks, the offer, the saved times; §1i: clearer gates, pad markers; §1j: bigger pads, LAND HERE TO START; §1o: battery switch, full pack, THROTTLE DOWN; §2c: the course creator, course files, race gates, solid layers, adding a course to the game |

Owner decisions: `docs/decisions.md`.
