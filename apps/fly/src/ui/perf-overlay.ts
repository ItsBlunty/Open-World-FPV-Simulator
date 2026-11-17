// SPDX-License-Identifier: GPL-3.0-or-later
//
// The frame graph (contributor, 2026-11-17): at the top right while flying, the frame rate now, its average, the 1 %
// and 0.1 % lows, a frame's time and the engine's own work in it, over a bar per frame of the last seconds. F2 or
// Settings > Graphics shows it. The engine measures the frames and sends them with the HUD (protocol.ts HudSnapshot);
// this only draws, ten times a second, so it costs the frame it measures next to nothing.

import { h } from './dom';
import { FrameStats } from './perf-stats';

/** bars across the graph: one per frame, two CSS pixels each */
const BARS = 120;
const W = BARS * 2, H = 46;
/** redraw every this many HUD messages (the engine sends 30 a second) */
const EVERY = 3;

export class PerfOverlay {
    readonly el: HTMLElement;
    readonly stats = new FrameStats();
    private readonly canvas = h('canvas', {}) as HTMLCanvasElement;
    private readonly cells: Record<'avg' | 'low1' | 'low01' | 'fps' | 'ms', HTMLElement>;
    private readonly bars = new Float32Array(BARS);
    private shown = false;
    private since = 0;

    constructor() {
        const cell = (label: string, big = false): HTMLElement => h('div', { class: big ? 'cell big' : 'cell' }, h('span', { class: 'k' }, label), h('b', {}, '-'));
        const avg = cell('avg'), low1 = cell('1%'), low01 = cell('.1%'), fps = cell('fps', true), ms = cell('ms');
        this.cells = { avg: avg.lastChild as HTMLElement, low1: low1.lastChild as HTMLElement, low01: low01.lastChild as HTMLElement, fps: fps.lastChild as HTMLElement, ms: ms.lastChild as HTMLElement };
        this.el = h('div', { class: 'perf', hidden: true }, h('div', { class: 'cells' }, avg, low1, low01, fps, ms), this.canvas);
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
        const c = this.cells;
        c.avg.textContent = String(Math.round(r.avg));
        c.low1.textContent = String(Math.round(r.low1));
        c.low01.textContent = String(Math.round(r.low01));
        c.fps.textContent = String(Math.round(r.fps));
        c.ms.textContent = `${r.frameMs.toFixed(1)} (${r.workMs.toFixed(1)})`;
        // a low well under the average is a stutter: amber from 75 %, red from half
        const tone = (v: number): string => (v < r.avg * 0.5 ? 'bad' : v < r.avg * 0.75 ? 'warn' : '');
        c.low1.className = tone(r.low1);
        c.low01.className = tone(r.low01);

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
        const n = this.stats.recent(this.bars, BARS);
        // the usual frame sits a third of the way up, so a frame three times as long fills the graph
        const usual = 1000 / r.avg;
        const top = usual * 3;
        for (let i = 0; i < n; i++) {
            const f = this.bars[i];
            const y = Math.min(1, f / top) * (H - 1);
            g.fillStyle = f > usual * 2 ? '#ff6b5e' : f > usual * 1.4 ? '#ffc23d' : '#3fd0b6';
            g.fillRect((BARS - n + i) * 2, H - y, 2, y);
        }
        g.fillStyle = 'rgba(255,255,255,0.55)';
        g.fillRect(0, H - (usual / top) * (H - 1), W, 1);
    }
}
