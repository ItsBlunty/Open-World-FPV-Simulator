import { freeze, setPose } from './probes.mjs';
const poses = { city: { pos: [-9, 26, -164], at: [21, 1, -224] }, high: { pos: [-9, 420, -14], at: [71, 0, -264] }, street: { pos: [10, 3, -200], at: [60, 6, -205] }, cloud: { pos: [-9, 200, -14], at: [300, 230, -300] } };
export const cases = [['one', '/onepass/?demo'], ['each', '/onepass/?demo&facepasses']].map(([b, url]) => ({ name: b, url, run: async (api) => {
    const engine = await api.evalIn(freeze(poses.city));
    const out = { engine, onePass: await api.ask('return [fly.fisheye.onePass, fly.fisheye.layout.faces.map((f) => f.width + "x" + f.height)]') };
    for (const [name, pose] of Object.entries(poses)) { await api.evalIn(setPose(pose)); await api.shot(`${b}-${name}.png`); }
    out.errors = await api.evalIn(`(() => JSON.stringify((window.__errors ?? []).slice(0, 5)))()`);
    return out;
} }));
