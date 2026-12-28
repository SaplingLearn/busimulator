// What the busy views of docs/streets/reports/merge.md cost, and which system costs it.
//
//   npm run build && npx vite preview --port 4301 --strictPort &
//   node tools/busy_views.cjs 4301 [out.json] [--quality high] [--only kenmore] [--shots dir] [--extra '&season=winter']  (union, baystate: for looking at the trees)
//
// Per view: draw calls and triangles of one whole frame (all passes, as the F3 line counts them), then the
// systems by triangles, picture and shadow pass together. Counts do not depend on the size of the picture.
const fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const VIEWS = {
  'kenmore-west-18': ['Kenmore busway, west, 18:00', 'lng=-71.0955&lat=42.34885&yaw=90&eye=1.7&pitch=2&hour=18'],
  'kenmore-east-18': ['Kenmore busway, east, 18:00', 'lng=-71.0968&lat=42.34893&yaw=-90&eye=1.7&pitch=2&hour=18'],
  'bridge-east-1730': ['Bridge, east, 17:30', 'lng=-71.1105&lat=42.35077&yaw=-90&eye=1.7&pitch=2&hour=17.5'],
  'packards-1730': ["Packard's Corner, 17:30", 'lng=-71.12325&lat=42.35185&yaw=-75&eye=1.7&pitch=2&hour=17.5'],
  'blandford-east-18': ['Avenue at Blandford St, east, 18:00', 'lng=-71.1005&lat=42.34937&yaw=-100&eye=1.7&pitch=2&hour=18'],
  'blandford-west-18': ['the same, west', 'lng=-71.1005&lat=42.34937&yaw=80&eye=1.7&pitch=2&hour=18'],
  'marsh-east-13': ['Avenue at Marsh Plaza, east, 13:00', 'lng=-71.1062&lat=42.34992&yaw=-95&eye=1.7&pitch=2&hour=13'],
  'overview-13': ['from 90 m up', 'lng=-71.1125&lat=42.3492&yaw=-70&eye=90&pitch=-18&hour=13'],
  'union-13': ['Avenue at the student union, east, 13:00', 'lng=-71.108480&lat=42.350412&yaw=-104.8&eye=1.65&pitch=6&hour=13'],
  'baystate-15': ['Bay State Road from Granby St, 15:00', 'lng=-71.103597&lat=42.350571&yaw=-93&eye=1.65&pitch=8&hour=15'],
  'mall-13': ['The Mall east of Charlesgate, 13:00', 'lng=-71.0905&lat=42.35005&yaw=-105&eye=1.7&pitch=2&hour=13'],
};
const argv = process.argv.slice(2), port = argv.shift(), opt = { quality: 'high', only: '', shots: '', extra: '' }; let out = '';
while (argv.length) { const a = argv.shift(); if (a.startsWith('--')) opt[a.slice(2)] = argv.shift(); else out = a; }

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log('error', m.text().slice(0, 600)); });
  const names = Object.keys(VIEWS).filter((n) => !opt.only || opt.only.split(',').some((o) => n.includes(o))), all = {};
  await page.goto(`http://localhost:${port}/play.html?view=street&${VIEWS[names[0]][1]}&t=40&quality=${opt.quality}&pixels=50000${opt.extra}`);
  await page.waitForFunction(() => document.getElementById('loading').hidden && window.__sim?.frame.calls > 0, null, { timeout: 300000 });
  await page.addStyleTag({ content: '#help,#credit,#stats,#hint{display:none!important}' });
  await page.evaluate(() => { // who draws what: the difference of the renderer's own counters round each object
    const r = __sim.renderer, old = r.renderBufferDirect, info = r.info.render; window.__by = null;
    r.renderBufferDirect = function (cam, scene, g, mat, o, group) {
      const c = info.calls, t = info.triangles; old.call(this, cam, scene, g, mat, o, group);
      if (!window.__by) return;
      let n = o.name || ''; for (let p = o.parent; p && p.parent; p = p.parent) if (p.name) n = p.name + (n ? '/' + n : '');
      const e = (window.__by[n || o.type] ??= [0, 0]); e[0] += info.calls - c; e[1] += info.triangles - t;
    };
  });
  for (const n of names) {
    const [label, q] = VIEWS[n];
    const r = await page.evaluate(async (q) => {
      const S = __sim, v = new URLSearchParams(q), p = S.ctx.params, frame = () => new Promise((r) => requestAnimationFrame(r));
      for (const k of ['lng', 'lat', 'yaw', 'eye', 'pitch']) p.set(k, v.get(k)); S.clock.setHours(Number(v.get('hour')));
      let same = 0, last = -1; const t0 = performance.now();
      for (let i = 0; (i < 8 || same < 3) && performance.now() - t0 < 15000; i++) { await frame(); const k = S.frame.triangles; same = k === last ? same + 1 : 0; last = k; }
      // a whole frame with the shadow map in it: some frames leave it out
      let best = null; for (let i = 0; i < 6; i++) { window.__by = {}; await frame(); await frame(); const by = window.__by; window.__by = null; void by; }
      for (let i = 0; i < 6; i++) { window.__by = {}; await frame(); const by = window.__by; window.__by = null; const f = { calls: S.frame.calls, tris: S.frame.triangles, by }; if (!best || f.tris >= best.tris) best = f; }
      return { ...best, forest: S.systems.forest?.numbers?.() ?? null };
    }, q);
    all[n] = { label, ...r };
    const top = Object.entries(r.by).sort((a, b) => b[1][1] - a[1][1]);
    console.log(`${label}: ${r.calls} calls, ${r.tris.toLocaleString()} triangles`);
    console.log('   ' + top.slice(0, 14).map(([k, [c, t]]) => `${k} ${c}/${t.toLocaleString()}`).join(', '));
    if (r.forest) console.log(`   trees: ${JSON.stringify(r.forest)}`);
    if (opt.shots) {
      fs.mkdirSync(opt.shots, { recursive: true });
      await page.evaluate(async () => { __sim.quality.pixelOverride = 960 * 540; dispatchEvent(new Event('resize')); for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(r)); });
      await page.screenshot({ path: path.join(opt.shots, `${n}.png`) });
      await page.evaluate(() => { __sim.quality.pixelOverride = 50000; dispatchEvent(new Event('resize')); });
    }
  }
  await browser.close();
  if (out) fs.writeFileSync(out, JSON.stringify(all, null, 1));
})().catch((e) => { console.error(e); process.exit(1); });
