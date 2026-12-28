// What the things of src/furniture share: the pen that draws a thing as seen from afar, and the tone of
// one item. Pure (no three.js, no DOM): the game and the bake (tools/streets) both read it.
//
// A thing of the street is ONE FILE here, src/furniture/<name>.js (listed in index.js), and one close-up
// part, tools/streets/parts/<name>.mjs, that takes its sizes and materials from it:
//
//   export const id = 'hydrants';
//   export const materials = { hydrants_black: { color, kind, vary } };   what src/street-materials.js lacks
//   export const types = { hydrant: {                                     one entry per type of item it places
//     size: 0.22,                       radius (m) kept for it when things are placed
//     solid: [0.17, 0.17, 0.85],        half width, half depth, height the player bumps into (a fourth number moves the box along z); null: none;
//                                       or (it) => [...]
//     mid(o, v, it) {},                 seen from the close tier's edge (25 to 60 m) to 65 m, and before
//                                       the close file has loaded. o: the pen; v: the item's variant
//     far(o, v, it) {},                 seen from 65 to 140 m: a box or two. Leave out: nothing there
//     each: true,                       the shape depends on the item, not only on its variant
//   } };
//   export function place(P) {}         puts its items on the map (P: src/street-furniture-place.js)
//
// The pen takes the same calls as the kit's `o` (docs/streets/KIT.md): o.put, o.quad, o.tri, o.poly, so
// every shape of tools/streets/kit.mjs draws with it. +x along the kerb, +y up, +z the front.
import { STREET_MATERIALS } from '../street-materials.js';

/** The bike-share scheme's colours, for its docks, pay post, map panel and bikes: those of the real one (owner, 27 December 2026: same
 *  colours, same shapes, no name, no logo, no sponsor, no lettering of the operator). frame: the bikes' blue; electric: the electric ones' pale grey; deep, light, teal, orange:
 *  the sweeps on guards, pay post and posters; white: their plain ground. Change them here and nowhere else. refs/survey/bike-share.md */
export const BIKE_SHARE = { frame: 0x1f8ed2, electric: 0xe4e6e6, deep: 0x1c4c9c, light: 0x39b0e2, teal: 0x2fb5a4, orange: 0xe9582b, white: 0xeef0ef, shell: 0xc3c1b8 };

export class Pen {
  constructor(materials = {}) { this.own = materials; this.m = null; this.pos = []; this.nrm = []; this.col = []; this.vary = []; this.glow = []; this.warned = null; }
  /** Draw fn(o) moved by p, turned by r (about x, y, z; y last), scaled by k. */
  put(p, r, fn, k = 1) {
    const keep = this.m, [a = 0, b = 0, c = 0] = r ?? [], s = typeof k === 'number' ? [k, k, k] : k;
    const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
    const m = [(cb * cc + sb * sa * sc) * s[0], (-cb * sc + sb * sa * cc) * s[1], sb * ca * s[2], p[0], ca * sc * s[0], ca * cc * s[1], -sa * s[2], p[1], (-sb * cc + cb * sa * sc) * s[0], (sb * sc + cb * sa * cc) * s[1], cb * ca * s[2], p[2]];
    if (keep) { const q = new Array(12); for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) q[i * 4 + j] = keep[i * 4] * m[j] + keep[i * 4 + 1] * m[4 + j] + keep[i * 4 + 2] * m[8 + j] + (j === 3 ? keep[i * 4 + 3] : 0); this.m = q; } else this.m = m;
    try { fn(this); } finally { this.m = keep; }
    return this;
  }
  tri(mat, a, b, c) {
    const m = this.m, t = (p) => (m ? [m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3], m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7], m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11]] : p);
    a = t(a); b = t(b); c = t(c);
    if (m && m[0] * (m[5] * m[10] - m[6] * m[9]) - m[1] * (m[4] * m[10] - m[6] * m[8]) + m[2] * (m[4] * m[9] - m[5] * m[8]) < 0) [b, c] = [c, b];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], L = Math.hypot(...n);
    if (!(L > 1e-9) || (n[1] / L < -0.99 && a[1] < 0.3)) return this; // no area, or an underside near the ground
    const M = this.own[mat] ?? STREET_MATERIALS[mat]; if (!M) throw new Error(`furniture: no material '${mat}'`);
    const lin = (s) => { const v = ((M.color >> s) & 255) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }, C = [lin(16), lin(8), lin(0)];
    for (const p of [a, b, c]) { this.pos.push(...p); this.nrm.push(n[0] / L, n[1] / L, n[2] / L); this.col.push(...C); this.vary.push(M.vary ?? 0); this.glow.push(M.glow ?? 0); }
    return this;
  }
  quad(mat, a, b, c, d) { this.tri(mat, a, b, c); return this.tri(mat, a, c, d); }
  poly(mat, pts) { for (let k = 1; k + 1 < pts.length; k++) this.tri(mat, pts[0], pts[k], pts[k + 1]); return this; }
  template() { const f = (a) => new Float32Array(a); return { pos: f(this.pos), nrm: f(this.nrm), col: f(this.col), vary: f(this.vary), glow: f(this.glow), tris: this.pos.length / 9 }; }
}

/** The same number as S.rand of the street kit (tools/streets/site.mjs). */
export function rand(...keys) {
  let h = 0x811c9dc5;
  const eat = (v) => { h = Math.imul(h ^ v, 0x01000193); h ^= h >>> 15; };
  for (const k of keys) if (typeof k === 'number') { const v = Math.round(k * 1000); eat(v & 0xffff); eat((v >>> 16) & 0xffff); } else { const t = String(k); for (let i = 0; i < t.length; i++) eat(t.charCodeAt(i)); eat(255); }
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** The tone (-1 .. 1) the bake gives an item of part `id` standing at (x, z): the far shape takes the same. */
export const toneAt = (id, x, z) => Math.round((rand(id, 'tone', x, z) * 2 - 1) * 127) / 127;
