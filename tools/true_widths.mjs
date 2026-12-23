// The true width and the true middle of every street that the city's kerb lines cover (records.md: "Curbs",
// City of Boston, public domain; tools/city-snapshot/boston-kerbs.json.gz). tools/patch_ground.mjs calls it.
//
// The map draws a street from its count of lanes and forgets the parked cars: Bay State Road had 5.3 m
// for a real 11.0. Here each street is cut square every three metres, and the cut is measured from
// kerb to kerb. A street's width is the middle value of its cuts; its middle line follows the middle of
// the cuts along the way, because the map's centre line often lies one to three metres beside it.
//
//   trueWidths(ground, { snapshot, kerbs, skip, inBuilding }) -> report; changes ground.roads in place
//
// On each road it changes: w1, pts1 (and k1, where the class changes) keep what was there, `kerb: 1` marks it.
// restoreWidths(ground) puts all of it back.
//
// What is left alone: Commonwealth Avenue (its own rules, tools/patch_ground.mjs), motorways, driveways and
// alleys, and every street with no kerb line on both sides: Brookline west of St Mary's Street, Cambridge.
import { toWorld } from '../src/frame.js';
import { isLowered } from '../src/surface.js';

/** Streets that the map calls service roads, though they have kerbs, walks and lamps (docs/streets/service.md 1). */
const REAL_STREETS = /^(Cummington Mall|Hinsdale Mall|Blandford Mall)$/;
const REAL_WAYS = new Set([242252161]); // Granby Street between Bay State Road and Back Street
export const STREET_CLASS = 'residential';
/** The class of a map way as this project draws it. */
export const streetClass = (el) => (el.tags?.highway === 'service' && (REAL_STREETS.test(el.tags.name ?? '') || REAL_WAYS.has(el.id)) ? STREET_CLASS : el.tags?.highway);

const STEP = 3;            // m between two cuts
const REACH = 16;          // m from the map's line to a kerb, at most
const ALONG = 0.95;        // cosine: a kerb that turns away more than 18 degrees belongs to a corner
const LEAST = 0.2;         // share of the cuts that must meet a kerb on both sides, else the street is left alone ...
const LEAST_CUTS = 4;      // ... and their least number
const SMOOTH = 18;         // m: the middle line follows a change of its cuts over this length
const KNOT = 9;            // m between two points of the new line
const ASIDE = 4.5;         // m: a middle further from the map's line belongs to another road
const LIMITS = [4.5, 24];  // a street narrower or wider than this is a mistake of the cut
const WALK_LEAST = 1.2;    // m of sidewalk that must fit between the kerb and a building ...
const WALK_PINCH = 0.4;    // ... and at a short pinch
const r1 = (v) => Math.round(v * 10) / 10;

const pairs = (f) => { const o = []; for (let i = 0; i + 1 < f.length; i += 2) o.push([f[i], f[i + 1]]); return o; };
const cum = (p) => { const c = [0]; for (let i = 1; i < p.length; i++) c.push(c[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return c; };
/** the point at s on the line and its direction there: [x, z, dx, dz] */
function at(p, c, s) {
  let i = 1; while (i < p.length - 1 && c[i] < s) i++;
  const l = c[i] - c[i - 1] || 1, t = Math.max(0, Math.min(1, (s - c[i - 1]) / l)), ex = p[i][0] - p[i - 1][0], ez = p[i][1] - p[i - 1][1];
  return [p[i - 1][0] + ex * t, p[i - 1][1] + ez * t, ex / l, ez / l];
}
const middle = (a) => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };

class Lines { // segments in buckets, for a ray
  constructor(cell = 20) { this.cell = cell; this.map = new Map(); this.list = []; }
  add(a, b, tag) {
    const id = this.list.length, c = this.cell; this.list.push([a[0], a[1], b[0], b[1], tag]);
    for (let i = Math.floor(Math.min(a[0], b[0]) / c); i <= Math.floor(Math.max(a[0], b[0]) / c); i++) for (let j = Math.floor(Math.min(a[1], b[1]) / c); j <= Math.floor(Math.max(a[1], b[1]) / c); j++) { const k = i * 100003 + j; let l = this.map.get(k); if (!l) this.map.set(k, (l = [])); l.push(id); }
  }
  /** nearest crossing of the ray from (x, z) along (dx, dz): { d, along: cosine with (ux, uz), tag } or null */
  ray(x, z, dx, dz, far, ux, uz, ok = null) {
    let best = null; const c = this.cell, seen = new Set(), x1 = x + dx * far, z1 = z + dz * far;
    for (let i = Math.floor(Math.min(x, x1) / c); i <= Math.floor(Math.max(x, x1) / c); i++) for (let j = Math.floor(Math.min(z, z1) / c); j <= Math.floor(Math.max(z, z1) / c); j++) for (const id of this.map.get(i * 100003 + j) ?? []) {
      if (seen.has(id)) continue; seen.add(id);
      const [ax, az, bx, bz, tag] = this.list[id]; if (ok && !ok(tag)) continue;
      const ex = bx - ax, ez = bz - az, den = dx * ez - dz * ex; if (Math.abs(den) < 1e-9) continue;
      const t = ((ax - x) * ez - (az - z) * ex) / den, u = ((ax - x) * dz - (az - z) * dx) / den;
      if (t > 0.02 && t < (best?.d ?? far) && u >= 0 && u <= 1) best = { d: t, along: Math.abs((ex * ux + ez * uz) / (Math.hypot(ex, ez) || 1)), tag };
    }
    return best;
  }
}

export function restoreWidths(g) {
  for (const r of g.roads) if (r.kerb) { r.w = r.w1; r.pts = r.pts1; if (r.k1) r.k = r.k1; delete r.w1; delete r.pts1; delete r.k1; delete r.kerb; }
}

export function trueWidths(g, { snapshot, kerbs, skip, inBuilding }) {
  const K = new Lines(), C = new Lines(), roads = g.roads, report = { roads: [], reclassed: 0, left: 0 };
  for (const row of kerbs) { const p = pairs(row[0]).map(([a, b]) => toWorld(a, b)); for (let i = 0; i + 1 < p.length; i++) K.add(p[i], p[i + 1], 0); }

  // ---- 1. the class: a road that lies on one of the real streets of the map ------------------------------
  const real = snapshot.filter((el) => el.type === 'way' && el.geometry && streetClass(el) !== el.tags?.highway).map((el) => el.geometry.map((q) => toWorld(q.lon, q.lat)));
  const nearest = (p, x, z) => { let d = Infinity; for (let i = 0; i + 1 < p.length; i++) { const ex = p[i + 1][0] - p[i][0], ez = p[i + 1][1] - p[i][1], t = Math.max(0, Math.min(1, ((x - p[i][0]) * ex + (z - p[i][1]) * ez) / (ex * ex + ez * ez || 1))); d = Math.min(d, Math.hypot(p[i][0] + ex * t - x, p[i][1] + ez * t - z)); } return d; };
  const cls = roads.map((r) => {
    if (r.k !== 'service') return r.k;
    const p = pairs(r.pts), c = cum(p), L = c[c.length - 1]; let on = 0;
    for (let k = 1; k < 8; k++) { const q = at(p, c, (L * k) / 8); if (real.some((w) => nearest(w, q[0], q[1]) < 1)) on++; }
    return on >= 6 ? STREET_CLASS : r.k;
  });
  const street = (i) => (roads[i].l ?? 0) <= 1 && !skip(roads[i]) && isLowered({ ...roads[i], k: cls[i] }) && cls[i] !== 'busway';
  roads.forEach((r, i) => { if (cls[i] === 'service') return; const p = pairs(r.pts); for (let k = 0; k + 1 < p.length; k++) C.add(p[k], p[k + 1], i); });

  // ---- 2. the cuts ---------------------------------------------------------------------------------------
  const S = roads.map((r, i) => {
    if (!street(i)) return null;
    const p = pairs(r.pts), c = cum(p), L = c[c.length - 1], n = Math.max(1, Math.round(L / STEP)), cuts = []; if (L < 3) return { p, c, L, cuts, w: null };
    for (let k = 0; k < n; k++) {
      const s = ((k + 0.5) * L) / n, [x, z, dx, dz] = at(p, c, s), side = [];
      for (const sg of [-1, 1]) { // left, right of its points
        const nx = -dz * sg, nz = dx * sg, h = K.ray(x, z, nx, nz, REACH, dx, dz);
        // the other carriageway of the same street, with nothing but paint between the two: each has its half
        const o = C.ray(x, z, nx, nz, h?.d ?? REACH, dx, dz, (tag) => tag !== i && (roads[tag].l ?? 0) === (r.l ?? 0));
        if (o && o.along > ALONG && !skip(roads[o.tag])) side.push({ d: o.d / 2, half: true });
        else if (h && h.along > ALONG && !o) side.push({ d: h.d }); else side.push(null);
      }
      if (side[0] && side[1] && !(side[0].half && side[1].half)) { const w = side[0].d + side[1].d; if (w >= LIMITS[0] && w <= LIMITS[1]) cuts.push({ s, l: side[0].d, r: side[1].d, w }); }
    }
    // (cuts that do not agree with each other measure something else: a ramp beside the street, a car park)
    const m = cuts.length ? middle(cuts.map((q) => q.w)) : 0, agree = cuts.filter((q) => Math.abs(q.w - m) < 1.5).length >= cuts.length / 2 && Math.abs(middle(cuts.map((q) => (q.r - q.l) / 2).concat(cuts.length ? [] : 0))) < ASIDE;
    const good = agree && (cuts.length >= LEAST_CUTS ? cuts.length >= n * LEAST : cuts.length >= Math.max(2, n * 0.4));
    return { p, c, L, cuts, w: good ? m : null };
  });

  // ---- 3. streets that go on into each other: one width where they nearly have one, and one line ----------
  const ends = new Map(), key = (q) => `${Math.round(q[0] * 2)},${Math.round(q[1] * 2)}`;
  S.forEach((s, i) => { if (s && s.L > 0) for (const e of [0, 1]) { const q = e ? s.p[s.p.length - 1] : s.p[0], k = key(q); if (!ends.has(k)) ends.set(k, []); const a = at(s.p, s.c, e ? s.L : 0); ends.get(k).push({ i, e, dx: e ? a[2] : -a[2], dz: e ? a[3] : -a[3] }); } });
  const partner = roads.map(() => [null, null]); // the road that goes on at the start and at the end: { i, e }
  for (const list of ends.values()) for (const a of list) {
    let best = null; for (const b of list) if (b !== a && b.i !== a.i) { const t = -(a.dx * b.dx + a.dz * b.dz); if (t > 0.9 && (!best || t > best.t)) best = { t, b }; }
    if (best) partner[a.i][a.e] = best.b;
  }
  // a short piece without cuts takes the width of the street it continues
  for (let pass = 0; pass < 3; pass++) S.forEach((s, i) => { if (!s || s.w || s.L > 60 || s.L === 0) return; for (const q of partner[i]) if (q && S[q.i]?.w && cls[q.i] === cls[i] && Math.abs(roads[q.i].w - roads[i].w) < 3) { s.w = S[q.i].w; s.borrowed = true; return; } });
  for (let pass = 0; pass < 4; pass++) S.forEach((s, i) => { if (!s?.w) return; for (const q of partner[i]) { const o = q && S[q.i]; if (o?.w && o !== s && Math.abs(o.w - s.w) < 0.6) { const w = (o.w * o.L + s.w * s.L) / (o.L + s.L); o.w = w; s.w = w; } } });

  // ---- 4. the new line -----------------------------------------------------------------------------------
  /** metres the middle lies to the right of the map's line at s, from the cuts near by */
  const shiftAt = (s, x) => { let a = 0, b = 0; for (const q of s.cuts) { if (Math.abs(q.w - s.w) > 1.5) continue; const k = Math.exp(-(((q.s - x) / SMOOTH) ** 2)) + 1e-9; a += k * (q.r - q.l) / 2; b += k; } return b ? a / b : 0; };
  S.forEach((s, i) => { if (s?.w) s.end = [0, 1].map((e) => { const q = at(s.p, s.c, e ? s.L : 0), d = shiftAt(s, e ? s.L : 0); return [-q[3] * d, q[2] * d]; }); }); // (as a vector)
  const meet = S.map((s, i) => (s?.w ? [0, 1].map((e) => { const q = partner[i][e], o = q && S[q.i]; if (!o) return s.end[e]; const v = o.w ? o.end[q.e] : [0, 0]; return s.borrowed && !o.borrowed ? v : o.borrowed && !s.borrowed ? s.end[e] : [(s.end[e][0] + v[0]) / 2, (s.end[e][1] + v[1]) / 2]; }) : null));
  roads.forEach((r, i) => {
    const s = S[i];
    if (cls[i] !== r.k || s?.w) { r.w1 = r.w; r.pts1 = r.pts; r.kerb = 1; }
    if (cls[i] !== r.k) { r.k1 = r.k; r.k = cls[i]; report.reclassed++; }
    if (!s?.w) { if (s) report.left++; return; }
    const knots = new Set([0, s.L]); for (const v of s.c) knots.add(v); const n = Math.max(1, Math.round(s.L / KNOT)); for (let k = 1; k < n; k++) { const v = (s.L * k) / n; if (![...knots].some((q) => Math.abs(q - v) < KNOT * 0.45)) knots.add(v); }
    let w = s.w, out;
    const line = () => [...knots].sort((a, b) => a - b).map((v) => {
      const j = s.c.findIndex((q) => Math.abs(q - v) < 1e-6), a = at(s.p, s.c, v), b = j > 0 && j < s.p.length - 1 ? at(s.p, s.c, v + 1e-3) : a;
      let nx = -(a[3] + b[3]), nz = a[2] + b[2]; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; const cos = Math.max(0.6, nx * -a[3] + nz * a[2]);
      const d = shiftAt(s, v) / cos; let x = nx * d, z = nz * d;
      const near = 14; // the ends lean over to where the next street begins
      for (const [e, t] of [[0, v], [1, s.L - v]]) if (t < near && s.L > 1) { const k = (1 - t / near) ** 2 * (3 - 2 * (1 - t / near)); x += (meet[i][e][0] - x) * k; z += (meet[i][e][1] - z) * k; }
      return [a[0] + x, a[1] + z];
    });
    out = line();
    // room before the buildings (the map's walls and the city's kerbs disagree by some decimetres here and there)
    // A pinch shorter than a tenth of the street keeps its kerb as long as the road itself is clear.
    const c = cum(out), L = c[c.length - 1], free = [];
    for (let v = 1; v < L - 1; v += 2) { const q = at(out, c, v); let f = w / 2 + WALK_LEAST; for (const sg of [-1, 1]) for (let h = 2; h < f; h += 0.2) if (inBuilding(q[0] - q[3] * h * sg, q[1] + q[2] * h * sg)) { f = h; break; } free.push(f); }
    free.sort((x, y) => x - y);
    const room = free.length ? Math.min(free[0] - WALK_PINCH, free[Math.floor(free.length / 10)] - WALK_LEAST) : Infinity;
    const tight = room < w / 2 - 0.01 && 2 * room >= Math.min(r.w1, w) - 0.05; if (tight) w = Math.max(2 * room, Math.min(r.w1, w));
    r.w = r1(w); r.pts = out.flatMap((q) => [r1(q[0]), r1(q[1])]);
    report.roads.push({ i, k: r.k, w1: r.w1, w: r.w, real: r1(s.w), cuts: s.cuts.length, borrowed: !!s.borrowed, room: room < s.w / 2 - 0.01 ? r1(room) : null, shift: r1(middle(s.cuts.length ? s.cuts.map((q) => (q.r - q.l) / 2) : [0])), L: Math.round(s.L), at: r.pts.slice(0, 2).concat(r.pts.slice(-2)) });
  });
  return report;
}
