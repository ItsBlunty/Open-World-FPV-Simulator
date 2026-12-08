// The red one's capsule collider (sim-core params.ts capsuleSpheres; docs/notes/physics.md §2x) on mesh geometry: it
// rests where the frame does, its prop discs meet what the old duct spheres missed, and the contact gates it compiles
// (SimParams.sphereGroups) change nothing but the time taken.

import { describe, expect, it } from 'vitest';
import { S, Sim, compileParams } from '@owfpv/sim-core';
import type { PresetJson, SimParams } from '@owfpv/sim-core';
import redone from '@owfpv/sim-core/presets/redone-6s.json';
import { MeshBuilder, MeshContactWorld } from '../src/index';

const CAPSULES = redone as unknown as PresetJson;
/** the red one as it was before its capsule collider: duct and body spheres */
const DUCTS = JSON.parse(JSON.stringify(redone)) as PresetJson & { fields: Record<string, unknown> };
delete DUCTS.fields.collider_capsules_mm;
delete DUCTS.fields.collider_prop_discs_mm;
delete DUCTS.fields.camera_pos_mm;
DUCTS.fields.collider_duct_radius_mm = { value: 45, source: 'estimate' };
DUCTS.fields.collider_duct_offset_mm = { value: 93, source: 'estimate' };
DUCTS.fields.collider_body_radius_mm = { value: 45, source: 'estimate' };

/** a floor at y = 0 (the top of a slab), with 5 mm wide, 40 mm tall rails along x at z = +-railZ when given */
function ground(railZ?: number): MeshContactWorld {
    const b = new MeshBuilder().box([-3, -1, -3], [3, 0, 3]);
    if (railZ !== undefined) for (const k of [-1, 1]) b.box([-1, 0, k * railZ - 0.0025], [1, 0.04, k * railZ + 0.0025]);
    return new MeshContactWorld(b.positions, b.indices);
}

/** Drop a disarmed, level quad from 30 cm and let it settle; its centre's height after 4 s. */
function settle(p: SimParams, world: MeshContactWorld): number {
    const sim = new Sim(p, world);
    sim.setChannels([0, 0, -1, 0, -1, -1, 0, 0]);
    sim.reset(0, 0.3, 0, 0);
    sim.step();
    sim.s[S.hold] = 0;
    for (let t = 0; t < 4000; t++) sim.step();
    return sim.s[S.py];
}

describe('red one: capsule collider on a mesh', () => {
    const caps = compileParams(CAPSULES, { crashOn: false });
    const ducts = compileParams(DUCTS, { crashOn: false });

    it('rests on the floor on its lowest capsule (the old body sphere held it 29 mm up)', () => {
        expect(settle(caps, ground())).toBeCloseTo(caps.bodyBottom, 3);
        expect(caps.bodyBottom).toBeCloseTo(0.016, 6);
        expect(settle(ducts, ground())).toBeCloseTo(0.045, 3);
    });

    it('lands its front and back prop discs on two rails 13 cm out, which the duct spheres pass by', () => {
        // the prop discs reach 135 mm out along z (70 mm motor + 65 mm prop), the duct spheres 111 mm
        const onRails = settle(caps, ground(0.13));
        expect(onRails).toBeGreaterThan(caps.bodyBottom + 0.008);
        expect(settle(ducts, ground(0.13))).toBeCloseTo(0.045, 3);
    });

    it('gives bit-identical states with and without its contact gates', () => {
        // a closed room with a rail across it; a tumbling drop, then an armed punch into the wall
        const b = new MeshBuilder().box([-2, 0, -2], [2, 2, 2]).box([-1, 0, -0.6], [1, 0.05, -0.595]);
        const room = new MeshContactWorld(b.positions, b.indices);
        // the same room with no capsule query (ContactWorld.nearSegment left out): the ball gates alone
        const noSeg = Object.create(room) as MeshContactWorld;
        (noSeg as { nearSegment?: unknown }).nearSegment = undefined;
        const run = (p: SimParams, world: MeshContactWorld = room): Float64Array[] => {
            const sim = new Sim(p, world);
            sim.setChannels([0, 0, -1, 0, -1, -1, 0, 0]);
            sim.reset(0.3, 0.8, 0.2, 0.4);
            sim.step();
            sim.s[S.vx] = -1.5;
            sim.s[S.vz] = -2.5;
            sim.s[S.wx] = 6;
            sim.s[S.wz] = -4;
            const out: Float64Array[] = [];
            for (let t = 0; t < 3000; t++) {
                if (t === 1500) sim.setChannels([0, 0, -1, 0, 1, -1, 0, 0]);
                if (t > 1600) sim.setChannels([0.2, -0.6, 0.4, 0.1, 1, -1, 0, 0]);
                sim.step();
                if (t % 10 === 0) out.push(Float64Array.from(sim.s));
            }
            out.push(Float64Array.from([sim.events.length]));
            return out;
        };
        expect(caps.sphereGroups).not.toBeNull();
        const gated = run(caps);
        const balls = run(caps, noSeg);
        const plain = run({ ...caps, sphereGroups: null });
        expect(gated.length).toBe(plain.length);
        expect(balls.length).toBe(plain.length);
        expect(gated[gated.length - 1][0], 'contact events').toBeGreaterThan(0);
        for (let i = 0; i < gated.length; i++) {
            expect(Array.from(gated[i]), `sample ${i}`).toEqual(Array.from(plain[i]));
            expect(Array.from(balls[i]), `sample ${i}, ball gates only`).toEqual(Array.from(plain[i]));
        }
    });
});
