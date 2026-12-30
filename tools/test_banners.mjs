// The banners on the lamp posts: node tools/test_banners.mjs (no browser, a second)
import assert from 'node:assert/strict';
import { BANNERS, CLOTH, chooseBanners, paintBanners } from '../src/banner-art.js';
import { FREE, PLAIN, SHEET, streetPrints, uvOf } from '../src/street-prints.js';
import { PAD } from '../src/print-letters.js';
import { createLampPosts } from '../src/lamp-models.js';

// every field inside the sheet, with its margin; none in a free field or over the white spot
const hits = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
const fields = [...new Map(BANNERS.flatMap((b) => [b.left, b.right]).map((f) => [f.join(), f])).values()].map(([x, y, w, h]) => [x - PAD, y - PAD, w + 2 * PAD, h + 2 * PAD]);
fields.forEach((f, i) => {
  assert(f[0] >= 0 && f[1] >= 0 && f[0] + f[2] <= SHEET.w && f[1] + f[3] <= SHEET.h, `field ${f} leaves the sheet`);
  for (const other of [...fields.slice(i + 1), ...Object.values(FREE), [PLAIN[0] * SHEET.w - 32, (1 - PLAIN[1]) * SHEET.h - 32, 64, 64]]) assert(!hits(f, other), `${f} over ${other}`);
  assert(Math.abs((f[2] - 2 * PAD) / (f[3] - 2 * PAD) - CLOTH.w / CLOTH.h) < 0.005, 'a cloth would be stretched');
});

// painting: only letters that exist, and every save has its restore
let depth = 0;
const g = new Proxy({}, { get: (_, k) => (k === 'save' ? () => depth++ : k === 'restore' ? () => depth-- : () => {}), set: () => true });
paintBanners(g); assert.equal(depth, 0);
assert.equal(streetPrints(), null); // no document here

// neighbours differ, every design hangs somewhere
const posts = Array.from({ length: 90 }, (_, i) => ({ s: i * 13, x: 900 - i * 25, side: i % 2 ? 1 : -1 })), d = chooseBanners(posts);
for (let i = 2; i < posts.length; i++) assert.notEqual(d[i], d[i - 2], `posts ${i - 2} and ${i} are alike`);
assert.equal(new Set(d).size, BANNERS.length);

// the cloths: from either side the left field is on the reader's left, the right way up and facing him
for (const h of [0, 1.1]) for (const near of [true, false]) {
  const design = 1, { batch } = await createLampPosts([{ x: 0, y: 0, z: 0, h, look: 'avenue', banner: design }], null);
  const c = batch.chunks, i = [0, 1].find((k) => (c.near[k] === 0) === near), info = batch.getGeometryRangeAt(i), at = batch.geometry.attributes, seen = { 1: 0, '-1': 0 };
  const ax = [Math.cos(h), -Math.sin(h)], az = [Math.sin(h), Math.cos(h)]; // the lamp's own x and z
  for (let v = info.start; v < info.start + info.count; v += 3) {
    const p = [0, 1, 2].map((c) => { const k = batch.geometry.index.getX(v + c); const x = at.position.getX(k), y = at.position.getY(k), z = at.position.getZ(k); return { x: x * ax[0] + z * ax[1], y, z: x * az[0] + z * az[1], u: at.uv.getX(k), v: at.uv.getY(k), n: at.normal.getX(k) * ax[0] + at.normal.getZ(k) * ax[1] }; });
    if (p.every((q) => Math.abs(q.u - PLAIN[0]) < 1e-3 && Math.abs(q.v - PLAIN[1]) < 1e-3)) continue;
    const face = Math.sign(p[0].n), sx = (q) => -face * q.z; // to the reader's right
    const area = (sx(p[1]) - sx(p[0])) * (p[2].y - p[0].y) - (sx(p[2]) - sx(p[0])) * (p[1].y - p[0].y), printed = (p[1].u - p[0].u) * (p[2].v - p[0].v) - (p[2].u - p[0].u) * (p[1].v - p[0].v);
    assert(area > 0, 'a cloth is wound away from its reader'); assert(printed > 0, 'a cloth is mirrored');
    const field = p.every((q) => sx(q) < 0) ? BANNERS[design].left : BANNERS[design].right, [u0, v0, u1, v1] = uvOf(field);
    for (const q of p) { assert(q.u > u0 - 1e-4 && q.u < u1 + 1e-4 && q.v > v0 - 1e-4 && q.v < v1 + 1e-4, 'the wrong half of the picture'); assert(Math.abs((q.v - v0) / (v1 - v0) - (q.y - 4.3) / CLOTH.h) < 1e-3, 'upside down'); }
    seen[face] += area / 2;
  }
  for (const f of [1, -1]) assert(Math.abs(seen[f] - 2 * CLOTH.w * CLOTH.h) < 0.01, `side ${f} shows ${seen[f].toFixed(2)} m2 of cloth`);
}
console.log(`banners ok: ${BANNERS.length} designs, ${fields.length} fields`);
