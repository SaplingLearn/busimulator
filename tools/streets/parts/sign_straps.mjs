// How a sign hangs on a lamp or signal pole: two stainless bands a plate, a bracket from each band to the
// plate, bolt heads on the plate's bare back. The game draws pole and plates.
// Sizes: docs/streets/poles_signs.md 1.3 (bands 19 mm); the brackets are an estimate.
import { box } from '../kit.mjs';

export const id = 'sign_straps';
export const order = 60;
export const budget = 1000;
export const materials = {};

export function claim() {} // it only adds to plates that already hang there

const TAU = Math.PI * 2, BAND = 0.019, OFF = 0.011, BACK = 0.007, STUB = 0.0255; // m: band width; band off the pole (over the raised flutes of lamp_avenue.mjs); bracket's flange behind the plate's face; half the tube on a short post
const POINTED = new Set(['walker', 'warning', 'yield']);
const FLUTED = new Set(['avenue', 'acorn']);
const hex = (r) => Array.from({ length: 6 }, (_, i) => [-r * Math.cos((i / 6) * TAU), r * Math.sin((i / 6) * TAU), 0]); // seen from behind

export function build(S, out) {
  const poles = [...S.signals.poles.map((p) => ({ ...p, h: 0 })), ...S.signals.posts, ...S.signals.bikePosts]; // the big ones stand square to north
  const hung = [];
  for (const s of S.signs) {
    if (!s.strapped) continue;
    const pole = s.on === 'signal' && poles.reduce((b, p) => { const d = Math.hypot(p.x - s.x, p.z - s.z); return d < 0.3 && d < (b?.d ?? 1) ? { half: p.size / 2, h: p.h, height: p.height, d } : b; }, null);
    const many = s.plates.length > 2, n = s.on === 'signal' ? 4 : 8, turn = pole ? pole.h - s.h : 0;
    const lamp = s.on === 'lamp' && S.lamps.find((l) => Math.hypot(l.x - s.x, l.z - s.z) < 0.05);
    const up = 0.024 * hung.filter((q) => Math.hypot(q.x - s.x, q.z - s.z) < 0.05).length; hung.push(s); // two groups on one pole: their bands do not cross
    const high = Math.max(...s.plates.map((p) => p.y + p.h / 2)), short = pole && pole.height < high - 0.05; // a stack taller than its post stands on a piece of tube
    out.stand(s.x, s.z, s.h, (o) => {
      if (short) o.put([0, 0, 0], [0, turn, 0], () => box(o, 'galvanised', 2 * STUB, high - pole.height, 2 * STUB, { bevel: 0, at: [0, pole.height, 0] }));
      for (const p of s.plates) for (const e of [-1, 1]) {
        const y = p.y + e * (POINTED.has(p.kind) ? p.h * 0.25 : p.h * 0.3) + up, back = p.z - BACK, w = p.x ? 0.09 : Math.min(0.34, p.w * (POINTED.has(p.kind) ? 0.3 : 0.55));
        const half = (pole ? (short && y > pole.height - 0.02 ? STUB : pole.half) : lamp ? S.lampRadius(lamp, y) : s.r) + (lamp && !FLUTED.has(lamp.look) ? 0.003 : OFF), R = half / Math.cos(Math.PI / n);
        const reach = n === 4 ? half / Math.max(Math.abs(Math.cos(turn)), Math.abs(Math.sin(turn))) : half; // the band's front along +z
        const ringAt = (i) => { const a = turn + ((i + 0.5) / n) * TAU; return [Math.sin(a) * R, Math.cos(a) * R]; };
        for (let i = 0; i < n; i++) { const [ax, az] = ringAt(i), [bx, bz] = ringAt(i + 1); o.quad('stainless', [ax, y - BAND / 2, az], [bx, y - BAND / 2, bz], [bx, y + BAND / 2, bz], [ax, y + BAND / 2, az]); }
        // the buckle, behind
        if (!many) { const z = -reach - 0.004; o.quad('galvanised', [0.016, y - 0.013, z], [-0.016, y - 0.013, z], [-0.016, y + 0.013, z], [0.016, y + 0.013, z]); }
        // the bracket: a saddle on the band, a flange across the plate's back
        if (back - reach > 0.004) box(o, 'galvanised', 0.034, 0.028, back - reach + 0.004, { bevel: 0, open: '-z +z', at: [0, y - 0.014, (back + reach - 0.004) / 2] });
        o.quad('galvanised', [w / 2, y - 0.016, back], [-w / 2, y - 0.016, back], [-w / 2, y + 0.016, back], [w / 2, y + 0.016, back]);
        for (const k of [-1, 1]) o.put([k * (w / 2 - 0.014), y, back - 0.005], null, () => o.poly('stainless', hex(0.008)));
      }
    });
  }
}
