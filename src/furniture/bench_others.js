// The other benches, each at its place (docs/streets/furniture.md 1.2, benches B to F). benchOther v: 0 grey metal,
// 1 bleached teak garden bench, 2 backless slats on iron, 3 slats on stone blocks, 4 granite slab, 5 a long thick one. +z: where the sitter looks.
// Each has one drawing in the grades 'close', 'mid' and 'far', used here and by tools/streets/parts/bench_others.mjs.
import { metcalfZone } from '../metcalf-plaza.js';
import * as K from '../../tools/streets/kit.mjs';
import { placeBenches, settleBench, ironBench, rib, boss, slat } from './bench_iron.js';
export const id = 'bench_others';
const wood = (color, vary = 0.08) => ({ color, kind: 'wood', vary });
export const materials = {
  bench_others_grey: { color: 0x4b5054, kind: 'paint', vary: 0.05 }, bench_others_grey_a: { color: 0x555a5e, kind: 'paint', vary: 0.05 },
  bench_others_teak: wood(0xbdb1a0), bench_others_teak_a: wood(0xc6bbab), bench_others_teak_b: wood(0xafa391),
  bench_others_slat: wood(0x6e6258), bench_others_slat_a: wood(0x786b60), bench_others_slat_b: wood(0x645950),
  bench_others_dark: wood(0x5b4b40), bench_others_dark_a: wood(0x655447), bench_others_dark_b: wood(0x524339),
  bench_others_iron: { color: 0x1f2123, kind: 'paint', vary: 0.05 },
  bench_others_block: { color: 0xa9a8a4, kind: 'stone', vary: 0.06 }, bench_others_granite: { color: 0xb9b6b0, kind: 'stone', vary: 0.05 },
};
export const KINDS = ['grey', 'teak', 'backless', 'blocks', 'granite', 'slab'];
export const LENGTH = [1.8, 1.6, 1.5, 2.4, 1.8, 4.4];
export const DEPTH = [0.61, 0.6, 0.5, 0.5, 0.48, 0.86], HIGH = [0.83, 0.89, 0.5, 0.45, 0.46, 0.46];
/** Which bench stands at a recorded place: 'iron' (bench_iron.js) or one of KINDS. */
export function benchKind(P, p) {
  const box = (x0, x1, z0, z1) => p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1;
  if (box(690, 730, 110, 135)) return 'grey';                      // B: south side towards Kenmore, seen at (705, 119)
  if (box(178, 215, 25, 60)) return 'teak';                        // C: the corner opposite Granby, (194, 36) and x 180-200
  if (box(-830, -765, -130, -108)) return 'blocks';                // E: in front of 890
  if (box(610, 668, 60, 82)) return 'slab';                        // F: long blocks in the beds' rims (src/questrom-walks.js)
  if (box(590, 628, 98, 122)) return 'backless';                   // D: the lawn at Blandford, about x 610
  return p.back ? 'iron' : 'backless';
}

const three = (m) => [m, `${m}_a`, `${m}_b`], one = (m) => [m, m, m];
/** C: square timber, vertical slats, flat arms. */
function teak(o, L, grade) {
  const fine = grade === 'close', M = fine ? three('bench_others_teak') : one('bench_others_teak'), [a, b, c] = M, E = L / 2 - 0.03, z0 = -0.2, lean = 0.2, at = (y) => z0 - Math.max(0, y - 0.42) * Math.tan(lean);
  if (grade === 'far') {
    o.quad(c, [-E, 0.3, 0.25], [E, 0.3, 0.25], [E, 0.43, 0.25], [-E, 0.43, 0.25]); o.quad(a, [-E, 0.43, 0.25], [E, 0.43, 0.25], [E, 0.43, z0], [-E, 0.43, z0]);
    o.quad(c, [-E, 0.45, z0], [E, 0.45, z0], [E, 0.88, at(0.88)], [-E, 0.88, at(0.88)]); o.quad(c, [E, 0.33, z0 - 0.03], [-E, 0.33, z0 - 0.03], [-E, 0.88, at(0.88) - 0.03], [E, 0.88, at(0.88) - 0.03]);
    for (const s of [-1, 1]) { rib(o, a, [[z0 - 0.02, 0], [at(0.88) - 0.02, 0.88]], 0.06, 0.06, s * E, s > 0 ? 'l-' : 'l+'); o.quad(a, [s * E - 0.03, 0, 0.27], [s * E + 0.03, 0, 0.27], [s * E + 0.03, 0.64, 0.27], [s * E - 0.03, 0.64, 0.27]); }
    return;
  }
  for (const s of [-1, 1]) {
    const x = s * E;
    rib(o, a, [[z0 - 0.02, 0], [z0 - 0.02, 0.42], [at(0.87) - 0.02, 0.87]], 0.06, 0.06, x);
    if (fine) rib(o, a, [[at(0.87) - 0.02, 0.87], [at(0.89) - 0.022, 0.893]], [0.06, 0.03], 0.06, x);
    const top = fine ? 0.893 : 0.87, zt = at(top) - 0.02, hw = fine ? 0.015 : 0.03;
    o.quad(a, [x - 0.03, top, zt + hw], [x + 0.03, top, zt + hw], [x + 0.03, top, zt - hw], [x - 0.03, top, zt - hw]);
    K.box(o, a, 0.06, 0.62, 0.06, { bevel: 0, open: '-y +y', at: [x, 0, 0.24] });
    K.box(o, b, 0.075, 0.035, 0.53, fine ? { bevel: 0.007, edges: 'top', open: '-z', at: [x, 0.62, 0.035] } : { bevel: 0, open: '-y -z', at: [x, 0.62, 0.035] });
    if (fine) { K.box(o, c, 0.035, 0.07, 0.4, { bevel: 0, open: '-y -z +z', at: [x, 0.335, 0.01] }); K.box(o, c, 0.035, 0.05, 0.4, { bevel: 0, open: '-y -z +z', at: [x, 0.12, 0.01] }); }
  }
  const S = 2 * E - 0.06, bar = (m, y0, y1, t, faces) => slat(o, m, S, [at((y0 + y1) / 2) + t / 2 - 0.02, (y0 + y1) / 2], y0 > 0.4 ? lean : 0, y1 - y0, t, faces);
  bar(b, 0.78, 0.865, 0.035, fine ? 'fubd' : 'fub'); bar(b, 0.345, 0.42, 0.035, 'fb');
  slat(o, b, S, [0.262, 0.375], 0, 0.075, 0.03, 'f');
  if (fine) for (let i = 0; i < 6; i++) slat(o, M[(i * 2) % 3], S + (i < 5 ? 0.06 : 0), [-0.16 + i * 0.077, 0.436 - 0.012 * Math.sin((i / 5) * Math.PI)], Math.PI / 2, 0.066, 0.02, i === 5 ? 'fd' : 'f');
  else o.quad(a, [-S / 2, 0.432, 0.262], [S / 2, 0.432, 0.262], [S / 2, 0.432, -0.2], [-S / 2, 0.432, -0.2]);
  const n = fine ? 12 : 7, w = fine ? 0.042 : 0.06, y0 = 0.415, y1 = 0.79, my = (y0 + y1) / 2, len = (y1 - y0) / Math.cos(lean);
  for (let i = 0; i < n; i++) o.put([(-0.5 + (i + 0.5) / n) * S, my, at(my) - 0.02], [-lean, 0, 0], () => o.put([0, 0, 0], [0, 0, Math.PI / 2], () => { // the grain runs up
    const m = M[(i * 5 + 1) % 3], a2 = len / 2, h = w / 2, d = 0.009;
    o.quad(m, [-a2, -h, d], [a2, -h, d], [a2, h, d], [-a2, h, d]); o.quad(m, [a2, -h, -d], [-a2, -h, -d], [-a2, h, -d], [a2, h, -d]);
    if (fine) { o.quad(m, [-a2, h, d], [a2, h, d], [a2, h, -d], [-a2, h, -d]); o.quad(m, [-a2, -h, -d], [a2, -h, -d], [a2, -h, d], [-a2, -h, d]); }
  }));
}
/** D: seven slats, dished, on two iron ends whose tips curl up. */
function backless(o, L, grade) {
  const fine = grade === 'close', M = fine ? three('bench_others_slat') : one('bench_others_slat'), I = 'bench_others_iron', E = L / 2 - 0.035;
  if (grade === 'far') {
    o.quad(M[0], [-L / 2, 0.445, 0.24], [L / 2, 0.445, 0.24], [L / 2, 0.445, -0.24], [-L / 2, 0.445, -0.24]);
    for (const s of [-1, 1]) { o.put([0, 0, 0], [0, s > 0 ? 0 : Math.PI, 0], () => o.quad(M[0], [-L / 2, 0.39, 0.24], [L / 2, 0.39, 0.24], [L / 2, 0.445, 0.24], [-L / 2, 0.445, 0.24])); rib(o, I, [[0, 0], [0, 0.4]], 0.34, 0.05, s * E); }
    return;
  }
  const n = 6, p = 0.076;
  if (fine) for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) / ((n - 1) / 2); slat(o, M[(i * 2) % 3], L, [u * p * (n - 1) / 2, 0.43 + 0.014 * u * u], Math.PI / 2 + 0.14 * u, 0.065, 0.024, i === 0 ? 'fu' : i === n - 1 ? 'fd' : 'f'); }
  else { for (const s of [-1, 1]) slat(o, M[0], L, [s * 0.116, 0.437], Math.PI / 2 + 0.07 * s, 0.222, 0.024, s > 0 ? 'fd' : 'fu'); }
  for (const s of [-1, 1]) {
    const x = s * E, t = 0.036;
    if (!fine) { rib(o, I, [[-0.23, 0], [-0.14, 0.24], [-0.25, 0.47]], 0.036, t, x); rib(o, I, [[0.23, 0], [0.14, 0.24], [0.25, 0.47]], 0.036, t, x); continue; }
    for (const q of [-1, 1]) { // leg: flared foot, waist, out under the seat, tip curled up beside the slats
      rib(o, I, [[q * 0.235, 0], [q * 0.17, 0.12], [q * 0.15, 0.25], [q * 0.205, 0.385], [q * 0.25, 0.465]], [0.05, 0.034, 0.034, 0.036, 0.03], t, x);
      boss(o, I, [q * 0.25, 0.472], 0.027, 0.044, x, s, 6, true);
      o.quad(I, [x - 0.03, 0.012, q * 0.25 + 0.028], [x + 0.03, 0.012, q * 0.25 + 0.028], [x + 0.03, 0.012, q * 0.25 - 0.028], [x - 0.03, 0.012, q * 0.25 - 0.028]);
    }
    rib(o, I, [[-0.2, 0.392], [0.2, 0.392]], 0.03, t, x); rib(o, I, [[-0.17, 0.12], [0, 0.2], [0.17, 0.12]], 0.024, t * 0.8, x);
    for (let i = 0; i < n; i++) { const u = (i - 2.5) / 2.5; o.put([x, 0.4315 + 0.014 * u * u, u * p * 2.5], [-Math.PI / 2 - 0.14 * u, 0, 0], () => o.quad('galvanised', [-0.006, -0.006, 0.0015], [0.006, -0.006, 0.0015], [0.006, 0.006, 0.0015], [-0.006, 0.006, 0.0015])); }
  }
  if (fine) K.tube(o, I, [[-E, 0.196, 0], [E, 0.196, 0]], 0.011, { n: 4, caps: '' }); else for (const s of [-1, 1]) o.quad(I, [-s * E, 0.18, 0], [s * E, 0.18, 0], [s * E, 0.205, 0], [-s * E, 0.205, 0]);
}
/** E: thick slats across two blocks of stone, a short back on the left part. */
function blocks(o, L, grade) {
  const fine = grade === 'close', M = fine ? three('bench_others_dark') : one('bench_others_dark'), B = 'bench_others_block', I = 'bench_others_iron', far = grade === 'far';
  for (const s of [-1, 1]) K.box(o, B, 0.35, 0.385, 0.46, { bevel: fine ? 0.012 : 0, open: far ? '-y +y' : '-y', at: [s * (L / 2 - 0.36), 0, 0] });
  const n = 6, p = 0.083;
  if (fine) for (let i = 0; i < n; i++) K.box(o, M[(i * 2) % 3], L, 0.055, 0.07, { bevel: 0, open: '-y', at: [0, 0.395, (i - 2.5) * p] });
  else K.box(o, M[0], L, 0.06, 0.485, { bevel: 0, at: [0, 0.39, 0] });
  const bx = -L / 2 + 0.55, w = 0.95;
  for (let i = 0; i < (fine ? 3 : 1); i++) slat(o, M[i], w, fine ? [-0.2 - i * 0.018, 0.55 + i * 0.09] : [-0.215, 0.64], 0.2, fine ? 0.078 : 0.255, 0.035, far ? 'fb' : fine ? 'fubd' : 'fub', bx);
  if (!far) for (const s of [-1, 1]) rib(o, I, [[-0.235, 0.39], [-0.262, 0.52], [-0.3, 0.755]], 0.012, 0.05, bx + s * 0.33, fine ? '' : '+-');
}
/** F: a slab of speckled granite with round nosed ends on a lower footing. */
function granite(o, L, grade, deep = 0.48) {
  const fine = grade === 'close', G = 'bench_others_granite', r = deep / 2, a = L / 2 - r, out = [], n = fine ? 6 : grade === 'mid' ? 3 : 1;
  for (const s of [1, -1]) for (let i = 0; i <= n; i++) { const t = -Math.PI / 2 + (i / n) * Math.PI; out.push([s * (a + (grade === 'far' ? r : r * Math.cos(t))), s * r * Math.sin(t)]); }
  if (grade !== 'far') K.box(o, 'granite_dark', L - 0.5, 0.17, deep - 0.18, { bevel: 0, open: '-y +y' });
  o.put([0, grade === 'far' ? 0 : 0.16, 0], [-Math.PI / 2, 0, 0], () => {
    const T = grade === 'far' ? 0.46 : 0.3;
    if (!fine) { K.sheet(o, G, out, T); return; }
    // the upper edge turned over in two steps, the lower one a little
    const i1 = K.inset(out, 0.012), i2 = K.inset(out, 0.038), rings = [[i1, 0], [out, 0.02], [out, T - 0.038], [i1, T - 0.012], [i2, T]];
    for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < out.length; i++) { const j = (i + 1) % out.length, [A, y] = rings[k], [C, z] = rings[k + 1]; o.quad(G, [...A[i], y], [...A[j], y], [...C[j], z], [...C[i], z]); }
    o.poly(G, i2.map((p) => [...p, T]));
  });
}
const GREY = { seat: ['bench_others_grey', 'bench_others_grey_a'], back: ['bench_others_grey_a', 'bench_others_grey'] }, PLAIN = { seat: ['bench_others_grey'], back: ['bench_others_grey'] };
export function drawOther(o, v, grade) {
  const L = LENGTH[v];
  if (v === 0) ironBench(o, L, { iron: 'bench_others_grey', slats: grade === 'close' ? GREY : PLAIN, grade, strap: false, screws: '' });
  else [null, teak, backless, blocks, granite, granite][v](o, L, grade, DEPTH[v]);
}
export const types = { benchOther: { size: 0.5, solid: (it) => [LENGTH[it.v] / 2, DEPTH[it.v] / 2, HIGH[it.v]],
  mid: (o, v) => drawOther(o, v, 'mid'), far: (o, v) => drawOther(o, v, 'far'),
} };

export function place(P) {
  KINDS.forEach((k, v) => placeBenches(P, k, () => [{ t: 'benchOther', v, w: LENGTH[v] + 0.06, d: DEPTH[v] }]));
  if (!P.R) return;
  // Groups the study saw on photos where the map has no bench within 8 m (LOOK; the exact spots are ESTIMATE).
  const put = (kind, x, z, h, reach = 0.8) => {
    if (P.R.benches.some((b) => Math.hypot(b.x - x, b.z - z) < 8)) return;
    const v = KINDS.indexOf(kind); P.tally('bench seen on a photo', settleBench(P, { x, z, h }, [{ t: 'benchOther', v, w: LENGTH[v] + 0.06, d: DEPTH[v] }], null, reach));
  };
  // B: pairs back to back, one each side of the tree pit, at the two trees by (705, 119)
  for (const [x, z] of [[698.5, 119.3], [710.5, 121.2]]) { const h = P.facing(x, z), nx = Math.sin(h), nz = Math.cos(h); for (const s of [-1, 1]) put('grey', x + nx * s * 1.25, z + nz * s * 1.25, s > 0 ? h : h + Math.PI, 0.6); }
  // D: one on the brick by the kerb near Blandford
  put('backless', 611.5, 105.2, P.facing(611.5, 105.2) + Math.PI, 1.4);
  // E: three in a row in front of 890, looking to the pavement
  { const x = -783, z = -118, h = P.facing(x, z), c = Math.cos(h), s = Math.sin(h); for (const k of [-1, 0, 1]) put('blocks', x + c * k * 3.4, z - s * k * 3.4, h + Math.PI, 1.2); }
  // Plazas and forecourts the records have nothing for: benches along their edge, looking in, a litter bin beside every
  // second one (ESTIMATE; at most six benches a place).
  for (const [r] of P.ground.areas?.plaza ?? []) {
    let a = 0, cx = 0, cz = 0; const m = r.length / 2; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; a += r[i] * r[j + 1] - r[j] * r[i + 1]; cx += r[i] / m; cz += r[i + 1] / m; }
    if (metcalfZone(cx, cz) || Math.abs(a) / 2 < 150 || (Math.abs(a) / 2 < 900 && ['bench', 'benchOther', 'cafe'].some((t) => P.near(t, cx, cz, 14)))) continue;
    let n = 0, run = 5; const inn = Math.sign(a);
    for (let i = 0; i < r.length && n < 6; i += 2) {
      const j = (i + 2) % r.length, ex = r[j] - r[i], ez = r[j + 1] - r[i + 1], L = Math.hypot(ex, ez), ux = ex / L, uz = ez / L, nx = -uz * inn, nz = ux * inn; // inwards
      for (; run < L - 2.5 && n < 6; run += 11) {
        const x = r[i] + ux * run + nx * 1.3, z = r[i + 1] + uz * run + nz * 1.3, h = P.headingOf(nx, nz);
        if (!P.level(x, z) || ['bench', 'benchOther'].some((t) => P.near(t, x, z, 9)) || !P.room(x, z, h, LENGTH[4], DEPTH[4] + 0.5, { apart: 0.5 })) continue;
        P.addBox('benchOther', x, z, h, 4, LENGTH[4], DEPTH[4]); n++;
        const bx = x + ux * 1.75, bz = z + uz * 1.75; if (n % 2 && !P.near('bin', bx, bz, 30) && P.level(bx, bz) && P.stands(bx, bz, 0.38, false, 0.3)) P.add('bin', bx, bz, h, P.town(bx, bz) === 'boston' ? 0 : 2);
      }
      run -= L; if (run < 2.5) run = 2.5;
    }
  }
}
