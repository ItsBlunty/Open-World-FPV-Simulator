// The red one's capsule collider (sim-core params.ts capsuleSpheres; docs/notes/physics.md §2x) on mesh geometry: it
// rests where the frame does, its prop discs meet what the old duct spheres missed, and the contact gates it compiles
// (SimParams.sphereGroups) change nothing but the time taken.

import { describe, expect, it } from 'vitest';
import { REST, S, S_DYN, Sim, compileParams } from '@owfpv/sim-core';
import type { ContactWorld, PresetJson, SimParams } from '@owfpv/sim-core';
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

/** A world that counts every query asked of it, and says a moving surface is near while `mover` is true. */
function counted(inner: MeshContactWorld): ContactWorld & { asked: number; mover: boolean } {
    const w = {
        asked: 0,
        mover: false,
        sweep: (...a: Parameters<MeshContactWorld['sweep']>) => { w.asked++; return inner.sweep(...a); },
        pushOut: (...a: Parameters<MeshContactWorld['pushOut']>) => { w.asked++; return inner.pushOut(...a); },
        contacts: (...a: Parameters<MeshContactWorld['contacts']>) => { w.asked++; return inner.contacts(...a); },
        nearSegment: (...a: Parameters<MeshContactWorld['nearSegment']>) => { w.asked++; return inner.nearSegment(...a); },
        movingNear: () => w.mover
    };
    return w;
}

describe('red one: resting (sim-core REST)', () => {
    const caps = compileParams(CAPSULES, { crashOn: false });
    const rb = (sim: Sim) => sim.restBase;
    /** armed at idle (throttle down) on the floor after a 2 cm drop */
    const onFloor = (world: ContactWorld): Sim => {
        const sim = new Sim(caps, world);
        sim.setChannels([0, 0, -1, 0, -1, -1, 0, 0]);
        sim.reset(0, caps.bodyBottom + 0.02, 0, 0);
        sim.step();
        sim.setChannels([0, 0, -1, 0, 1, -1, 0, 0]);
        return sim;
    };

    it('is on for the capsule collider only: other presets keep their state size and fly as before', () => {
        expect(caps.rest).toBe(true);
        const ducts = compileParams(DUCTS);
        expect(ducts.rest).toBe(false);
        const n = new Sim(ducts, ground());
        expect(n.restBase).toBe(-1);
        expect(n.s.length).toBe(ducts.dynIdle ? S_DYN.size : S.size);
        expect(new Sim(caps, ground()).s.length).toBe((caps.dynIdle ? S_DYN.size : S.size) + REST.size);
    });

    it('armed at idle on the floor, falls asleep, asks the world nothing while asleep, and stays exactly where it settled', () => {
        const w = counted(ground());
        const sim = onFloor(w);
        let sleptAt = -1;
        for (let t = 0; t < 1500 && sleptAt < 0; t++) {
            sim.step();
            if (sim.s[rb(sim) + REST.asleep] > 0) sleptAt = t;
        }
        expect(sim.armed).toBe(true);
        expect(sleptAt).toBeGreaterThan(0);
        expect(sleptAt).toBeLessThan(1000);
        const pose = Array.from(sim.s.subarray(S.px, S.qz + 1));
        expect(sim.s[S.py]).toBeCloseTo(caps.bodyBottom, 3);
        w.asked = 0;
        for (let t = 0; t < 2000; t++) sim.step();
        expect(w.asked).toBe(0);
        expect(sim.s[rb(sim) + REST.asleep]).toBe(1);
        expect(Array.from(sim.s.subarray(S.px, S.qz + 1))).toEqual(pose);
        // the motors still run: idle spin and battery current
        expect(sim.s[S.m0]).toBeGreaterThan(0);
        expect(sim.s[S.amps]).toBeGreaterThan(0);
    });

    it('wakes on the throttle and takes off as an awake quad does', () => {
        const sim = onFloor(ground());
        for (let t = 0; t < 1500; t++) sim.step();
        expect(sim.s[rb(sim) + REST.asleep]).toBe(1);
        const y0 = sim.s[S.py];
        sim.setChannels([0, 0, 0.6, 0, 1, -1, 0, 0]);
        let wokeAt = -1;
        for (let t = 0; t < 600; t++) {
            sim.step();
            if (wokeAt < 0 && sim.s[rb(sim) + REST.asleep] === 0) wokeAt = t;
        }
        expect(wokeAt).toBeGreaterThanOrEqual(0);
        expect(wokeAt).toBeLessThan(30);
        expect(sim.s[S.py]).toBeGreaterThan(y0 + 0.3);
    });

    it('wakes for a moving surface near it (a car, a person, a train)', () => {
        const w = counted(ground());
        const sim = onFloor(w);
        for (let t = 0; t < 1500; t++) sim.step();
        expect(sim.s[rb(sim) + REST.asleep]).toBe(1);
        w.mover = true;
        sim.step();
        expect(sim.s[rb(sim) + REST.asleep]).toBe(0);
        w.asked = 0;
        for (let t = 0; t < 500; t++) sim.step();
        // still awake (something moves near it) and asking every tick
        expect(sim.s[rb(sim) + REST.asleep]).toBe(0);
        expect(w.asked).toBeGreaterThan(500);
    });

    it('a copy of its state carries on bit for bit, asleep or waking (replays, rewinds, saved snapshots)', () => {
        const a = onFloor(ground());
        for (let t = 0; t < 1400; t++) a.step();
        expect(a.s[rb(a) + REST.asleep]).toBe(1);
        const b = new Sim(caps, ground());
        b.s.set(a.s);
        b.tick = a.tick;
        const fly = (sim: Sim): number[][] => {
            const out: number[][] = [];
            for (let t = 0; t < 1200; t++) {
                sim.setChannels(t < 300 ? [0, 0, -1, 0, 1, -1, 0, 0] : [0.1, -0.2, 0.3, 0, 1, -1, 0, 0]);
                sim.step();
                if (t % 20 === 0) out.push(Array.from(sim.s));
            }
            return out;
        };
        expect(fly(b)).toEqual(fly(a));
    });
});
