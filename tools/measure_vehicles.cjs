// What the traffic costs in the busiest views, at the high preset:
//   npm run build && npx vite preview --port 4201 --strictPort &
//   node tools/measure_vehicles.cjs 4201 [outdir for pictures]
const { chromium } = require('playwright');
const [port, out] = process.argv.slice(2);
const ONLY = process.argv[4]; // a part of a view's name
const VIEWS = [
  ['kenmore-18', 'lng=-71.0968&lat=42.34885&yaw=95&eye=1.7&pitch=0&hour=18'],
  ['kenmore-18-e', 'lng=-71.0968&lat=42.34885&yaw=-80&eye=1.7&pitch=0&hour=18'],
  ['bridge-east-18', 'lng=-71.1105&lat=42.35077&yaw=-90&eye=1.7&pitch=2&hour=18'],
  ['east-west-8', 'lng=-71.1005&lat=42.34937&yaw=80&eye=1.7&pitch=2&hour=8'],
  ['central-east-13', 'lng=-71.1062&lat=42.34992&yaw=-95&eye=1.7&pitch=2&hour=13'],
  ['parked-row-13', 'lng=-71.106870&lat=42.347153&yaw=-69&eye=1.7&pitch=0&hour=13'],
  ['bay-state-13', 'lng=-71.100633&lat=42.350372&yaw=82&eye=1.7&pitch=0&hour=13'],
  ['bike-racks-13', 'lng=-71.10042&lat=42.34885&yaw=108&eye=1.7&pitch=0&hour=13'],
  ['east-east-21', 'lng=-71.1005&lat=42.34937&yaw=-100&eye=1.7&pitch=0&hour=21'],
];
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 1500)); });
  for (const [name, q] of VIEWS.filter((v) => !ONLY || v[0].includes(ONLY))) {
    await page.goto(`http://localhost:${port}/play.html?view=street&${q}&t=40&quality=high&pixels=${out ? 518400 : 50000}`);
    await page.waitForFunction(() => document.getElementById('loading').hidden && window.__sim?.frame.calls > 0, null, { timeout: 180000 });
    await page.addStyleTag({ content: '#help,#credit,#stats,#hint{display:none!important}' });
    await page.evaluate(async () => { for (let i = 0; i < 8; i++) await new Promise((r) => requestAnimationFrame(r)); });
    // the traffic's own share: the same frame with its meshes hidden
    const f = await page.evaluate(async () => { const F = () => new Promise((r) => requestAnimationFrame(r)), a = [__sim.frame.calls, __sim.frame.triangles], g = __sim.systems.traffic.group; g.visible = false; await F(); await F(); const b = [__sim.frame.calls, __sim.frame.triangles]; g.visible = true; await F(); await F(); return { own: `${a[0] - b[0]} calls ${(a[1] - b[1]).toLocaleString()} tris`, calls: a[0], tris: a[1], s: __sim.systems.traffic.stats(), bikes: __sim.systems.parkedBikes?.stats() ?? '' }; });
    console.log(`${name.padEnd(16)} ${f.calls} calls  ${f.tris.toLocaleString()} tris | own ${f.own} | ${f.s} | ${f.bikes}`);
    if (out) await page.screenshot({ path: `${out}/${name}.png` });
  }
  await browser.close();
})();
