// Campus stairs: every mapped flight that lies on the ground, with risers, noses, side walls and pipe
// rails. The paving is flat, so a tread is a low wedge (src/street-steps.js says why and how high). The
// number of risers is the map's where it has one, else one every 0.4 m (ESTIMATE). Rails: grey pipe, 42 mm, two
// lines, top 0.9 m, a post every 1.3 m, ends turned down (docs/streets/service.md 10; sizes ESTIMATE).
import { box, tube, bend } from '../kit.mjs';
import { DATA, inTheWay, claimRun } from '../alleys.mjs';
import { BACK } from '../../../src/street-steps.js';

export const id = 'steps_rails';
export const order = 25; // before the covers: nothing else may lie in a flight
export const budget = 3200;
export const materials = {
  steps_rails_concrete: { color: 0xc4beb2, kind: 'concrete', vary: 0.07 },
  steps_rails_worn: { color: 0xd8d3c8, kind: 'concrete', vary: 0.05 },   // the nose, rubbed pale by feet
  steps_rails_riser: { color: 0x8f8a80, kind: 'concrete', vary: 0.06 },  // the face under it, in dirt and shade
  steps_rails_paver: { color: 0xb3a899, kind: 'stone', vary: 0.08 },
  steps_rails_patch: { color: 0xa39e94, kind: 'concrete', vary: 0.1 },
};
const RISE = 0.11, TREAD = 0.4, SIDE = 0.2, WALL = 0.15, NOSE = 0.05;
const flights = [];

export function claim(S) {
  flights.length = 0;
  for (const p of S.ground.paths) {
    if (p.k !== 's' || p.l) continue; // those on a bridge belong to the bridge
    const P = p.pts, m = P.length, ends = [P[0], P[1], P[m - 2], P[m - 1]];
    let best = null, bd = 3; // the same flight in the map's list
    for (const s of DATA.steps) for (const f of [1, -1]) { const [a, b] = f > 0 ? [s.a, s.b] : [s.b, s.a], d = Math.hypot(a[0] - ends[0], a[1] - ends[1]) + Math.hypot(b[0] - ends[2], b[1] - ends[3]); if (d < bd) { bd = d; best = { ...s, way: f }; } }
    if (best?.of === 'metal') continue; // iron stairs of bridges and decks
    let total = 0; for (let i = 0; i + 3 < m; i += 2) total += Math.hypot(P[i + 2] - P[i], P[i + 3] - P[i + 1]);
    const up = (best?.up ?? 1) * (best?.way ?? 1), tread0 = best?.n ? Math.max(0.3, Math.min(0.75, total / best.n)) : TREAD;
    const pieces = m / 2 - 1;
    for (let i = 0; i + 3 < m; i += 2) {
      let [ax, az, bx, bz] = P.slice(i, i + 4); if (up < 0) [ax, az, bx, bz] = [bx, bz, ax, az];
      const L = Math.hypot(bx - ax, bz - az); if (L < 0.8) continue;
      const ux = (bx - ax) / L, uz = (bz - az) / L, trim = pieces > 1 ? p.w / 2 + SIDE : 0; // bends are landings
      // a flight keeps off roads, sidewalks and walls: the longest stretch that is clear over its whole width
      let w = p.w;
      const good = (s, half) => [0, 1, -1].every((k) => { const x = ax + ux * s - uz * half * k, z = az + uz * s + ux * half * k; return ['path', 'plaza', 'grass', 'base', 'wood'].includes(S.surface(x, z)) && !S.crossings.some((c) => Math.hypot(c.x - x, c.z - z) < c.width / 2 + 1) && Math.abs(S.y(x, z)) < 0.001 && S.collision.isFree(x, z, 0.05); });
      const stretch = (half) => { let b0 = 0, b1 = 0, s0 = -1; for (let s = trim; ; s += 0.1) { const g = s <= L - trim && good(s, half); if (g && s0 < 0) s0 = s; if (!g && s0 >= 0) { if (s - 0.1 - s0 > b1 - b0) [b0, b1] = [s0, s - 0.1]; s0 = -1; } if (s > L - trim) break; } return [b0, b1]; };
      let [s0, s1] = stretch(w / 2 + SIDE);
      while (s1 - s0 < (L - 2 * trim) * 0.7 && w > 1.5) { w -= 0.3; const t = stretch(w / 2 + SIDE); if (t[1] - t[0] > s1 - s0 + 0.2) [s0, s1] = t; }
      const n = Math.round((s1 - s0) / tread0); if (n < 2) continue;
      const f = { x: ax + ux * s0, z: az + uz * s0, h: Math.atan2(ux, uz), ux, uz, n, tread: (s1 - s0) / n, rise: RISE, w, side: SIDE, wall: WALL, of: best?.of ?? '', rails: [], L: s1 - s0 };
      // a rail on each side wall, but not across a path that joins the flight from the side
      if (best?.rail !== false) for (const k of [1, -1]) {
        const o = (w / 2 + SIDE / 2) * k, at = (s) => [f.x + ux * s + uz * o, f.z + uz * s - ux * o]; let from = -1;
        const step = 0.2, N = Math.floor(f.L / step);
        for (let q = 0; q <= N + 1; q++) { const [x, z] = at(q * step), g = q <= N && !inTheWay(S, x, z, 0.05, ['service']) ; if (g && from < 0) from = q; if (!g && from >= 0) { if ((q - 1 - from) * step >= 0.7) f.rails.push([o, from * step, Math.min(f.L, (q - 1) * step)]); from = -1; } }
      }
      flights.push(f);
      for (const o of [-w / 3, 0, w / 3]) claimRun(S, id, [f.x + uz * o, f.z - ux * o, f.x + ux * f.L + uz * o, f.z + uz * f.L - ux * o], Math.min(0.5, w / 5));
    }
  }
}

export function build(S, out) {
  for (const f of flights) out.stand(f.x, f.z, f.h, (o) => {
    const stone = /paving|stones|sett/.test(f.of), top = stone ? 'steps_rails_paver' : 'steps_rails_concrete', half = f.w / 2, H = f.rise;
    for (let i = 0; i < f.n; i++) {
      const z = i * f.tread, y = (v) => H + (BACK - H) * v / f.tread, quad = (m, a, b, lift = 0, x0 = -half, x1 = half) => o.quad(m, [x0, y(a) + lift, z + a], [x0, y(b) + lift, z + b], [x1, y(b) + lift, z + b], [x1, y(a) + lift, z + a]);
      o.quad('steps_rails_riser', [-half, 0, z + 0.015], [-half, H - 0.025, z + 0.015], [half, H - 0.025, z + 0.015], [half, 0, z + 0.015]); // set back: a shadow line
      o.quad('steps_rails_worn', [-half, H - 0.03, z], [-half, H, z], [half, H, z], [half, H - 0.03, z]);
      quad('steps_rails_worn', 0, NOSE); quad(top, NOSE, f.tread);
      const r = S.rand(id, f.x, f.z, i); // here and there a mended tread
      if (!stone && r < 0.18) { const x = (r / 0.18 - 0.5) * (f.w - 0.8), l = 0.25 + r * 1.5; quad('steps_rails_patch', 0.001, f.tread * 0.7, 0.002, x - l / 2, x + l / 2); }
    }
    for (const k of [1, -1]) box(o, stone ? 'granite' : 'steps_rails_concrete', f.side, f.wall, f.L + 0.1, { bevel: 0.012, edges: 'top', at: [k * (half + f.side / 2), 0, f.L / 2] });
  });
  for (const f of flights) for (const [at, a, b] of f.rails) out.stand(f.x + f.ux * a + f.uz * at, f.z + f.uz * a - f.ux * at, f.h, (o) => {
    const L = b - a, n = Math.max(1, Math.round((L - 0.2) / 1.3)), r = 0.021, m = 'galvanised', y = f.wall;
    tube(o, m, bend([[0, y + 0.62, -0.06], [0, y + 0.75, -0.06], [0, y + 0.75, L + 0.06], [0, y + 0.62, L + 0.06]], 0.06, 2), r);
    tube(o, m, [[0, y + 0.4, 0.1], [0, y + 0.4, L - 0.1]], 0.015, { n: 5, caps: '' });
    for (let i = 0; i <= n; i++) { const z = 0.1 + (L - 0.2) * i / n; tube(o, m, [[0, y, z], [0, y + 0.75, z]], r, { caps: '' }); box(o, m, 0.1, 0.008, 0.1, { bevel: 0, open: '-y', at: [0, y, z] }); }
  });
}

export const solid = () => flights.flatMap((f) => f.rails.map(([o, a, b]) => { const s = (a + b) / 2; return { x: f.x + f.ux * s + f.uz * o, z: f.z + f.uz * s - f.ux * o, h: f.h, w: 0.05, d: b - a + 0.12, top: 0.9 }; }));
/** The treads, for src/street-steps.js: what the player's feet follow. */
export const floor = () => flights.map(({ x, z, h, n, tread, rise, w, side, wall }) => ({ x, z, h, n, tread, rise, w, side, wall }));
