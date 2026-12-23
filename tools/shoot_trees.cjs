// Pictures of single trees from dev/trees.html, on one sheet.
//   npx vite --port 4310 --strictPort &
//   node tools/shoot_trees.cjs 4310 <out.jpg> kind=elm size=3 [seed=0] [hours=13,21] [d=1,5,20,80] [season=winter] [cell=480x360] [row=1] [side=0]
const { chromium } = require('playwright'), { execFileSync } = require('node:child_process'), fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const [port, out, ...rest] = process.argv.slice(2), o = Object.fromEntries(rest.map((a) => a.split('=')));
(async () => {
  const [w, h] = (o.cell ?? '480x360').split('x').map(Number), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trees-'));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  page.on('console', (m) => { if (!/GPU stall|\[vite\]/.test(m.text())) console.log(m.text().slice(0, 1500)); });
  const kinds = o.kind.split(',');
  await page.goto(`http://localhost:${port}/dev/trees.html?kind=${o.kind}${o.season ? `&season=${o.season}` : ''}`);
  await page.waitForFunction(() => window.__trees, null, { timeout: 90000 });
  const files = [], cols = (o.d ?? '1,5,20,80').split(',').map(Number);
  for (const kind of kinds) for (const size of (o.size ?? '0').split(',').map(Number)) for (const hour of (o.hours ?? '13').split(',').map(Number)) {
    const shots = cols.map((d) => ({ kind, size, seed: Number(o.seed ?? 0), d, side: Number(o.side ?? 30), hour, look: d < 2 ? 1.2 : null }));
    if (o.row) shots.push({ kind, size, hour, row: true });
    for (const s of shots) {
      const n = await page.evaluate((a) => { __trees.show(a); return __trees.show(a); }, s), f = path.join(dir, `${files.length}.png`);
      await page.screenshot({ path: f }); files.push('-label', `${kind} ${s.row ? 'row' : `${s.d} m`} h${hour} ${Math.round(n.tris)}t`, f);
    }
  }
  await browser.close();
  execFileSync('montage', [...files, '-tile', `${cols.length + (o.row ? 1 : 0)}x`, '-geometry', '+3+3', '-quality', '88', out]);
  fs.rmSync(dir, { recursive: true });
})().catch((e) => { console.error(e); process.exit(1); });
