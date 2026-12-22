// First load of each look, one at a time: seconds until the first frame, megabytes over the wire (as
// `vite preview` serves them, and gzipped as a web host would), texture memory, draw calls, triangles, frame time.
//   node tools/look/measure.cjs 4201 [looks]
const { chromium } = require('playwright'), zlib = require('node:zlib');
const port = process.argv[2], looks = (process.argv[3] ?? 'now,made,photo').split(',');
(async () => {
  for (const look of looks) {
    const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    let raw = 0, wire = 0, extra = 0; const wait = [];
    page.on('response', (r) => wait.push(r.body().then((b) => {
      raw += b.length; const packed = /\.(avif|glb|bin)(\?|$)/.test(r.url()) ? Math.min(b.length, zlib.gzipSync(b).length) : zlib.gzipSync(b).length;
      wire += packed; if (/\/look\//.test(r.url())) extra += b.length;
    }).catch(() => {})));
    const t = Date.now();
    await page.goto(`http://localhost:${port}/?look=${look}&view=street&lng=-71.0962&lat=42.3488&yaw=-90&eye=1.65&pitch=3&hour=15&t=40&quality=high&pixels=230400`);
    await page.waitForFunction(() => document.getElementById('loading').hidden, null, { timeout: 120000 });
    const loaded = Date.now() - t;
    await page.waitForFunction(() => window.__sim?.frame.calls > 0, null, { timeout: 120000 });
    const first = Date.now() - t;
    const f = await page.evaluate(async () => {
      const S = __sim, frame = () => new Promise((r) => requestAnimationFrame(r));
      for (let i = 0; i < 6; i++) await frame();
      const a = []; let p = performance.now(); for (let i = 0; i < 12; i++) { await frame(); const n = performance.now(); a.push(n - p); p = n; }
      a.sort((x, y) => x - y);
      return { ms: a[6], calls: S.frame.calls, tris: S.frame.triangles };
    });
    await Promise.all(wait);
    console.log(`${look.padEnd(6)} ready ${(loaded / 1000).toFixed(1)} s, first picture ${(first / 1000).toFixed(1)} s, ${(raw / 1e6).toFixed(2)} MB raw, ${(wire / 1e6).toFixed(2)} MB gzipped (look files ${(extra / 1e6).toFixed(2)} MB), ${f.calls} calls, ${f.tris} tris, ${f.ms.toFixed(0)} ms a frame at 640x360 (software)`);
    await browser.close();
  }
})();
