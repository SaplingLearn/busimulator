// The square perforated tube under the recorded signs: its holes, open top, anchor sleeve, the bolts through
// the plates and the broken paving round the foot. The game draws the plain tube and the plates.
// Sizes: docs/streets/poles_signs.md 1.3. Real holes are 11 mm every 25 mm; here fewer and larger, on front and back.
import { SIGN_POST } from '../../../src/street-signs.js';

export const id = 'sign_posts';
export const order = 60;
export const budget = 1200;
export const materials = {};

export function claim() {} // it only adds to posts that already stand there

const MOST = 110, TAU = Math.PI * 2, H = SIGN_POST.half, SLEEVE = H + 0.007, FRONT = 0.036; // FRONT: in front of a plate's face
const POINTED = new Set(['walker', 'warning', 'yield']);
const hex = (r) => Array.from({ length: 6 }, (_, i) => [r * Math.cos((i / 6) * TAU), r * Math.sin((i / 6) * TAU), 0]);
const walled = (S, p, r) => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].some(([a, b]) => S.buildingPoly(p.x + a, p.z + b)); // the records put a few against or in a wall

export function build(S, out) {
  for (const s of S.signs) {
    if (s.strapped || walled(S, s, 0.12)) continue;
    const g = S.y(s.x, s.z) - S.foot(s.x, s.z), v = Math.floor(S.rand(id, s.x, s.z, 'version') * 5), soft = ['grass', 'wood'].includes(S.surface(s.x, s.z));
    out.stand(s.x, s.z, s.h, (o) => {
      let left = MOST; const four = (y0, y1, a, b, mat) => { for (let k = 0; k < 4; k++) o.put([0, 0, 0], [0, (k * Math.PI) / 2, 0], () => o.quad(mat, [-a, y0, a], [a, y0, a], [b, y1, b], [-b, y1, b])); left -= 8; };
      // the paving was broken open for it: a ragged dark edge, the filling inside
      const R = (k) => S.rand(id, v, k), ragged = (r, k0) => Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * TAU, q = r * (0.8 + 0.4 * R(k0 + i)); return [q * Math.cos(a), 0, -q * Math.sin(a)]; });
      const fill = ragged(0.105, 0);
      o.put([0, g + 0.004, 0], null, () => o.poly(soft ? 'soil' : 'granite_dark', fill.map(([x, , z], i) => { const k = 1.12 + 0.3 * R(20 + i); return [x * k, 0, z * k]; })));
      o.put([0, g + 0.009, 0], null, () => o.poly(soft ? 'grout' : v % 2 ? 'asphalt_patch' : 'grout', fill)); left -= 12;
      // the anchor sleeve, one size up, and the bolt that holds the tube in it
      const top = g + 0.09 + v * 0.02; four(g, top, SLEEVE, SLEEVE, 'galvanised'); four(top, top + 0.002, SLEEVE, H - 0.001, 'cast_iron_worn');
      o.put([0, top - 0.035, SLEEVE + 0.005], null, () => o.poly(v % 3 ? 'stainless' : 'rust', hex(0.011))); left -= 4;
      // open top: a bright cut edge round the dark inside
      o.quad('gap_dark', [-H, s.top + 0.002, H], [H, s.top + 0.002, H], [H, s.top + 0.002, -H], [-H, s.top + 0.002, -H]); left -= 2;
      for (let k = 0; k < 4; k++) o.put([0, 0, 0], [0, (k * Math.PI) / 2, 0], () => o.quad('stainless', [-H - 0.001, s.top + 0.006, H + 0.001], [H + 0.001, s.top + 0.006, H + 0.001], [H - 0.004, s.top + 0.006, H - 0.004], [-H + 0.004, s.top + 0.006, H - 0.004])); left -= 8;
      // two bolts a plate: heads in front, nuts behind the tube
      for (const p of s.plates) for (const e of [-1, 1]) {
        const y = p.y + e * (POINTED.has(p.kind) ? p.h * 0.28 : p.h / 2 - Math.min(0.045, p.h * 0.22));
        o.put([0, y, p.z + FRONT], null, () => o.poly('stainless', hex(0.0095)));
        o.quad('stainless', [0.009, y - 0.009, -H - 0.006], [-0.009, y - 0.009, -H - 0.006], [-0.009, y + 0.009, -H - 0.006], [0.009, y + 0.009, -H - 0.006]); left -= 6;
      }
      // holes: as many as are left, front and back, from knee to over the head, not where a plate hides them
      const n = Math.min(14, Math.floor(left / 4)), y0 = g + 0.3, y1 = 2.0, r = 0.0065;
      for (let i = 0; i < n; i++) {
        const y = y0 + ((y1 - y0) * i) / (n - 1);
        for (const f of [1, -1]) { if (f > 0 && s.plates.some((p) => Math.abs(p.y - y) < p.h / 2 + 0.01)) continue; const z = f * (H + 0.0045); o.quad('gap_dark', [-r * f, y - r, z], [r * f, y - r, z], [r * f, y + r, z], [-r * f, y + r, z]); }
      }
    });
  }
}
