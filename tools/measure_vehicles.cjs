// What the traffic costs in the busiest views, at the high preset:
//   npm run build && npx vite preview --port 4201 --strictPort &
//   node tools/measure_vehicles.cjs 4201 [outdir for pictures]
const { chromium } = require('playwright');
const [port, out] = process.argv.slice(2);
const VIEWS = [
  ['kenmore-18', 'lng=-71.0968&lat=42.34885&yaw=95&eye=1.7&pitch=0&hour=18'],
  ['kenmore-18-e', 'lng=-71.0968&lat=42.34885&yaw=-80&eye=1.7&pitch=0&hour=18'],
  ['bridge-east-18', 'lng=-71.1105&lat=42.35077&yaw=-90&eye=1.7&pitch=2&hour=18'],
  ['east-west-8', 'lng=-71.1005&lat=42.34937&yaw=80&eye=1.7&pitch=2&hour=8'],
  ['central-east-13', 'lng=-71.1062&lat=42.34992&yaw=-95&eye=1.7&pitch=2&hour=13'],
  ['east-east-21', 'lng=-71.1005&lat=42.34937&yaw=-100&eye=1.7&pitch=0&hour=21'],
];
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 1500)); });
  for (const [name, q] of VIEWS) {
    await page.goto(`http://localhost:${port}/?view=street&${q}&t=40&quality=high&pixels=${out ? 518400 : 50000}`);
    await page.waitForFunction(() => document.getElementById('loading').hidden && window.__sim?.frame.calls > 0, null, { timeout: 180000 });
    await page.addStyleTag({ content: '#help,#credit,#stats,#hint{display:none!important}' });
    await page.evaluate(async () => { for (let i = 0; i < 8; i++) await new Promise((r) => requestAnimationFrame(r)); });
    const f = await page.evaluate(() => ({ calls: __sim.frame.calls, tris: __sim.frame.triangles, s: __sim.systems.traffic.stats() }));
    console.log(`${name.padEnd(16)} ${f.calls} calls  ${f.tris.toLocaleString()} tris | ${f.s}`);
    if (out) await page.screenshot({ path: `${out}/${name}.png` });
  }
  await browser.close();
})();
