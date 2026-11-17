# The lens's faces in one pass, and Three.js r187 (2026-11-17)

The contributor's PC: Ryzen 9 5900X, RTX 3080, Windows 11, a 3840 x 2160 screen at 125 %. Firefox 160.0, Chrome 156.
Builds: `r186` = main at `9ca5500`; `onepass` = this branch (three 0.187.0), with `?facepasses` for a pass per face.
Flying the scripted `?demo`, default settings (lens Ratel 2, exact; shadows; clouds; traffic).

Tools here: `lens.mjs` (drives Firefox or Chrome over a folder of builds and runs a plan), `probes.mjs` (what a plan runs
in the page), `plan-*.mjs`, `compare.py` (two screenshots, Pillow). Headless Chrome 156 draws the sim on WebGPU, so
pictures and call counts need no window; Firefox has no WebGPU adapter when headless, so its timing ran in a real window
with a throwaway profile (`privacy.reduceTimerPrecision=false`, so page clocks are not rounded to 1 ms).

## 1. Cost of a frame (`plan-measure.mjs`, 10 s each; CPU ms inside `renderer.render()` per frame, every call)
| | Firefox 160, 1280 x 715 | Firefox 160, 2560 x 1355 | Chrome 156 headless, 1262 x 648 |
|---|---|---|---|
| main (r186), a pass per face | **5.80 ms** | **5.91 ms** | 3.83 ms |
| r187, a pass per face | 4.48 ms | | 2.93 ms |
| **r187, one pass** | **2.87 ms** | **2.44 ms** | **1.60 ms** |
| r187, fast lens (one wide face, softer) | 2.55 ms | | 1.56 ms |
| r187, no lens | 2.37 ms | 2.27 ms | 1.33 ms |

WebGPU calls a frame (Firefox, 1280 x 715; Chrome's are within 3 %):
| | writeBuffer | setBindGroup | draws | setViewport | render() calls |
|---|---|---|---|---|---|
| main (r186), a pass per face | 498 | 518 | 282 | 5 | 6 |
| r187, a pass per face | 255 | 345 | 276 | | 6 |
| r187, one pass | 135 | 386 | 276 | 248 | 4 |
| r187, fast lens | 121 | 155 | 124 | | 4 |
| r187, no lens | 121 | 153 | 123 | | 3 |

So the exact lens costs Firefox 0.5 ms over no lens (it was 3.4 ms over), half of it from the upgrade alone (r187 writes
each object's data once where r186 wrote it per pass) and the rest from the one pass. Faces: 711 x 1072 + 2 x 304 x 1240
texels at 1262 x 648; 1849 x 2794 + 2 x 788 x 3233 in the large window (a 3425 x 3233 shared target, 4x multisampled).

**The frame rates of these Firefox runs are not comparable** and are left out: the window ran at 64, 78 or 154 frames a
second from one case to the next whatever the load (the second page of each session got 154), which is the window's own
pacing on this desktop, not the game. In the 1280 x 715 session the one-pass run had one 92 ms frame in 10 s, and in the
large one a 50 ms frame; their cause was not looked for.

## 2. Same picture (`plan-onepass.mjs`, headless Chrome, WebGPU)
The sim frozen, movers hidden, the clouds' time fixed, the camera pinned (as the fewer-draws check of 2026-10-25); one
build, `?demo` against `?demo&facepasses`; pixels that differ by more than 8 of 255 in a channel, of 817 776:
| View | one pass vs a pass per face | r187 vs r186 (a pass per face) |
|---|---|---|
| city, from 26 m | 68 | 54 |
| from 420 m up | 28 | 26 |
| street level | 5 | |
| up into the clouds from 200 m | 30 | |
`side-city.png`: left a pass per face, right one pass. The few that differ are edge pixels (the same order as r186 vs r187).

## 3. Warm-up and the other ways of drawing (`plan-sanity.mjs`, headless Chrome and headless Firefox)
- 30 s of flight with one pass: 2 shader builds (an orthographic camera's, the same 2 with a pass per face), no frame
  over 20 ms in Chrome: the warm-up draws through the lens as it will be flown.
- `?selftest`: ok in both, flight `1eb33767…`, traffic `d157f30a…` (the pinned hashes).
- One pass on WebGPU, also after a resize and with the chase camera; the WebGL 2 backend (`?webgl`, and Firefox headless),
  low spec, the fast lens and no lens draw as before (a pass per face or none), every one a lit picture.

## 4. Who still writes buffers (`plan-census.mjs`, one pass, headless Chrome)
137 writes and 554 KB a frame over 87 kinds of object. No large single source is left: 16 are unnamed meshes, 4 the merged
level (once per pass), and about 60 kinds are traffic, trains and their parts, each sending its instances' places once
or twice a frame (legs 46 KB, wheels 37 KB, pupils 33 KB, beans 23 KB, brakes 20 KB, riders 19 KB). Cutting further means
fewer traffic meshes or sending only what moved; not started.
