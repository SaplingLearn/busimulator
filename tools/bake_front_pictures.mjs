// The pictures of the real rooms behind the ground floors' glass (src/front-pictures.js says what they are and how the game looks into them):
// public/models/fronts.webp and public/data/front-pictures.json. After `npm run interiors`, before the grid of `npm run fronts` is made from them
// (`npm run fronts` does both). Needs a Chromium (playwright's, or CHROME=<path>) and Python with Pillow.
//   node tools/bake_front_pictures.mjs [--anew] [--nvidia] [--plan]
//     --anew    takes every picture again (else only those of houses whose inside, or whose furniture, changed: kept in node_modules/.cache/fronts)
//     --nvidia  draws on an NVIDIA card (40 s) and refuses any other; without it in software (some minutes)       --plan   only says how large everything is
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { FULL, HALF_URL, LEAST, LIST_URL, PAD, SHEET, SHEET_URL, pack, plan } from '../src/front-pictures.js';
import { fronts, homes } from './bake_fronts.mjs';
import { browser } from './headless.mjs';

const ROOT = path.resolve(import.meta.dirname, '..'), PUBLIC = path.join(ROOT, 'public'), flag = (f) => process.argv.includes(f);
const sha = (...b) => { const h = crypto.createHash('sha1'); for (const x of b) h.update(x); return h.digest('hex').slice(0, 12); };
const read = (f) => fs.readFileSync(path.join(ROOT, f));
/** What a house's pictures are made from: its inside. (The furniture is of all houses: `kit` in the list.) */
export const stamp = (ref) => sha(read(`public/interiors/${ref.replace('/', '-')}.bin`));
export const kitStamp = () => sha(read('public/interiors/kit.bin'));

/** Metres a pixel, on the glass: rooms one goes to are finer than homes and stairs. Everything is then made coarser together until it fits. */
const FINE = { shop: 0.045, home: 0.085, blank: 0.09, up: 0.08 };
export async function planAll() {
  const all = [];
  for await (const h of fronts()) {
    const b = h.b, cos = Math.cos(b.yaw), sin = Math.sin(b.yaw), pictures = plan(b, h.rooms, (x, z) => [b.x + x * cos + z * sin, b.z - x * sin + z * cos]);
    for (const p of pictures) p.per = p.up ? FINE.up : homes[h.ref]?.[1] === 'house' || !p.kit ? FINE.home : p.panes.every((q) => q.blank) ? FINE.blank : FINE.shop;
    if (pictures.length) all.push({ ref: h.ref, pictures });
  }
  const list = all.flatMap((h) => h.pictures);
  let k = 1;
  for (;; k *= 1.01) { // rows of pictures of about the same height
    for (const p of list) p.size = [Math.max(8, Math.round(p.w / p.per / k)), Math.max(8, Math.round(p.h / p.per / k / 4) * 4)];
    let x = 0, y = 0, high = 0, fits = true;
    for (const p of [...list].sort((a, c) => c.size[1] - a.size[1] || c.size[0] - a.size[0])) {
      const w = p.size[0] + PAD * 2, h = p.size[1] + PAD * 2;
      if (x + w > SHEET) { x = 0; y += high; high = 0; }
      if (y + h > SHEET || w > SHEET) { fits = false; break; }
      p.at = [x + PAD, y + PAD]; x += w; high = Math.max(high, h);
    }
    if (fits) break;
  }
  return { all, k };
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const t0 = Date.now(), { all, k } = await planAll(), list = all.flatMap((h) => h.pictures), kit = kitStamp();
  const px = list.reduce((s, p) => s + p.size[0] * p.size[1], 0);
  console.log(`${list.length} pictures of ${all.length} houses, ${(px / 1e6).toFixed(1)} million pixels; ${(FINE.shop * k * 100).toFixed(1)} cm a pixel on the glass of shops and halls, ${(FINE.home * k * 100).toFixed(1)} of homes`);
  if (flag('--plan')) process.exit(0);
  const KEPT = path.join(ROOT, 'node_modules/.cache/fronts'), how = sha(JSON.stringify([FULL, LEAST]), ...['dev/fronts.js', 'src/interiors-material.js', 'src/interiors-building.js', 'src/interiors-light.js', 'src/interiors-make.js'].map(read), kit);
  fs.mkdirSync(KEPT, { recursive: true });
  const sheet = Buffer.alloc(SHEET * SHEET * 4); let taken = 0, clipped = 0, B = null, server = null;
  for (const h of all) {
    h.stamp = stamp(h.ref);
    const f = path.join(KEPT, `${h.ref.replace('/', '-')}-${sha(how, h.stamp, JSON.stringify(h.pictures.map((p) => [p.x, p.z, p.y, p.ey, p.d, p.x0, p.w, p.h, p.size, p.room])))}`);
    let px_;
    if (!flag('--anew') && fs.existsSync(f)) px_ = fs.readFileSync(f);
    else {
      if (!B) { const { createServer } = await import('vite'); server = await createServer({ root: ROOT, configFile: false, cacheDir: path.join(KEPT, 'vite'), logLevel: 'error', optimizeDeps: { entries: ['dev/fronts.html'] }, server: { port: 5391, hmr: false, watch: null } }); await server.listen(); B = await browser(`http://localhost:${server.config.server.port}/dev/fronts.html`, { nvidia: flag('--nvidia') }); if (!await B.until('!!globalThis.__fronts')) throw new Error('dev/fronts.html did not come up'); }
      const r = await B.ev(`__fronts.take(${JSON.stringify(h.ref)}, ${JSON.stringify(h.pictures.map(({ panes, ...p }) => p))})`);
      px_ = Buffer.from(r.data, 'base64'); clipped += r.clipped; taken++;
      fs.writeFileSync(f, px_);
    }
    let o = 0;
    for (const p of h.pictures) { // with its edge drawn out into the space between
      const [W, H] = p.size;
      for (let y = -PAD; y < H + PAD; y++) for (let x = -PAD; x < W + PAD; x++) px_.copy(sheet, ((p.at[1] + y) * SHEET + p.at[0] + x) * 4, o + (Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))) * 4, o + (Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))) * 4 + 4);
      o += W * H * 4;
    }
  }
  B?.stop(); await server?.close();
  const raw = path.join(KEPT, 'sheet.rgba');
  fs.writeFileSync(raw, sheet);
  execFileSync(process.env.PYTHON ?? 'python3', ['-c', `import sys
from PIL import Image
n = int(sys.argv[4]); im = Image.frombytes('RGBA', (n, n), open(sys.argv[1], 'rb').read())
def save(im, f): im.save(f, 'WEBP', quality=int(sys.argv[5]), alpha_quality=int(sys.argv[6]), method=5, exact=True)
save(im, sys.argv[2])
save(Image.merge('RGBA', [c.resize((n // 2, n // 2), Image.BOX) for c in im.split()]), sys.argv[3])`, raw, path.join(PUBLIC, SHEET_URL), path.join(PUBLIC, HALF_URL), String(SHEET), process.env.Q ?? '72', process.env.QA ?? '100']); // (each channel by itself: alpha is no cover here)
  fs.rmSync(raw);
  const file = { side: SHEET, kit, houses: all.map((h) => [h.ref, h.stamp, h.pictures.map((p) => pack(p, 0))]) };
  fs.writeFileSync(path.join(PUBLIC, LIST_URL), JSON.stringify(file));
  console.log(`${taken} houses taken (${B?.card ?? 'none'}), ${(fs.statSync(path.join(PUBLIC, SHEET_URL)).size / 1e6).toFixed(2)} MB, the list ${(fs.statSync(path.join(PUBLIC, LIST_URL)).size / 1024).toFixed(0)} kB; ${(100 * clipped / Math.max(1, taken)).toFixed(2)} % brighter than white; ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  process.exit(0);
}
