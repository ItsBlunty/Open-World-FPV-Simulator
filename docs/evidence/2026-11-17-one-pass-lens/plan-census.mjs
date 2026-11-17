// Who still writes GPU buffers each frame: every GPUQueue.writeBuffer counted under the object being drawn (its name or
// type, its material, the camera of the pass), over 5 s of the scripted ?demo.
const run = async (api) => {
    await api.ready();
    await api.sleep(4000);
    return api.evalIn(`(async () => {
      const by = {}; let frames = 0, on = true;
      const q = GPUQueue.prototype, w0 = q.writeBuffer;
      q.writeBuffer = function (buf, off, data, dOff, size) { const k = globalThis.__cur || '(outside a draw)'; const e = by[k] ??= { n: 0, bytes: 0 }; e.n++; e.bytes += size ?? (data.byteLength - (dOff ?? 0)); return w0.apply(this, arguments); };
      await __fly.ask('const R = fly.renderer, r0 = R.renderObject.bind(R); R.renderObject = (o, s, c, g, m, ...rest) => { globalThis.__cur = (o.name || o.type) + (o.isInstancedMesh ? " x" + o.count : "") + " | " + m.type + " | " + c.type; try { return r0(o, s, c, g, m, ...rest); } finally { globalThis.__cur = null; } }; return 1');
      const raf = () => { frames++; if (on) requestAnimationFrame(raf); }; requestAnimationFrame(raf);
      await new Promise((r) => setTimeout(r, 5000)); on = false; q.writeBuffer = w0;
      const rows = Object.entries(by).map(([k, v]) => [k, +(v.n / frames).toFixed(2), Math.round(v.bytes / frames)]).sort((a, b) => b[1] - a[1]);
      const total = rows.reduce((s, r) => s + r[1], 0);
      return JSON.stringify({ writesPerFrame: +total.toFixed(1), bytesPerFrame: rows.reduce((s, r) => s + r[2], 0), kinds: rows.length, top: rows.slice(0, 40) });
    })()`);
};
export const cases = [{ name: 'one pass', url: '/onepass/?demo', run }];
