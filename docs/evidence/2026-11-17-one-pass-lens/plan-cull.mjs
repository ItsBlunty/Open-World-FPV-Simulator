// Traffic the camera cannot see left out: the same picture? One page, the sim frozen (so every mover stands where it
// is), the camera pinned; each view grabbed with the cut and without it (the view cone withheld from the traffic view).
import { diff, grab, setPose } from './probes.mjs';
const poses = {
    street: { pos: [10, 3, -200], at: [60, 6, -205] }, crossing: { pos: [0, 12, -230], at: [40, 0, -180] }, city: { pos: [-9, 26, -164], at: [21, 1, -224] },
    high: { pos: [-9, 420, -14], at: [71, 0, -264] }, low: { pos: [30, 1.5, -215], at: [-40, 2, -214] }
};
export const cases = [{ name: 'cut vs all', url: '/cull/?demo', run: async (api) => {
    await api.ready();
    await api.sleep(6000);
    await api.ask(`const s = fly.session; s.advance = () => {}; s.input = () => {};
      if (fly.cloudsView) { const u = fly.cloudsView.update.bind(fly.cloudsView); fly.cloudsView.update = () => u(7.0); }
      const tv = fly.trafficView, u0 = tv.update.bind(tv); globalThis.__seen = null;
      tv.update = (t, e, look) => { const r = u0(t, e, globalThis.__noCull ? undefined : look); globalThis.__seen = Object.values(tv.meshes).reduce((o, m) => { o.kinds += m.visible && m.count > 0 ? 1 : 0; o.instances += m.visible ? m.count : 0; return o; }, { kinds: 0, instances: 0 }); return r; };
      const f = fly.fisheye, r = f.render.bind(f);
      f.render = (R, sc, c, sh) => { const P = globalThis.__pose; if (P) { c.position.set(...P.pos); c.lookAt(...P.at); c.updateMatrixWorld(); } return r(R, sc, c, sh); };
      return 1`);
    await api.evalIn(`(() => { for (const id of ['#hud', '#menu']) { const e = document.querySelector(id); if (e) e.style.display = 'none'; } return '1'; })()`);
    const out = {};
    for (const [name, pose] of Object.entries(poses)) {
        // the camera is pinned inside the lens's draw, after the traffic view was updated: its cone must be the pinned one
        await api.ask(`globalThis.__pose = ${JSON.stringify(pose)}; const c = fly.view.camera; c.position.set(...__pose.pos); c.lookAt(...__pose.at); c.updateMatrixWorld(); fly.view.update = () => {}; fly.freeCam.apply = () => {}; return 1`);
        await api.ask('globalThis.__noCull = false; return 1'); await api.sleep(700);
        const cut = await api.ask('return globalThis.__seen'); await api.evalIn(grab('cut'));
        if (name === 'street') await api.shot('cull-street.png');
        await api.ask('globalThis.__noCull = true; return 1'); await api.sleep(700);
        const all = await api.ask('return globalThis.__seen'); await api.evalIn(grab('all'));
        out[name] = { drawnWithCut: cut, drawnAll: all, picture: await api.evalIn(diff('cut', 'all')) };
    }
    return out;
} }];
