// A Chromium without a window for the tools that draw: muted, its own empty profile, gone when the tool ends. Playwright's, or CHROME=<path>.
// nvidia: on an NVIDIA card, and refuses any other; else in software. Nothing ever runs on the graphics inside a processor.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/** { ev(expression) in the page, c(method, params) of the DevTools protocol, until(expression), stop(), card } */
export async function browser(url, { nvidia = false, wide = 1280, high = 720 } = {}) {
  const bin = process.env.CHROME ?? fs.globSync(path.join(os.homedir(), '.cache/ms-playwright/chromium-*/chrome-linux*/chrome')).at(-1);
  if (!bin) throw new Error('no Chromium: npx playwright install chromium, or CHROME=<path>');
  const own = fs.mkdtempSync(path.join(os.tmpdir(), 'fronts-')), env = { ...process.env };
  if (nvidia) Object.assign(env, { VK_DRIVER_FILES: '/usr/share/vulkan/icd.d/nvidia_icd.json', VK_ICD_FILENAMES: '/usr/share/vulkan/icd.d/nvidia_icd.json', __EGL_VENDOR_LIBRARY_FILENAMES: '/usr/share/glvnd/egl_vendor.d/10_nvidia.json' });
  const gpu = nvidia ? ['--use-angle=vulkan', '--enable-features=Vulkan', '--disable-vulkan-surface', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
  const b = spawn(bin, ['--headless=new', '--mute-audio', '--no-first-run', `--window-size=${wide},${high}`, `--user-data-dir=${own}`, '--remote-debugging-port=0', ...gpu, 'about:blank'], { stdio: 'ignore', env });
  const stop = () => { b.kill('SIGKILL'); try { fs.rmSync(own, { recursive: true, force: true, maxRetries: 5 }); } catch { /* a file it still holds */ } };
  process.on('exit', stop);
  let page; for (let i = 0; i < 80 && !page; i++) { await new Promise((r) => setTimeout(r, 250)); try { const port = fs.readFileSync(path.join(own, 'DevToolsActivePort'), 'utf8').split('\n')[0]; page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page'); } catch { /* not yet */ } }
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r) => { ws.onopen = r; });
  let id = 0; const wait = new Map(), c = (method, params = {}) => new Promise((r) => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.method === 'Runtime.exceptionThrown') console.error(d.params.exceptionDetails.exception?.description); if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') console.error(...d.params.args.map((a) => a.value ?? a.description)); wait.get(d.id)?.(d.result); wait.delete(d.id); };
  const ev = async (expression) => { const r = await c('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value; };
  await c('Runtime.enable'); await c('Emulation.setDeviceMetricsOverride', { width: wide, height: high, deviceScaleFactor: 1, mobile: false });
  const card = await ev("(() => { const g = document.createElement('canvas').getContext('webgl2'), x = g?.getExtension('WEBGL_debug_renderer_info'); return g ? g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER) : 'none'; })()");
  if (nvidia !== /nvidia/i.test(card)) { stop(); throw new Error(`drawn by another card than asked for: ${card}`); } // (before the game is loaded)
  await c('Page.navigate', { url });
  return { ev, c, stop, card,
    /** Waits until this is true in the page. */
    async until(what, seconds = 60) { for (const end = Date.now() + seconds * 1000; Date.now() < end;) { if (await ev(what).catch(() => false)) return true; await new Promise((r) => setTimeout(r, 200)); } return false; } };
}
