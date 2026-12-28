// Pictures of rooms, for looking at insides while working on them (docs/plan-interiors.md).
//
//   npm run build && npx vite preview --port 4301 --strictPort &
//   node tools/shoot_inside.cjs 4301 <outdir> [options] way/29936567 [way/... ...]
//
// Takes every room of a building from two opposite corners (big rooms) or one (small ones), and the
// open front door from the street. Options:
//   --rooms hall,0,"reading room"   only these (names or numbers); street = only the front door
//   --floor 1                       only the rooms of this floor (0 = ground)
//   --at 8.5,3.2 --yaw 90 --pitch -10 --eye 1.6    one picture from this spot of the plan (u,v);
//                                   yaw 0 looks away from the street, positive = left
//   --hour 13,21                    one picture per hour         --size 960x540
//   --out 4                         metres in front of the door for the street picture
//   --open                          with all doors open          --sheet   one contact sheet
//   --mesa                          Mesa instead of SwiftShader; run it under `xvfb-run -a`
// Prints draw calls and triangles: the whole frame, and the inside's own. Limits: 60 calls and
// 450,000 triangles for the frame, 250,000 of them inside.
const fs = require('node:fs'), path = require('node:path'), { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');
const argv = process.argv.slice(2), port = argv.shift(), out = argv.shift();
const opt = { hour: '13', size: '960x540', out: '4' }, flags = new Set(), refs = [];
while (argv.length) {
  const a = argv.shift();
  if (['--sheet', '--mesa', '--open'].includes(a)) flags.add(a.slice(2));
  else if (a.startsWith('--')) opt[a.slice(2)] = argv.shift();
  else refs.push(a);
}
if (!port || !out || !refs.length) { console.error('usage: node tools/shoot_inside.cjs <port> <outdir> [options] <way/id> ...'); process.exit(2); }

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const [width, height] = opt.size.split('x').map(Number);
  const browser = await chromium.launch(flags.has('mesa') ? { headless: false, args: ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'] }
    : { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width, height } });
  const told = new Set();
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && !/GPU stall|GL Driver/.test(m.text())) && !told.has(m.text().slice(40))) { told.add(m.text().slice(40)); console.log(m.type(), m.text().slice(0, 1500)); } });
  const files = [];
  await page.goto(`http://localhost:${port}/play.html?inside=${refs[0]}&hour=${opt.hour.split(',')[0]}&t=40&quality=high&pixels=${width * height}`);
  await page.waitForFunction(() => document.getElementById('loading').hidden && window.__sim?.frame.calls > 0, null, { timeout: 120000 });
  await page.addStyleTag({ content: '#help,#credit,#stats,#hint{display:none!important}' });
  for (const ref of refs) {
    const list = await page.evaluate(async ({ ref, opt }) => {
      const I = await __sim.interiors.visit({ ref }), W = I.world, shots = [];
      if (opt.at) return [{ name: `at-${opt.at.replace(',', '-')}`, at: opt.at.split(',').map(Number), floor: opt.floor === undefined ? undefined : Number(opt.floor), yaw: Number(opt.yaw ?? 0), pitch: Number(opt.pitch ?? -4), eye: Number(opt.eye ?? 1.6) }];
      const only = opt.rooms?.split(',');
      if (!only || only.includes('street')) shots.push({ name: 'street', out: Number(opt.out), pitch: -5 });
      for (const r of I.data.rooms) {
        if (only && !only.includes(r.name) && !only.includes(String(r.i))) continue;
        if (opt.floor !== undefined && I.data.floors[r.floor].k !== Number(opt.floor)) continue;
        // from free spots in the corners towards the middle, the farthest two of them
        const { x0, x1, z0, z1 } = r.box, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, spots = [];
        for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) for (let k = 0.35; k < 2.5; k += 0.15) {
          const x = a ? x1 - k : x0 + k, z = b ? z1 - k : z0 + k;
          if (Math.abs(x - mx) * 2 > x1 - x0 || Math.abs(z - mz) * 2 > z1 - z0) break;
          if (W.roomAt(x, r.y + 1.6, z) !== r.i || W.solids.some((s) => s.y1 > r.y + 1.45 && s.y0 < r.y + 1.75 && x > s.x0 - 0.12 && x < s.x1 + 0.12 && z > s.z0 - 0.12 && z < s.z1 + 0.12)) continue;
          spots.push([x, z, W.ray(x, r.y + 1.6, z, (mx - x) / (Math.hypot(mx - x, mz - z) || 1), 0, (mz - z) / (Math.hypot(mx - x, mz - z) || 1), 40).t]);
          break;
        }
        spots.sort((p, q) => q[2] - p[2]);
        const two = (x1 - x0) * (z1 - z0) > 14 ? [spots[0], spots.slice(1).sort((p, q) => Math.hypot(q[0] - spots[0][0], q[1] - spots[0][1]) - Math.hypot(p[0] - spots[0][0], p[1] - spots[0][1]))[0]] : [spots[0]];
        two.filter(Boolean).forEach(([x, z], k) => shots.push({ name: `${r.i}-${r.name.replace(/\W+/g, '_')}${k ? 'b' : 'a'}`, room: r.i, at: [x, -z], yaw: Math.atan2(-(mx - x), -(mz - z)) * 180 / Math.PI, pitch: -7, eye: Math.min(1.6, r.h - 0.4) }));
      }
      return shots;
    }, { ref, opt });
    for (const s of list) for (const hour of opt.hour.split(',')) {
      await page.evaluate(async ({ s, ref, hour, open }) => {
        __sim.clock.setHours(Number(hour));
        await __sim.interiors.visit({ ...s, ref, open });
        const frame = () => new Promise((r) => requestAnimationFrame(r));
        for (let i = 0; i < 5; i++) await frame();
      }, { s, ref, hour, open: flags.has('open') });
      const file = path.join(out, `${ref.replace('/', '')}-${s.name}${opt.hour.includes(',') ? `-h${hour}` : ''}.png`);
      await page.screenshot({ path: file }); files.push(file);
      const f = await page.evaluate(() => ({ calls: __sim.frame.calls, tris: __sim.frame.triangles, i: __sim.interiors.numbers, mode: __sim.interiors.mode }));
      const over = f.calls > 60 || f.tris > 450000 || f.i.tris > 250000 ? '  OVER BUDGET' : '';
      console.log(`${path.basename(file)}  ${f.mode}  frame ${f.calls} calls ${f.tris.toLocaleString()} tris, inside ${f.i.calls} calls ${f.i.tris.toLocaleString()} tris${s.at ? `  --at ${s.at.map((x) => x.toFixed(2))} --yaw ${s.yaw.toFixed(0)}` : ''}${over && f.mode === 'inside' ? over : ''}`);
    }
  }
  await browser.close();
  if (flags.has('sheet') && files.length > 1) {
    const sheet = path.join(out, 'sheet.png');
    execFileSync('montage', [...files.flatMap((f) => ['-label', path.basename(f, '.png'), f]), '-tile', `${files.length > 6 ? 3 : 2}x`, '-geometry', files.length > 6 ? '640x360+4+4' : '960x540+4+4', sheet]);
    console.log('sheet', sheet);
  }
})().catch((e) => { console.error(e); process.exit(1); });
