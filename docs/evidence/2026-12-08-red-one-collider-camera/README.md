# "Red one" collider and camera from its CAD model (2026-12-08)

The red one (`redone-6s`) is a 5 inch open-prop quad. Its collider and FPV camera position come from the CAD model
of its frame, contributed from a port of sim-core (C++, Unreal) whose pilot flies this quad. The CAD file and the fitting
scripts are not part of this repository; only the numbers below are kept.

## Frame in the sim's body frame

The CAD model was read with gmsh / OpenCASCADE. Motor centres come from each arm's four M3 holes and centre bore:
+-88.3 mm side to side, +-69.95 mm fore and aft, a spacing of 176.6 x 139.9 mm. The preset has 177.7 x 138.0, within
2 mm, so the motors were left where they were. Origin: the centre of the four motor seats, on their plane (the top of the
arms). Axes: x right, y up, z back (nose and camera along -z).

## Capsules (`collider_capsules_mm`, mm)

Hand-laid, then scored by four things: how much of the frame's surface (sampled from its mesh) lies inside a capsule;
overhang (how far a capsule's surface is from the frame); gaps between capsules; and rays from the lens leaving the
collider.

| # | part | from | to | r |
|---|---|---|---|---|
| 1-2 | stack, the two sides | (+-9, 6, -64) | (+-9, 4, 72) | 20 |
| 3 | camera mount (horn) | (0, 33, -46) | (0, 73, -26) | 14 |
| 4 | rear pod (battery lead lock) | (0, 26, 62) | (0, 30, 86) | 17 |
| 5-6 | antennas | (0, 26, 90) | (+-22, 41, 97) | 9 |
| 7-8 | arm plates, one per diagonal | (88.3, -2.7, +-69.9) | (-88.3, -2.7, -+69.9) | 9 |
| 9-12 | motor guards, radial | (+-94.7, 0, +-74.9) | (+-110.6, 0, +-87.1) | 16 |

- Frame bounding box x +-123.2, y -10.5 to 82.3, z -97.3 to 104.5 mm. Collider x +-126.6, y -16 to 87, z -103.1
  to 106 mm.
- Coverage: 89 % of the frame's surface is inside. Deepest uncovered: 8.1 mm (washers and screw heads on the top plate),
  then the camera mount's base corners (7 mm), the guards' side edges (5 mm) and the camera cage nose (4 mm).
- Overhang: max 15.3 mm, in the notch between the antennas; p95 10.4 mm, median 4.5 mm.
- Gaps: every chain overlaps the next. The only gap, 0.8 mm between the stack and an antenna, is bridged by the rear
  capsule. No gap a 2-3 cm rail can enter.

## Props (`collider_prop_discs_mm`, estimate)

Each prop disc is two crossed capsules of radius 10 mm, one along x and one along z, in the prop's plane 22 mm above
its motor seat (from the CAD model's prop plane), reaching the prop tips (`prop_diameter_mm` / 2). Their contacts are
strikes on that prop's motor.

## Compiled (`compileParams`)

- 192 spheres in 20 chains (12 frame capsules, 8 prop capsules). Neighbouring spheres are spaced so the surface between
  them dips at most 1.5 mm (`CAPSULE_DIP`), or r / 2 if smaller.
- `boundRadius` 170.8 mm (the prop tips along x and z). `bodyBottom` 16 mm (the duct collider's was 45 mm).
- Spheres whose lowest point is within 0.5 mm of the bottom: 18. Within 5 mm, the contact margin: 80.

## Camera (`camera_pos_mm`)

- The O4 Pro's lens, front centre: (0, 13, -70.4) mm. The housing rim is ~0.8 mm further forward.
- The CAD mount tilts the optical axis up 25 deg. Not part of the preset: uptilt stays the pilot's setting.
- Distance from the lens to the capsule surface: up 9.7 mm, down 23.7, forward 10.1, along the optical axis 8.8, left
  26.5, right 26.7. Nearest in any direction: 7.0 mm.
- Compiled: the deepest chain sphere around the lens holds it 6.9 mm in. `cameraLens.clear` = 6.9 - 2 (`LENS_SPARE`,
  for contact penetration) = 4.9 mm. In the fly app the near plane's furthest corner sits at that distance (main camera
  and fisheye faces), so no surface the collider lets near the lens is clipped.

## Tests

- `packages/sim-core/test/redone-preset.test.ts`:
  - every capsule covered to within `CAPSULE_DIP`
  - chain and bounding balls hold their spheres
  - each sphere carries its motor
  - the lens is inside by `LENS_SPARE`
  - bad capsules and lenses are refused
  - other presets are unchanged
  - the old duct collider compiles without the new fields
- `packages/world-mesh/test/capsule-collider.test.ts`:
  - dropped level and disarmed onto a floor, it settles at 16 mm, where the duct collider settled at 45 mm
  - onto two 5 mm rails 13 cm out front and back (along x, 40 mm tall), its props land on the rails, while the duct
    collider passes them and lands on the floor
  - a tumbling drop and an armed punch into a wall, in a room with a rail, give bit-identical states with the contact
    gates on and off

## Cost

Node 25, one 1 ms tick, the 12-triangle test room (`test/room.ts`), best of 5 x 4000 ticks:

| | Nazgul | red one, ball + capsule gates | red one, ball gates only | red one, no gates |
|---|---|---|---|---|
| in the air | 7.4 us | 2.6 us | 2.6 us | 248 us |
| resting on the floor | 13.9 us | ~150 us | ~430 us | ~460 us |

With the ball gates only, the resting cost is the fast-impact sweep and `pushClear`. Every chain's ball reaches the
floor, so both query all 192 spheres every tick. The capsule gate (`ContactWorld.nearSegment`, one query per capsule
between its end spheres) drops the chains that are only near the floor: per tick, sweep spheres go from 197 to 21,
`pushOut` queries from 499 to 134 and `contacts` queries from 197 to 101. A 6 m slab (2 triangles on top) goes from
108 to 103 us. A 6 m floor of 80 000 triangles with a 2 mm ripple stays at ~430 us both ways (no measurable gain there).
In the air the bounding ball meets nothing, so the capsule gate is never asked and the cost is the same. Resting numbers
vary by about 15 % between runs.
