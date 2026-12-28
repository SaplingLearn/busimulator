// Pictures of dev/trolley.html: npx vite --port 4311 &   node tools/shoot_trolley.cjs 4311 <outdir> '<json: [{ name, t, hour, s, lat, eye, to, toLat, toY, fov }]>' [WxH]
const fs = require('node:fs'), { chromium } = require('playwright');
(async () => {
  const [port, out, list, size = '960x540'] = process.argv.slice(2), [width, height] = size.split('x').map(Number); fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await browser.newPage({ viewport: { width, height } });
  page.on('pageerror', (e) => console.log('ERROR', e.message)); page.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text().slice(0, 1500)); });
  await page.goto(`http://localhost:${port}/dev/trolley.html`); await page.waitForFunction(() => window.ready, null, { timeout: 60000 });
  for (const v of JSON.parse(list)) { const r = await page.evaluate((o) => window.show(o), v); await page.screenshot({ path: `${out}/${v.name}.png` }); console.log(v.name, JSON.stringify(r)); }
  await browser.close();
})();
