# Red one capsule collider: cost on the real map, fixed, and resting (2026-12-09)

Krhomv's PR #4 (capsule collider and FPV camera at the lens, `docs/evidence/2026-12-08-red-one-collider-camera/`) timed
in Node through the game's own world: the first map's mesh wrapped in the traffic (cars, people, signals), train,
airport and crane worlds, as `apps/fly/src/session.ts` `worldWith` builds it. A throwaway vitest file armed each quad,
let it settle 1000 ticks, then timed 6000 `sim.step()` calls; CPU microseconds per 1 ms tick on the owner's PC.
Every speed-up but resting was checked exact: the final state of all 15 runs (5 cases x 3 quads) bit-identical to
before the change.

| | Nazgul | red one, 5 spheres | capsules, PR as sent | + leaf cache | + nearSegment in the traffic worlds | + capsule test first, mover caches | + resting |
|---|---|---|---|---|---|---|---|
| hover in open air | 26 | 23 | 23 | 22 | 22 | 21 | 21 |
| armed, idle on the park grass | 53 | 51 | 2148 | 1145 | 403 | 255 | 22 (asleep) |
| armed, idle on the bando floor | 33 | 33 | 1227 | 524 | 328 | 198 | 18 (asleep) |
| skidding on the bando floor | 43 | 31 | 829 | 355 | 211 | 108 | 97 |
| skidding on the park grass | 43 | 44 | 1132 | 625 | 220 | 135 | 131 |

Before the fix, split by query at rest (raw mesh, PR as sent): 292 world queries a tick, 91 % of the time; after: the
CPU profile is the triangle distance tests (17 %) and the contact solver (15 %), the rest spread over the wrappers.

Headless Chrome 158 (WebGPU), the merged build, `plan-redone.mjs` with `../2026-11-17-one-pass-lens/lens.mjs`:
- `?selftest`: ok, flight `1eb33767`, traffic `d157f30a` (the pinned hashes).
- red one, `?demo`: 192 spheres, rest on, lens at (0, 13, -70.4) mm with 4.9 mm clearance, main near plane 2.25 mm,
  lens faces 2.4-4.9 mm, one-pass lens on, no console errors (`redone-fpv.png`).
- Nazgul, `?demo`: 5 spheres, rest off, near 10 mm, one pass, no errors (`nazgul-fpv.png`).

Tests: `pnpm test` all pass (new: leaf cache warm against cold, nearSegment in the traffic and train worlds, resting:
asleep asks nothing and holds its pose, wakes on the throttle and for a mover, a copy of the state carries on bit for bit).
