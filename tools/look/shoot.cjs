// The pictures and numbers of the look test.
//   npm run build && npx vite preview --port 4201 --strictPort &
//   node tools/look/shoot.cjs 4201 <outdir> [--looks now,made,photo] [--views a,b] [--size 1920x1080]
// One page per look, side by side; the camera is moved from place to place.
const fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const vi = process.argv.indexOf('--file'), VIEWS = JSON.parse(fs.readFileSync(vi > 0 ? process.argv[vi + 1] : path.join(__dirname, 'views.json'), 'utf8'));
const argv = process.argv.slice(2), port = argv.shift(), out = argv.shift(), opt = { looks: 'now,made,photo', views: Object.keys(VIEWS).join(','), size: '1920x1080', quality: 'high' };
while (argv.length) { const a = argv.shift(); opt[a.slice(2)] = argv.shift(); }
const [width, height] = opt.size.split('x').map(Number);
fs.mkdirSync(out, { recursive: true });
async function one(look) {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('pageerror', (e) => console.log(look, 'PAGE ERROR', e.message));
  page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && !/GPU stall|GL Driver/.test(m.text()))) console.log(look, m.type(), m.text().slice(0, 1500)); });
  const names = opt.views.split(','), q0 = VIEWS[names[0]];
  await page.goto(`http://localhost:${port}/?look=${look}&view=street&${q0}&t=40&quality=${opt.quality}&pixels=50000`);
  await page.waitForFunction(() => document.getElementById('loading').hidden && window.__sim?.frame.calls > 0, null, { timeout: 150000 });
  await page.addStyleTag({ content: '#help,#credit,#stats,#hint{display:none!important}' });
  for (const name of names) {
    const v = Object.fromEntries(new URLSearchParams(VIEWS[name]));
    const ms = await page.evaluate(async ([v, full]) => {
      const S = __sim, frame = () => new Promise((r) => requestAnimationFrame(r));
      const size = (n) => { S.quality.pixelOverride = n; window.dispatchEvent(new Event('resize')); };
      for (const k of ['lng', 'lat', 'yaw', 'eye', 'pitch']) S.ctx.params.set(k, v[k] ?? '0');
      S.clock.setHours(Number(v.hour ?? 15)); size(50_000);
      let same = 0, last = -1; const t0 = performance.now();
      for (let i = 0; (i < 6 || same < 3) && performance.now() - t0 < 6000; i++) { await frame(); const n = S.frame.triangles; same = n === last ? same + 1 : 0; last = n; }
      size(full); await frame(); const a = performance.now(); await frame(); return performance.now() - a;
    }, [v, width * height]);
    await page.screenshot({ path: path.join(out, `${name}-${look}.png`), timeout: 90000 });
    const f = await page.evaluate(() => ({ calls: __sim.frame.calls, tris: __sim.frame.triangles }));
    console.log(`${name.padEnd(14)} ${look.padEnd(6)} ${f.calls} calls  ${f.tris} tris  ${ms.toFixed(0)} ms a frame (software)`);
  }
  await browser.close();
}
Promise.all(opt.looks.split(',').map(one)).catch((e) => { console.error(e); process.exit(1); });
