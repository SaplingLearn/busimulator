// The sprays of leaves on the crown cards, drawn in code: 4 x 4 tiles in one texture. No photo and
// no outside picture goes in. A tile is a twig with side twigs, its foot in the middle of the lower
// edge, and leaves of one shape along them.
//
//   red    how light the leaf is (each leaf a little different, darker at its foot, a pale midrib)
//   green, blue   which way the leaf is tilted, sideways and upward (0.5 = flat)
//   alpha  the outline
//
// Sprays that carry flowers have two colours (STYLE.bloom in grow.js): blue at its highest (SECOND) means the other
// one, so on a blossom tile the petals take the tree's own colour and twigs and young leaves the second; on a
// leafy tile the leaves take the tree's and the flowers the second. Blue between the two is a mixture.
//
// Three tiles belong to a season (SEASONAL): bare twigs in winter, flowers in spring and summer.
//
// A new shape: a path in SHAPES (unit leaf, stem at 0,0, tip at 0,-1) and a line in TILES.
import * as THREE from 'three';
import { rng } from './grow.js';

const SHAPES = {
  oval: (g) => { g.moveTo(0, 0); g.bezierCurveTo(0.42, -0.12, 0.38, -0.66, 0, -1); g.bezierCurveTo(-0.38, -0.66, -0.42, -0.12, 0, 0); },
  heart: (g) => { g.moveTo(0, -0.04); g.bezierCurveTo(0.3, 0.12, 0.62, -0.25, 0.4, -0.6); g.quadraticCurveTo(0.2, -0.82, 0, -1); g.quadraticCurveTo(-0.2, -0.82, -0.4, -0.6); g.bezierCurveTo(-0.62, -0.25, -0.3, 0.12, 0, -0.04); },
  leaflet: (g) => { g.moveTo(0, 0); g.bezierCurveTo(0.24, -0.2, 0.22, -0.8, 0, -1); g.bezierCurveTo(-0.22, -0.8, -0.24, -0.2, 0, 0); },
  lance: (g) => { g.moveTo(0, 0); g.quadraticCurveTo(0.13, -0.4, 0, -1); g.quadraticCurveTo(-0.13, -0.4, 0, 0); },
  oak: (g) => { // rounded lobes
    const p = [[0.05, 0], [0.16, -0.2], [0.1, -0.28], [0.3, -0.42], [0.16, -0.5], [0.38, -0.66], [0.2, -0.76], [0.24, -0.9], [0, -1]];
    lobed(g, p, 0.5);
  },
  pinoak: (g) => lobed(g, [[0.02, 0], [0.05, -0.2], [0.36, -0.22], [0.07, -0.36], [0.46, -0.52], [0.08, -0.6], [0.34, -0.82], [0.07, -0.8], [0, -1]], 0),
  star: (g) => lobed(g, [[0.02, 0.02], [0.4, 0.04], [0.16, -0.22], [0.58, -0.46], [0.15, -0.46], [0, -1]], 0),
  maple: (g) => lobed(g, [[0.03, 0], [0.3, 0.02], [0.22, -0.16], [0.52, -0.42], [0.36, -0.45], [0.38, -0.6], [0.16, -0.5], [0.18, -0.76], [0, -1]], 0),
  plane: (g) => lobed(g, [[0.03, 0], [0.4, 0.06], [0.36, -0.18], [0.62, -0.46], [0.34, -0.48], [0.22, -0.56], [0.2, -0.8], [0, -1]], 0.15),
  fan: (g) => { g.moveTo(0, 0); g.lineTo(0.5, -0.72); g.quadraticCurveTo(0.3, -0.98, 0.04, -0.9); g.lineTo(0, -0.7); g.lineTo(-0.04, -0.9); g.quadraticCurveTo(-0.3, -0.98, -0.5, -0.72); g.closePath(); },
};
function lobed(g, half, round) {
  const all = [...half, ...half.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
  g.moveTo(all[0][0], all[0][1]);
  for (let i = 1; i < all.length; i++) {
    const a = all[i - 1], b = all[i];
    if (round) g.quadraticCurveTo(b[0] * (1 + round * 0.2), (a[1] + b[1]) / 2, b[0], b[1]); else g.lineTo(b[0], b[1]);
  }
  g.closePath();
}

// size: length of a leaf as a share of the tile; side: side twigs; step: between leaves along a twig
const TILES = [
  { shape: 'leaflet', compound: 10, size: 0.05, leaflet: 0.043, side: 6, step: 0.144 },                  // 0 honeylocust
  { shape: 'oval', size: 0.115, side: 8, step: 0.06 },                                               // 1 elm, zelkova
  { shape: 'heart', size: 0.105, side: 8, step: 0.066 },                                             // 2 pear
  { shape: 'oval', compound: 6, size: 0.075, leaflet: 0.075, side: 6, step: 0.156 },                  // 3 pagoda tree
  { shape: 'oak', size: 0.18, side: 7, step: 0.09 },                                                // 4 swamp white oak, red oak
  { shape: 'pinoak', size: 0.19, side: 7, step: 0.0744 },                                             // 5 pin oak
  { shape: 'star', size: 0.165, side: 7, step: 0.084 },                                               // 6 sweetgum
  { shape: 'maple', size: 0.165, side: 7, step: 0.0816 },                                             // 7 maples
  { shape: 'plane', size: 0.22, side: 6, step: 0.108 },                                               // 8 plane
  { shape: 'lance', size: 0.17, side: 3, step: 0.0336, hang: true },                                  // 9 willow
  { shape: 'fan', size: 0.1, side: 5, step: 0.06, spur: true },                                      // 10 ginkgo
  { shape: 'lance', size: 0.06, side: 11, step: 0.0085, needles: true },                             // 11 conifer
  null, null,                                                                                        // 12, 13: by season
  { shape: 'heart', size: 0.12, side: 8, step: 0.066 },                                              // 14 linden
  null,                                                                                              // 15: by season
];
export const SECOND = 250;      // blue: this pixel takes the second colour
const SEASONAL = {
  winter: { 12: { bare: true, side: 7 }, 13: { bare: true, side: 5 } },                              // bare twigs, and sparse ones
  spring: {
    12: { shape: 'oval', size: 0.07, side: 7, step: 0.06, flowers: 3, tuft: 0.024, petal: 0.033, notch: 0.75, young: 0.10 }, // cherry, apple: tufts of notched petals
    13: { shape: 'oval', size: 0.05, side: 7, step: 0.07, tassels: 7, young: 0 },                                  // maples: threads and wings on the bare twig
    15: { shape: 'oval', size: 0.065, side: 8, step: 0.05, flowers: 4, tuft: 0.02, petal: 0.026, notch: 1, young: 0.2 },      // pear: smaller, rounder, thick along the twig, leaves coming
  },
  summer: { 15: { shape: 'oval', compound: 6, size: 0.075, leaflet: 0.07, side: 6, step: 0.156, panicle: 90 } },   // pagoda tree: leaves, and at the end a loose panicle
};

function drawTile(g, T, seed) {
  const R = rng(seed), rnd = (a, b) => a + (b - a) * R();
  const leaves = [], twigs = [], flowers = [], two = !!(T.flowers || T.tassels); // two: twigs and young leaves in the second colour
  const leaf = (x, y, a, s) => leaves.push([x, y, a, s]);
  function run(x, y, a, L, w, depth) {
    const n = 10, bend = rnd(-0.5, 0.5) * (T.hang ? 0.3 : 1), pts = [[x, y]];
    let px = x, py = y, aa = a;
    for (let i = 0; i < n; i++) { aa += bend / n; px += Math.sin(aa) * L / n; py -= Math.cos(aa) * L / n; pts.push([px, py, aa]); }
    twigs.push([pts, w]);
    const at = (t) => { const k = Math.min(n - 1, Math.floor(t * n)), f = t * n - k; return [pts[k][0] + (pts[k + 1][0] - pts[k][0]) * f, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * f, pts[k + 1][2]]; };
    if (depth === 0) for (let i = 0; i < T.side; i++) {
      const t = 0.12 + 0.8 * (i + rnd(0.2, 0.8)) / T.side, [bx, by, ba] = at(t), s = i % 2 ? 1 : -1;
      run(bx, by, ba + s * (T.hang ? rnd(0.1, 0.25) : rnd(0.65, 1.05)), (T.hang ? 0.62 : 0.5) * (1.12 - t * 0.75) * rnd(0.8, 1.1), w * 0.6, 1);
    } else if (T.bare && depth < 3) for (let i = 0; i < 4; i++) { const t = 0.2 + 0.2 * i, [bx, by, ba] = at(t); run(bx, by, ba + (i % 2 ? 1 : -1) * rnd(0.4, 0.8), L * 0.45 * rnd(0.7, 1.1), w * 0.65, depth + 1); }
    if (T.bare) return;
    const m = Math.floor(L / T.step);
    if (two) { // on wood without leaves: tufts all along it, thickest toward the end
      for (let i = 0; i <= m; i++) {
        const [bx, by, ba] = at(Math.min(0.999, (i + rnd(0, 0.8)) / (m + 0.8))); if (depth === 0 && i < 1) continue;
        if (T.tassels) { flowers.push([bx, by, ba, rnd(0.7, 1.15)]); continue; }
        for (let j = Math.round(T.flowers * rnd(0.6, 1.25)); j > 0; j--) { const fa = rnd(0, 6.283), fr = T.tuft * Math.sqrt(R()) + 0.006; flowers.push([bx + Math.sin(fa) * fr, by - Math.cos(fa) * fr, rnd(0, 6.283), rnd(0.8, 1.15)]); }
        if (R() < T.young) leaf(bx, by, ba + rnd(-0.9, 0.9), T.size * rnd(0.6, 1.1));
      }
      return;
    }
    for (let i = 1; i <= m; i++) {
      const [bx, by, ba] = at(Math.min(0.999, i / m)), s = i % 2 ? 1 : -1;
      if (depth === 0 && i / m < 0.16) continue;
      if (T.compound) { // a leaf stalk with pairs of leaflets
        const la = ba + s * rnd(0.6, 1.2), ll = T.compound * T.leaflet * (T.shape === 'leaflet' ? 0.6 : 0.42) * rnd(0.8, 1.1), k = T.compound;
        twigs.push([[[bx, by], [bx + Math.sin(la) * ll, by - Math.cos(la) * ll]], 0.0016]);
        for (let j = 1; j <= k; j++) for (const e of [-1, 1]) leaf(bx + Math.sin(la) * ll * j / k, by - Math.cos(la) * ll * j / k, la + e * rnd(1.0, 1.4), T.leaflet * rnd(0.85, 1.1));
      } else if (T.spur) for (let j = 0; j < 4; j++) leaf(bx, by, ba + rnd(-1.6, 1.6), T.size * rnd(0.7, 1.1));
      else if (i === m) leaf(bx, by, ba + rnd(-0.3, 0.3), T.size * rnd(0.8, 1.05));
      else leaf(bx, by, ba + s * (T.hang ? rnd(0.25, 0.6) : rnd(0.7, 1.3)), T.size * rnd(0.75, 1.12));
    }
  }
  run(0.5, 0.995, rnd(-0.06, 0.06), T.hang ? 0.9 : T.panicle ? 0.62 : 0.8, 0.007, 0);
  g.lineCap = 'round';
  for (const [pts, w] of twigs) {
    g.strokeStyle = two ? `rgb(84,128,${SECOND})` : 'rgb(92,128,128)'; g.lineWidth = T.bare ? w * 1.7 : w;
    g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) g.lineTo(p[0], p[1]); g.stroke();
  }
  for (let i = leaves.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [leaves[i], leaves[j]] = [leaves[j], leaves[i]]; }
  leaves.forEach(([x, y, a, s], i) => {
    // below: darker; the last ones drawn lie on top
    const l = (T.needles ? 150 : 128) + 100 * (i / leaves.length) * rnd(0.75, 1.1), tx = 128 + rnd(-85, 85), ty = two ? SECOND : 128 + rnd(-60, T.panicle ? 28 : 90);
    const fill = (k) => `rgb(${Math.min(255, l * k) | 0},${tx | 0},${ty | 0})`;
    g.save(); g.translate(x, y); g.rotate(a); g.scale(s * (T.needles ? 1 : rnd(0.8, 1.1)), s);
    g.beginPath(); SHAPES[T.shape](g);
    const grad = g.createLinearGradient(0, 0, 0, -1); grad.addColorStop(0, fill(0.76)); grad.addColorStop(0.5, fill(1)); grad.addColorStop(1, fill(1.06));
    g.fillStyle = grad; g.fill();
    if (s > 0.09) { g.strokeStyle = fill(1.22); g.lineWidth = 0.025; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -0.9); g.stroke(); }
    g.restore();
  });
  // ---- flowers -----------------------------------------------------------------------------------
  const dot = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 6.284); g.fill(); };
  flowers.forEach(([x, y, a, s], i) => {
    const top = i / flowers.length, tx = 128 + rnd(-70, 70), ty = 128 + rnd(-40, 26), l = 126 + 34 * top * rnd(0.7, 1.2); // (blue stays under the second colour's)
    const fill = (k) => `rgb(${Math.min(255, l * k) | 0},${tx | 0},${ty | 0})`;
    g.save(); g.translate(x, y); g.rotate(a);
    if (T.tassels) { // threads with a wing or a stamen at the end, hanging from one bud
      g.strokeStyle = fill(0.85); g.lineWidth = 0.0035; g.fillStyle = fill(1.15);
      for (let j = 0; j < T.tassels; j++) { const b = rnd(-1.5, 1.5) + (j % 2 ? Math.PI * 0.5 : -Math.PI * 0.5), q = rnd(0.025, 0.055) * s, ex = Math.sin(b) * q, ey = -Math.cos(b) * q; g.beginPath(); g.moveTo(0, 0); g.lineTo(ex, ey); g.stroke(); g.beginPath(); g.ellipse(ex, ey, 0.0075, 0.013, b, 0, 6.284); g.fill(); }
    } else { // five petals, turned a little out of the picture
      const r = T.petal * s, flat = rnd(0.55, 1); g.scale(1, flat);
      for (let j = 0; j < 5; j++) {
        g.save(); g.rotate((j / 5) * 6.2832); const w = r * 0.62;
        const grad = g.createLinearGradient(0, 0, 0, -r); grad.addColorStop(0, fill(0.74)); grad.addColorStop(0.45, fill(1)); grad.addColorStop(1, fill(1.1)); g.fillStyle = grad;
        g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(w * 0.7, -r * 0.2, w * 1.25, -r * 0.95, w * 0.35, -r); g.lineTo(0, -r * (T.notch < 1 ? 0.84 : 0.97)); g.lineTo(-w * 0.35, -r); g.bezierCurveTo(-w * 1.25, -r * 0.95, -w * 0.7, -r * 0.2, 0, 0); g.fill(); g.restore();
      }
      g.fillStyle = fill(0.55); dot(0, 0, r * 0.17); g.fillStyle = fill(0.68); for (let j = 0; j < 5; j++) dot(Math.sin(j * 1.257 + 0.6) * r * 0.36, -Math.cos(j * 1.257 + 0.6) * r * 0.36, r * 0.06);
    }
    g.restore();
  });
  if (T.panicle) { // a loose cone of small flowers over the end of the spray
    const [px, py] = twigs[0][0].at(-1);
    for (let i = 0; i < T.panicle; i++) { const t = R(), a = rnd(-1, 1), y = py + 0.05 - t * 0.34, x = px + a * 0.13 * (1.05 - t); g.strokeStyle = 'rgb(110,128,190)'; g.lineWidth = 0.0025; if (i % 3 === 0) { g.beginPath(); g.moveTo(px, Math.min(py, y + 0.05)); g.lineTo(x, y); g.stroke(); } g.fillStyle = `rgb(${120 + 60 * R() | 0},${128 + rnd(-60, 60) | 0},${SECOND})`; g.beginPath(); g.ellipse(x, y, 0.0085, 0.012, rnd(-1, 1), 0, 6.284); g.fill(); }
  }
}

/** Which sheet of tiles a season needs: the same name, the same picture. */
export const sheetOf = (season) => (SEASONAL[season] ? season : 'autumn');
/** The leaf texture, `tile` pixels a tile, with that season's twigs and flowers. Needs a DOM. */
export function leafTexture(tile = 512, season = 'summer') {
  const n = tile * 4, canvas = document.createElement('canvas');
  canvas.width = canvas.height = n;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  TILES.forEach((T0, i) => {
    const T = T0 ?? SEASONAL[season]?.[i]; if (!T) return;
    g.save();
    g.beginPath(); g.rect((i % 4) * tile, Math.floor(i / 4) * tile, tile, tile); g.clip();
    g.translate((i % 4) * tile, Math.floor(i / 4) * tile); g.scale(tile, tile);
    drawTile(g, T, 101 + i * 7);
    g.restore();
  });
  const d = g.getImageData(0, 0, n, n).data;
  // no black fringe in the smaller mip levels: empty pixels take a leaf's middle colour
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 8) { d[i] = 175; d[i + 1] = 128; d[i + 2] = 134; d[i + 3] = 0; }
  const t = new THREE.DataTexture(new Uint8Array(d.buffer), n, n, THREE.RGBAFormat);
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
