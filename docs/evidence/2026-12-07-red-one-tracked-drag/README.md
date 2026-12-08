# "Red one" drag from tracked flights (2026-12-07)

Eight FPV shots flown with the red one (`redone-6s`) through a disused industrial site at up to 20 m/s, filmed by its own
FPV camera (25 deg uptilt). Each shot's camera path was solved by structure from motion (COLMAP, fisheye lens solved from
the footage), scaled and drift-corrected against a 3D scan of the site (points ~9 cm median from the scan's surfaces),
then fitted as a quad flight with the sim's force model and the red one's numbers. Contributed from a port of sim-core
(C++, Unreal) whose pilot flies this quad; the footage, scan and tracking scripts are not part of this repository.

**Fit.** The camera is fixed to the frame, so the solved attitude gives the thrust axis at every instant. The path is

    a = g + u(t) * thrust axis + s * drag(v, attitude, u) + w(t)

with sim-core's drag: rotor momentum drag `-rotor_drag_per_s * sqrt(u / g) * v_lateral` plus body drag
`-0.5 rho |v| (cda_h v_lateral + cda_v_inflow v_axial) / m`, at the old preset values (200 / 150 cm^2, 0.52 1/s,
700 g). Free: a smooth thrust curve u(t) (B-spline, 0.1 s knots, 0 to 1.1 TWR g), the start position and velocity,
the thrust axis in the camera frame (uptilt held at 25 deg, side lean free), **one drag scale `s`**, and a slow,
penalised disturbance w(t) (0.5 s knots, sigma 0.5 m/s^2) for wind and model error. For fixed angles and `s` it is a
linear least squares problem; `s` is updated from the fitted path. `fits.json`: every shot's numbers.

| shot | flight | drag scale | rms / max path error (m) | top speed (m/s) | thrust (g) | g if left free (m/s^2) |
|---|---|---|---|---|---|---|
| 1 | take-off | 0.37 | 0.075 / 0.36 | 15.0 | 0.0-6.2 | 12.3 (invalid: ground contact) |
| 2 | tight gaps | 0.39 | 0.027 / 0.12 | 10.4 | 0.0-3.6 | 9.69 |
| 3 | through a plate hole | 0.53 | 0.023 / 0.10 | 11.8 | 0.3-4.0 | 10.44 |
| 4 | into a tunnel | 0.44 | 0.011 / 0.04 | 16.0 | 0.7-3.5 | 9.51 |
| 5 | open, fast | 0.37 | 0.013 / 0.05 | 18.3 | 0.5-3.5 | 10.37 |
| 6 | open, fast | 0.36 | 0.013 / 0.04 | 20.1 | 0.1-3.5 | 10.06 |
| 7 | open, cruise | 0.50 | 0.012 / 0.04 | 14.2 | 0.7-1.6 | 9.99 |
| 8 | landing | 0.47 | 0.016 / 0.06 | 14.7 | 0.1-2.9 | 9.54 |

Shot 1 is left out (the quad sits on the ground for part of it; fitting gravity free gives 12.3 instead of 9.81).
Shots 2-8: **median 0.44**, fit-quality weighted 0.45, spread 0.36-0.53. "g if left free" is a check: the same fit
with gravity as a free parameter lands within 0.4 m/s^2 of 9.81 on shots 2-8.

**Limits.** One scale for both drag terms: these flights cannot tell body drag from rotor drag apart, so both are
scaled. The disturbance term can absorb some drag; it is small next to the thrust (0.4-1.6 m/s^2 rms on shots 2-8).
No airspeed and no wind measurement. Speeds stay under 20 m/s,
so top-speed drag is extrapolated. Thrust is the model's (no prop thrust loss at speed in the fit).

`results.txt`: what the change does in sim-core itself (top speed and coasting, old against new).
