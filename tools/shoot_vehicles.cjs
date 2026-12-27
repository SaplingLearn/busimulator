// Pictures of the vehicles alone, on dev/vehicles.html:
//   npx vite --port 4302 --strictPort &
//   node tools/shoot_vehicles.cjs 4302 <outdir> shots.json     [{ name, ...options of window.show }]
const { chromium } = require('playwright'), fs = require('node:fs');
const [port, out, file, size = '960x540'] = process.argv.slice(2);
(async () => {
  const shots = JSON.parse(fs.readFileSync(file, 'utf8')), [width, height] = size.split('x').map(Number);
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await b.newPage({ viewport: { width, height } });
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message)); page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning' && !/GPU stall/.test(m.text())) console.log(m.text().slice(0, 1800)); });
  await page.goto(`http://localhost:${port}/dev/vehicles.html?t=40&hour=13`);
  await page.waitForFunction(() => window.ready, null, { timeout: 240000 });
  for (const s of shots) { const r = await page.evaluate((o) => window.show(o), s); await page.screenshot({ path: `${out}/${s.name}.png`, timeout: 180000 }); console.log(s.name, r.tris, r.calls); }
  await b.close();
})();
