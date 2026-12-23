// The sprays of leaves on the crown cards, drawn in code: 4 x 4 tiles in one texture. No photo and
// no outside picture goes in. A tile is a twig with side twigs, its foot in the middle of the lower
// edge, and leaves of one shape along them.
//
//   red    how light the leaf is (each leaf a little different, darker at its foot, a pale midrib)
//   green, blue   which way the leaf is tilted, sideways and upward (0.5 = flat)
//   alpha  the outline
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
  disc: (g) => { for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283; g.moveTo(Math.sin(a) * 0.3, -0.5 + Math.cos(a) * 0.3); g.arc(Math.sin(a) * 0.3, -0.5 + Math.cos(a) * 0.3, 0.24, 0, 6.3); } },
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
  { bare: true, side: 7 },                                                                           // 12 bare twigs
  { bare: true, side: 5 },                                                                           // 13 bare twigs, sparse
  { shape: 'heart', size: 0.12, side: 8, step: 0.066 },                                              // 14 linden
  { shape: 'disc', size: 0.075, side: 8, step: 0.032 },                                              // 15 blossom
];

function drawTile(g, T, seed) {
  const R = rng(seed), rnd = (a, b) => a + (b - a) * R();
  const leaves = [], twigs = [];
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
  run(0.5, 0.995, rnd(-0.06, 0.06), T.hang ? 0.9 : 0.8, 0.007, 0);
  g.lineCap = 'round';
  for (const [pts, w] of twigs) {
    g.strokeStyle = 'rgb(92,128,128)'; g.lineWidth = T.bare ? w * 1.7 : w;
    g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) g.lineTo(p[0], p[1]); g.stroke();
  }
  for (let i = leaves.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [leaves[i], leaves[j]] = [leaves[j], leaves[i]]; }
  leaves.forEach(([x, y, a, s], i) => {
    // below: darker; the last ones drawn lie on top
    const l = (T.needles ? 150 : 128) + 100 * (i / leaves.length) * rnd(0.75, 1.1), tx = 128 + rnd(-85, 85), ty = 128 + rnd(-60, 90);
    const fill = (k) => `rgb(${Math.min(255, l * k) | 0},${tx | 0},${ty | 0})`;
    g.save(); g.translate(x, y); g.rotate(a); g.scale(s * (T.needles ? 1 : rnd(0.8, 1.1)), s);
    g.beginPath(); SHAPES[T.shape](g);
    const grad = g.createLinearGradient(0, 0, 0, -1); grad.addColorStop(0, fill(0.76)); grad.addColorStop(0.5, fill(1)); grad.addColorStop(1, fill(1.06));
    g.fillStyle = grad; g.fill();
    if (s > 0.09 && T.shape !== 'disc') { g.strokeStyle = fill(1.22); g.lineWidth = 0.025; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -0.9); g.stroke(); }
    g.restore();
  });
}

/** The leaf texture, `tile` pixels a tile. Needs a DOM. */
export function leafTexture(tile = 512) {
  const n = tile * 4, canvas = document.createElement('canvas');
  canvas.width = canvas.height = n;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  TILES.forEach((T, i) => {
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
