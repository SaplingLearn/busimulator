// How long the start takes, stage by stage, and what a frame costs.
//
//   npm run build && node tools/measure_load.cjs [--load] [--frames] [--layers] [--profile] [--json=out.json] [--dist=dist]
//                  [--only=view,view] [--quality=high] [--runs=3] [--shots=dir]
//
// Serves the built game itself, as a static host would (gzip for text, data and models), so nothing
// else has to run. Without a switch: --load --frames --layers.
//
//   --load     opens the page with an empty cache under three machines (LINKS) and prints when each
//              stage ended: downloads by file, the performance marks 'load:*' of src/main.js, the
//              longest tasks, the first frame and the first moment the player can walk. "can walk" is
//              measured, not claimed (the slowed processor leaves workers at full speed): W is held from the start and the time is when the player moves.
//   --profile  with --load: the functions that take the main thread, from the CPU profiler
//   --frames   the busiest views (VIEWS): main-thread milliseconds by system, draw calls, triangles,
//              bytes allocated for each frame
//   --layers   how many times each pixel of those views is shaded; --shares adds by which meshes (slow)
//   --shots    a picture of each view, everything frozen, for tools/measure_culling.cjs --compare
//   --draw     really draw while timing. Without it --load and --frames throw the draw calls away
//              (compiling, uploads and clears still happen), so that a processor that also has to be
//              the graphics card does not drown everything else
//
// WHAT CAN BE TRUSTED on a machine without a graphics card (SwiftShader draws on the processor):
//   yes  bytes, order of the stages, main-thread work of our own code (compare runs on one machine
//        only), draw calls, triangles, shaded layers, bytes allocated
//   no   frames per second, shader compiling, uploads, anything that waits for the GPU: the drawing
//        takes processor time from the page. 'render' is three.js's own work plus handing the
//        commands over; it is inflated here but its order between two versions holds.
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { chromium } = require('playwright');

const flag = (name, def) => { const a = process.argv.find((s) => s === `--${name}` || s.startsWith(`--${name}=`)); return a ? (a.includes('=') ? a.slice(a.indexOf('=') + 1) : true) : def; };
const DIST = path.resolve(flag('dist', path.join(__dirname, '..', 'dist')));
const all = !flag('load') && !flag('frames') && !flag('layers') && !flag('shots');
const QUALITY = flag('quality', 'high');
const RUNS = Number(flag('runs', 3));

// down in bits a second, round trip in ms, processor slowed by
const LINKS = {
  'normal': { down: 100e6, rtt: 20, cpu: 1 },
  'slow link': { down: 10e6, rtt: 60, cpu: 1 },
  'slow link and processor': { down: 10e6, rtt: 60, cpu: 4 },
};

// the ten busiest: lng lat yaw eye pitch hour
const VIEWS = {
  'kenmore-18': 'lng=-71.0955&lat=42.34885&yaw=90&eye=1.7&pitch=2&hour=18',
  'kenmore-east-18': 'lng=-71.0968&lat=42.34893&yaw=-90&eye=1.7&pitch=2&hour=18',
  'bridge-east-8': 'lng=-71.1105&lat=42.35077&yaw=-90&eye=1.7&pitch=2&hour=8.5',
  'bridge-west-8': 'lng=-71.1105&lat=42.35077&yaw=90&eye=1.7&pitch=2&hour=8.5',
  'central-east-13': 'lng=-71.1062&lat=42.34992&yaw=-95&eye=1.7&pitch=2&hour=13',
  'central-west-13': 'lng=-71.1062&lat=42.34992&yaw=85&eye=1.7&pitch=2&hour=13',
  'east-west-17': 'lng=-71.1005&lat=42.34937&yaw=80&eye=1.7&pitch=2&hour=17.5',
  'packards-17': 'lng=-71.1262&lat=42.35185&yaw=-90&eye=1.7&pitch=2&hour=17.5',
  'central-night': 'lng=-71.1062&lat=42.34992&yaw=-95&eye=1.65&pitch=-12&hour=21',
  'down-13': 'lng=-71.1062&lat=42.34992&yaw=-95&eye=1.65&pitch=-35&hour=13',
};
const EXTRA_SHOTS = { overview: 'view=street&lng=-71.1125&lat=42.3492&yaw=-70&eye=90&pitch=-18&hour=13', river: 'view=street&lng=-71.1008&lat=42.35478&yaw=-70&eye=1.7&pitch=2&hour=13', 'side-street': 'view=street&lng=-71.10358&lat=42.35005&yaw=-2&eye=1.7&pitch=2&hour=13', top: 'view=top&hour=13' };

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.bin': 'application/octet-stream', '.glb': 'model/gltf-binary', '.css': 'text/css', '.wasm': 'application/wasm', '.png': 'image/png' };
const packed = new Map();
// The slow line is made here, not by the browser's own throttling, which leaves workers out: every
// answer waits one round trip, and all answers under way share the line in turns.
const line = { link: null, open: [], files: [], timer: null };
function send(res, body) {
  if (!line.link) return res.end(body);
  setTimeout(() => { line.open.push({ res, body, at: 0 }); line.last ??= performance.now(); line.timer ??= setInterval(pump, 4); }, line.link.rtt);
}
function pump() {
  if (!line.link) { for (const r of line.open.splice(0)) r.res.destroy(); clearInterval(line.timer); line.timer = line.last = null; return; } // the page is closed, with files still on their way (src/close-later.js)
  const now = performance.now();
  let room = ((now - line.last) / 1000) * (line.link.down / 8) + (line.rest ?? 0);
  line.last = now;
  while (room >= 1400 && line.open.length) {
    const r = line.open.shift(), n = Math.min(1400, r.body.length - r.at);
    r.res.write(r.body.subarray(r.at, r.at + n)); r.at += n; room -= n;
    if (r.at < r.body.length) line.open.push(r); else r.res.end();
  }
  line.rest = line.open.length ? room : 0;
  if (!line.open.length) { clearInterval(line.timer); line.timer = null; line.last = null; }
}
function serve() {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0]);
    const file = path.join(DIST, url === '/' ? 'index.html' : url);
    if (!file.startsWith(DIST) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); return res.end(); }
    let body = packed.get(file);
    if (!body) packed.set(file, (body = zlib.gzipSync(fs.readFileSync(file), { level: 6 })));
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'content-encoding': 'gzip', 'content-length': body.length, 'cache-control': 'max-age=3600' });
    line.files.push([url, body.length]);
    send(res, body);
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok(server)));
}

const LAUNCH = { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--js-flags=--expose-gc', '--enable-precise-memory-info'] };
const NO_DRAW = () => { // while window.__noDraw is set
  window.__noDraw = true;
  const P = WebGL2RenderingContext.prototype, get = P.getExtension;
  const stub = (o, f) => { const was = o[f]; o[f] = function (...a) { if (!window.__noDraw) was.apply(this, a); }; };
  for (const f of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) stub(P, f);
  let done = false;
  P.getExtension = function (n) {
    const e = get.call(this, n);
    if (e && n === 'WEBGL_multi_draw' && !done) {
      done = true;
      for (const f of ['multiDrawArraysWEBGL', 'multiDrawElementsWEBGL', 'multiDrawArraysInstancedWEBGL', 'multiDrawElementsInstancedWEBGL']) stub(Object.getPrototypeOf(e), f);
    }
    return e;
  };
};
const pad = (s, n) => String(s).padEnd(n), num = (x, n = 8, d = 0) => (x == null || Number.isNaN(x) ? '-' : x.toFixed(d)).padStart(n);
const median = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
const result = {};

async function oneLoad(browser, base, link, profile) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  page.on('console', (m) => { if (/warning|error/.test(m.type()) && !/GPU stall/.test(m.text())) console.log('[console]', m.text()); });
  const cdp = await context.newCDPSession(page);
  line.link = link; line.files = [];
  if (link.cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: link.cpu });
  if (!flag('draw')) await page.addInitScript(NO_DRAW);
  await page.addInitScript(() => {
    performance.setResourceTimingBufferSize(500);
    window.__long = [];
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__long.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true });
    // W held down from the start: the first time the player's place changes is when one can walk
    let start = null;
    const poll = () => {
      const p = window.__sim?.player?.position;
      if (p) {
        dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'w', bubbles: true }));
        document.getElementById('view')?.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'w', bubbles: true }));
        start ??= [p.x, p.z];
        if (Math.hypot(p.x - start[0], p.z - start[1]) > 0.02) { window.__walk = performance.now(); return; }
      }
      requestAnimationFrame(poll);
    };
    requestAnimationFrame(poll);
  });
  if (profile) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await cdp.send('Profiler.start'); }
  await page.goto(`${base}/play.html?quality=${QUALITY}&hour=13`, { waitUntil: 'commit' });
  await page.waitForFunction(() => window.__walk, null, { timeout: 280000, polling: 100 });
  const walkProfile = profile ? (await cdp.send('Profiler.stop')).profile : null;
  // the far world may still be coming in: 'complete' is set once everything is there
  await page.waitForFunction(() => performance.getEntriesByName('load:complete').length || !window.__sim.loading, null, { timeout: 280000, polling: 100 });
  const r = await page.evaluate(() => ({
    walk: window.__walk,
    marks: performance.getEntriesByType('mark').filter((m) => m.name.startsWith('load:')).map((m) => [m.name.slice(5), m.startTime]),
    files: performance.getEntriesByType('resource').map((e) => ({ name: e.name.replace(location.origin, ''), start: e.startTime, end: e.responseEnd, bytes: e.encodedBodySize })),
    long: window.__long,
  }));
  await context.close();
  line.link = null;
  return { ...r, profile: walkProfile, sent: line.files };
}

function selfTimes(profile, top = 45) {
  const self = new Map(), byId = new Map(profile.nodes.map((n) => [n.id, n]));
  profile.samples.forEach((id, i) => {
    const f = byId.get(id).callFrame, name = `${f.functionName || '(anonymous)'} ${f.url.split('/').pop()}:${f.lineNumber + 1}:${f.columnNumber}`;
    self.set(name, (self.get(name) ?? 0) + (profile.timeDeltas[i] ?? 0) / 1000);
  });
  return [...self].sort((a, b) => b[1] - a[1]).slice(0, top);
}

async function load(browser, base) {
  result.load = {};
  for (const [name, link] of Object.entries(LINKS)) {
    if (flag('link') && flag('link') !== name) continue;
    const runs = [];
    for (let i = 0; i < RUNS; i++) runs.push(await oneLoad(browser, base, link, flag('profile') && i === 0));
    const r = runs.find((x) => x.walk === median(runs.map((y) => y.walk)));
    const before = r.files.filter((f) => f.start < r.walk), kb = (l) => l.reduce((s, f) => s + f.bytes, 0) / 1024;
    console.log(`\n== ${name}: ${link.down / 1e6} Mbit/s, ${link.rtt} ms, processor / ${link.cpu} ==  can walk at ${Math.round(r.walk)} ms (runs: ${runs.map((x) => Math.round(x.walk)).join(', ')})`);
    console.log('  stage                 ended at    took');
    let last = 0;
    for (const [m, t] of r.marks) { console.log(`  ${pad(m, 20)} ${num(t)}${num(t - last)}`); last = t; }
    console.log(`  files begun before walking: ${kb(before.filter((f) => f.end <= r.walk)).toFixed(0)} KB finished; sent in all, workers' files too: ${(r.sent.reduce((a, f) => a + f[1], 0) / 1024).toFixed(0)} KB`);
    for (const f of r.files) console.log(`    ${pad(f.name.split('?')[0], 52)} ${num(f.start)} -> ${num(f.end)}  ${num(f.bytes / 1024, 7)} KB`);
    const long = r.long.filter((l) => l[0] < r.walk);
    console.log(`  tasks over 50 ms before walking: ${long.length}, together ${Math.round(long.reduce((s, l) => s + l[1], 0))} ms, longest ${Math.round(Math.max(0, ...long.map((l) => l[1])))} ms; longest after: ${Math.round(Math.max(0, ...r.long.filter((l) => l[0] >= r.walk).map((l) => l[1])))} ms`);
    // the pauses a walking player feels, and what was being made (the mark that came next)
    const after = r.long.filter((l) => l[0] >= r.walk), next = (t) => r.marks.find(([, m]) => m >= t)?.[0] ?? 'afterwards';
    console.log(`  tasks over 50 ms after walking: ${after.length}, together ${Math.round(after.reduce((s, l) => s + l[1], 0))} ms: ${after.map((l) => `${Math.round(l[1])} ${next(l[0])}`).join(', ')}`);
    const p = runs.find((x) => x.profile)?.profile;
    if (p) for (const [f, ms] of selfTimes(p)) console.log(`    ${num(ms, 7, 1)} ms  ${f}`);
    result.load[name] = { walk: r.walk, pauses: after.map((l) => [l[1], next(l[0])]), runs: runs.map((x) => x.walk), marks: r.marks, kbBefore: kb(before.filter((f) => f.end <= r.walk)), kb: kb(r.files) };
  }
}

const url = (base, q, t = 40) => `${base}/play.html?${q.includes('view=') ? q : 'view=street&' + q}${t === '' ? '' : `&t=${t}`}&quality=${QUALITY}`;
const settle = (page, n) => page.evaluate((n) => new Promise((ok) => { let k = 0; const f = () => (++k >= n ? ok() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
async function open(page, address) {
  await page.goto(address);
  await page.waitForFunction(() => window.__sim && window.__sim.frame.calls > 0 && !window.__sim.loading, null, { timeout: 180000 });
  // until the close tier has streamed in
  await page.waitForFunction(() => !(window.__sim.close?.numbers?.waiting > 0), null, { timeout: 60000 });
  await settle(page, 12);
}
/** To another view in the page that is already open: seconds saved for each, and the same world. */
async function visit(page, base, q, tail = '', t = 40) {
  if (page.url() === 'about:blank' || q.includes('view=top')) return open(page, url(base, q, t) + tail);
  await page.evaluate((q) => {
    const S = window.__sim, p = S.ctx.params;
    for (const [k, v] of new URLSearchParams(q)) p.set(k, v);
    S.clock.setHours(Number(new URLSearchParams(q).get('hour')));
  }, q);
  await settle(page, 8);
  await page.waitForFunction(() => !(window.__sim.close?.numbers?.waiting > 0), null, { timeout: 60000 });
  await settle(page, 6);
}
const views = () => Object.entries(VIEWS).filter(([n]) => !flag('only') || flag('only').split(',').includes(n));

async function frames(browser, base) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  if (!flag('draw')) await page.addInitScript(NO_DRAW);
  result.frames = {};
  let head = false;
  for (const [name, q] of views()) {
    await visit(page, base, q, '', ''); // no &t: moving, the systems must work
    const r = await page.evaluate(async () => {
      const s = window.__sim, sum = {}, add = (k, ms) => { sum[k] = (sum[k] ?? 0) + ms; };
      let inside = 0;
      const wrap = (o, f, k) => {
        if (!o || typeof o[f] !== 'function') return;
        const was = o[f];
        o[f] = function (...a) { if (inside) return was.apply(this, a); inside = 1; const t = performance.now(); try { return was.apply(this, a); } finally { add(k, performance.now() - t); inside = 0; } };
      };
      wrap(s.transit, 'update', 'transit'); wrap(s.player, 'update', 'player'); wrap(s.ctx.signals, 'update', 'signals');
      for (const k of ['traffic', 'people', 'dayNight', 'markings', 'cityLights', 'culling', 'treesLandscape', 'streetFurniture']) wrap(s.systems[k], 'update', k);
      wrap(s.close, 'update', 'closeTier'); wrap(s.renderer, 'render', 'render'); wrap(s.ao, 'render', 'ao');
      const N = 120, info = { calls: 0, tris: 0, maxCalls: 0, maxTris: 0 };
      // the page is drawn by hand from here, without waiting for the screen
      const frame = () => new Promise((ok) => requestAnimationFrame(ok));
      for (let i = 0; i < 10; i++) await frame();
      for (const k in sum) sum[k] = 0;
      gc?.(); const h0 = performance.memory.usedJSHeapSize; let grown = 0, h = h0;
      for (let i = 0; i < N; i++) {
        await frame();
        const now = performance.memory.usedJSHeapSize; if (now > h) grown += now - h; h = now;
        info.calls += s.frame.calls; info.tris += s.frame.triangles;
        info.maxCalls = Math.max(info.maxCalls, s.frame.calls); info.maxTris = Math.max(info.maxTris, s.frame.triangles);
      }
      for (const k in sum) sum[k] /= N;
      return { sum, calls: info.calls / N, tris: info.tris / N, maxCalls: info.maxCalls, maxTris: info.maxTris, kb: grown / N / 1024 };
    });
    const keys = ['player', 'transit', 'traffic', 'people', 'dayNight', 'markings', 'cityLights', 'culling', 'closeTier', 'treesLandscape', 'streetFurniture', 'render', 'ao'];
    if (!head) { head = true; console.log(`\n== frames, ${QUALITY}: main-thread ms by system ==\n${pad('view', 17)} ${keys.map((k) => k.slice(0, 8).padStart(8)).join(' ')}    total  calls  (max)   triangles     (max)  KB/frame`); }
    const total = keys.reduce((a, k) => a + (r.sum[k] ?? 0), 0);
    console.log(`${pad(name, 17)} ${keys.map((k) => num(r.sum[k] ?? 0, 8, 2)).join(' ')} ${num(total, 8, 2)} ${num(r.calls, 6)} ${num(r.maxCalls, 6)} ${num(r.tris, 11)} ${num(r.maxTris, 9)} ${num(r.kb, 9)}`);
    result.frames[name] = { ...r, total };
  }
  await page.close();
}

// Every fragment shader is made to write one 1/64 and every blend to add, so the picture counts how
// often each sample was shaded. Discards, depth and stencil tests stay as they are.
const COUNT_LAYERS = () => {
  const P = WebGL2RenderingContext.prototype, src = P.shaderSource;
  P.shaderSource = function (sh, text) {
    if (window.__countLayers && /\bpc_fragColor\b/.test(text) && this.getShaderParameter(sh, this.SHADER_TYPE) === this.FRAGMENT_SHADER) {
      const at = text.lastIndexOf('}');
      text = text.slice(0, at) + '\npc_fragColor = vec4(0.015625);\n' + text.slice(at);
    }
    return src.call(this, sh, text);
  };
  const en = P.enable, dis = P.disable;
  P.disable = function (c) { if (window.__countLayers && c === this.BLEND) { en.call(this, c); return orig.call(this, this.ONE, this.ONE, this.ONE, this.ONE); } return dis.call(this, c); };
  const orig = P.blendFuncSeparate;
  for (const f of ['blendFunc', 'blendFuncSeparate']) { P[f] = function () { return orig.call(this, this.ONE, this.ONE, this.ONE, this.ONE); }; }
  const eq = P.blendEquation; P.blendEquation = function () { return eq.call(this, this.FUNC_ADD); };
  P.blendEquationSeparate = function () { return eq.call(this, this.FUNC_ADD); };
  window.__countLayers = true;
};
async function layers(browser, base) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await context.addInitScript(COUNT_LAYERS);
  result.layers = {};
  console.log(`\n== shaded layers a pixel, ${QUALITY} ==\n${pad('view', 17)}   mean   95 %   most   biggest shares`);
  const list = views();
  const next = async () => { const page = await context.newPage(); for (let v; (v = list.shift());) await one(page, ...v); };
  const one = async (page, name, q) => {
    await visit(page, base, q, '&ao=0&pixels=300000&shadows=0');
    const r = await page.evaluate((shares) => {
      const s = window.__sim, R = s.renderer, t = s.target, gl = R.getContext();
      const buf = new Uint16Array(t.width * t.height * 4), rt = new s.THREE.WebGLRenderTarget(t.width, t.height, { type: s.THREE.HalfFloatType, stencilBuffer: t.stencilBuffer });
      const bg = s.scene.background, fog = s.scene.fog; s.scene.background = null;
      R.setClearColor(0, 0);
      const count = () => {
        R.setRenderTarget(rt); gl.enable(gl.BLEND); gl.blendFunc(1, 1); R.clear(); R.render(s.scene, s.camera);
        R.readRenderTargetPixels(rt, 0, 0, t.width, t.height, buf);
        const v = [];
        for (let i = 0; i < buf.length; i += 4) v.push(s.THREE.DataUtils.fromHalfFloat(buf[i]) * 64);
        return v;
      };
      const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length;
      const v = count(), m = mean(v), sorted = [...v].sort((a, b) => a - b);
      const list = [];
      s.scene.traverseVisible((o) => { if ((o.isMesh || o.isPoints || o.isLine) && o.layers.test(s.camera.layers)) list.push(o); });
      const share = [];
      // colour writes off, depth kept: what is left is what the others shade
      for (const o of shares ? list : []) {
        const mats = [].concat(o.material), was = mats.map((x) => x.colorWrite);
        mats.forEach((x) => { x.colorWrite = false; });
        share.push([o.name || o.material.name || o.type, m - mean(count())]);
        mats.forEach((x, i) => { x.colorWrite = was[i]; });
      }
      share.sort((a, b) => b[1] - a[1]);
      s.scene.background = bg; R.setRenderTarget(null);
      return { mean: m, p95: sorted[Math.floor(sorted.length * 0.95)], max: sorted[sorted.length - 1], share: share.slice(0, 9) };
    }, Boolean(flag('shares')));
    console.log(`${pad(name, 17)} ${num(r.mean, 6, 2)} ${num(r.p95, 6)} ${num(r.max, 6)}   ${r.share.map(([n, x]) => `${n} ${x.toFixed(2)}`).join(', ')}`);
    result.layers[name] = r;
  };
  await Promise.all([next(), next(), next()]);
  await context.close();
}

async function shots(browser, base, dir) {
  fs.mkdirSync(dir, { recursive: true });
  const list = [...Object.entries(VIEWS), ...Object.entries(EXTRA_SHOTS)].filter(([n]) => !flag('only') || flag('only').split(',').includes(n));
  // fixed shares, so that a page always goes the same way
  const pages = Number(flag("pages", 1)); // three together ran this machine out of memory
  await Promise.all(Array.from({ length: pages }, async (_, k) => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('pageerror', (e) => console.log('[pageerror]', e.message));
    page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/GPU stall/.test(m.text())) console.log('[console]', m.text()); });
    await page.addInitScript(NO_DRAW);
    for (const [name, q] of list.filter((_, i) => i % pages === k)) {
      await page.evaluate(() => { window.__noDraw = true; }); // settle without drawing: a drawn frame takes a second here
      await visit(page, base, q, '&pixels=500000');
      await page.evaluate(() => { window.__noDraw = false; });
      await settle(page, 2);
      await page.screenshot({ path: path.join(dir, `${name}.png`) });
    }
    await page.close();
  }));
}

(async () => {
  const server = await serve(), base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch(LAUNCH);
  try {
    if (all || flag('load')) await load(browser, base);
    if (all || flag('frames')) await frames(browser, base);
    if (all || flag('layers')) await layers(browser, base);
    if (flag('shots')) await shots(browser, base, flag('shots'));
    if (flag('json')) fs.writeFileSync(flag('json'), JSON.stringify(result, null, 1));
  } finally { await browser.close(); server.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
