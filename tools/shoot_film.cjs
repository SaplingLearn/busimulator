// A clip of the film mode (docs/film.md) into an H.264 file, for computers whose browser cannot write one, and for making all of them at once.
//
//   npm run build && npx vite preview --port 4201 --strictPort &
//   node tools/shoot_film.cjs 4201 <out.mp4> <shot> ['&season=winter&seconds=4&width=540']        needs playwright and ffmpeg
//
// The page draws picture by picture as for anybody (film.draw() in src/film.js, credits and all); each goes straight on into ffmpeg, so nothing raw lies about.
// It takes the graphics card the browser finds; without one a picture of full size takes seconds. --mesa, --gl=...: more switches for the browser.
const { spawn } = require('node:child_process'), { chromium } = require('playwright');
const args = process.argv.slice(2), [port, out, shot, more = ''] = args.filter((a) => !a.startsWith('--')), rate = /[?&]rate=60/.test(more) ? 60 : 30;
if (!port || !out || !shot) { console.error("usage: node tools/shoot_film.cjs <port> <out.mp4> <shot> ['&season=winter']"); process.exit(2); }
(async () => {
  const software = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], own = args.filter((a) => a.startsWith('--')).map((a) => a.replace(/^--gl=/, '--use-angle='));
  const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', ...(own.length ? own : software)] }), page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage(), t0 = Date.now(), since = () => `${((Date.now() - t0) / 1000).toFixed(0)} s`;
  page.on('pageerror', (e) => console.log('page error', e.stack ?? e.message)); page.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text().slice(0, 300)); });
  const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(rate), '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '19', '-maxrate', '11M', '-bufsize', '22M', '-g', String(rate * 2),
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] }), ended = new Promise((ok) => { ff.on('close', ok); }); let n = 0;
  await page.exposeFunction('__take', async (data) => { n++; if (n % 30 === 0) console.log(`${n} pictures, ${since()}`); if (!ff.stdin.write(Buffer.from(data, 'base64'))) await new Promise((ok) => ff.stdin.once('drain', ok)); });
  await page.goto(`http://localhost:${port}/play?film=${shot}${more}`, { waitUntil: 'commit' });
  await page.waitForFunction(() => window.__sim?.bench?.draw, null, { timeout: 300000, polling: 300 }); console.log(`there after ${since()}`);
  const good = await page.evaluate(async () => {
    const film = window.__sim.bench, sink = { async add(paper) { const b = new Uint8Array(await (await new Promise((ok) => { paper.toBlob(ok, 'image/jpeg', 0.95); })).arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); await window.__take(btoa(s)); }, async close() { return true; } };
    return (await film.draw(sink)) === true || film.note || 'stopped';
  });
  ff.stdin.end(); const code = await ended; await browser.close(); console.log(good === true && code === 0 ? `${out}: ${n} pictures in ${since()}` : `NOTHING: ${good}, ffmpeg ${code}`); process.exit(good === true && code === 0 ? 0 : 1);
})();
