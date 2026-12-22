// The avenue's bench: slats on scrolled iron ends. v: 0 1.8 m, 1 2.4 m with a middle frame. +z is where the sitter looks.
import * as K from '../../tools/streets/kit.mjs';
import { benchKind } from './bench_others.js';
export const id = 'bench_iron';
export const materials = { bench_iron_slat: { color: 0x6e6258, kind: 'wood', vary: 0.12 } };
export const LENGTH = [1.8, 2.4];
export const types = { bench: { size: 0.5, solid: (it) => [LENGTH[it.v] / 2, 0.3, 0.83],
  mid(o, v) { const L = LENGTH[v]; K.box(o, 'bench_iron_slat', L, 0.04, 0.42, { bevel: 0, open: '', at: [0, 0.405, 0.05] }); K.box(o, 'bench_iron_slat', L, 0.35, 0.03, { bevel: 0, open: '', at: [0, 0.48, -0.2] }); for (const x of [-L / 2, L / 2]) K.box(o, 'black_paint', 0.04, 0.6, 0.55, { bevel: 0, at: [x, 0, 0] }); },
  far(o, v) { K.box(o, 'bench_iron_slat', LENGTH[v], 0.45, 0.45, { bevel: 0 }); },
} };
export function place(P) { for (const p of P.places?.benches ?? []) P.addBox('bench', p.x, p.z, p.h + Math.PI, 0, 1.8, 0.6, { plaza: true }); placeBenches(P, 'iron', (p) => ({ t: 'bench', v: P.hash01(Math.round(p.x), Math.round(p.z), 3) < 0.35 ? 1 : 0, w: 2.0, d: 0.6 })); }
/** Recorded benches of one kind (bench_others.js benchKind); give(p) says { t, v, w, d }. */
export function placeBenches(P, kind, give) {
  for (const p of P.R?.benches ?? []) {
    if (benchKind(P, p) !== kind || (P.places?.benches ?? []).some((b) => Math.hypot(b.x - p.x, b.z - p.z) < 1.5)) continue;
    const g = give(p); let q = null, h = 0;
    const turn = (x, z) => { if (p.dir !== null) return p.dir; const w = P.walk(x, z); return w && w.d < 9 && w.d > 0.05 ? P.headingOf(w.x - x, w.z - z) : P.facing(x, z); };
    for (let d = 0; d <= 2.2 && !q; d += 0.2) for (let k = 0; k < (d ? 16 : 1) && !q; k++) { const x = p.x + Math.cos(k * Math.PI / 8) * d, z = p.z + Math.sin(k * Math.PI / 8) * d; h = turn(x, z); if (P.room(x, z, h, g.w, g.d)) q = { x, z, d }; }
    P.tally('bench', q); if (q) P.addBox(g.t, q.x, q.z, h, g.v, g.w, g.d);
  }
}
