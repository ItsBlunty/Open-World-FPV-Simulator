// SPDX-License-Identifier: GPL-3.0-or-later
//
// The frame meter (contributor, 2026-11-17): at the top right while flying, the frame rate now, its average, the 1 %
// and 0.1 % lows and a frame's time, over a graph of the frame rate frame by frame for the last seconds. F2 or
// Settings > Graphics shows it. The engine measures the frames and sends them with the HUD (protocol.ts HudSnapshot);
// this only draws, ten times a second, so it costs the frame it measures next to nothing.

import { h } from './dom';
import { FrameStats } from './perf-stats';

/** columns across the graph: one per frame, two CSS pixels each */
const BARS = 124;
const W = BARS * 2, H = 58;
/** redraw every this many HUD messages (the engine sends 30 a second) */
const EVERY = 3;
const AMBER = '#ffc23d', RED = '#ff6b5e';

export class PerfOverlay {
    readonly el: HTMLElement;
    readonly stats = new FrameStats();
    private readonly canvas = h('canvas', {}) as HTMLCanvasElement;
    private readonly avg = h('b', {}, '-');
    private readonly low1 = h('b', {}, '-');
    private readonly low01 = h('b', {}, '-');
    private readonly fps = h('b', { class: 'now' }, '-');
    private readonly ms = h('b', {}, '-');
    private readonly work = h('span', { class: 'work' }, '');
    private readonly top = h('span', { class: 'scale' }, '');
    private readonly bars = new Float32Array(BARS);
    private shown = false;
    private since = 0;

    constructor() {
        const k = (t: string): HTMLElement => h('span', { class: 'k' }, t);
        this.el = h('div', { class: 'perf', hidden: true },
            // the labels over their numbers, the rate now large at the right over the frame time
            h('div', { class: 'grid' },
                k('avg'), k('1%'), k('.1%'), h('span', { class: 'big' }, this.fps, h('span', { class: 'unit' }, 'fps')),
                this.avg, this.low1, this.low01, h('span', { class: 'big2' }, this.ms, h('span', { class: 'unit' }, 'ms'))),
            h('div', { class: 'graph' }, this.canvas, this.top, h('span', { class: 'axis' }, 'fps'), this.work));
    }

    get visible(): boolean {
        return this.shown;
    }

    show(on: boolean): void {
        this.shown = on;
        this.el.hidden = !on;
        if (on) this.stats.clear();
    }

    /** The frames the engine measured since its last HUD message: their intervals and its own work in each, ms. */
    take(frameMs: ArrayLike<number>, workMs: ArrayLike<number>, n: number): void {
        if (!this.shown) return;
        for (let i = 0; i < n; i++) this.stats.push(frameMs[i], workMs[i]);
        if (++this.since >= EVERY) {
            this.since = 0;
            this.draw();
        }
    }

    private draw(): void {
        const r = this.stats.read();
        if (!r) return;
        this.avg.textContent = String(Math.round(r.avg));
        this.low1.textContent = String(Math.round(r.low1));
        this.low01.textContent = String(Math.round(r.low01));
        this.fps.textContent = String(Math.round(r.fps));
        this.ms.textContent = r.frameMs.toFixed(1);
        this.work.textContent = `engine ${r.workMs.toFixed(1)} ms`;
        // a low well under the average is a stutter: amber from 75 %, red from half
        const tone = (v: number): string => (v < r.avg * 0.5 ? 'bad' : v < r.avg * 0.75 ? 'warn' : '');
        this.low1.className = tone(r.low1);
        this.low01.className = tone(r.low01);

        const dpr = Math.min(globalThis.devicePixelRatio || 1, 2);
        const cv = this.canvas;
        if (cv.width !== W * dpr) {
            cv.width = W * dpr;
            cv.height = H * dpr;
            cv.style.width = `${W}px`;
            cv.style.height = `${H}px`;
        }
        const g = cv.getContext('2d');
        if (!g) return;
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.clearRect(0, 0, W, H);
        // the frame rate of each frame as a column: the average sits at three quarters of the height, a hitch dips
        const full = niceTop(r.avg / 0.75);
        this.top.textContent = String(full);
        const n = this.stats.recent(this.bars, BARS);
        const x0 = (BARS - n) * 2;
        const yOf = (rate: number): number => H - Math.min(1, rate / full) * (H - 2);
        // the body in one shape, then the dips in their colours over it
        g.beginPath();
        g.moveTo(x0, H);
        for (let i = 0; i < n; i++) {
            const y = yOf(1000 / this.bars[i]);
            g.lineTo(x0 + i * 2, y);
            g.lineTo(x0 + i * 2 + 2, y);
        }
        g.lineTo(x0 + n * 2, H);
        g.closePath();
        const fill = g.createLinearGradient(0, 0, 0, H);
        fill.addColorStop(0, 'rgba(53, 208, 186, 0.95)');
        fill.addColorStop(1, 'rgba(53, 208, 186, 0.45)');
        g.fillStyle = fill;
        g.fill();
        for (let i = 0; i < n; i++) {
            const rate = 1000 / this.bars[i];
            if (rate >= r.avg * 0.75) continue;
            g.fillStyle = rate < r.avg * 0.5 ? RED : AMBER;
            const y = yOf(rate);
            g.fillRect(x0 + i * 2, y, 2, H - y);
        }
        // the average, and the floor
        g.fillStyle = 'rgba(255, 255, 255, 0.5)';
        g.fillRect(0, Math.round(yOf(r.avg)), W, 1);
        g.fillStyle = AMBER;
        g.fillRect(0, H - 1, W, 1);
    }
}

/** A round number at or above `v` for the top of the graph: 60, 80, 100, 120, 160, 200, 240, 320... */
export function niceTop(v: number): number {
    const steps = [30, 40, 60, 80, 100, 120, 160, 200, 240, 320, 400, 500, 640, 800, 1000];
    for (const s of steps) if (s >= v) return s;
    return Math.ceil(v / 500) * 500;
}
