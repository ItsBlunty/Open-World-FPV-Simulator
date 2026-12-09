// SPDX-License-Identifier: GPL-3.0-or-later
//
// The numbers of the frame graph (contributor, 2026-11-17: "the current FPS value, average FPS value, and latency",
// as flight sims show on a key): the frame rate now, its average, the 1 % and 0.1 % lows and the frame time, from each
// frame's interval as the engine measured it. Pure, so tests run it in Node. Nothing here feeds the sim.
//
// The lows are the frame rate of the slowest 1 % (0.1 %) of frames taken together: a steady 144 with one 50 ms hitch
// in a thousand frames reads avg 139, 1 % low 106, 0.1 % low 20. They are what a stutter shows up in; an average hides it.

/** frames kept: 30 s at 240 a second */
const KEPT = 7200;
/** the numbers are from the frames of this long, ms */
export const WINDOW_MS = 10_000;
/** the "now" rate is the mean over this long, ms: steady enough to read */
const NOW_MS = 500;
/** fewer frames than this say nothing yet */
const MIN_FRAMES = 20;

export interface FrameNumbers {
    /** frames the numbers are from */
    frames: number;
    /** frames a second: over the last half second, and over the window */
    fps: number;
    avg: number;
    /** the frame rate of the slowest 1 % and 0.1 % of the window's frames */
    low1: number;
    low01: number;
    /** a frame's interval over the last half second, ms, and the engine's own work in a frame, ms */
    frameMs: number;
    workMs: number;
    /** the longest frame of the window, ms */
    worstMs: number;
}

export class FrameStats {
    private readonly frame = new Float32Array(KEPT);
    private readonly work = new Float32Array(KEPT);
    private readonly sorted = new Float32Array(KEPT);
    private n = 0;
    private at = 0;

    /** One frame: `frameMs` since the frame before, of which the engine itself worked `workMs`. */
    push(frameMs: number, workMs: number): void {
        if (!(frameMs > 0) || frameMs > 2000) return; // a paused tab coming back is not a frame
        this.frame[this.at] = frameMs;
        this.work[this.at] = workMs;
        this.at = (this.at + 1) % KEPT;
        if (this.n < KEPT) this.n++;
    }

    clear(): void {
        this.n = 0;
        this.at = 0;
    }

    /** The newest `count` frames' intervals, oldest first, into `out` (for the graph); how many were written. */
    recent(out: Float32Array, count: number): number {
        const k = Math.min(count, this.n, out.length);
        for (let i = 0; i < k; i++) out[i] = this.frame[(this.at - k + i + KEPT) % KEPT];
        return k;
    }

    read(): FrameNumbers | null {
        let n = 0, sum = 0, nowN = 0, nowSum = 0, nowWork = 0, worst = 0;
        for (let i = this.at - 1; n < this.n && sum < WINDOW_MS; n++, i--) {
            const k = (i + KEPT) % KEPT;
            const f = this.frame[k];
            this.sorted[n] = f;
            if (sum < NOW_MS) {
                nowN++;
                nowSum += f;
                nowWork += this.work[k];
            }
            sum += f;
            if (f > worst) worst = f;
        }
        if (n < MIN_FRAMES) return null;
        const s = this.sorted.subarray(0, n);
        s.sort();
        // the slowest share of the frames, at least one: their mean interval as a rate
        const low = (share: number): number => {
            const k = Math.max(1, Math.round(n * share));
            let t = 0;
            for (let i = n - k; i < n; i++) t += s[i];
            return (1000 * k) / t;
        };
        return {
            frames: n, fps: (1000 * nowN) / nowSum, avg: (1000 * n) / sum, low1: low(0.01), low01: low(0.001),
            frameMs: nowSum / nowN, workMs: nowWork / nowN, worstMs: worst
        };
    }
}
