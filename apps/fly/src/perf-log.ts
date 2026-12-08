// SPDX-License-Identifier: GPL-3.0-or-later
//
// The performance log (contributor, 2026-11-18, after a flight: "were the latency numbers logged?" ... "Yes a log would
// be helpful"). While flying, once a second, it keeps what the frame graph (ui/perf-overlay.ts) and the HUD's bottom
// line show: the frame rate, the longest frame, the engine's own work, and the radio's report rate; with the radio timing
// readout (devices/arrival.ts, branch firefox-radio-rate) also how old the newest stick sample is on average, its gaps. Every visit is kept in this browser (perf-log-store.ts) and
// downloads as a CSV file. Pure, so tests run it in Node. Nothing here feeds the sim: it reads numbers the page has.
//
// What the numbers are not: a stick-to-picture latency. The page sees when a stick sample reached it and how long
// frames took, not the time spent on the way in (USB, the browser, a helper) or on the way out (the compositor, the
// screen).

/** a row closes after this much flying, ms of frame time */
export const ROW_MS = 1000;
/** frame times are counted in bins this wide, ms, up to HIST_MAX_MS; longer frames go in the last bin */
const BIN_MS = 0.1;
const HIST_MAX_MS = 100;
const BINS = Math.round(HIST_MAX_MS / BIN_MS) + 1;

/** the columns of a row, in order (the CSV's header line) */
export const COLUMNS = ['t_s', 'fps', 'worst_frame_ms', 'engine_ms', 'input', 'radio_hz', 'stick_age_ms', 'gap_p95_ms', 'gap_max_ms', 'clumped_pct'] as const;

/** how a radio reached the page, as the bottom line says it */
export type InputKind = 'hid' | 'gamepad' | 'bridge' | '';

/** what the radio's timing was when a row closed (null: no radio, or too few samples yet) */
export interface RadioNow {
    kind: InputKind;
    hz: number;
    /** the radio timing readout's numbers (devices/arrival.ts ArrivalTiming, where it is built), null without it */
    ageMs: number | null;
    p95Ms: number | null;
    maxMs: number | null;
    clumped: number | null;
}

/** one second of flying: the numbers of COLUMNS (input as its kind, nulls for what was not there) */
export type PerfRow = [number, number, number, number, InputKind, number | null, number | null, number | null, number | null, number | null];

export interface PerfVisit {
    /** the visit's start, ms since 1970 (its key in the store) */
    id: number;
    /** what the page ran with: build, browser, screen, graphics, quad, ... (label, value) */
    header: [string, string][];
    /** the radios used during the visit, by name, in the order they were first seen */
    inputs: string[];
    rows: PerfRow[];
    /** every flying frame's time, counted in 0.1 ms bins (the last bin: 100 ms and over); for the visit's lows */
    hist: number[];
    /** the time of the frames in the last bin, ms (their count alone would not give their length) */
    longMs: number;
}

export class PerfLog {
    readonly visit: PerfVisit;
    private frames = 0;
    private sum = 0;
    private work = 0;
    private worst = 0;
    /** rows or histogram changed since the last `taken()` */
    private dirty = false;

    constructor(id: number, header: [string, string][]) {
        this.visit = { id, header, inputs: [], rows: [], hist: new Array<number>(BINS).fill(0), longMs: 0 };
    }

    /** a radio by name, kept once */
    seen(name: string): void {
        if (name && !this.visit.inputs.includes(name)) {
            this.visit.inputs.push(name);
            this.dirty = true;
        }
    }

    /**
     * The frames the engine measured since its last HUD message (protocol.ts HudSnapshot: each frame's interval and the
     * engine's own work in it, ms). Counted only while `flying`; a row closes at every ROW_MS of them, at `nowS` (seconds
     * since the page opened), with the radio's numbers of that moment.
     */
    take(frameMs: ArrayLike<number>, workMs: ArrayLike<number>, n: number, flying: boolean, nowS: number, radio: RadioNow | null): void {
        if (!flying) {
            // a pause ends the second under way: what was flown of it is too little to say anything
            this.frames = this.sum = this.work = this.worst = 0;
            return;
        }
        for (let i = 0; i < n; i++) {
            const f = frameMs[i];
            if (!(f > 0) || f > 2000) continue; // a paused tab coming back is not a frame
            this.frames++;
            this.sum += f;
            this.work += workMs[i];
            if (f > this.worst) this.worst = f;
            const b = Math.min(BINS - 1, Math.floor(f / BIN_MS));
            this.visit.hist[b]++;
            if (b === BINS - 1) this.visit.longMs += f;
            this.dirty = true;
        }
        if (this.sum < ROW_MS) return;
        const r = radio;
        this.visit.rows.push([
            round(nowS, 1), round((1000 * this.frames) / this.sum, 1), round(this.worst, 2), round(this.work / this.frames, 2),
            r?.kind ?? '', r ? r.hz : null, opt(r?.ageMs, 2), opt(r?.p95Ms, 2), opt(r?.maxMs, 2), r && r.clumped !== null ? round(100 * r.clumped, 1) : null
        ]);
        this.frames = this.sum = this.work = this.worst = 0;
    }

    /** whether there is anything new to save; clears the mark */
    taken(): boolean {
        const d = this.dirty;
        this.dirty = false;
        return d;
    }
}

const round = (v: number, places: number): number => {
    const k = 10 ** places;
    return Math.round(v * k) / k;
};
const opt = (v: number | null | undefined, places: number): number | null => (v === null || v === undefined || !Number.isFinite(v) ? null : round(v, places));

export interface PerfSummary {
    /** seconds of flying logged */
    seconds: number;
    frames: number;
    /** frames a second over the whole visit, and of its slowest 1 % and 0.1 % of frames taken together */
    avgFps: number | null;
    low1: number | null;
    low01: number | null;
    /** the longest frame, ms */
    worstMs: number | null;
    /** the radio over the rows that had one: the most common way in, its median rate, the median and the 95th percentile
     * of the stick age, the longest gap */
    input: InputKind;
    radioHz: number | null;
    ageMs: number | null;
    ageP95Ms: number | null;
    gapMaxMs: number | null;
}

/** The visit in a few numbers, from its rows and its frame histogram. */
export function summarize(v: PerfVisit): PerfSummary {
    let frames = 0, ms = 0;
    for (let b = 0; b < v.hist.length; b++) {
        const k = v.hist[b];
        frames += k;
        ms += b === v.hist.length - 1 ? 0 : k * (b + 0.5) * BIN_MS;
    }
    ms += v.longMs;
    // the slowest share of the frames, at least one: their mean interval as a rate
    const low = (share: number): number | null => {
        if (frames === 0) return null;
        let want = Math.max(1, Math.round(frames * share)), got = 0, t = 0;
        for (let b = v.hist.length - 1; b >= 0 && want > 0; b--) {
            const k = Math.min(want, v.hist[b]);
            if (k === 0) continue;
            t += b === v.hist.length - 1 ? (v.longMs * k) / v.hist[b] : k * (b + 0.5) * BIN_MS;
            got += k;
            want -= k;
        }
        return round((1000 * got) / t, 1);
    };
    // the rows keep each second's longest frame exactly
    let worst: number | null = null;
    for (const r of v.rows) if (worst === null || r[2] > worst) worst = r[2];

    const radio = v.rows.filter((r) => r[4] !== '');
    const kinds = new Map<InputKind, number>();
    for (const r of radio) kinds.set(r[4], (kinds.get(r[4]) ?? 0) + 1);
    const input = [...kinds.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
    const col = (i: number): number[] => radio.map((r) => r[i] as number | null).filter((x): x is number => x !== null).sort((a, b) => a - b);
    const q = (xs: number[], f: number): number | null => (xs.length ? xs[Math.min(xs.length - 1, Math.floor(xs.length * f))] : null);
    const gaps = col(8);
    return {
        seconds: v.rows.length, frames,
        avgFps: frames && ms > 0 ? round((1000 * frames) / ms, 1) : null, low1: low(0.01), low01: low(0.001), worstMs: worst,
        input, radioHz: q(col(5), 0.5), ageMs: q(col(6), 0.5), ageP95Ms: q(col(6), 0.95), gapMaxMs: gaps.length ? gaps[gaps.length - 1] : null
    };
}

const INPUT_WORDS: Record<InputKind, string> = { hid: 'USB HID (WebHID)', gamepad: 'gamepad', bridge: 'radio bridge', '': 'none' };

/** The summary in one line for the list in Settings. */
export function summaryLine(s: PerfSummary): string {
    const min = s.seconds >= 90 ? `${Math.round(s.seconds / 60)} min` : `${s.seconds} s`;
    const fps = s.avgFps === null ? '' : ` · ${Math.round(s.avgFps)} fps, 1% low ${Math.round(s.low1 ?? 0)}`;
    const radio = s.input === '' ? ' · no radio' : ` · ${INPUT_WORDS[s.input]} ${s.radioHz ?? '?'} Hz${s.ageMs === null ? '' : `, sticks ${s.ageMs.toFixed(1)} ms old`}`;
    return `${min} flown${fps}${radio}`;
}

/**
 * The visit as a CSV file: what it ran with and its summary in lines starting with '#', then a header line and a row a
 * second. pandas reads it with read_csv(path, comment='#'); a spreadsheet shows the '#' lines as text above the table.
 */
export function perfCsv(v: PerfVisit, started: string): string {
    const s = summarize(v);
    const n = (x: number | null, unit = ''): string => (x === null ? '-' : `${x}${unit}`);
    const lines = [
        '# Open World FPV Simulator: performance log',
        `# started ${started}`,
        ...v.header.map(([k, val]) => `# ${k}: ${val.replace(/[\r\n]+/g, ' ')}`),
        `# radios this visit: ${v.inputs.length ? v.inputs.join('; ') : 'none'}`,
        `# summary: ${s.seconds} s flown, ${s.frames} frames; ${n(s.avgFps)} fps average, 1% low ${n(s.low1)}, 0.1% low ${n(s.low01)}, longest frame ${n(s.worstMs, ' ms')}`,
        `# radio: ${INPUT_WORDS[s.input]}; median ${n(s.radioHz, ' Hz')}; sticks ${n(s.ageMs, ' ms')} old (median), ${n(s.ageP95Ms, ' ms')} (95th percentile); longest gap ${n(s.gapMaxMs, ' ms')}`,
        '# columns: t_s seconds since the page opened (a jump is a pause); fps frames in that second of flying; worst_frame_ms',
        '#   its longest frame; engine_ms the engine\'s own work a frame; input how the radio reached the page (gamepad, bridge,',
        '#   hid); radio_hz stick reports a second; stick_age_ms how old the newest stick sample was on average, the time',
        '#   physics flew on it before the next came; gap_p95_ms, gap_max_ms the gaps between samples (3 s window);',
        '#   clumped_pct samples that came together with the one before. None of these is stick-to-picture latency: the',
        '#   time on the way into the page and out to the screen is not seen by the page.',
        COLUMNS.join(',')
    ];
    for (const r of v.rows) lines.push(r.map((x) => (x === null ? '' : String(x))).join(','));
    return lines.join('\n') + '\n';
}
