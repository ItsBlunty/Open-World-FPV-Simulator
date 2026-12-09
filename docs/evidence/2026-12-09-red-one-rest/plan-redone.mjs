// The merged build in headless Chrome (WebGPU): the determinism self-test, and the red one's FPV view at its lens
// (camera position, near plane, one-pass lens) against the Nazgul's, flying the scripted ?demo sticks.
// Run: node docs/evidence/2026-11-17-one-pass-lens/lens.mjs chrome-headless <builds root> docs/evidence/2026-12-09-red-one-rest/plan-redone.mjs
const B = process.env.BUILD ?? 'cur';
const look = (file) => async (api) => {
    const engine = await api.ready();
    await api.sleep(6000);
    const info = await api.ask(`const v = fly.view ?? null; const sim = fly.session.sim; return { quad: sim.p.spheres.length / 4 + ' spheres', lens: sim.p.cameraLens, rest: sim.p.rest, near: v ? v.camera.near : null, onePass: fly.fisheye.onePass, faceNear: fly.fisheye.cams ? fly.fisheye.cams.map((c) => c.near) : null, tick: sim.tick }`);
    await api.shot(file);
    return { engine, ...info, errors: (await api.logs()).filter((l) => /error/i.test(l.level ?? l.type ?? '')) };
};
export const cases = [
    { name: 'selftest', url: `/${B}/?selftest`, run: async (api) => api.evalIn(`(async () => { for (let i = 0; i < 600 && !window.__selftest; i++) await new Promise((r) => setTimeout(r, 200)); const s = window.__selftest; return JSON.stringify(s ? { ok: s.ok, flightOk: s.flightOk, trafficOk: s.trafficOk, hash: String(s.hash).slice(0, 8), traffic: String(s.traffic).slice(0, 8) } : { error: 'no result' }); })()`) },
    { name: 'red one fpv', url: `/${B}/?demo`, settings: { quad: 'redone-6s' }, run: look('redone-fpv.png') },
    { name: 'nazgul fpv', url: `/${B}/?demo`, settings: { quad: 'nazgulf5v3-6s' }, run: look('nazgul-fpv.png') }
];
