// The frame graph's numbers (ui/perf-stats.ts): the rate, its average and the lows a stutter shows up in.

import { describe, expect, it } from 'vitest';
import { FrameStats } from '../src/ui/perf-stats';

describe('frame numbers', () => {
    it('says nothing before there are enough frames', () => {
        const s = new FrameStats();
        for (let i = 0; i < 10; i++) s.push(8, 2);
        expect(s.read()).toBeNull();
    });

    it('a steady 125 frames a second reads 125 everywhere', () => {
        const s = new FrameStats();
        for (let i = 0; i < 2000; i++) s.push(8, 2.5);
        const r = s.read()!;
        expect(r.fps).toBeCloseTo(125, 5);
        expect(r.avg).toBeCloseTo(125, 5);
        expect(r.low1).toBeCloseTo(125, 5);
        expect(r.low01).toBeCloseTo(125, 5);
        expect(r.frameMs).toBeCloseTo(8, 5);
        expect(r.workMs).toBeCloseTo(2.5, 5);
        // the window is 10 s: 1250 frames of 8 ms
        expect(r.frames).toBe(1250);
    });

    it('one 50 ms hitch in a thousand frames barely moves the average and shows in the lows', () => {
        const s = new FrameStats();
        for (let i = 0; i < 1000; i++) s.push(i === 400 ? 50 : 6.944, 2);
        const r = s.read()!;
        expect(r.avg).toBeGreaterThan(135);
        expect(r.avg).toBeLessThan(144);
        // the slowest ten frames: the hitch and nine ordinary ones
        expect(r.low1).toBeCloseTo((1000 * 10) / (50 + 9 * 6.944), 1);
        expect(r.low01).toBeCloseTo(20, 3);
        expect(r.worstMs).toBeCloseTo(50, 3);
        // the last half second had no hitch
        expect(r.fps).toBeCloseTo(144, 0);
    });

    it('follows a change: the numbers are from the last 10 s only', () => {
        const s = new FrameStats();
        for (let i = 0; i < 600; i++) s.push(33.3, 20); // 20 s at 30
        for (let i = 0; i < 1500; i++) s.push(8, 2); // then 12 s at 125
        const r = s.read()!;
        expect(r.avg).toBeCloseTo(125, 3);
        expect(r.low01).toBeCloseTo(125, 3);
    });

    it('leaves out a pause and hands the graph the newest frames, oldest first', () => {
        const s = new FrameStats();
        for (let i = 1; i <= 30; i++) s.push(i, 1);
        s.push(5000, 1); // the tab was hidden
        const out = new Float32Array(8);
        expect(s.recent(out, 5)).toBe(5);
        expect(Array.from(out.subarray(0, 5))).toEqual([26, 27, 28, 29, 30]);
        expect(s.read()!.worstMs).toBe(30);
    });
});
