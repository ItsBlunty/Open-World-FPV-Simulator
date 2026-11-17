// After the Three.js upgrade and the one-pass lens: the other ways of drawing still draw, and the physics check matches.
import { grab } from './probes.mjs';
const look = (extra = 'return 1') => async (api) => {
    const engine = await api.ready();
    await api.sleep(5000);
    const info = await api.ask(`const f = fly.fisheye; return { onePass: f.onePass, faces: f.layout ? f.layout.faces.filter((x) => x.width > 0).length : 0, tick: fly.session.sim.tick }`);
    const extraOut = await api.ask(extra);
    await api.sleep(500);
    return { engine, ...info, extra: extraOut, picture: await api.evalIn(grab('a')) };
};
const B = process.env.BUILD ?? 'onepass';
export const cases = [
    { name: 'selftest', url: `/${B}/?selftest`, run: async (api) => api.evalIn(`(async () => { for (let i = 0; i < 600 && !window.__selftest; i++) await new Promise((r) => setTimeout(r, 200)); const s = window.__selftest; return JSON.stringify(s ? { ok: s.ok, flightOk: s.flightOk, trafficOk: s.trafficOk, hash: String(s.hash).slice(0, 8), traffic: String(s.traffic).slice(0, 8) } : { error: 'no result' }); })()`) },
    { name: 'one pass', url: `/${B}/?demo`, run: look() },
    { name: 'one pass after a resize', url: `/${B}/?demo`, run: look('fly.fisheye.setSize(900, 700); return [fly.fisheye.onePass, fly.fisheye.layout.faces.filter((x) => x.width > 0).map((x) => x.width + "x" + x.height)]') },
    { name: 'webgl 2 backend', url: `/${B}/?demo&webgl`, run: look() },
    { name: 'low spec', url: `/${B}/?demo&lowspec`, run: look() },
    { name: 'chase camera', url: `/${B}/?demo&cam=chase`, run: look() },
    { name: 'fast lens', url: `/${B}/?demo`, settings: { lensDrawing: 'fast' }, run: look() },
    { name: 'no lens', url: `/${B}/?demo`, settings: { lens: 'none' }, run: look() }
];
