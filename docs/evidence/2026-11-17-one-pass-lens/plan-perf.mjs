// The frame graph: off by default, F2 shows it, it fills with numbers, the setting is kept, F2 hides it.
const B = process.env.BUILD ?? 'perf';
const page = `const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); const click = async (t) => { const b = [...document.querySelectorAll('button')].filter((x) => x.offsetParent !== null && x.textContent.trim().startsWith(t)).pop(); if (b) b.click(); await sleep(400); };
  const perf = () => { const e = document.querySelector('#hud .perf'); return { shown: !!e && !e.hidden, cells: e ? [...e.querySelectorAll('.grid b, .work, .scale')].map((c) => c.textContent) : [] }; };
  const key = () => dispatchEvent(new KeyboardEvent('keydown', { code: 'F2', key: 'F2', cancelable: true }));`;
export const cases = [{ name: 'frame graph', url: `/${B}/?demo`, run: async (api) => {
    await api.ready(); await api.sleep(1200);
    const out = await api.evalIn(`(async () => { ${page}
      await click('Start flying'); await sleep(1500);
      const o = { atFirst: perf() };
      key(); await sleep(4000);
      o.afterF2 = perf(); o.saved = JSON.parse(localStorage.getItem('owfpv.settings')).perfGraph;
      return JSON.stringify(o); })()`);
    await api.shot('perf-graph.png');
    out.afterSecondF2 = await api.evalIn(`(async () => { ${page} key(); await sleep(300); return JSON.stringify({ ...perf(), saved: JSON.parse(localStorage.getItem('owfpv.settings')).perfGraph }); })()`);
    return out;
} }];
