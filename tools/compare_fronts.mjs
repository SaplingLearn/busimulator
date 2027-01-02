// What one sees through the glass of every house with an inside, three times from the same place: the room the walls' shader makes up, the
// picture of the real one (src/front-pictures.js), and the built room itself (src/glass-inside.js), which is the truth. How far the first two are from the third:
//   npm run build && npx vite preview --port 4301 --strictPort &
//   node tools/compare_fronts.mjs <address> [--nvidia] [--hour 13] [--out 12] [--from n] [--for seconds] [--keep file.json] [way/... ...]
// --keep: what is measured is added to this file, and what is in it already is left out (so it can be done in parts); at the end the worst are named.
import fs from 'node:fs';
import { browser } from './headless.mjs';

const args = process.argv.slice(2), base = args.shift(), opt = { hour: '13', out: '12', for: '1e9', quality: 'high' }, refs = []; let nvidia = false;
while (args.length) { const a = args.shift(); if (a === '--nvidia') nvidia = true; else if (a.startsWith('--')) opt[a.slice(2)] = args.shift(); else refs.push(a); }
const doors = JSON.parse(fs.readFileSync(new URL('../public/interiors/index.json', import.meta.url), 'utf8')).buildings.filter(([r]) => !refs.length || refs.includes(r));
const kept = opt.keep && fs.existsSync(opt.keep) ? JSON.parse(fs.readFileSync(opt.keep, 'utf8')) : {}, end = Date.now() + Number(opt.for) * 1000;
const W = 640, H = 360, todo = doors.filter(([r]) => !(r in kept));
if (todo.length) {
  const B = await browser(`${base}/play?view=street&lng=-71.1062&lat=42.3512&hour=${opt.hour}&t=40&quality=${opt.quality}&pixels=${W * H}&steady=0`, { nvidia, wide: W, high: H });
  await B.until('globalThis.__sim?.loading === false', 90);
  await B.ev(`(() => {
    const S = __sim, c = S.camera, panes = S.interiors.panes, gl = S.renderer.getContext(); let D = null, W_ = 1, at = null;
    S.scene.traverse((o) => { D ??= o.material?.uniforms?.frontDay?.value; });
    if (D) Object.defineProperty(D, 'w', { get: () => W_, set() {} });
    c.lookAt = () => { if (at) { c.position.set(at[0], at[1], at[2]); c.rotation.set(0, at[3], 0, 'YXZ'); c.updateMatrixWorld(); } };
    const frames = (n) => new Promise((r) => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : r()); requestAnimationFrame(f); });
    const grab = () => { const p = new Uint8Array(${W * H * 4}); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, ${W}, ${H}, gl.RGBA, gl.UNSIGNED_BYTE, p); return p; };
    window.__compare = async (ref, x, y, z, yaw) => {
      at = [x, y, z, yaw];
      for (let i = 0; i < 400; i++) { const h = S.interiors.houses.get(ref); if (h?.whole) break; await frames(2); }
      if (!S.interiors.houses.get(ref)?.whole) return null;
      const p = [];
      for (const [w, built] of [[0, false], [1, false], [1, true]]) { W_ = w; panes.built = built; await frames(built ? 50 : 8); p.push(grab()); }
      const s = { n: 0, made: 0, picture: 0, mean: [[0, 0, 0], [0, 0, 0], [0, 0, 0]] };
      for (let i = 0; i < p[0].length; i += 4) {
        const far = (a) => Math.abs(p[a][i] - p[2][i]) + Math.abs(p[a][i + 1] - p[2][i + 1]) + Math.abs(p[a][i + 2] - p[2][i + 2]), a = far(0), b = far(1);
        if (a < 18 && b < 18) continue;
        s.n++; s.made += a / 3; s.picture += b / 3;
        for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) s.mean[k][j] += p[k][i + j];
      }
      return { share: s.n / ${W * H}, made: s.made / Math.max(1, s.n), picture: s.picture / Math.max(1, s.n), mean: s.mean.map((m) => m.map((v) => Math.round(v / Math.max(1, s.n)))) };
    };
  })()`);
  for (const [ref, , list] of todo) {
    if (Date.now() > end) break;
    if (!list?.length) { kept[ref] = null; continue; } // (a house without a door of its own: nowhere to stand before)
    const [x, y, z, yaw] = list[0], o = Number(opt.out);
    kept[ref] = await B.ev(`__compare(${JSON.stringify(ref)}, ${x - Math.sin(yaw) * o}, ${y + 1.65}, ${z - Math.cos(yaw) * o}, ${yaw + Math.PI})`);
    if (opt.keep) fs.writeFileSync(opt.keep, JSON.stringify(kept));
  }
  B.stop();
}
const all = Object.entries(kept).filter(([, r]) => r && r.share > 0.002), mean = (k) => all.reduce((s, [, r]) => s + r[k] * r.share, 0) / all.reduce((s, [, r]) => s + r.share, 0), over = (k, n) => all.filter(([, r]) => r[k] > n).length;
console.log(`${Object.keys(kept).length} of ${doors.length} houses, ${all.length} with glass that shows a room from ${opt.out} m at ${opt.hour}:00. Away from the built room (of 255, by what it covers): made up ${mean('made').toFixed(1)}, its picture ${mean('picture').toFixed(1)}; over 30: ${over('made', 30)} and ${over('picture', 30)}`);
for (const k of ['made', 'picture']) console.log(`worst, ${k}: ${all.sort((a, b) => b[1][k] * Math.sqrt(b[1].share) - a[1][k] * Math.sqrt(a[1].share)).slice(0, 20).map(([r, v]) => `${r} ${v[k].toFixed(0)} (${(v.share * 100).toFixed(1)} %)`).join(', ')}`);
process.exit(0);
