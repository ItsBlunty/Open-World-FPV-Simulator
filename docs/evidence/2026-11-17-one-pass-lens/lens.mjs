// Drive Firefox (WebDriver BiDi) or Chrome (CDP) over builds of the sim and run the cases of a plan file.
// usage: node lens.mjs <firefox|firefox-headless|chrome|chrome-headless> <builds root> <plan.mjs> [case name filter]
//   <builds root>: a folder of builds, each a copy of apps/fly/dist (served as /<name>/ on 127.0.0.1:18942)
//   <plan.mjs>: exports `cases`: [{ name, url, settings?, run: async (api) => result }], api = { evalIn, ask, shot, sleep, ready, logs, mouse, key }
// Firefox draws WebGPU only in a real window (headless has no adapter), so `firefox` opens one for the whole plan.
// Its throwaway profile gets privacy.reduceTimerPrecision=false, so page clocks are not rounded to 1 ms while measuring.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [, , which, buildsRoot, planFile, only] = process.argv;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const root = path.resolve(buildsRoot);
const outDir = path.dirname(path.resolve(planFile));
const { cases } = await import(pathToFileURL(path.resolve(planFile)).href);

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.png': 'image/png', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
    const p = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    const file = fs.existsSync(p) && fs.statSync(p).isDirectory() ? path.join(p, 'index.html') : p;
    if (!file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    fs.createReadStream(file).pipe(res);
}).listen(18942, '127.0.0.1');
const base = 'http://127.0.0.1:18942';

const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'lens-'));
const size = (process.env.SIZE ?? '1280x800').split('x');
let proc, evalIn, navigate, close, shot;
const pending = new Map();
let id = 0, ws;
const cmd = (method, params) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
/** what the page logged as an error or warning, and what it threw (Chrome only), for api.logs() */
const logs = [];
const listen = () => { ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    else if (m.method === 'Runtime.exceptionThrown') logs.push('threw: ' + String(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 600));
    else if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || m.params.type === 'warning')) logs.push(m.params.type + ': ' + m.params.args.map((x) => x.value ?? x.description ?? '').join(' ').slice(0, 600));
}; };
if (which.startsWith('firefox')) {
    fs.writeFileSync(path.join(prof, 'user.js'), 'user_pref("privacy.reduceTimerPrecision", false);\n');
    const port = 19339;
    const args = ['-no-remote', '-profile', prof, '--remote-debugging-port', String(port), '-width', size[0], '-height', size[1], 'about:blank'];
    if (which === 'firefox-headless') args.unshift('--headless');
    proc = spawn('C:/Program Files/Mozilla Firefox/firefox.exe', args, { stdio: 'ignore' });
    for (let i = 0; i < 60 && !ws; i++) {
        await sleep(500);
        try { const w = new WebSocket(`ws://127.0.0.1:${port}/session`); await new Promise((res, rej) => { w.onopen = res; w.onerror = rej; }); ws = w; } catch {}
    }
    listen();
    await cmd('session.new', { capabilities: {} });
    const ctx = (await cmd('browsingContext.getTree', {})).result.contexts[0].context;
    navigate = (url) => cmd('browsingContext.navigate', { context: ctx, url, wait: 'complete' });
    evalIn = async (expr) => {
        const r = await cmd('script.evaluate', { expression: expr, target: { context: ctx }, awaitPromise: true });
        if (r.type === 'error' || r.result?.type === 'exception') return { error: JSON.stringify(r.error ?? r.result.exceptionDetails?.text ?? r).slice(0, 600) };
        return JSON.parse(r.result.result.value);
    };
    shot = async (file) => { const r = await cmd('browsingContext.captureScreenshot', { context: ctx }); if (r.result?.data) fs.writeFileSync(path.join(outDir, file), Buffer.from(r.result.data, 'base64')); };
    close = async () => { try { await cmd('browser.close', {}); } catch {} };
} else {
    const port = 19340;
    const args = [`--user-data-dir=${prof}`, '--no-first-run', '--no-default-browser-check', `--remote-debugging-port=${port}`, `--window-size=${size[0]},${size[1]}`, 'about:blank'];
    if (which === 'chrome-headless') args.unshift('--headless=new', '--enable-unsafe-webgpu', '--enable-gpu');
    proc = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', args, { stdio: 'ignore' });
    let target;
    for (let i = 0; i < 40 && !target; i++) {
        await sleep(500);
        try { target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page'); } catch {}
    }
    ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((res) => { ws.onopen = res; });
    listen();
    await cmd('Page.enable', {});
    await cmd('Runtime.enable', {});
    navigate = async (url) => { await cmd('Page.navigate', { url }); await sleep(1500); };
    evalIn = async (expr) => {
        const r = await cmd('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
        if (r.result?.exceptionDetails) return { error: String(r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text).slice(0, 600) };
        return JSON.parse(r.result.result.value);
    };
    shot = async (file) => { const r = await cmd('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(outDir, file), Buffer.from(r.result.data, 'base64')); };
    close = async () => { try { await cmd('Browser.close', {}); } catch {} };
}

const READY = `for (let i = 0; i < 300 && !(window.__fly && !__fly.engine.includes('starting')); i++) await new Promise((r) => setTimeout(r, 100));`;
const api = {
    sleep, shot,
    logs: () => logs.splice(0),
    evalIn,
    /** run code in the engine (`fly` in scope), cloned result back */
    ask: (code) => evalIn(`(async () => JSON.stringify(await __fly.ask(${JSON.stringify(code)})))()`),
    /** real input, Chrome only (CDP Input.dispatchMouseEvent / dispatchKeyEvent): a click that can capture the mouse, Ctrl+Z */
    mouse: (type, x, y, o = {}) => cmd('Input.dispatchMouseEvent', { type, x, y, button: 'none', buttons: 0, clickCount: type === 'mouseMoved' ? 0 : 1, ...o }),
    key: (type, o) => cmd('Input.dispatchKeyEvent', { type, ...o }),
    /** wait until the engine has started */
    ready: () => evalIn(`(async () => { ${READY} return JSON.stringify(window.__fly ? __fly.engine : 'no engine'); })()`)
};
try {
    for (const c of cases) {
        if (only && !c.name.includes(only)) continue;
        await navigate(base + c.url);
        // every case starts from its own settings (or the defaults): the profile keeps them from one case to the next
        const had = await evalIn(`(() => { const had = localStorage.getItem('owfpv.settings') !== null; ${c.settings ? `localStorage.setItem('owfpv.settings', JSON.stringify(${JSON.stringify({ version: 1, ...c.settings })}));` : `localStorage.removeItem('owfpv.settings');`} return JSON.stringify(had); })()`);
        if (c.settings || had) await navigate(base + c.url);
        let out;
        try { out = await c.run(api); } catch (e) { out = { error: String(e) }; }
        console.log(JSON.stringify({ browser: which, case: c.name, ...out }));
    }
} finally {
    await close();
    await sleep(1000);
    try { proc.kill(); } catch {}
    server.close();
    try { fs.rmSync(prof, { recursive: true, force: true }); } catch {}
}
