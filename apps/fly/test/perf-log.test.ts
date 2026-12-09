// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { COLUMNS, PerfLog, perfCsv, summarize, summaryLine } from '../src/perf-log';
import type { RadioNow } from '../src/perf-log';

const PAD: RadioNow = { kind: 'gamepad', hz: 250, ageMs: 2.04, p95Ms: 4.2, maxMs: 9, clumped: 0.1 };

/**
 * Steady frames at `ms` each, handed over 8 at a time as the HUD messages do, until `seconds` more rows are written
 * (a row closes at the message that passes a second, so it holds a little over one); paused, `seconds` worth of them.
 */
function fly(log: PerfLog, seconds: number, ms: number, radio: RadioNow | null, flying = true, t0 = 0): void {
    const per = 8, frame = new Float32Array(per).fill(ms), work = new Float32Array(per).fill(ms / 4);
    const want = log.visit.rows.length + seconds;
    const most = Math.ceil((seconds * 1100) / (ms * per));
    for (let i = 0; i < most && log.visit.rows.length < want; i++) log.take(frame, work, per, flying, t0 + ((i + 1) * per * ms) / 1000, radio);
}

describe('performance log', () => {
    it('writes a row a second of flying with the radio of that moment', () => {
        const log = new PerfLog(1, []);
        fly(log, 3, 4, PAD);
        expect(log.visit.rows).toHaveLength(3);
        const r = log.visit.rows[0];
        expect(r[1]).toBeCloseTo(250, 0); // 4 ms frames
        expect(r[2]).toBeCloseTo(4, 3);
        expect(r[3]).toBeCloseTo(1, 3);
        expect(r.slice(4)).toEqual(['gamepad', 250, 2.04, 4.2, 9, 10]);
        expect(r).toHaveLength(COLUMNS.length);
    });

    it('keeps nothing while paused, and no radio columns without a radio', () => {
        const log = new PerfLog(1, []);
        fly(log, 5, 4, PAD, false);
        expect(log.visit.rows).toHaveLength(0);
        expect(log.visit.hist.reduce((a, b) => a + b, 0)).toBe(0);
        fly(log, 2, 4, null);
        expect(log.visit.rows).toHaveLength(2);
        expect(log.visit.rows[0].slice(4)).toEqual(['', null, null, null, null, null]);
        expect(summaryLine(summarize(log.visit))).toContain('no radio');
    });

    it('finds a stutter in the lows and the longest frame', () => {
        const log = new PerfLog(1, []);
        fly(log, 10, 1000 / 240, PAD);
        // one 50 ms hitch
        log.take(Float32Array.of(50), Float32Array.of(2), 1, true, 11, PAD);
        fly(log, 1, 1000 / 240, PAD, true, 11);
        const s = summarize(log.visit);
        expect(s.avgFps).toBeGreaterThan(230);
        expect(s.low1).toBeLessThan(s.avgFps!);
        expect(s.low01).toBeLessThan(60); // the slowest 0.1 % is the hitch and a couple of ordinary frames
        expect(s.worstMs).toBeCloseTo(50, 1);
        expect(s.input).toBe('gamepad');
        expect(s.radioHz).toBe(250);
        expect(s.ageMs).toBeCloseTo(2.04, 2);
    });

    it('downloads as CSV that a spreadsheet or pandas reads (comment lines, then a header and the rows)', () => {
        const log = new PerfLog(1, [['browser', 'Firefox 160'], ['quad', 'BetaFPV Air75 II Freestyle']]);
        log.seen('V12 Max (gamepad)');
        fly(log, 2, 4, PAD);
        const csv = perfCsv(log.visit, 'today');
        const lines = csv.trim().split('\n');
        const table = lines.filter((l) => !l.startsWith('#'));
        expect(table[0]).toBe(COLUMNS.join(','));
        expect(table).toHaveLength(3);
        expect(table[1].split(',')).toHaveLength(COLUMNS.length);
        expect(csv).toContain('# browser: Firefox 160');
        expect(csv).toContain('# radios this visit: V12 Max (gamepad)');
        expect(csv).toMatch(/# summary: 2 s flown/);
    });

    it('marks when there is something new to save', () => {
        const log = new PerfLog(1, []);
        expect(log.taken()).toBe(false);
        fly(log, 1, 4, PAD);
        expect(log.taken()).toBe(true);
        expect(log.taken()).toBe(false);
    });
});
