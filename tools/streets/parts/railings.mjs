// Railings and fences the map has on the campus side of the parkway: iron railings with pickets, metal bar
// fences, chain-link and board fences, each at its mapped height (1 to 3 m). They open where a walk, a lane or a gate
// goes through. Round the playing fields: the fences of src/sports-fields.js, and their backstops. Sizes of posts and pickets ESTIMATE (docs/streets/service.md 2). From afar: src/street-lines.js.
import { box, tube } from '../kit.mjs';
import { DATA, freeRuns, claimRun, lay } from '../alleys.mjs';
import { FENCES } from '../../../src/props-data.js';
import { toWorld } from '../../../src/frame.js';
import { sportsPlan } from '../../../src/sports-fields.js';

export const id = 'railings';
export const order = 27;
export const budget = 5200;
export const materials = {
  railings_iron: { color: 0x25282b, kind: 'paint', vary: 0.06 },
  railings_mesh: { color: 0x8c9296, kind: 'metal', vary: 0.05 },
  railings_boards: { color: 0x7d6a55, kind: 'wood', vary: 0.12 },
};
const COLOR = { rail: 0x25282b, bars: 0x25282b, chain: 0x8c9296, wood: 0x7d6a55 };
const runs = [];
/** The fence with the stone piers (src/props-art.js) is one of the mapped railings, a little off its line: it is not drawn twice. */
const PIERS = FENCES.map((f) => f.path.map(([lng, lat]) => toWorld(lng, lat))), SAME = 1.6;
const isPierFence = (x, z) => PIERS.some((P) => P.some((b, i) => {
  if (!i) return false; const a = P[i - 1], ex = b[0] - a[0], ez = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez || 1)));
  return Math.hypot(a[0] + ex * t - x, a[1] + ez * t - z) < SAME;
}));
/** Bars of a bay: a multiple of the eight of the far form (src/street-lines.js, `body` 0.9), so that both stand in the same places. */
const bars = (w, every) => 8 * Math.max(1, Math.round(w / every / 8));

/**
 * The parapet round the turnpike's cutting carries its own wire (src/streets/cutting-draw.js): no second fence runs
 * along it, and none hangs in the air inside it. One that comes from elsewhere goes up to it.
 */
const ALONG = 7, UPTO = 0.4;
function byParapet(S) {
  const cut = S.decks?.cut, segs = (cut?.rims() ?? []).flatMap(({ pts }) => pts.slice(1).map((b, i) => [...pts[i], ...b]));
  return ([x0, z0, x1, z1]) => {
    const L = Math.hypot(x1 - x0, z1 - z0) || 1, ux = (x1 - x0) / L, uz = (z1 - z0) / L;
    return (x, z) => cut?.open(x, z) || segs.some(([ax, az, bx, bz]) => {
      const ex = bx - ax, ez = bz - az, l = Math.hypot(ex, ez) || 1, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (l * l)));
      return Math.hypot(ax + ex * t - x, az + ez * t - z) < (Math.abs(ex * ux + ez * uz) / l > 0.8 ? ALONG : UPTO);
    });
  };
}
/** What is left of a fence where streets, walks and the parapet cut it: a few panels that join nothing and close nothing off are not put up. */
const STRAY = { chain: 20, iron: 4 }; // m of wire, of railings
function dropStrays(S) {
  const set = runs.filter((r) => !r.field && r.kind !== 'wood'), group = set.map((_, i) => i), root = (i) => { while (group[i] !== i) i = group[i]; return i; };
  const off = (x, z, [ax, az, bx, bz]) => { const ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))); return Math.hypot(ax + ex * t - x, az + ez * t - z); };
  const meet = (a, b) => Math.min(off(a[0], a[1], b), off(a[2], a[3], b), off(b[0], b[1], a), off(b[2], b[3], a)) < 1, wire = (r) => r.kind === 'chain';
  set.forEach((r, i) => { for (let j = 0; j < i; j++) if (wire(r) === wire(set[j]) && meet(r.s, set[j].s)) group[root(i)] = root(j); });
  const sum = new Map();
  set.forEach((r, i) => {
    const g = sum.get(root(i)) ?? { L: 0, held: 0 }; sum.set(root(i), g); g.L += r.L;
    for (const k of [0, 2]) if (!S.collision.isFree(r.s[k], r.s[k + 1], 1.4) || runs.some((o) => (o.field || wire(o) !== wire(r)) && off(r.s[k], r.s[k + 1], o.s) < 1)) g.held++; // an end at a house or at another fence
  });
  const stray = new Set(set.filter((r, i) => { const g = sum.get(root(i)); return wire(r) ? g.L < STRAY.chain && g.held < 2 : g.L < STRAY.iron && !g.held; }));
  for (let i = runs.length; i--;) if (stray.has(runs[i])) runs.splice(i, 1);
}

export function claim(S) {
  runs.length = 0; const parapet = byParapet(S);
  // beside the stairs and landings of a footbridge the map draws their own rails once more (src/streets/bridges.js has them)
  const q = {}, stairs = (S.decks?.legs ?? []).filter((l) => l.kind === 'stair' || l.kind === 'landing'), notHere = (x, z) => isPierFence(x, z) || stairs.some((l) => { S.decks.on(l, x, z, 3, q); return q.hit; });
  // the map's own, and along the railway what the ground beside it asks for (src/cover.js; tools/cover/things.mjs)
  const fields = sportsPlan().fences.filter((f) => f.kind !== 'pad').map((f) => ({ ...f, field: true })), near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.3;
  const known = (b) => fields.some(({ from }) => from?.length === b.pts.length && near(from, b.pts) && near(from.slice(-2), b.pts.slice(-2))); // the same line of the map: the field knows its kind and height
  for (const b of [...fields, ...DATA.barriers.filter((q) => !known(q)), ...(S.ground.cover?.fences ?? []).map((pts) => ({ kind: 'chain', h: 2, pts }))]) {
    if (b.kind.startsWith('wall')) continue;
    const P = b.pts, wire = b.kind === 'chain' && !b.field, free = [], len = (s) => Math.hypot(s[2] - s[0], s[3] - s[1]);
    for (let i = 0; i + 3 < P.length; i += 2) { const s = P.slice(i, i + 4), beside = wire && parapet(s); free.push(...freeRuns(S, s, { not: wire ? (x, z) => notHere(x, z) || beside(x, z) : notHere })); }
    let round = 0; for (let i = 0; i + 3 < P.length; i += 2) round += Math.hypot(P[i + 2] - P[i], P[i + 3] - P[i + 1]);
    if (free.length && Math.hypot(P[0] - P.at(-2), P[1] - P.at(-1)) < 1 && round - free.reduce((n, q) => n + len(q), 0) < (b.field ? 4 : 1.5)) { // a closed ring without a mapped gate: leave a way in (round a field a mast or another fence takes a metre off at a corner)
      const s = free.reduce((a, c) => (len(c) > len(a) ? c : a)), L = len(s), k = (L - 1.3) / L; if (L > 12) { // clear of the corner, where a mast or the next fence stands before it
        const at = (t) => [s[0] + ((s[2] - s[0]) * t) / L, s[1] + ((s[3] - s[1]) * t) / L], rest = [...at(L - 3), s[2], s[3]]; [s[2], s[3]] = at(L - 5); free.push(rest);
      } else if (L > 4) { s[2] = s[0] + (s[2] - s[0]) * k; s[3] = s[1] + (s[3] - s[1]) * k; }
    }
    for (const s of free) { runs.push({ kind: b.kind, top: b.h, field: b.field, s, ...lay(s) }); claimRun(S, id, s); }
  }
  dropStrays(S);
}

/** One bay from x = 0 to w, posts apart. */
const BAY = {
  rail(o, w, h) {
    const m = 'railings_iron', n = bars(w, 0.15);
    box(o, m, w, 0.012, 0.045, { bevel: 0, at: [w / 2, h - 0.012, 0] });
    box(o, m, w, 0.012, 0.035, { bevel: 0, at: [w / 2, 0.1, 0] });
    for (let i = 1; i < n; i++) box(o, m, 0.014, h - 0.124, 0.014, { bevel: 0, open: '-y +y', at: [(w * i) / n, 0.112, 0] });
  },
  bars(o, w, h) {
    const m = 'railings_iron', n = bars(w, 0.14);
    for (const y of [0.16, h - 0.2]) box(o, m, w, 0.03, 0.03, { bevel: 0, at: [w / 2, y, 0] });
    for (let i = 1; i < n; i++) box(o, m, 0.018, h - 0.06, 0.018, { bevel: 0, open: '-y', at: [(w * i) / n, 0.06, 0] });
  },
  chain(o, w, h) {
    const m = 'railings_mesh', t = 0.003, step = 0.18; // the mesh as a net of flat wires, wider than the real one
    tube(o, m, [[0, h - 0.03, 0], [w, h - 0.03, 0]], 0.021, { n: 6, caps: '' });
    const y0 = 0.12, H = h - 0.15; // (from the lower rail, which src/street-lines.js draws, to the upper one)
    for (const way of [1, -1]) for (let c = -H + step / 2; c < w; c += step) {
      const a = Math.max(0, c), b = Math.min(w, c + H); if (b - a < 0.05) continue; // from (c, y0) up at 45 degrees
      const p = way > 0 ? [[a, y0 + a - c], [b, y0 + b - c]] : [[a, y0 + H - (a - c)], [b, y0 + H - (b - c)]], d = way > 0 ? [-t, t] : [t, t];
      const q = [[p[0][0] - d[0], p[0][1] - d[1], 0], [p[1][0] - d[0], p[1][1] - d[1], 0], [p[1][0] + d[0], p[1][1] + d[1], 0], [p[0][0] + d[0], p[0][1] + d[1], 0]];
      if (way > 0) { o.quad(m, ...q); o.quad(m, ...[...q].reverse()); } else { o.quad(m, ...[...q].reverse()); o.quad(m, ...q); }
    }
  },
  wood(o, w, h) { // boards by turns on this side and on that of the far form (lines() below), two rails and a cap
    const n = Math.max(1, Math.round(w / 0.14));
    for (const y of [0.3, h - 0.4]) box(o, 'railings_boards', w, 0.09, 0.04, { bevel: 0, at: [w / 2, y, -0.044] });
    for (let i = 0; i < n; i++) box(o, 'railings_boards', w / n - 0.004, h - 0.04 - (i % 3) * 0.004, 0.022, { bevel: 0, open: '-y', at: [(w * (i + 0.5)) / n, 0.04, i % 2 ? 0.013 : -0.013] });
    box(o, 'railings_boards', w, 0.026, 0.11, { bevel: 0, at: [w / 2, h - 0.006, 0] });
  },
};
const POST = {
  rail: (o, h) => { box(o, 'railings_iron', 0.05, h + 0.03, 0.05, { bevel: 0.004, edges: 'top' }); box(o, 'railings_iron', 0.13, 0.01, 0.13, { bevel: 0, open: '-y' }); },
  bars: (o, h) => { box(o, 'railings_iron', 0.06, h + 0.05, 0.06, { bevel: 0.006, edges: 'top' }); box(o, 'railings_iron', 0.075, 0.02, 0.075, { bevel: 0.004, at: [0, h + 0.05, 0] }); },
  chain: (o, h) => { tube(o, 'railings_mesh', [[0, 0, 0], [0, h + 0.03, 0]], 0.03, { n: 7, caps: 'end' }); box(o, 'concrete', 0.2, 0.02, 0.2, { bevel: 0.006, edges: 'top' }); },
  wood: (o, h) => { box(o, 'railings_boards', 0.09, h - 0.05, 0.09, { bevel: 0, open: '-y', at: [0, 0, -0.109] }); },
};

export function build(S, out) {
  const posts = new Set(); // one post where two pieces meet
  for (const r of runs) {
    const n = Math.max(1, Math.round(r.L / 2.4)), w = r.L / n, [ax, az] = r.s;
    for (let i = 0; i <= n; i++) {
      const px = Math.round((ax + r.ux * w * i) * 4), pz = Math.round((az + r.uz * w * i) * 4), own = ![-1, 0, 1].some((a) => [-1, 0, 1].some((b) => posts.has(`${px + a},${pz + b}`)));
      if (own) posts.add(`${px},${pz}`);
      if (own || i < n) out.stand(ax + r.ux * w * i, az + r.uz * w * i, r.h, (o) => {
      if (own) POST[r.kind](o, r.top);
      if (i < n) o.put([0, 0, 0], null, () => BAY[r.kind](o, w, r.top));
      });
    }
  }
}

export const solid = () => runs.map((r) => ({ x: r.x, z: r.z, h: r.h, w: r.L, d: 0.06, top: r.top }));
export const lines = (S) => runs.map((r) => ({ kind: 'fence', a: [r.s[0], r.s[1]], b: [r.s[2], r.s[3]], y: S.foot(r.x, r.z), h: r.top, bay: 2.4, color: COLOR[r.kind], body: { rail: 0.9, bars: 0.9, chain: 0, wood: 1 }[r.kind], solid: r.kind === 'wood' ? 0.003 : 0 }));
