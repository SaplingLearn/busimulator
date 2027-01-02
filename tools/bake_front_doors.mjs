// The leaves of the front doors as they are drawn outdoors -> tools/interiors/front-doors.json (10 s; after `npm run buildings`, before
// `npm run interiors`, whose doors are made of it: front() in tools/interiors/_doors.py).
//
// A front door is one door. Shut, it is part of the building's outside (tools/closeup/kit.py door() and what the landmarks draw
// themselves). As soon as it moves, other leaves are drawn, those of the inside. So that nobody sees that, those are the outside's
// own faces: taken out of the three tiers here, every face in front of which nothing else stands, and cut up into leaves.
//
// The file: { mats: [[#rrggbb, glass?]], parts: { id: [style, hinge L|R, width, height, faces] },
//             arched ones have a sixth: the arch over them from edge to edge, [[x, height], ...]; and so has their door, `arch`,
//             doors: { "ref#n": { w, face, frame: #rrggbb|null, leaves: [[part, s of its hinge]], groups?, h? (where it is lower than the facade says), cover? (how far before the leaves something of the wall runs across them), pad?, lift? (how far beside and over the hole something of the leaves is drawn; pad + 64: at any depth), shift? } } }, lengths in mm.
// s runs to the right of who stands before the door outside, 0 is its middle; `face`: how far the leaves stand out before the door's
// place in facades.json, `shift`: how far to the right of it they are. A part has its hinge at x = 0 and its outer face at z = 0: [mat, x, y, z, x, y, z, ...] of every face.
import fs from 'node:fs';
import { doorsAt, facadeDoors } from './front_faces.mjs';

const OUT = new URL('./interiors/front-doors.json', import.meta.url);
const PX = 125;                   // points a metre of the picture that tells what is seen
const PAD = 0.0015;               // m: how far inside of the door's edge the outside's shut door begins (DOOR in src/interiors.js folds the same)
export const LOW = 0.03, OVER = 0.02;
const GAP = 0.006;                // m between two leaves

const PANE = { name: 'glass', color: [0.1, 0.12, 0.13], textured: false }; // what is painted on a wall behind a door's frame is a pane
const mm = (v) => Math.round(v * 1000);
const glassy = (m) => /glass|pane(?!l)/.test(m.name);
const hex = (c) => '#' + c.map((v) => Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)).toString(16).padStart(2, '0')).join('');
const mid = (f, k) => f.p.reduce((a, p) => a + p[k], 0) / f.p.length;

/** What is seen of these faces straight on: { at, face, W, H, x(s), y(h) }, for every point how far out and of which face. */
export function picture(faces, s0, s1, y0, y1, px = PX) {
  const W = Math.round((s1 - s0) * px), H = Math.round((y1 - y0) * px), at = new Float32Array(W * H).fill(-9), face = new Int32Array(W * H).fill(-1);
  faces.forEach((f, k) => {
    if (f.n[2] < 0.02) return;
    const P = f.p.map((p) => [(p[0] - s0) * px, (p[1] - y0) * px, p[2]]);
    for (let t = 1; t + 1 < P.length; t++) {
      const [a, b, c] = [P[0], P[t], P[t + 1]], den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
      if (Math.abs(den) < 1e-9) continue;
      const i0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), i1 = Math.min(W - 1, Math.ceil(Math.max(a[0], b[0], c[0]))), j0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), j1 = Math.min(H - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const X = i + 0.5, Y = j + 0.5, u = ((b[1] - c[1]) * (X - c[0]) + (c[0] - b[0]) * (Y - c[1])) / den, v = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / den, w = 1 - u - v;
        if (u < -1e-6 || v < -1e-6 || w < -1e-6) continue;
        const o = u * a[2] + v * b[2] + w * c[2], q = j * W + i;
        if (o > at[q] + 1e-5) { at[q] = o; face[q] = k; }
      }
    }
  });
  return { at, face, W, H, s0, y0, px };
}

/** A face cut off at a and b along s (or upwards: axis 1). */
function cut(p, a, b, axis = 0) {
  for (const [v, k] of [[a, 1], [b, -1]]) {
    const q = [];
    for (let i = 0; i < p.length; i++) {
      const A = p[i], B = p[(i + 1) % p.length], da = (A[axis] - v) * k, db = (B[axis] - v) * k;
      if (da >= 0) q.push(A);
      if (da >= 0 !== db >= 0) { const t = da / (da - db); q.push(A.map((x, j) => x + (B[j] - x) * t)); }
    }
    p = q;
  }
  return p;
}
/** A pane reaches a little way in behind its frame, so that no light comes past it. */
function wider(p, a, b, y0, y1) {
  const [x0, x1] = [Math.min(...p.map((q) => q[0])), Math.max(...p.map((q) => q[0]))], [h0, h1] = [Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[1]))], to = (v, lo, hi) => (v < lo + 1e-4 ? v - 0.01 : v > hi - 1e-4 ? v + 0.01 : v);
  return p.map(([s, y, o]) => [Math.min(b, Math.max(a, to(s, x0, x1))), Math.min(y1, Math.max(y0, to(y, h0, h1))), o]);
}
const flatArea = (p) => Math.abs(p.reduce((a, q, i) => { const r = p[(i + 1) % p.length]; return a + q[0] * r[1] - r[0] * q[1]; }, 0)) / 2;
const median = (a) => { a.sort((x, y) => x - y); return a[a.length >> 1]; };

export const DEEP_PAD = 0.064, FAR = 0.22; // (what stands farther before the leaves is a rail)
/**
 * What the walls' shader does to the faces round a door while it opens (surfGate in src/building-surface.js, by the same rule): corners in the
 * hole are drawn in behind it. o: { m: the middle of the hole, w, y0, y1, face, cover, pad, lift }. { bent: m2 beside the hole that go along, stays:
 * m2 in the hole that stay before the leaves that turn, what }.
 */
export function folded(faces, o) {
  const w = o.w / 2 - 0.0015, h = o.y1 - o.y0 + (o.lift || -0.001), at = o.face - 0.004, deep = o.pad >= DEEP_PAD, pad = deep ? o.pad - DEEP_PAD : o.pad, r = { bent: 0, stays: 0, what: '' };
  for (const f of faces) {
    if (f.n[2] < 0.3) continue;
    const q = f.p.map(([s, y, z]) => [s - o.m, y - o.y0, z]), goes = q.map(([s, y, z]) => z > at && z < at + FAR && y > 0.03 && y < h && (Math.abs(s) < w || Math.abs(s) < w + pad && (deep || z < at + 0.009))), n = goes.filter(Boolean).length;
    if (n === q.length) continue;
    const s = q.map((v) => v[0]), y = q.map((v) => v[1]), s0 = Math.min(...s), s1 = Math.max(...s), b0 = Math.min(...y), b1 = Math.max(...y);
    const within = Math.max(0, Math.min(w, s1) - Math.max(-w, s0)) * Math.max(0, Math.min(h, b1) - Math.max(0, b0)) / Math.max((s1 - s0) * (b1 - b0), 1e-6);
    if (n && (1 - within) * f.area > 0.004) { r.bent += (1 - within) * f.area; r.what ||= `${f.m.name} ${f.tier}`; }
    if (within > 0.9 && f.area > 0.004 && q.some(([, y, z], i) => !goes[i] && y > 0.03 && z > o.face + o.cover + 0.003 && z < at + FAR)) { r.stays += f.area; r.what ||= `${f.m.name} ${f.tier}`; }
  }
  return r;
}

/** The head of a leaf under an arch (arched_door() in tools/closeup/kit.py): facades.json gives the height of the straight part, about, and its sheet goes on up
 *  over that, narrower and narrower. [[s, y], ...] from the left to the right along the arch, or null. */
function archOf(d) {
  const by = new Map();
  for (const f of d.faces) if (f.tier && f.n[2] > 0.95 && !glassy(f.m) && !f.m.textured && mid(f, 2) > -0.5 && mid(f, 2) < 0.4 && f.p.every((p) => Math.abs(p[0]) < d.w / 2 + 0.02)) { const k = `${f.m.name} ${f.tier} ${Math.round(mid(f, 2) * 500)}`; if (!by.has(k)) by.set(k, { P: [], area: 0 }); by.get(k).P.push(...f.p); by.get(k).area += f.area; }
  for (const { P, area } of by.values()) {
    const lo = Math.min(...P.map((p) => p[1])), top = Math.max(...P.map((p) => p[1]));
    if (top < d.y1 + 0.05 || lo > d.y0 + 0.1) continue;
    // the upper edge of all its corners: the convex outline over them
    const q = P.map((p) => [p[0], p[1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), up = [];
    for (const c of q) { while (up.length > 1) { const [a, b] = up.slice(-2); if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < -1e-6) break; up.pop(); } up.push(c); }
    while (up.length > 1 && up[1][0] - up[0][0] < 1e-3) up.shift();
    while (up.length > 1 && up.at(-1)[0] - up.at(-2)[0] < 1e-3) up.splice(-2, 1, up.at(-2)[1] > up.at(-1)[1] ? up.at(-2) : up.at(-1)), up.pop();
    const flat = up.filter((p) => p[1] > top - 0.01);
    const full = up.slice(1).reduce((v, q, i) => v + (q[0] - up[i][0]) * ((q[1] + up[i][1]) / 2 - lo), 0); // (one sheet all over: not stiles with a gable over them, not letters)
    if (Math.abs(area / full - 1) > 0.06) continue;
    if (up.length > 3 && up.at(-1)[0] - up[0][0] > d.w * 0.9 && flat.at(-1)[0] - flat[0][0] < d.w * 0.5 && Math.max(up[0][1], up.at(-1)[1]) < top - 0.08) return up;
  }
  return null;
}

/** The leaves of one door: { w, face, frame, leaves: [{ s0, s1, hinge, faces }], groups } or null; why says what is odd about it. */
export function leavesOf(d, why = []) {
  if (d.arch === undefined) { const arch = d.kind === 'kit' && !(d.leaves > 2) ? archOf(d) : null; if (arch) { const L = leavesOf({ ...d, arch, y1: Math.max(...arch.map((p) => p[1])) }, why); return L && { ...L, arch }; } }
  const h = d.y1 - d.y0;
  // what belongs to the door: as the walls' shader folds it away
  const box = (f, w) => f.p.every((p) => Math.abs(p[0]) < w / 2 + 0.03) && Math.abs(mid(f, 0)) < w / 2 && f.p.some((p) => p[1] > d.y0 + LOW) && mid(f, 1) < d.y1 + 0.005 && mid(f, 2) > -0.5 && mid(f, 2) < 0.4;
  let w = d.w, n = d.kind === 'kit' && d.leaves ? d.leaves : d.w > 1.3 ? 2 : 1, groups = null;
  // the best of the tiers: behind the good copy of the close one stands a plain one of the detail tier, and both are drawn
  const all = d.faces.filter((f) => f.n[2] > -0.3);
  const view = picture(all, -w / 2, w / 2, d.y0 + LOW, d.y1 - 0.005), shown = new Map();
  for (const k of view.face) if (k >= 0) shown.set(all[k], (shown.get(all[k]) ?? 0) + 1);
  const planeAt = (s, y) => view.at[Math.min(view.H - 1, Math.max(0, Math.floor((y - view.y0) * view.px))) * view.W + Math.min(view.W - 1, Math.max(0, Math.floor((s - view.s0) * view.px)))];
  if (n > 2) { // pairs with posts between them: each pair is a door of its own
    const leaf = d.w / n, runs = []; let on = null;
    // the frame stands 4 cm and more before the leaves
    const row = Array.from({ length: view.W }, (_, i) => median(Array.from({ length: 20 }, (_, j) => view.at[Math.floor((0.08 + j * 0.042) * view.H) * view.W + i])));
    const low = median([...row]);
    row.forEach((o, i) => { const post = o > low + 0.03, s = view.s0 + (i + 0.5) / view.px; if (!post) { if (!on) runs.push(on = [s, s]); on[1] = s; } else on = null; });
    groups = runs.filter((r) => r[1] - r[0] > leaf * 0.7).map(([a, b]) => [a - 0.5 / view.px, b + 0.5 / view.px]);
    // to the millimetre: the sides of the posts
    const sides = [...new Set(d.faces.filter((f) => Math.abs(f.n[0]) > 0.99 && f.area > 0.05 && mid(f, 2) > 0.02).map((f) => Math.round(f.p[0][0] * 1e4) / 1e4))];
    const near = (s) => sides.reduce((a, b) => (Math.abs(b - s) < Math.abs(a - s) ? b : a), Infinity);
    groups = groups.map((g) => g.map((s) => (Math.abs(near(s) - s) < 0.06 ? near(s) : s)));
    w = 2 * Math.max(...groups.flat().map(Math.abs));
  }
  const spans = [];
  for (const [a, b] of groups ?? [[-w / 2, w / 2]]) {
    const k = Math.max(1, Math.round((b - a) / (d.w / n))), one = (b - a - GAP * (k - 1)) / k;
    spans.push(Array.from({ length: k }, (_, i) => [a + i * (one + GAP), a + i * (one + GAP) + one]));
  }
  const flat = spans.flat(), edge = [];
  for (const [a, b] of flat) for (let j = 2; j < 18; j++) edge.push(planeAt(a + 0.022, d.y0 + h * j / 20), planeAt(b - 0.022, d.y0 + h * j / 20));
  let face = median(edge);
  { // where a surround hangs over the leaf's edges: the plane most of it lies in
    const by = new Map();
    for (const f of all) if (f.n[2] > 0.95 && !glassy(f.m) && !f.m.textured && box(f, w)) { const k = Math.round(mid(f, 2) * 200) / 200; by.set(k, (by.get(k) ?? 0) + f.area); }
    const most = [...by].sort((a, b) => b[1] - a[1])[0];
    if (most && Math.abs(most[0] - face) > 0.1) face = Math.max(...all.filter((f) => f.n[2] > 0.95 && box(f, w) && f.area > 0.02 && Math.abs(mid(f, 2) - most[0]) < 0.004).map((f) => mid(f, 2)));
  }
  if (d.again) face = d.face;
  if (!(face > -0.45)) { why.push('nothing drawn'); return null; }
  const front = Math.max(0, ...[...shown].map(([f]) => f.tier));
  // where the two of a pair really meet (posts may hide more of the one than of the other)
  const edges = [];
  for (const f of all) if (f.n[2] > 0.95 && !glassy(f.m) && !f.m.textured && Math.abs(mid(f, 2) - face) < 0.004) { const x = f.p.map((p) => p[0]), y = f.p.map((p) => p[1]); if (Math.max(...y) - Math.min(...y) > h * 0.6) edges.push([Math.min(...x), Math.max(...x)]); }
  for (const g of spans) if (g.length === 2) {
    const c = (g[0][1] + g[1][0]) / 2; let best = null;
    for (const p of edges) for (const q of edges) { const gap = q[0] - p[1], at = (q[0] + p[1]) / 2; if (gap > 0.001 && gap < 0.03 && Math.abs(at - c) < 0.12 && (!best || Math.abs(at - c) < Math.abs(best[2] - c))) best = [p[1], q[0], at]; }
    if (best) { g[0][1] = best[0]; g[1][0] = best[1]; }
  }
  const sheet = (f) => `${f.m.name} ${f.tier} ${Math.round(mid(f, 2) * 500)}`, sheets = new Set([...shown].filter(([f]) => f.n[2] > 0.95 && box(f, w)).map(([f]) => sheet(f)));
  const mine = all.filter((f) => {
    if (!box(f, w)) return false;
    if (f.n[2] > 0.95 && f.area > 0.02 && sheets.has(sheet(f))) return true; // (the other triangle of a sheet, hidden for itself)
    const seen = shown.get(f) ?? 0, size = f.area * f.n[2] * view.px * view.px;
    if (f.n[2] > 0.95 && f.tier === front && Math.abs(mid(f, 2) - face) < 0.004 && f.area > 0.002) return true; // (also behind a base course that runs across the door)
    if (f.n[2] >= 0.05) return seen > Math.max(0.5, Math.abs(mid(f, 2) - face) < 0.004 ? 0 : 0.15 * size) || size < 4 && f.tier === front; // (thin ones between two points of the picture)
    return f.tier === front || [...shown].every(([g]) => g.tier !== front || Math.abs(mid(g, 2) - mid(f, 2)) > 0.1); // the sides of what stands out
  });
  // jambs and a head that stand within its width before the leaves are none of them: the leaves begin beside them
  // what of the wall runs across the door before it: an open one must be seen over that
  let cover = 0; const over = new Set();
  { const n = new Map(); view.face.forEach((k, i) => { const f = all[k], o = view.at[i] - face; if (f && o > 0.004 && o < 0.14 && !box(f, w)) n.set(k, (n.get(k) ?? 0) + 1); }); for (const [k, c] of n) if (c > view.face.length * 0.01) { cover = Math.max(cover, ...all[k].p.map((p) => p[2] - face)); over.add(all[k]); } }
  if (cover && !d.bare) { const L = leavesOf({ ...d, bare: true, faces: d.faces.filter((f) => !over.has(f)) }, why); return L && { ...L, cover }; } // (the leaves as they are behind it)
  const was = spans.map((g) => [g[0][0], g.at(-1)[1]]);
  let top = d.y1;
  for (const f of all) if (f.n[2] > 0.95 && mid(f, 2) > face + 0.012 && mid(f, 2) < face + 0.2 && !glassy(f.m)) {
    const x = f.p.map((p) => p[0]), y = f.p.map((p) => p[1]), x0 = Math.min(...x), x1 = Math.max(...x), y0 = Math.min(...y), y1 = Math.max(...y);
    for (const [i, g] of spans.entries()) {
      const A = g[0], B = g.at(-1), [s0, s1] = was[i];
      if (Math.min(y1, d.y1) - Math.max(y0, d.y0) > h * 0.8 && x1 - x0 < 0.16) { if (x0 < s0 + 0.02 && x1 < s0 + 0.12 && x1 > s0 + 0.006) A[0] = x1; if (x1 > s1 - 0.02 && x0 > s1 - 0.12 && x0 < s1 - 0.006) B[1] = x0; }
      if (x1 - x0 > (s1 - s0) * 0.85 && Math.abs(y1 - d.y1) < 0.02 && y0 > d.y1 - 0.15 && y0 < d.y1 - 0.015) top = Math.min(top, y0);
    }
  }
  if (!groups && !d.again && (top < d.y1 || spans[0][0][0] > was[0][0] + 0.02)) { // the jambs hid where the leaves' own edges lie
    const own = []; for (const [a, b] of spans[0]) for (let j = 2; j < 18; j++) own.push(planeAt(a + 0.022, d.y0 + h * j / 20), planeAt(b - 0.022, d.y0 + h * j / 20));
    if (Math.abs(median(own) - face) > 0.01) { const L = leavesOf({ ...d, again: true, face: median(own) }, why); return L && { ...L, cover }; }
  }
  if (groups) groups = spans.map((g) => [g[0][0], g.at(-1)[1]]);
  else w = 2 * Math.max(Math.abs(spans[0][0][0]), Math.abs(spans[0].at(-1)[1]));
  // and what shows in its holes of something larger that goes on behind it: the pane of a whole front with a door's frame laid on
  const own = new Set(mine), large = [...shown].filter(([f, n]) => !own.has(f) && n > 12 && f.p[0][2] < face + 0.004 && f.p[0][2] > face - 0.45).map(([f]) => f);
  const leaves = [];
  spans.forEach((g, gi) => g.forEach(([a, b], i) => {
    const faces = [];
    for (const f of mine) {
      if (top < d.y1 && Math.min(...f.p.map((p) => p[1])) > top - 0.004) continue;
      const lo = Math.min(...f.p.map((p) => p[0])), hi = Math.max(...f.p.map((p) => p[0])), m = mid(f, 0);
      const left = i === 0 ? a - 0.03 : a - GAP / 2, right = i === g.length - 1 ? b + 0.03 : b + GAP / 2;
      const wide = lo < left - 0.03 || hi > right + 0.03;
      if (!wide && (m < left || m > right)) continue;
      const ys = f.p.map((p) => p[1]), os = f.p.map((p) => p[2]), tall = Math.max(...ys) - Math.min(...ys) > h * 0.6, far = Math.max(...os);
      if (d.arch && f.n[2] < 0.05 && Math.max(...os) > face + 0.12 && !/^kit_/.test(f.m.name)) continue; // the soffit of the arch it stands under
      if (Math.min(...os) > face + 0.2) continue;                                    // a rail or a sill before the door
      if (tall && far > face + 0.012 && hi - lo < 0.16 && (lo < a + 0.008 && i === 0 || hi > b - 0.008 && i === g.length - 1)) continue; // a post or the side of the frame
      if (Math.abs(f.n[1]) > 0.9 && hi - lo > (b - a) * 0.5 && (Math.min(...ys) > top - 0.005 && far > face + 0.004 || Math.max(...ys) < d.y0 + 0.008)) continue; // the head of the frame from below, the threshold
      let p = wide ? cut(f.p, left, right) : f.p;
      if (Math.max(...ys) > top + 0.004 || Math.min(...ys) < d.y0 - 0.004) p = cut(p, d.y0, top - 0.001, 1);
      const look = f.m.textured ? PANE : f.m;
      if (glassy(look) && mid(f, 2) < face - 0.004) p = wider(p, a, b, d.y0, top);
      if (p.length > 2) faces.push({ ...f, p, m: look });
    }
    const room = (b - a) * h * view.px * view.px;
    for (const f of large) {
      let n = 0;
      const k = all.indexOf(f);
      for (let q = 0; q < view.face.length; q++) if (view.face[q] === k) { const s = view.s0 + (q % view.W + 0.5) / view.px; if (s > a && s < b) n++; }
      if (n < room * 0.01) continue;
      const p = cut(cut(f.p, a, b), d.y0 + 0.012, top - 0.003, 1);
      if (p.length > 2) faces.push({ ...f, p, m: f.m.textured ? PANE : f.m });
    }
    // where its hinge is: pairs at their outer edges; one by itself as the outside says, else opposite its handle
    let hinge = g.length > 1 ? (i === 0 ? 'L' : 'R') : d.hand === 'r' ? 'R' : d.hand === 'l' ? 'L' : null;
    if (!hinge) {
      const grips = faces.filter((f) => !glassy(f.m) && mid(f, 2) > face + 0.012 && mid(f, 1) > d.y0 + 0.75 && mid(f, 1) < d.y0 + 1.5);
      const s = grips.reduce((q, f) => q + (mid(f, 0) - (a + b) / 2) * f.area, 0);
      hinge = s < 0 ? 'R' : 'L';
      if (!grips.length) why.push('no handle');
    }
    leaves.push({ s0: a, s1: b, hinge, faces, group: gi });
  }));
  const much = (l, f) => l.faces.reduce((a, q) => a + (q.n[2] > 0.5 && f(q) ? flatArea(q.p) : 0), 0) / ((l.s1 - l.s0) * h);
  if (leaves.some((l) => much(l, () => true) < 0.6 || d.kind === 'kit' && much(l, (f) => f.m !== PANE) < 0.2)) { why.push('not where the facade says'); return null; }
  // the frame: what stands closest beside the leaves, upright ones first; what hangs over their edges as a later try
  const by = new Map(), sides = spans.flatMap((g) => [[g[0][0], -1], [g.at(-1)[1], 1]]);
  for (const [in_, high] of [[0.012, 0.6], [0.04, 0.6], [0.012, 0], [0.09, 0]]) if (!by.size) for (const f of d.faces) {
    if (f.tier !== front && front === 2 || f.n[2] < 0.95 || glassy(f.m) || f.m.textured || mid(f, 2) < face - 0.3) continue;
    const ys = f.p.map((p) => p[1]), y0 = Math.min(...ys), y1 = Math.max(...ys);
    if (y1 < d.y0 + h * 0.6 || y1 - y0 < h * high || high && f.p.some((p) => Math.abs(p[2] - f.p[0][2]) > 0.01)) continue;
    for (const [x, s] of sides) if (f.p.some((p) => Math.abs(p[0] - x) < in_) && f.p.every((p) => p[0] * s > x * s - in_)) { const c = hex(f.m.color); by.set(c, (by.get(c) ?? 0) + Math.min(f.area, 0.3 * h)); }
  }
  const frame = [...by].sort((p, q) => q[1] - p[1])[0]?.[0] ?? null;
  if (!frame) why.push('no frame');
  // how far what is drawn of the leaves themselves reaches past their hole, behind posts and head: so much more is folded away, and no more, or the frame bends
  // (pad over DEEP_PAD: at any depth, else only in the leaves' own plane)
  const margins = spans.map((g) => ({ m: (g[0][0] + g.at(-1)[1]) / 2, w: g.at(-1)[1] - g[0][0], y0: d.y0, y1: top, face, cover }));
  let best = Infinity, pad = 0, lift = 0;
  for (const deep of [0, DEEP_PAD]) for (const p of [0, 0.002, 0.016, 0.031, 0.041]) for (const l of [0, 0.002, 0.016, 0.031, 0.041]) {
    if (deep && !p) continue;
    const v = margins.reduce((a, o) => { const r = folded(d.faces, { ...o, pad: p + deep, lift: l }); return a + r.bent + 2 * r.stays; }, 0);
    if (v < best - 0.005) { best = v; pad = p + deep; lift = l; }
  }
  return { w, top, cover, face, frame, pad, lift, leaves, groups: groups && spans.map((g, i) => groups[i]) };
}

/** Which of the kit's ways to draw and to hear a door it is most like. */
function styleOf(l, h) {
  const glass = l.faces.filter((f) => glassy(f.m) && f.n[2] > 0.9).reduce((a, f) => a + f.area, 0) / ((l.s1 - l.s0) * h);
  return glass > 0.4 ? 'glass' : glass > 0.1 ? 'half' : glass > 0.01 ? 'vision' : /steel|grey|alum/.test(l.faces.find((f) => f.area > 0.2)?.m.name ?? '') ? 'flush' : 'panel';
}

/** An arch between a and b, with its height at both. */
function under(arch, a, b) {
  const at = (s) => { let i = 1; while (i < arch.length - 1 && arch[i][0] < s) i++; const [p, q] = [arch[i - 1], arch[i]], t = Math.min(1, Math.max(0, (s - p[0]) / (q[0] - p[0] || 1))); return p[1] + (q[1] - p[1]) * t; };
  return [[a, at(a)], ...arch.filter((p) => p[0] > a + 0.003 && p[0] < b - 0.003), [b, at(b)]];
}

export function bake() {
  const D = doorsAt(facadeDoors()), mats = [], parts = {}, known = new Map(), doors = {}, odd = [];
  const mat = (m) => { const g = glassy(m) ? 1 : 0, c = m.textured ? '#808080' : hex(m.color); let i = mats.findIndex((x) => x[0] === c && x[1] === g); if (i < 0) i = mats.push([c, g]) - 1; return i; };
  for (const d of D) {
    const why = [], L = leavesOf(d, why), at = `${d.ref}#${d.i}`;
    if (!L) { odd.push([at, d.kind, ...why]); continue; }
    if (L.leaves.some((l) => l.faces.some((f) => f.m.textured))) why.push('painted');
    const leaves = L.leaves.map((l) => {
      const x = l.hinge === 'L' ? l.s0 : l.s1, h = L.top - d.y0;
      const faces = l.faces.map((f) => [mat(f.m), ...f.p.flatMap((p) => [mm(p[0] - x), mm(p[1] - d.y0), mm(p[2] - L.face)])]).filter((f) => f.length > 9).sort((a, b) => { for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] - b[i]; return a.length - b.length; });
      // (the part of the arch over it, from one of its edges to the other)
      const row = [styleOf(l, h), l.hinge, mm(l.s1 - l.s0), mm(h), faces, ...(L.arch ? [under(L.arch, l.s0, l.s1).map(([s, y]) => [mm(s - x), mm(y - d.y0)])] : [])], key = JSON.stringify(row);
      if (!known.has(key)) { known.set(key, `f${known.size}`); parts[known.get(key)] = row; }
      return [known.get(key), mm(x), ...(L.groups ? [l.group] : [])];
    });
    doors[at] = { w: mm(L.w), face: mm(L.face), frame: L.frame, leaves, ...(L.top < d.y1 || L.arch ? { h: mm(L.top - d.y0) } : {}), ...(L.arch ? { arch: under(L.arch, -L.w / 2, L.w / 2).map(([s, y]) => [mm(s), mm(y - d.y0)]) } : {}), ...(L.cover ? { cover: mm(L.cover) } : {}), ...(L.pad ? { pad: mm(L.pad) } : {}), ...(L.lift ? { lift: mm(L.lift) } : {}), ...(d.shift ? { shift: mm(d.shift) } : {}), ...(L.groups ? { groups: L.groups.map((g) => g.map(mm)) } : {}) };
    if (why.length) odd.push([at, d.kind, ...why]);
  }
  return { mats, parts, doors, odd };
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  const t = Date.now(), { odd, ...B } = bake();
  const rows = (o) => Object.entries(o).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',\n');
  const text = `{"mats":${JSON.stringify(B.mats)},\n"doors":{\n${rows(B.doors)}},\n"parts":{\n${rows(B.parts)}}}\n`;
  fs.writeFileSync(OUT, text);
  const q = Object.values(B.parts).reduce((a, p) => a + p[4].length, 0);
  console.log(`front doors: ${Object.keys(B.doors).length}, ${Object.keys(B.parts).length} different leaves, ${q} faces, ${B.mats.length} materials, ${Math.round(text.length / 1000)} kB, ${((Date.now() - t) / 1000).toFixed(1)} s`);
  const by = {}; for (const [at, kind, ...w] of odd) for (const x of w) (by[`${kind}: ${x}`] ??= []).push(at);
  for (const [k, v] of Object.entries(by)) console.log(`  ${k}: ${v.length}  ${v.slice(0, 6).join(' ')}`);
}
