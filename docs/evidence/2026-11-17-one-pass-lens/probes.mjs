// What the plans run in the page: the render cost of a frame, the WebGPU calls of a frame, a pinned frozen view.

const WAIT = `const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 300 && !(window.__fly && !__fly.engine.includes('starting')); i++) await sleep(100);`;

/**
 * CPU time inside renderer.render() per frame over `seconds` (every call: the lens faces, the shadow map, the lens
 * pass), the frame rate and the frame intervals; then the WebGPU calls per frame over 4 s.
 */
export const measure = (seconds = 10) => `(async () => { ${WAIT}
  await sleep(4000);
  await __fly.ask('const R = fly.renderer; globalThis.__r0 = R.render.bind(R); globalThis.__rt = 0; globalThis.__rn = 0; R.render = (s, c) => { const t = performance.now(); const x = globalThis.__r0(s, c); globalThis.__rt += performance.now() - t; globalThis.__rn++; return x; }; return 1');
  let fr = []; let last = 0, on = true;
  const raf = (t) => { if (last) fr.push(t - last); last = t; if (on) requestAnimationFrame(raf); };
  requestAnimationFrame(raf);
  await sleep(${seconds * 1000}); on = false;
  const r = await __fly.ask('const o = { ms: globalThis.__rt, n: globalThis.__rn, faces: fly.fisheye && fly.fisheye.layout ? fly.fisheye.layout.faces.filter((f) => f.width > 0).map((f) => f.width + "x" + f.height) : null }; fly.renderer.render = globalThis.__r0; return o');
  const n = fr.length; const sorted = fr.slice().sort((a, b) => a - b);
  const out = { engine: __fly.engine, fps: +(n / ${seconds}).toFixed(1), renderCallsPerFrame: +(r.n / n).toFixed(2), renderCpuMsPerFrame: +(r.ms / n).toFixed(2),
    frameMs: { p50: +sorted[n >> 1].toFixed(1), p95: +sorted[Math.floor(n * 0.95)].toFixed(1), p99: +sorted[Math.floor(n * 0.99)].toFixed(1), max: +sorted[n - 1].toFixed(1) },
    slowFramesPerMin: Math.round(fr.filter((x) => x > 1.5 * sorted[n >> 1]).length * 60 / ${seconds}), faces: r.faces, css: [innerWidth, innerHeight, devicePixelRatio] };
  // WebGPU calls per frame
  const counts = {};
  const wrap = (proto, cls) => { if (!proto) return; for (const k of Object.getOwnPropertyNames(proto)) { if (!/^(writeBuffer|writeTexture|submit|setBindGroup|setPipeline|setVertexBuffer|setViewport|draw|drawIndexed|beginRenderPass|createBindGroup|createBuffer)$/.test(k)) continue; const d = Object.getOwnPropertyDescriptor(proto, k); if (typeof d.value !== 'function') continue; const f = d.value; proto[k] = function (...a) { counts[k] = (counts[k] || 0) + 1; return f.apply(this, a); }; } };
  wrap(window.GPUDevice?.prototype, 'device'); wrap(window.GPUCommandEncoder?.prototype, 'encoder'); wrap(window.GPUQueue?.prototype, 'queue'); wrap(window.GPURenderPassEncoder?.prototype, 'pass');
  let frames = 0; on = true; const raf2 = () => { frames++; if (on) requestAnimationFrame(raf2); }; requestAnimationFrame(raf2);
  await sleep(4000); on = false;
  out.gpuCallsPerFrame = Object.fromEntries(Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, +(v / frames).toFixed(1)]));
  return JSON.stringify(out);
})()`;

/**
 * Freeze the sim, hide what moves, fix the clouds' time and pin the FPV camera to `pose` ({ pos, at }), as the fewer-draws
 * check of 2026-10-25 did. Run once after the engine is ready; setPose moves the pinned view afterwards.
 */
export const freeze = (pose) => `(async () => { ${WAIT}
  await sleep(2000);
  await __fly.ask(\`const s = fly.session; s.advance = () => {}; s.input = () => {};
    for (const v of [fly.trafficView, ...fly.trainViews, fly.airView, fly.craneView]) if (v && v.group) v.group.visible = false;
    if (fly.cloudsView) { const u = fly.cloudsView.update.bind(fly.cloudsView); fly.cloudsView.update = () => u(7.0); }
    globalThis.__pose = ${JSON.stringify(pose)};
    const f = fly.fisheye; const r = f.render.bind(f);
    f.render = (R, sc, c, sh) => { const P = globalThis.__pose; c.position.set(...P.pos); c.lookAt(...P.at); c.updateMatrixWorld(); return r(R, sc, c, sh); };
    return 1\`);
  const hud = document.querySelector('#hud'); if (hud) hud.style.display = 'none';
  const menu = document.querySelector('#menu'); if (menu) menu.style.display = 'none';
  await sleep(1200);
  return JSON.stringify(__fly.engine);
})()`;

export const setPose = (pose) => `(async () => { await __fly.ask(${JSON.stringify(`globalThis.__pose = ${JSON.stringify(pose)}; return 1`)}); await new Promise((r) => setTimeout(r, 1200)); return JSON.stringify('ok'); })()`;

/** the canvas's pixels right after the engine drew a frame, kept in the page as window.__grab[name] (RGBA bytes) */
export const grab = (name) => `(async () => {
  const cv = document.querySelector('canvas');
  await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(() => {
    const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(cv, 0, 0);
    (window.__grab ??= {})[${JSON.stringify(name)}] = g.getImageData(0, 0, c.width, c.height); res();
  })));
  const d = window.__grab[${JSON.stringify(name)}]; let lit = 0; for (let i = 0; i < d.data.length; i += 4) if (d.data[i] + d.data[i + 1] + d.data[i + 2] > 30) lit++;
  return JSON.stringify({ w: d.width, h: d.height, litShare: +(lit / (d.width * d.height)).toFixed(3) });
})()`;

/** pixels of two grabs that differ by more than `level` (0-255) in any channel, and the largest difference */
export const diff = (a, b, level = 8) => `(() => {
  const A = window.__grab[${JSON.stringify(a)}], B = window.__grab[${JSON.stringify(b)}];
  if (!A || !B || A.width !== B.width || A.height !== B.height) return JSON.stringify({ error: 'no two grabs of one size' });
  let n = 0, max = 0, sum = 0;
  for (let i = 0; i < A.data.length; i += 4) {
    const d = Math.max(Math.abs(A.data[i] - B.data[i]), Math.abs(A.data[i + 1] - B.data[i + 1]), Math.abs(A.data[i + 2] - B.data[i + 2]));
    if (d > ${level}) n++; if (d > max) max = d; sum += d;
  }
  const px = A.width * A.height;
  return JSON.stringify({ pixels: px, differ: n, share: +(n / px).toFixed(5), maxDiff: max, meanDiff: +(sum / px).toFixed(3) });
})()`;
