// Where a frame's CPU time goes: the engine's frame function as a whole, and inside it the sim, each view's update and
// each kind of renderer.render() call (time of its own, without the calls nested in it), over 10 s of the scripted ?demo.
const parts = `
  const R = fly.renderer, T = globalThis.__parts = { ms: {}, frames: 0 }, stack = [];
  const timed = (label, f) => function (...a) {
    const t0 = performance.now(); stack.push(0);
    try { return f.apply(this, a); }
    finally { const dt = performance.now() - t0, inner = stack.pop(); T.ms[label] = (T.ms[label] || 0) + dt - inner; if (stack.length) stack[stack.length - 1] += dt; }
  };
  const wrap = (obj, name, label) => { if (obj && typeof obj[name] === 'function') obj[name] = timed(label, obj[name]); };
  wrap(fly.session, 'advance', 'sim (physics, traffic rules)');
  wrap(fly.trafficView, 'update', 'traffic view'); for (const v of fly.trainViews) wrap(v, 'update', 'train views');
  wrap(fly.airView, 'update', 'airport view'); wrap(fly.craneView, 'update', 'crane view'); wrap(fly.buildingsView, 'update', 'buildings view');
  wrap(fly.cloudsView, 'update', 'clouds view'); wrap(fly.cloudsView, 'drawShadow', 'clouds shadow draw'); wrap(fly.lightsView, 'update', 'airport lights');
  wrap(fly.collectView, 'update', 'golden props'); wrap(fly.view, 'update', 'camera'); wrap(fly.sun, 'follow', 'sun follow');
  const r0 = R.render;
  R.render = function (scene, camera) {
    const label = camera.isArrayCamera ? 'draw: lens faces (one pass)' : scene !== fly.scene ? 'draw: lens pass / other quad' : camera.isOrthographicCamera ? 'draw: sun shadow map' : 'draw: scene, one camera';
    return timed(label, r0).call(this, scene, camera);
  };
  const loop = R._animation.getAnimationLoop();
  R._animation.setAnimationLoop(timed('(rest of the frame function)', function (...a) { T.frames++; return loop.apply(this, a); }));
  return 1`;
const run = async (api) => {
    await api.ready();
    await api.sleep(4000);
    const hooked = await api.ask(parts);
    await api.sleep(10000);
    const r = await api.ask('const T = globalThis.__parts; return { frames: T.frames, ms: T.ms }');
    if (!r || !r.ms) return { hooked, r };
    const rows = Object.entries(r.ms).map(([k, v]) => [k, +(v / r.frames).toFixed(3)]).sort((a, b) => b[1] - a[1]);
    return { fps: +(r.frames / 10).toFixed(1), frameFunctionMs: +rows.reduce((s, x) => s + x[1], 0).toFixed(2), parts: rows };
};
export const cases = [
    { name: 'all traffic drawn (?alltraffic)', url: '/cull/?demo&alltraffic', run },
    { name: 'traffic out of view left out', url: '/cull/?demo', run },
    { name: 'no traffic at all (cars, people, trains, airport off)', url: '/cull/?demo', settings: { cars: false, people: false, train: false, air: false }, run }
];
