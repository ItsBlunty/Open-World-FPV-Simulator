// The owner's quad ("red one", 2026-11-08): a squashed X whose numbers come from its blackbox log
// (docs/notes/physics.md §2v). Checks the squashed-X geometry, that the compiled model reproduces the log's
// measurements, and that it flips slower in pitch than in roll as the log shows (the true-X Nazgul as control).
import { describe, expect, it } from 'vitest';
import { S, compileParams } from '../src/index';
import { CAPSULE_DIP, LENS_SPARE } from '../src/params';
import { PRESET_IDS, hovering, params, preset, rate } from './model-helpers';

const RPM = 60 / (2 * Math.PI);

describe('squashed X geometry (motor_spacing_front_rear_mm)', () => {
    it('places the motors 138 mm front to rear on a 225 mm diagonal', () => {
        const p = params('redone-6s');
        const hx = Math.sqrt(0.225 * 0.225 - 0.138 * 0.138) / 2;
        // Betaflight order M1 rear-right, M2 front-right, M3 rear-left, M4 front-left; x right, z back
        expect(Array.from(p.motorPos)).toEqual([hx, 0, 0.069, hx, 0, -0.069, -hx, 0, 0.069, -hx, 0, -0.069]);
        expect(hx * 2 * 1000).toBeCloseTo(177.7, 1);
    });

    it('a squashed X with duct spheres puts them on each motor\'s diagonal, reaching the prop tips', () => {
        // the red one had them before its capsule collider (§2x); compiled here without collider_capsules_mm
        const old = preset('redone-6s');
        delete old.fields.collider_capsules_mm;
        delete old.fields.collider_prop_discs_mm;
        delete old.fields.camera_pos_mm;
        old.fields.collider_duct_radius_mm = { value: 45, source: 'estimate' };
        old.fields.collider_duct_offset_mm = { value: 93, source: 'estimate' };
        old.fields.collider_body_radius_mm = { value: 45, source: 'estimate' };
        const p = compileParams(old);
        // 132 mm out (93 mm x sqrt 2)
        for (let i = 0; i < 4; i++) {
            const sx = p.spheres[i * 4], sz = p.spheres[i * 4 + 2];
            expect(Math.sqrt(sx * sx + sz * sz)).toBeCloseTo(0.093 * Math.SQRT2, 9);
            expect(sz / sx).toBeCloseTo(p.motorPos[i * 3 + 2] / p.motorPos[i * 3], 9);
        }
        expect(Array.from(p.sphereMotor)).toEqual([0, 1, 2, 3, -1]);
        expect(p.sphereGroups).toBeNull();
        expect(p.cameraLens).toBeNull();
    });

    it('leaves a true X exactly as before (the Nazgul has no spacing field)', () => {
        const p = params('nazgulf5v3-6s');
        const arm = 239 / 2000 / Math.SQRT2;
        expect(Array.from(p.motorPos)).toEqual([arm, 0, arm, arm, 0, -arm, -arm, 0, arm, -arm, 0, -arm]);
        expect(p.spheres[0]).toBe(0.1);
        expect(p.spheres[2]).toBe(0.1);
    });

    it('refuses a front-to-rear spacing that does not fit the diagonal', () => {
        const bad = preset('redone-6s');
        bad.fields.motor_spacing_front_rear_mm = { value: 230, source: 'estimate' };
        expect(() => compileParams(bad)).toThrow(/motor_spacing_front_rear_mm/);
    });
});

describe('red one: the compiled model against the blackbox log', () => {
    const p = params('redone-6s');

    it('top speed per volt and thrust per rpm^2 at the top as measured', () => {
        expect((p.omegaMaxPerVolt * RPM)).toBeCloseTo(1458, -1); // log: 1458 rpm per volt at full command
        const rpmTop = p.omegaMaxPerVolt * p.vNom * RPM;
        const kT = p.tmaxMotorNom / (rpmTop * rpmTop);
        // log: 1.45e-8 N per rpm^2 at 27 000 rpm (accelerometer x 700 g); the model's single value within 10 %
        expect(kT).toBeGreaterThan(1.45e-8 * 0.9);
        expect(kT).toBeLessThan(1.45e-8 * 1.1);
    });

    it('angular acceleration per newton of thrust difference as measured (roll 30, pitch 23 rad/s^2)', () => {
        expect(p.motorPos[0] / p.inertia[2]).toBeCloseTo(29.6, 0);
        expect(p.motorPos[2] / p.inertia[0]).toBeCloseTo(23.0, 0);
    });

    it('yaw torque and rotor spin-up against yaw inertia as measured (2.96 and 1.56e-3)', () => {
        expect(p.kappa / p.inertia[1]).toBeCloseTo(2.95, 1);
        expect(p.rotorInertia / p.inertia[1]).toBeCloseTo(1.55e-3, 4);
    });

    it('motor lag and pack sag as measured', () => {
        expect(p.tau).toBeCloseTo(0.018, 6);
        expect(p.rPack).toBeCloseTo(0.0264, 4);
    });
});

/** deg/s reached 20 ms after a full stick on `axis` from an acro hover */
function rateAfterFullStick(id: string, axis: 'roll' | 'pitch'): number {
    const { sim, ch } = hovering(params(id), 'acro');
    ch[axis === 'roll' ? 0 : 1] = 1;
    sim.setChannels(ch);
    for (let i = 0; i < 20; i++) sim.step();
    return Math.abs(rate(sim, axis));
}

describe('red one flies its geometry', () => {
    it('picks up pitch slower than roll (shorter front-to-rear arms); the true X does not', () => {
        const rRoll = rateAfterFullStick('redone-6s', 'roll');
        const rPitch = rateAfterFullStick('redone-6s', 'pitch');
        expect(rRoll).toBeGreaterThan(100);
        expect(rPitch).toBeLessThan(rRoll * 0.95);
        const nRoll = rateAfterFullStick('nazgulf5v3-6s', 'roll');
        const nPitch = rateAfterFullStick('nazgulf5v3-6s', 'pitch');
        expect(Math.abs(nPitch - nRoll) / nRoll).toBeLessThan(0.05);
    });
});

describe('red one: drag from tracked flights (docs/notes/physics.md §2w)', () => {
    const p = params('redone-6s');
    const n = params('nazgulf5v3-6s');

    it('body and rotor drag are 0.44 x the estimates it had before (Nazgul drag areas, rotor drag 0.52)', () => {
        for (let i = 0; i < 3; i++) expect(p.cda[i] / n.cda[i]).toBeCloseTo(0.44, 2);
        expect(p.ductDrag / 0.52).toBeCloseTo(0.44, 2);
    });

    it('keeps more speed coasting level from 20 m/s than with the old drag (1 s: 14 against 9.3 m/s)', () => {
        const coast = (q: typeof p) => {
            const { sim } = hovering(q, 'angle');
            sim.s[S.vz] = -20;
            for (let i = 0; i < 1000; i++) sim.step();
            return Math.hypot(sim.s[S.vx], sim.s[S.vz]);
        };
        const old = preset('redone-6s');
        old.fields.cda_horizontal_cm2.value = 200;
        old.fields.cda_vertical_cm2.value = 430;
        old.fields.cda_vertical_inflow_cm2.value = 150;
        old.fields.rotor_drag_per_s.value = 0.52;
        expect(coast(p)).toBeCloseTo(14.0, 0);
        expect(coast(compileParams(old))).toBeCloseTo(9.3, 0);
    });
});

describe('red one: capsule collider and camera lens (collider_capsules_mm, camera_pos_mm; §2x)', () => {
    const p = params('redone-6s');
    const pj = preset('redone-6s');
    const caps = (pj.fields.collider_capsules_mm.value as number[][]).map((c) => c.map((v) => v / 1000));
    const G = p.sphereGroups!;
    const nG = G.length / 6;
    /** how deep the point is inside the collider's spheres (negative: outside), m */
    const depth = (x: number, y: number, z: number): number => {
        let d = -Infinity;
        for (let i = 0; i < p.spheres.length; i += 4) d = Math.max(d, p.spheres[i + 3] - Math.hypot(x - p.spheres[i], y - p.spheres[i + 1], z - p.spheres[i + 2]));
        return d;
    };

    it('compiles 8 prop capsules (motor order) and the 12 frame capsules into chains of spheres', () => {
        expect(nG).toBe(20);
        let next = 0;
        for (let g = 0; g < nG; g++) {
            expect(G[g * 6]).toBe(next);
            next += G[g * 6 + 1];
            const motor = g < 8 ? g >> 1 : -1;
            for (let i = G[g * 6]; i < next; i++) expect(p.sphereMotor[i]).toBe(motor);
        }
        expect(next).toBe(p.spheres.length / 4);
        // each prop disc is centred 22 mm over its motor and reaches the prop tip
        for (let m = 0; m < 4; m++) {
            for (const g of [2 * m, 2 * m + 1]) {
                expect(G[g * 6 + 2]).toBeCloseTo(p.motorPos[m * 3], 12);
                expect(G[g * 6 + 3]).toBeCloseTo(0.022, 12);
                expect(G[g * 6 + 4]).toBeCloseTo(p.motorPos[m * 3 + 2], 12);
                expect(G[g * 6 + 5]).toBeCloseTo(0.12950 / 2, 12);
            }
        }
    });

    it('covers every capsule to within CAPSULE_DIP of its surface, and nothing beyond it', () => {
        for (const [ax, ay, az, bx, by, bz, r] of caps) {
            for (let k = 0; k <= 50; k++) {
                const t = k / 50;
                const cx = ax + (bx - ax) * t, cy = ay + (by - ay) * t, cz = az + (bz - az) * t;
                // across the axis: two unit vectors perpendicular to it
                const dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.hypot(dx, dy, dz);
                let ux = -dz / l, uy = 0, uz = dx / l;
                if (Math.hypot(ux, uy, uz) < 0.5) { ux = 1; uy = 0; uz = 0; }
                const ul = Math.hypot(ux, uy, uz); ux /= ul; uy /= ul; uz /= ul;
                const vx = (dy * uz - dz * uy) / l, vy = (dz * ux - dx * uz) / l, vz = (dx * uy - dy * ux) / l;
                for (let a = 0; a < 12; a++) {
                    const ca = Math.cos((a * Math.PI) / 6), sa = Math.sin((a * Math.PI) / 6);
                    const ox = (ux * ca + vx * sa) * r, oy = (uy * ca + vy * sa) * r, oz = (uz * ca + vz * sa) * r;
                    expect(depth(cx + ox, cy + oy, cz + oz)).toBeGreaterThan(-CAPSULE_DIP - 1e-9);
                }
            }
        }
        // the lowest point
        expect(p.bodyBottom).toBeCloseTo(0.016, 12); // the motor guards, 16 mm under the motor seats
    });

    it('holds every sphere inside the bounding ball and each chain inside its own ball (the contact gates)', () => {
        let far = 0;
        for (let i = 0; i < p.spheres.length; i += 4) far = Math.max(far, Math.hypot(p.spheres[i], p.spheres[i + 1], p.spheres[i + 2]) + p.spheres[i + 3]);
        expect(p.boundRadius).toBeCloseTo(far, 12);
        for (let g = 0; g < nG; g++) {
            const gx = G[g * 6 + 2], gy = G[g * 6 + 3], gz = G[g * 6 + 4], gr = G[g * 6 + 5];
            for (let i = G[g * 6]; i < G[g * 6] + G[g * 6 + 1]; i++) {
                expect(Math.hypot(p.spheres[i * 4] - gx, p.spheres[i * 4 + 1] - gy, p.spheres[i * 4 + 2] - gz) + p.spheres[i * 4 + 3]).toBeLessThanOrEqual(gr + 1e-12);
            }
        }
    });

    it('puts the lens 70 mm ahead, with a ball around it inside the collider', () => {
        const L = p.cameraLens!;
        expect(L.pos).toEqual([0, 0.013, -0.0704]);
        expect(L.clear).toBeGreaterThan(0.004);
        expect(L.clear).toBeLessThan(0.006);
        // every point of the ball is inside the spheres by the spare
        for (let a = 0; a < 24; a++) {
            for (let b = -5; b <= 5; b++) {
                const el = (b * Math.PI) / 10, az = (a * Math.PI) / 12;
                const x = L.pos[0] + L.clear * Math.cos(el) * Math.cos(az), y = L.pos[1] + L.clear * Math.sin(el), z = L.pos[2] + L.clear * Math.cos(el) * Math.sin(az);
                expect(depth(x, y, z)).toBeGreaterThanOrEqual(LENS_SPARE - 1e-12);
            }
        }
    });

    it('refuses a malformed capsule and a lens outside the collider', () => {
        const bad = preset('redone-6s');
        bad.fields.collider_capsules_mm = { value: [[0, 0, 0, 0, 0, 10]], source: 'estimate' };
        expect(() => compileParams(bad)).toThrow(/collider_capsules_mm/);
        const out = preset('redone-6s');
        out.fields.camera_pos_mm = { value: [0, 13, -90], source: 'estimate' };
        expect(() => compileParams(out)).toThrow(/camera_pos_mm/);
    });

    it('leaves every other preset without groups or a lens, props 0-3 as before', () => {
        for (const id of PRESET_IDS) {
            if (id === 'redone-6s') continue;
            const q = params(id);
            expect(q.sphereGroups).toBeNull();
            expect(q.cameraLens).toBeNull();
            expect(Array.from(q.sphereMotor)).toEqual(q.spheres.length > 4 ? [0, 1, 2, 3, -1] : [-1]);
        }
    });
});
