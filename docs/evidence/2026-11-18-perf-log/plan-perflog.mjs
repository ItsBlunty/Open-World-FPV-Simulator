// The performance log in the browser: fly the scripted demo (no radio in headless Chrome) for 25 s, then read what was
// kept in IndexedDB, open Settings > Graphics, read the list and take the CSV the Download button makes.
const READ = `(async () => {
  const db = await new Promise((res, rej) => { const r = indexedDB.open('owfpv-perf'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const all = await new Promise((res) => { const r = db.transaction('visits').objectStore('visits').getAll(); r.onsuccess = () => res(r.result); });
  return JSON.stringify(all.map((v) => ({ id: v.id, rows: v.rows.length, first: v.rows.slice(0, 3), last: v.rows[v.rows.length - 1], header: v.header, inputs: v.inputs, frames: v.hist.reduce((a, b) => a + b, 0) })));
})()`;
const page = `const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const click = async (t) => { const b = [...document.querySelectorAll('button')].filter((x) => x.offsetParent !== null && x.textContent.trim().startsWith(t)).pop(); if (!b) return false; b.click(); await sleep(600); return true; };`;
export const cases = [{ name: 'perf log', url: '/perflog/?demo', run: async (api) => {
    await api.ready();
    const out = {};
    await api.sleep(25000);
    out.keptAfter25s = await api.evalIn(READ);
    out.settings = await api.evalIn(`(async () => { ${page}
      dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true })); await sleep(600);
      const a = await click('Settings'); const b = await click('Graphics'); await sleep(800);
      const list = document.querySelector('.perf-logs');
      list?.scrollIntoView();
      return JSON.stringify({ a, b, list: list?.innerText ?? null }); })()`);
    await api.shot('perflog-settings.png');
    out.csv = await api.evalIn(`(async () => { ${page}
      let text = null; const orig = URL.createObjectURL;
      URL.createObjectURL = (blob) => { blob.text().then((t) => { text = t; }); return orig.call(URL, blob); };
      let name = null; const click0 = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function () { name = this.download; };
      await click('Download'); await sleep(500);
      HTMLAnchorElement.prototype.click = click0; URL.createObjectURL = orig;
      return JSON.stringify({ name, head: text?.split('\\n').slice(0, 24) }); })()`);
    out.logs = api.logs();
    return out;
} }];
