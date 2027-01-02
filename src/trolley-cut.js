// The way down into the tunnel east of Blandford Street, the lawn behind its front, and the asphalt between the tracks where
// the storage track begins. Drawn into the builders of src/transit.js (drawCut, drawIsland, drawPad); where everything
// stands is worked out here from the layout (src/transit-data.js), also for src/street-solids.js and src/trees/place.js.
//
// Frame: s metres west of the tunnel's front, u metres from the middle between the tracks, + north. World heights: y 0 the
// sidewalk. Sources and what is estimated: refs/survey/trolley-levels.md. In short: a straight 4.9 % grade, 5.1 m deep
// at the front (lidar 2021), between two retaining walls that go on 1.6 m above the ground as a solid, panelled parapet
// without a railing; one flat arch over both tracks.
import { TRACK } from './transit-surface.js';
import { RAIL_DROP, KERB_WIDTH } from './surface-levels.js';

export const CUT_COLORS = {
  wall: 0xbdb5a4, wallLow: 0x8f897c, coping: 0xc9c1b0, stain: 0x6e6a60, paint: 0x9aa3a8, opening: 0x232322, deep: 0x040404,
  door: 0x2f6b57, doorFrame: 0x24483d, cable: 0x26282a, ballast: 0x857a6b, mulch: 0x6e5444, lawn: 0x7f9a55, stone: 0xdad6cc,
  asphalt: 0x55575a, box: 0x8b8f8c, boxRoof: 0xb9c4cb, boxDoor: 0x747a79, signal: 0x1c1e1f, rust: 0x6a4433,
};
/** The parapet, m: thickness; the coping's height and how far it stands out; what stands proud of the sunk panels. */
const WALL = { thick: 0.35, coping: 0.12, out: 0.1, proud: 0.06, bay: 2.5, pilaster: 0.3, panel: [0.25, 1.34] };
/** The arch: height of its springing above the bed (its crown is DIMS.tunnelHeight), number of pieces. Both ESTIMATE, +-0.3 m. */
const ARCH = { springing: 4.2, n: 10 };
/** The lawn behind the front. arc: the half-round stone edge about (s, u); its radius is given as 3.8 and as 4.7 in the notes: 4.2, NOT RESOLVED; height ESTIMATE. */
const ISLAND = { from: -0.45, to: -30, grass: [-1.5, 3.5, -4.5], arc: { s: -15, u: -0.7, r: 4.2, w: 0.45, h: 0.45, n: 14 } };
/** The asphalt between the tracks and the equipment box on it (s, u, side, height; its walls and height ESTIMATE). */
const PAD = { from: 201, to: 214, half: 1.5, box: { s: 210, u: -0.45, half: 0.8, h: 2.0 } };
/** The three-lamp signal and the two boxes on the south wall at the top of the grade (places by eye). */
const SIGNAL = { s: 101, y: 1.95, boxes: [92, 96] };

/** World [x, z] at (s, u). */
export const cutPoint = (L, s, u, q = {}) => { L.at(s, q); return [q.x + (q.ox / q.h) * u, q.z + (q.oz / q.h) * u]; };
/** The arc's middle line as [s, u] points. */
const arcLine = (r = ISLAND.arc.r) => { const { s, u, n } = ISLAND.arc; return Array.from({ length: n + 1 }, (_, k) => { const a = (Math.PI * k) / n; return [s - r * Math.sin(a), u + r * Math.cos(a)]; }); };

/** What stops the player here and is no wall of the parapet: the stone edge and the equipment box. For addWalls(). */
export function cutWalls(L) {
  const out = [], q = {}, run = (pts, pad, top, name) => { for (let i = 0; i + 1 < pts.length; i++) { const [ax, az] = cutPoint(L, ...pts[i], q), [bx, bz] = cutPoint(L, ...pts[i + 1], q); out.push({ ax, az, bx, bz, base: 0, top, pad, name }); } };
  run(arcLine(), ISLAND.arc.w / 2, ISLAND.arc.h, 'stone edge of the lawn');
  const { s, u, half: b, h } = PAD.box; run([[s - b, u - b], [s + b, u - b], [s + b, u + b], [s - b, u + b], [s - b, u - b]], 0, h, 'equipment box');
  return out;
}
/** The shrubs on the lawn island: [x, z, height, width]. */
export function islandShrubs(L) {
  const at = [[-1.6, 4.6, 0.9], [-1.6, -4.7, 0.9]];
  for (let k = 0; k < 6; k++) at.push([-4.2 - k * 2.3, 4.75, 0.7 + 0.12 * (k % 3)], [-4.2 - k * 2.3, -5.35, 0.7 + 0.12 * ((k + 1) % 3)]);
  return at.map(([s, u, h]) => [...cutPoint(L, s, u), h, h * 1.25]);
}

/** Colours as the builders want them, each with what the shader makes of it. */
function palette(rgb, madeOf) {
  const c = Object.fromEntries(Object.entries(CUT_COLORS).map(([k, v]) => [k, rgb(v)]));
  for (const k of ['wall', 'wallLow', 'coping', 'stone', 'paint']) madeOf(c[k], TRACK.concrete);
  madeOf(c.mulch, TRACK.bark); madeOf(c.lawn, TRACK.grass); madeOf(c.asphalt, TRACK.asphalt); madeOf(c.ballast, TRACK.ballast); madeOf(c.rust, TRACK.rust);
  return c;
}

/**
 * The cut. S: what always shows and throws a shadow; Sc: its relief, seen from near; lit: what shines at night.
 * k: { L, D, P, H, strip, rgb, madeOf } of src/transit.js.
 */
export function* drawCut({ S, Sc, lit }, k) {
  const { L, D, P, H, rgb, madeOf } = k, c = palette(rgb, madeOf), T = D.parapetHeight, bed = (s) => L.profileY(s);
  const w = (s) => H(s) + D.cutWall, at = (s, l, y) => P(s, l, y, 0);
  const range = (a, b, step) => { const n = Math.max(1, Math.round((b - a) / step)); return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n); };
  /** Faces along the line through a cross-section [[lat, y], ...], open at the ends. */
  const run = (B, ss, prof, col, low = col) => { for (let i = 0; i + 1 < ss.length; i++) { const p = prof(ss[i]), q = prof(ss[i + 1]); for (let j = 0; j + 1 < p.length; j++) B.quad(at(ss[i], ...p[j]), at(ss[i + 1], ...q[j]), at(ss[i + 1], ...q[j + 1]), at(ss[i], ...p[j + 1]), j ? col : low, j ? col : low, col, col); } };
  /** A box from s0 to s1, l0 to l1, y0 to y1 (without its underside). */
  const box = (B, s0, s1, l0, l1, y0, y1, col) => {
    const p = (i, j, y) => at(i ? s1 : s0, j ? l1 : l0, y), ring = [[0, 0], [1, 0], [1, 1], [0, 1]];
    for (let e = 0; e < 4; e++) { const [a, b] = ring[e], [d, f] = ring[(e + 1) % 4]; B.quad(p(a, b, y0), p(d, f, y0), p(d, f, y1), p(a, b, y1), col); }
    B.quad(p(0, 0, y1), p(1, 0, y1), p(1, 1, y1), p(0, 1, y1), col);
  };
  const fine = range(0, D.cutLength, 2.5), long = range(0, D.cutLength, 15), { thick, coping, out, proud, panel } = WALL;

  for (let i = 0; i + 1 < fine.length; i++) { const a = fine[i], b = fine[i + 1]; S.quad(P(a, -w(a), -0.02), P(b, -w(b), -0.02), P(b, w(b), -0.02), P(a, w(a), -0.02), c.wallLow); }
  for (const m of [1, -1]) {
    yield;
    // the retaining wall and the inside of the parapet in one; the outside; the coping
    for (let i = 0; i + 1 < fine.length; i++) {
      const a = fine[i], b = fine[i + 1], la = m * w(a), lb = m * w(b), foot = [bed(a) - 0.3, bed(b) - 0.3], mid = [Math.min(-0.15, (foot[0] - 0.3) * 0.45), Math.min(-0.15, (foot[1] - 0.3) * 0.45)];
      S.quad(at(a, la, foot[0]), at(b, lb, foot[1]), at(b, lb, mid[1]), at(a, la, mid[0]), c.wallLow, c.wallLow, c.wall, c.wall);
      S.quad(at(a, la, mid[0]), at(b, lb, mid[1]), at(b, lb, T), at(a, la, T), c.wall);
    }
    run(S, long, (s) => [[m * (w(s) + thick), -0.05], [m * (w(s) + thick), T]], c.wall);
    run(S, long, (s) => [[m * (w(s) + thick + 0.01), T - coping], [m * (w(s) + thick + out), T - coping], [m * (w(s) + thick + out), T], [m * (w(s) - out), T], [m * (w(s) - out), T - coping], [m * (w(s) - 0.01), T - coping]], c.coping);
    // sunk panels: a plinth, a head and a pilaster every bay stand proud of them, on both faces
    for (const [f, o] of [[(s) => w(s), -proud], [(s) => w(s) + thick, proud]]) {
      run(Sc, long, (s) => [[m * (f(s) + o), 0.0], [m * (f(s) + o), panel[0]], [m * f(s), panel[0] + 0.03]], c.wall);
      run(Sc, long, (s) => [[m * f(s), panel[1]], [m * (f(s) + o), panel[1] + 0.02], [m * (f(s) + o), T - coping]], c.wall);
      for (let s = WALL.bay; s < D.cutLength - 0.6; s += WALL.bay) { const a = s - WALL.pilaster / 2, b = s + WALL.pilaster / 2, y0 = panel[0], y1 = panel[1] + 0.02, i = m * f(s), e = m * (f(s) + o); Sc.quad(at(a, e, y0), at(b, e, y0), at(b, e, y1), at(a, e, y1), c.wall); for (const x of [a, b]) Sc.quad(at(x, i, y0), at(x, e, y0), at(x, e, y1), at(x, i, y1), c.wall); }
    }
    // the string course under it, ribs down to the bed, two cables along them
    const deep = (d) => { let s = 0; while (s < D.cutLength && bed(s) < -d) s += 0.5; return s; };
    run(Sc, range(0, deep(0.55), 15), (s) => [[m * w(s), -0.32], [m * (w(s) - 0.12), -0.3], [m * (w(s) - 0.12), -0.12], [m * w(s), -0.02]], c.coping, c.wallLow);
    const doors = m > 0 ? [6, 9] : [];
    for (let s = 1.25, end = deep(0.9); s < end; s += 1.25) {
      if (doors.some((d) => Math.abs(d - s) < 0.7)) continue;
      const y0 = bed(s) - 0.05, i = m * w(s), e = m * (w(s) - 0.1), a = s - 0.125, b = s + 0.125;
      Sc.quad(at(a, e, y0), at(b, e, y0), at(b, e, -0.3), at(a, e, -0.3), c.wallLow, c.wallLow, c.wall, c.wall);
      for (const x of [a, b]) Sc.quad(at(x, i, y0), at(x, e, y0), at(x, e, -0.3), at(x, i, -0.3), c.wallLow, c.wallLow, c.wall, c.wall);
    }
    for (const up of [2.2, 2.05]) { const ss = range(0, deep(1.0), 9), y = (s) => Math.min(bed(s) + up, -0.4 - (2.2 - up)); for (let i = 0; i + 1 < ss.length; i++) Sc.beam(at(ss[i], m * (w(ss[i]) - 0.14), y(ss[i])), at(ss[i + 1], m * (w(ss[i + 1]) - 0.14), y(ss[i + 1])), 0.06, 0.06, c.cable, false); }
    // paint over old scrawls, bay by bay
    for (let i = 0; i < 40; i++) { const r = (n) => ((Math.sin(i * 127.1 + n * 311.7 + m * 7.3) * 43758.5453) % 1 + 1) % 1, s = 11 + i * 1.25 + 0.625; if (r(1) > 0.4 || bed(s) > -1.9) continue; const y = bed(s) + 0.25 + 0.2 * r(2), h = Math.min(0.9 + 0.6 * r(3), -0.5 - y), l = m * (w(s) - 0.012); Sc.quad(at(s - 0.49, l, y), at(s + 0.49, l, y), at(s + 0.49, l, y + h), at(s - 0.49, l, y + h), c.paint); }
    for (const s of doors) { const y = bed(s) + 0.12, l = m * (w(s) - 0.1), f = m * (w(s) - 0.12); Sc.quad(at(s - 0.55, l, y), at(s + 0.55, l, y), at(s + 0.55, l, y + 2.1), at(s - 0.55, l, y + 2.1), c.doorFrame); Sc.quad(at(s - 0.45, f, y), at(s + 0.45, f, y), at(s + 0.45, f, y + 2.0), at(s - 0.45, f, y + 2.0), c.door); }
    // the pier at the top of the grade
    { const s = D.cutLength, l = m * (w(s) + thick / 2); box(S, s - 0.325, s + 0.325, l - 0.325, l + 0.325, RAIL_DROP * -1, 1.75, c.wall); box(S, s - 0.4, s + 0.4, l - 0.4, l + 0.4, 1.75, 1.9, c.coping); S.quad(at(s - 0.4, l - 0.4, 1.75), at(s + 0.4, l - 0.4, 1.75), at(s + 0.4, l + 0.4, 1.75), at(s - 0.4, l + 0.4, 1.75), c.coping); }
  }

  yield;
  // ---- the front: one flat arch from wall to wall
  const W = w(0), M = H(0) + D.tunnelHalfWidth, d = D.cutDepth, rise = D.tunnelHeight - ARCH.springing, R = (M * M + rise * rise) / (2 * rise);
  const arch = Array.from({ length: ARCH.n + 1 }, (_, i) => { const l = -M + (2 * M * i) / ARCH.n; return [l, -d + D.tunnelHeight - R + Math.sqrt(R * R - l * l)]; });
  for (const m of [1, -1]) S.quad(at(0, m * M, -d - 0.3), at(0, m * W, -d - 0.3), at(0, m * W, T), at(0, m * M, T), c.wallLow, c.wallLow, c.wall, c.wall);
  for (let i = 0; i < ARCH.n; i++) {
    const [a, ya] = arch[i], [b, yb] = arch[i + 1]; S.quad(at(0, a, ya), at(0, b, yb), at(0, b, T), at(0, a, T), c.wall);
    Sc.quad(at(0.04, a, ya), at(0.04, b, yb), at(0.04, b, yb + 0.28), at(0.04, a, ya + 0.28), c.coping); Sc.quad(at(0, a, ya), at(0, b, yb), at(0.04, b, yb), at(0.04, a, ya), c.wallLow); // the arch's own stones
  }
  const E = W + thick, back = -0.4;
  S.quad(at(back, -E, -0.05), at(back, E, -0.05), at(back, E, T), at(back, -E, T), c.wall);
  for (const m of [1, -1]) S.quad(at(0, m * E, -0.05), at(back, m * E, -0.05), at(back, m * E, T), at(0, m * E, T), c.wall);
  const across = (B, prof, l0, l1, col) => { for (let j = 0; j + 1 < prof.length; j++) B.quad(at(prof[j][0], l0, prof[j][1]), at(prof[j][0], l1, prof[j][1]), at(prof[j + 1][0], l1, prof[j + 1][1]), at(prof[j + 1][0], l0, prof[j + 1][1]), col); };
  across(S, [[0, T - coping], [out, T - coping], [out, T], [back - out, T], [back - out, T - coping], [back, T - coping]], -E - out, E + out, c.coping);
  for (const m of [1, -1]) S.quad(at(out, m * (E + out), T - coping), at(back - out, m * (E + out), T - coping), at(back - out, m * (E + out), T), at(out, m * (E + out), T), c.coping);
  for (const [f, o, half] of [[0, proud, W], [back, -proud, E]]) {
    across(Sc, [[f + o, 0], [f + o, panel[0]], [f, panel[0] + 0.03]], -half, half, c.wall); across(Sc, [[f, panel[1]], [f + o, panel[1] + 0.02], [f + o, T - coping]], -half, half, c.wall);
    for (const l of [-half + 0.15, -1.3, 1.3, half - 0.15]) { Sc.quad(at(f + o, l - 0.15, panel[0]), at(f + o, l + 0.15, panel[0]), at(f + o, l + 0.15, panel[1]), at(f + o, l - 0.15, panel[1]), c.wall); for (const x of [-0.15, 0.15]) Sc.quad(at(f, l + x, panel[0]), at(f + o, l + x, panel[0]), at(f + o, l + x, panel[1]), at(f, l + x, panel[1]), c.wall); }
  }
  across(Sc, [[0, -0.02], [0.12, -0.12], [0.12, -0.24], [0, -0.26]], -W, W, c.coping);

  yield;
  // ---- the tunnel: level (what it does towards Kenmore is NOT RESOLVED), darker and darker
  const deep = [0, -3, -8, -18, -40], section = [[-M, -d - 0.05], ...arch, [M, -d - 0.05]];
  const shade = (s) => { const t = Math.min(1, -s / 12); return c.opening.map((v, i) => v + (c.deep[i] - v) * t); };
  for (let i = 0; i + 1 < deep.length; i++) { const a = deep[i], b = deep[i + 1], ca = shade(a), cb = shade(b); for (let j = 0; j < section.length; j++) { const p = section[j], q = section[(j + 1) % section.length]; S.quad(at(a, ...p), at(b, ...p), at(b, ...q), at(a, ...q), ca, cb, cb, ca); } }
  S.quad(at(-40, -M, -d - 0.1), at(-40, M, -d - 0.1), at(-40, M, 0), at(-40, -M, 0), c.deep);
  // two rows of small lamps along its walls: brighter than any surface, they burn by day too
  const glow = [6, 4.4, 2.3], glowN = [1, 0.82, 0.5];
  for (const m of [1, -1]) for (let s = -2.5; s > -38; s -= 4) for (const [B, col, r] of [[Sc, glow, 0.05], [lit, glowN, 0.052]]) box(B, s - r, s + r, m * (M - 0.16) - r, m * (M - 0.16) + r, -d + 3.2, -d + 3.2 + 2 * r, col);

  // ---- the signal for trains into the tunnel, no number on it; two boxes beside it
  {
    const { s, y } = SIGNAL, l = -(w(s) - 0.2), f = s + 0.13; box(Sc, s - 0.1, s + 0.12, l - 0.175, l + 0.175, y - 0.55, y + 0.55, c.signal); Sc.quad(at(s - 0.1, l - 0.175, y - 0.55), at(s + 0.12, l - 0.175, y - 0.55), at(s + 0.12, l + 0.175, y - 0.55), at(s - 0.1, l + 0.175, y - 0.55), c.signal);
    Sc.beam(at(s, l, y - 0.4), at(s, -(w(s) + 0.02), y - 0.4), 0.06, 0.06, c.signal, false);
    for (const [i, day, night] of [[1, [0.1, 1.5, 0.75], [0.25, 1, 0.6]], [0, [1.6, 0.12, 0.08], [1, 0.22, 0.14]], [-1, [0.05, 0.05, 0.05], null]]) {
      const yc = y + i * 0.33, disc = (B, r, x, col) => { for (let a = 0; a < 8; a++) { const A = (a / 8) * Math.PI * 2, C = ((a + 1) / 8) * Math.PI * 2; B.tri(at(x, l, yc), at(x, l + Math.cos(A) * r, yc + Math.sin(A) * r), at(x, l + Math.cos(C) * r, yc + Math.sin(C) * r), col); } };
      disc(Sc, 0.1, f, day); if (night) disc(lit, 0.1, f + 0.004, night);
      for (let a = 0; a < 4; a++) { const A = (a / 4) * Math.PI, C = ((a + 1) / 4) * Math.PI, p = (t, x) => at(x, l + Math.cos(t) * 0.12, yc + Math.sin(t) * 0.12); Sc.quad(p(A, s + 0.12), p(C, s + 0.12), p(C, s + 0.3), p(A, s + 0.3), c.signal); }
    }
    for (const b of SIGNAL.boxes) box(Sc, b - 0.2, b + 0.2, -(w(b) - 0.2), -w(b), 0.55, 1.05, c.signal);
  }
}

/** Blandford's platforms end at the parapet's pier: a rusty pipe rail closes them, from l0 to l1 across at s, its foot at the world height y. */
export function drawEndRail(B, { P, rgb, madeOf }, s, l0, l1, y, high) {
  const c = madeOf(rgb(CUT_COLORS.rust), TRACK.rust), p = (t, h) => P(s, l0 + (l1 - l0) * t, y + h, 0);
  for (const t of [0, 0.5, 1]) B.beam(p(t, 0), p(t, high), 0.06, 0.06, c, false);
  for (const h of [high, high * 0.52]) B.beam(p(0, h), p(1, h), 0.055, 0.055, c);
}

/** The lawn behind the front, to the kerbs of its island: edge(s, side) finds them. After the heights of the street are known. */
export function drawIsland({ S, Sb }, { L, P, rgb, madeOf }, surface) {
  const c = palette(rgb, madeOf), at = (s, u, y) => P(s, u, y, 0), q = {};
  const edge = (s, m) => { for (let d = 0; d < 9; d += 0.05) { const [x, z] = cutPoint(L, s, -0.05 + m * d, q); if (surface.surfaceY(x, z) < -0.01) return -0.05 + m * Math.max(0, d - 0.025 - KERB_WIDTH); } return -0.05 + m * 6.3; };
  // mulch from kerb to kerb, a little higher in the middle
  const rows = []; for (let s = ISLAND.from; s > ISLAND.to; s -= s > -23 ? 0.75 : 0.25) { const a = edge(s, 1), b = edge(s, -1); if (a - b < 0.3) break; rows.push([s, b, a]); }
  const put = (B, s0, s1, a, b, col, y) => { B.uvq = [[s0, a[0]], [s1, b[0]], [s1, b[1]], [s0, a[1]]]; B.quad(at(s0, a[0], y[0]), at(s1, b[0], y[0]), at(s1, b[1], y[1]), at(s0, a[1], y[1]), col); };
  for (let i = 0; i + 1 < rows.length; i++) { const [s0, b0, a0] = rows[i], [s1, b1, a1] = rows[i + 1], m0 = Math.min(1, (a0 - b0) / 2), m1 = Math.min(1, (a1 - b1) / 2); put(Sb, s0, s1, [b0, b0 + m0], [b1, b1 + m1], c.mulch, [0.008, 0.035]); put(Sb, s0, s1, [b0 + m0, a0 - m0], [b1 + m1, a1 - m1], c.mulch, [0.035, 0.035]); put(Sb, s0, s1, [a0 - m0, a0], [a1 - m1, a1], c.mulch, [0.035, 0.008]); }
  // the grass, round at its east end
  const { grass: [g0, gn, gs], arc } = ISLAND, inner = arc.r - arc.w / 2, G = [];
  for (let k = 0; k <= 6; k++) G.push([g0 + ((arc.s - g0) * k) / 6, gs, gn]);
  G[6] = [arc.s, arc.u - inner, arc.u + inner];
  for (let k = 1; k <= 7; k++) { const a = (k / 7) * Math.PI * 0.5; G.push([arc.s - inner * Math.sin(a), arc.u - inner * Math.cos(a), arc.u + inner * Math.cos(a)]); }
  for (let i = 0; i + 1 < G.length; i++) { const [s0, b0, a0] = G[i], [s1, b1, a1] = G[i + 1], m0 = (a0 + b0) / 2, m1 = (a1 + b1) / 2; put(Sb, s0, s1, [b0, m0], [b1, m1], c.lawn, [0.05, 0.075]); put(Sb, s0, s1, [m0, a0], [m1, a1], c.lawn, [0.075, 0.05]); }
  // the pale stone round it
  const a = arcLine(arc.r - arc.w / 2), b = arcLine(arc.r + arc.w / 2), h = arc.h;
  for (let i = 0; i < arc.n; i++) { S.quad(at(...a[i], 0), at(...a[i + 1], 0), at(...a[i + 1], h), at(...a[i], h), c.stone); S.quad(at(...b[i], 0), at(...b[i + 1], 0), at(...b[i + 1], h), at(...b[i], h), c.stone); S.quad(at(...a[i], h), at(...a[i + 1], h), at(...b[i + 1], h), at(...b[i], h), c.stone); }
  for (const i of [0, arc.n]) S.quad(at(...a[i], 0), at(...b[i], 0), at(...b[i], h), at(...a[i], h), c.stone);
}

/** The asphalt between the tracks where the storage track leaves the outbound one, and the box on it. siding: its line [x, z, ...]. */
export function drawPad({ S, Sb, Sc }, { L, P, rgb, madeOf }, siding) {
  const c = palette(rgb, madeOf), q = {}, top = 0.19 - RAIL_DROP, at = (s, u, y) => P(s, u, y, 0), { from, to, half } = PAD;
  const trackU = (s) => { // where the storage track lies at s, m from the middle
    L.at(s, q); const nx = q.ox / q.h, nz = q.oz / q.h; let best = Infinity;
    for (let i = 0; i + 3 < siding.length; i += 2) { const ax = siding[i] - q.x, az = siding[i + 1] - q.z, ex = siding[i + 2] - siding[i], ez = siding[i + 3] - siding[i + 1], den = ex * q.tx + ez * q.tz; if (Math.abs(den) < 1e-6) continue; const t = -(ax * q.tx + az * q.tz) / den; if (t < -1e-3 || t > 1.001) continue; const u = (ax + ex * t) * nx + (az + ez * t) * nz; if (Math.abs(u) < Math.abs(best)) best = u; }
    return best;
  };
  const north = (s) => Math.min(half, trackU(s) - 1.36), n = 9;
  for (let i = 0; i < n; i++) {
    const a = from + ((to - from) * i) / n, b = from + ((to - from) * (i + 1)) / n, l = [north(a), north(b)];
    Sb.uvq = [[a, -half], [b, -half], [b, l[1]], [a, l[0]]]; Sb.quad(at(a, -half, top), at(b, -half, top), at(b, l[1], top), at(a, l[0], top), c.asphalt);
    for (const [ua, ub] of [[-half, -half], l]) Sb.quad(at(a, ua, top - 0.12), at(b, ub, top - 0.12), at(b, ub, top), at(a, ua, top), c.asphalt);
  }
  for (const s of [from, to]) Sb.quad(at(s, -half, top - 0.12), at(s, north(s), top - 0.12), at(s, north(s), top), at(s, -half, top), c.asphalt);
  const B = PAD.box, b = B.half, y1 = top + B.h, ring = (o) => [[B.s - b - o, B.u - b - o], [B.s + b + o, B.u - b - o], [B.s + b + o, B.u + b + o], [B.s - b - o, B.u + b + o]];
  const sides = (o, y0, y2, col) => { const r = ring(o); for (let e = 0; e < 4; e++) S.quad(at(...r[e], y0), at(...r[(e + 1) % 4], y0), at(...r[(e + 1) % 4], y2), at(...r[e], y2), col); S.quad(...r.map((p) => at(...p, y2)), col); };
  sides(0.06, top, top + 0.1, c.wallLow); sides(0, top + 0.1, y1 - 0.12, c.box); sides(0.08, y1 - 0.12, y1, c.boxRoof);
  for (const [s, m] of [[B.s + b + 0.012, 1]]) { for (const o of [-0.38, 0.38]) Sc.quad(at(s, B.u + o - 0.34, top + 0.2), at(s, B.u + o + 0.34, top + 0.2), at(s, B.u + o + 0.34, y1 - 0.25), at(s, B.u + o - 0.34, y1 - 0.25), c.boxDoor); Sc.beam(at(s + 0.03 * m, B.u - 0.06, top + 0.95), at(s + 0.03 * m, B.u - 0.06, top + 1.15), 0.03, 0.03, c.cable); }
}

// ---- the train on the storage track ---------------------------------------------------------------------------
/** Hours at which one stands there: the middle of the day and the night (Wikipedia names both; the hours are ESTIMATE). */
export const STORED = { hours: [[10, 15], [20, 29]], s: 277 };
export const storedAt = (h) => STORED.hours.some(([a, b]) => (h >= a && h < b) || h + 24 < b);
/** A way along a track given as [x, z, ...]: at(d) -> [x, z] at d metres east of the point nearest to chainage s. */
export function alongTrack(L, pts, s) {
  const c = L.at(s, {}), cum = [0]; let best = Infinity, d0 = 0;
  for (let i = 0; i + 3 < pts.length; i += 2) {
    const ex = pts[i + 2] - pts[i], ez = pts[i + 3] - pts[i + 1], l = Math.hypot(ex, ez), t = Math.max(0, Math.min(1, ((c.x - pts[i]) * ex + (c.z - pts[i + 1]) * ez) / (l * l))), d = Math.hypot(pts[i] + ex * t - c.x, pts[i + 1] + ez * t - c.z);
    if (d < best) { best = d; d0 = cum[i / 2] + t * l; } cum.push(cum[i / 2] + l);
  }
  const east = pts[pts.length - 2] > pts[0] ? 1 : -1;
  return (d) => { const m = d0 + east * d; let i = 0; while (i + 2 < cum.length && cum[i + 1] < m) i++; const t = (m - cum[i]) / (cum[i + 1] - cum[i]); return [pts[2 * i] + (pts[2 * i + 2] - pts[2 * i]) * t, pts[2 * i + 1] + (pts[2 * i + 3] - pts[2 * i + 1]) * t]; };
}
