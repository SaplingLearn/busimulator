// The playing fields (areas.pitch of ground.json) as what they are: painted lines to the rules of the sport, the dirt of a
// diamond, the colour of a court, the running track; and the list of everything that stands there, goals with nets,
// tennis nets, hoops, backstops, benches, small stands, light masts, and the fences round them.
//
// Which sport, on what, lit or not: OpenStreetMap (src/sports-data.js, made by tools/fetch_sports.mjs). The sizes are those of the rule
// books, in metres. Where a home plate, a bench or a mast stands inside the mapped outline is an ESTIMATE; so are
// colours that no source names.
//
// Pure: no three.js, no DOM, depends on nothing but its constants. Read by src/markings.js (paint, lines), by the parts
// tools/streets/parts/sports.mjs and railings.mjs (things, fences), by src/citylights.js (masts) and by tools/test_sports.mjs.
// The ballpark's diamond and its bullpens are in the building models, and so is the hockey field on the roof of the garage (IN_MODELS).
import { FENCES, FIELDS, STANDS, TRACK } from './sports-data.js';

const FT = 0.3048, IN = 0.0254, YD = 0.9144, R2 = Math.SQRT1_2;
export const PITCH = { net: 0.914, netEnd: 1.07, rim: 10 * FT };
/** Areas whose lines and things tools/make_building_models.py draws: the ballpark (_ballpark_field, _ballpark_bullpens), the garage's roof (garage_field). */
export const IN_MODELS = [3, 4, 23, 24, 26];

// ---- drawing in a field's own metres ------------------------------------------------------------------------------
/** a runs along (ux, uz) from the origin, b to the right of it (seen from above, north up). */
class Sheet {
  constructor(out, area, x, z, ux, uz) { Object.assign(this, { out, area, x, z, ux, uz, w: 0.12, c: 'fieldLine' }); }
  at(a, b) { return [this.x + this.ux * a - this.uz * b, this.z + this.uz * a + this.ux * b]; }
  /** The turn (as S gives h in tools/streets/site.mjs) of a thing whose back, its +z, points along (a, b). */
  turn(a, b) { return Math.atan2(this.ux * a - this.uz * b, this.uz * a + this.ux * b); }
  ring(pts) { return pts.flatMap(([a, b]) => this.at(a, b)); }
  fill(c, pts, hole = null) { this.out.paint.push({ area: this.area, c, ring: this.ring(pts), hole: hole && this.ring(hole) }); }
  poly(pts, c = this.c) { this.out.lines.push({ area: this.area, c, ring: this.ring(pts) }); }
  /** A stripe from one point to the other, its middle on them. */
  line(a0, b0, a1, b1, w = this.w) {
    const L = Math.hypot(a1 - a0, b1 - b0), p = (-(b1 - b0) / L) * w / 2, q = ((a1 - a0) / L) * w / 2;
    this.poly([[a0 - p, b0 - q], [a1 - p, b1 - q], [a1 + p, b1 + q], [a0 + p, b0 + q]]);
  }
  /** A rectangle of stripes whose OUTER edges are these. */
  frame(a0, b0, a1, b1, w = this.w) {
    [a0, a1] = [Math.min(a0, a1), Math.max(a0, a1)]; [b0, b1] = [Math.min(b0, b1), Math.max(b0, b1)];
    const h = w / 2;
    this.line(a0, b0 + h, a1, b0 + h, w); this.line(a0, b1 - h, a1, b1 - h, w);
    this.line(a0 + h, b0 + w, a0 + h, b1 - w, w); this.line(a1 - h, b0 + w, a1 - h, b1 - w, w);
  }
  /** Part of a circle; `r` to the outside of the stripe; angles from +a towards +b. `inside`: [a0, b0, a1, b1] it stays in. */
  arc(a, b, r, from, to, inside = null, w = this.w) {
    const n = Math.max(3, Math.ceil((Math.abs(to - from) * Math.sqrt(r)) / 0.42)), P = (k, q) => { const t = from + ((to - from) * k) / n; return [a + Math.cos(t) * q, b + Math.sin(t) * q]; };
    for (let k = 0; k < n; k++) {
      const p = [P(k, r), P(k + 1, r), P(k + 1, r - w), P(k, r - w)];
      if (!inside || p.every(([s, t]) => s >= inside[0] && t >= inside[1] && s <= inside[2] && t <= inside[3])) this.poly(p);
    }
  }
  dot(a, b, r, n = 12) { for (let k = 0; k < n; k += 2) { const P = (j) => { const t = (j / n) * Math.PI * 2; return [a + Math.cos(t) * r, b + Math.sin(t) * r]; }; this.poly([[a, b], P(k), P(k + 1), P(k + 2)]); } }
  thing(t, a, b, back, more = {}) { const [x, z] = this.at(a, b); this.out.things.push({ area: this.area, t, x, z, h: this.turn(...back), ...more }); }
  fence(kind, h, pts, more = {}) { this.out.fences.push({ area: this.area, kind, h, pts: this.ring(pts), ...more }); }
}
const circle = (a, b, r, n = 28) => Array.from({ length: n }, (_, i) => [a + Math.cos((i / n) * 2 * Math.PI) * r, b + Math.sin((i / n) * 2 * Math.PI) * r]);
/** The frame and the size of a mapped rectangle: its middle, along its longer side. */
function rectangle(r) {
  const p = [0, 1, 2, 3].map((i) => [r[2 * i], r[2 * i + 1]]), mid = (i, k) => [(p[i][0] + p[k][0]) / 2, (p[i][1] + p[k][1]) / 2], d = (s, t) => Math.hypot(t[0] - s[0], t[1] - s[1]);
  let e = [mid(0, 1), mid(2, 3)], f = [mid(1, 2), mid(3, 0)]; if (d(...f) > d(...e)) [e, f] = [f, e];
  const L = d(...e), W = d(...f);
  return { x: (p[0][0] + p[1][0] + p[2][0] + p[3][0]) / 4, z: (p[0][1] + p[1][1] + p[2][1] + p[3][1]) / 4, ux: (e[1][0] - e[0][0]) / L, uz: (e[1][1] - e[0][1]) / L, L, W };
}

// ---- the sports ---------------------------------------------------------------------------------------------------
/** Laws of the Game (full), or the seven-a-side field of children (small). */
const SOCCER = {
  full: { pen: [16.5, 40.32], area: [5.5, 18.32], spot: 11, circle: 9.15, goal: [7.32, 2.44, 2.0] },
  small: { pen: [12 * YD, 24 * YD], area: [4 * YD, 8 * YD], spot: 10 * YD, circle: 8 * YD, goal: [18.5 * FT, 6.5 * FT, 1.6] },
};
function soccer(s, L, W, o = SOCCER.full, goals = true) {
  const l = L / 2, w = W / 2;
  s.frame(-l, -w, l, w); s.line(0, -w + s.w, 0, w - s.w); s.arc(0, 0, o.circle, 0, 2 * Math.PI); s.dot(0, 0, 0.12);
  for (const e of [1, -1]) {
    const a = (v) => e * (l - v), side = e > 0 ? Math.PI : 0;
    for (const [d, b] of [o.pen, o.area]) { s.line(a(s.w), -b / 2 + s.w / 2, a(d), -b / 2 + s.w / 2); s.line(a(s.w), b / 2 - s.w / 2, a(d), b / 2 - s.w / 2); s.line(a(d - s.w / 2), -b / 2 + s.w, a(d - s.w / 2), b / 2 - s.w); }
    s.dot(a(o.spot), 0, 0.12);
    const q = Math.acos((o.pen[0] - o.spot) / o.circle); s.arc(a(o.spot), 0, o.circle, side - q, side + q);
    for (const b of [1, -1]) { const m = Math.atan2(-b, -e); s.arc(e * l, b * w, 1, m - Math.PI / 4, m + Math.PI / 4); }
    if (goals) s.thing('goal', e * (l - s.w / 2), 0, [e, 0], { kind: 'soccer', w: o.goal[0], top: o.goal[1], d: o.goal[2] });
  }
}
/** Men's lacrosse on the same turf, 110 by 60 yards. */
function lacrosse(s) {
  const l = 55 * YD, w = 30 * YD;
  s.frame(-l, -w, l, w); s.line(0, -w, 0, w);
  for (const e of [1, -1]) {
    s.line(e * 20 * YD, -w, e * 20 * YD, w); s.arc(e * 40 * YD, 0, 9 * FT, 0, 2 * Math.PI); s.line(e * 40 * YD, -3 * FT, e * 40 * YD, 3 * FT);
    s.line(-10 * YD, e * 20 * YD, 10 * YD, e * 20 * YD); for (const f of [1, -1]) s.line(f * 20 * YD, e * 20 * YD, f * l, e * 20 * YD);
  }
}
/** 78 by 36 ft; the singles lines 4.5 ft inside, the service lines 21 ft from the net. */
function tennis(s, { posts = true } = {}) {
  const l = 39 * FT, w = 18 * FT, i = 13.5 * FT, v = 21 * FT, t = 2 * IN;
  s.frame(-l, -w, l, w, t); for (const e of [1, -1]) {
    s.line(e * (l - 0.05), -w, e * (l - 0.05), w, 0.1); // the baseline may be twice as wide
    s.line(-l, e * (i - t / 2), l, e * (i - t / 2), t); s.line(e * v, -i, e * v, i, t); s.line(e * l, 0, e * (l - 0.15), 0, t);
  }
  s.line(-v, 0, v, 0, t);
  if (posts) s.thing('net', 0, 0, [1, 0], { w: 2 * (w + 0.914) });
}
/** High-school court, 84 by 50 ft, or what fits; ends: which baselines have a hoop. */
function basketball(s, L, W, ends = [1, -1], half = false) {
  const l = L / 2, w = W / 2, t = 2 * IN, key = Math.min(6 * FT, w * 0.4), box = [-l, -w, l, w];
  s.frame(-l, -w, l, w, t);
  if (!half) { s.line(0, -w, 0, w, t); s.arc(0, 0, 6 * FT, 0, 2 * Math.PI, null, t); }
  for (const e of ends) {
    const a = (v) => e * (l - v), side = e > 0 ? Math.PI : 0, hoop = 5.25 * FT;
    for (const b of [1, -1]) s.line(a(0), b * (key - t / 2), a(19 * FT), b * (key - t / 2), t);
    s.line(a(19 * FT - t / 2), -key, a(19 * FT - t / 2), key, t); s.arc(a(19 * FT), 0, 6 * FT, side - Math.PI / 2, side + Math.PI / 2, box, t);
    const r = 19.75 * FT; if (r < w) { for (const b of [1, -1]) s.line(a(0), b * (r - t / 2), a(hoop), b * (r - t / 2), t); s.arc(a(hoop), 0, r, side - Math.PI / 2, side + Math.PI / 2, box, t); }
    s.thing('hoop', a(0), 0, [e, 0]);
  }
}
/** A diamond, from the back point of home plate (the origin) towards centre field (+a), first base to the right (+b).
 *  o.base: between bases; pitch: to the pitcher's plate; arc: radius of the dirt round the plate; skin: all of the infield is dirt. */
const DIAMOND = {
  baseball: { base: 90 * FT, pitch: 60.5 * FT, arc: 95 * FT, home: 13 * FT, cut: 13 * FT, mound: 9 * FT, box: [4 * FT, 6 * FT, 0.5 * FT], bag: 18 * IN, coach: true },
  little: { base: 60 * FT, pitch: 46 * FT, arc: 50 * FT, home: 9 * FT, cut: 9 * FT, mound: 5 * FT, box: [3 * FT, 6 * FT, 4 * IN], bag: 15 * IN },
  softball: { base: 60 * FT, pitch: 43 * FT, arc: 60 * FT, home: 13 * FT, circle: 8 * FT, skin: true, box: [3 * FT, 7 * FT, 0.5 * FT], bag: 15 * IN, coach: true },
};
function diamond(s, o, [left, right]) {
  const B = o.base, off = 3 * FT, W = 0.12 /* four inches, and what the brush adds */, P = (u, v) => [(u + v) * R2, (u - v) * R2]; // u: metres along the first-base line, v: along the third-base line
  // the dirt: from behind home along both lines, 3 ft outside them, to the arc round the pitcher's plate
  const k0 = off * off + 2 * o.pitch * off * R2 + o.pitch ** 2 - o.arc ** 2, k1 = -2 * o.pitch * R2, u = (-k1 + Math.sqrt(k1 * k1 - 4 * k0)) / 2; // |P(u, -off) - (pitch, 0)| = arc
  const [ea, eb] = P(u, -off), t = Math.atan2(eb, ea - o.pitch), n = 28;
  s.fill('fieldDirt', [P(-off, -off), P(u, -off), ...Array.from({ length: n - 1 }, (_, i) => { const q = t - (2 * t * (i + 1)) / n; return [o.pitch + Math.cos(q) * o.arc, Math.sin(q) * o.arc]; }), P(-off, u)]);
  s.fill('fieldDirt', circle(0.216, 0, o.home));
  if (!o.skin) { // the grass inside the base paths, cut out round every base
    const q = [], r = o.cut, w = Math.asin(off / r), m = 5;
    [[0, 0, 0], [B, 0, 1], [B, B, 2], [0, B, 3]].forEach(([cu, cv, k]) => { for (let i = 0; i <= m; i++) { const g = (k * Math.PI) / 2 + (Math.PI / 2 - w) - ((Math.PI / 2 - 2 * w) * i) / m; q.push(P(cu + Math.cos(g) * r, cv + Math.sin(g) * r)); } });
    s.fill('fieldGrass', q); s.fill('fieldDirt', circle(o.pitch - 1.5 * FT, 0, o.mound, 20)); s.thing('mound', o.pitch - 1.5 * FT, 0, [1, 0], { r: o.mound });
  }
  if (o.circle) s.arc(o.pitch, 0, o.circle, 0, 2 * Math.PI, null, W);
  // home plate, the pitcher's plate, the bases (first and third inside the lines, second on its point)
  const p = 8.5 * IN, half = 1 * FT; s.poly([[0, 0], [p, p], [2 * p, p], [2 * p, -p]]); s.poly([[0, 0], [2 * p, -p], [p, -p]]);
  s.poly([[o.pitch, -half], [o.pitch + 0.5 * FT, -half], [o.pitch + 0.5 * FT, half], [o.pitch, half]]);
  for (const [cu, cv] of [[B - o.bag / 2, o.bag / 2], [B, B], [o.bag / 2, B - o.bag / 2]]) { const h = o.bag / 2; s.poly([P(cu - h, cv - h), P(cu + h, cv - h), P(cu + h, cv + h), P(cu - h, cv + h)]); s.thing('base', ...P(cu, cv), [R2, R2], { w: o.bag }); }
  // the batters' boxes, the catcher's, the foul lines from there out to the poles
  const [bw, bl, gap] = o.box, m = p, c0 = p + gap, front = m + bl / 2; for (const e of [1, -1]) s.frame(m - bl / 2, e * c0, m + bl / 2, e * (c0 + bw), W);
  const cw = 43 / 2 * IN, cb = m - bl / 2; for (const e of [1, -1]) s.line(cb, e * (cw - W / 2), -8 * FT, e * (cw - W / 2), W); s.line(-8 * FT + W / 2, -cw, -8 * FT + W / 2, cw, W);
  const from = front / R2; s.line(...P(from, W / 2), ...P(right, W / 2), W); s.line(...P(W / 2, from), ...P(W / 2, left), W);
  s.line(...P(B / 2, -off), ...P(B, -off), W); // the runner's lane beside the way to first
  if (o.coach) for (const f of [(u_, v_) => P(u_, -v_), (u_, v_) => P(-v_, u_)]) { const a = B - 20 * FT, d = 15 * FT; s.line(...f(a, d), ...f(B, d), W); s.line(...f(a, d), ...f(a, d + 3 * FT), W); s.line(...f(B, d), ...f(B, d + 3 * FT), W); }
  s.thing('foulpole', ...P(right, -0.05), [R2, R2]); s.thing('foulpole', ...P(-0.05, left), [R2, -R2]);
}
/** A backstop behind home: a middle panel across and a wing at each side, d metres behind the plate. */
const backstop = (s, d, h, mid = 6, wing = 6) => s.fence('chain', h, [[-d + wing * R2, -mid / 2 - wing * R2], [-d, -mid / 2], [-d, mid / 2], [-d + wing * R2, mid / 2 + wing * R2]], { backstop: true });
/** Players' benches beside both lines, `u` metres from home and `v` outside the line. */
const benches = (s, u, v, l, t = 'bench', more = {}) => { for (const e of [1, -1]) s.thing(t, (u - v) * R2, e * (u + v) * R2, [-R2, e * R2], { w: l, ...more }); };

// ---- the fields ---------------------------------------------------------------------------------------------------
const field = (i) => FIELDS.find((f) => f.area === i);
/** The frame of a ball field: the corner where the lines of its two long sides meet, and the way halfway between them; home plate `set` metres in. */
function corner(ring, set) {
  const n = ring.length / 2, E = [];
  for (let k = 0; k < n; k++) { const a = [ring[2 * k], ring[2 * k + 1]], m = (k + 1) % n, b = [ring[2 * m], ring[2 * m + 1]]; E.push({ a, b, L: Math.hypot(b[0] - a[0], b[1] - a[1]) }); }
  const [p, q] = E.sort((s, t) => t.L - s.L), d = (e) => [(e.b[0] - e.a[0]) / e.L, (e.b[1] - e.a[1]) / e.L], u = d(p), v = d(q);
  const t = ((q.a[0] - p.a[0]) * v[1] - (q.a[1] - p.a[1]) * v[0]) / (u[0] * v[1] - u[1] * v[0]), x = p.a[0] + u[0] * t, z = p.a[1] + u[1] * t;
  let bx = 0, bz = 0; for (const e of [p, q]) { const mx = (e.a[0] + e.b[0]) / 2 - x, mz = (e.a[1] + e.b[1]) / 2 - z, l = Math.hypot(mx, mz); bx += mx / l; bz += mz / l; }
  const l = Math.hypot(bx, bz); bx /= l; bz /= l;
  return [x + bx * set, z + bz * set, bx, bz];
}
/** From (x, z) along (dx, dz) to the outline. */
function reach(ring, x, z, dx, dz) {
  let best = Infinity;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const ex = ring[i] - ring[j], ez = ring[i + 1] - ring[j + 1], D = dx * ez - dz * ex; if (Math.abs(D) < 1e-9) continue;
    const t = ((ring[j] - x) * ez - (ring[j + 1] - z) * ex) / D, s = ((ring[j] - x) * dz - (ring[j + 1] - z) * dx) / D; if (t > 20 && s >= 0 && s <= 1 && t < best) best = t;
  }
  return best;
}
/** A closed line moved d metres to its outside. */
function grow(ring, d) {
  const n = ring.length / 2, o = []; let area = 0; for (let i = 0; i < n; i++) { const k = (i + 1) % n; area += ring[2 * i] * ring[2 * k + 1] - ring[2 * k] * ring[2 * i + 1]; }
  const s = area > 0 ? 1 : -1, N = (i) => { const k = (i + 1) % n, dx = ring[2 * k] - ring[2 * i], dz = ring[2 * k + 1] - ring[2 * i + 1], L = Math.hypot(dx, dz) || 1; return [(s * dz) / L, (-s * dx) / L]; };
  for (let i = 0; i < n; i++) { const p = N((i + n - 1) % n), q = N(i), m = 1 + p[0] * q[0] + p[1] * q[1]; o.push(ring[2 * i] + ((p[0] + q[0]) / m) * d, ring[2 * i + 1] + ((p[1] + q[1]) / m) * d); }
  return o;
}
const fenceOf = (id) => FENCES.find((f) => f.osm === id).pts;

/** Small stands a little off their mapped place: [x, z, depth]: a recorded maple stands in one, a path touches the other. */
const STAND_MOVED = { 'way/212292100': [3.4, -0.1, 2.95], 'way/835902880': [0.25, -0.1, 2.6] };

let made = null;
/** { paint, lines, things, fences, light }. paint: surfaces, bottom to top { area, c, ring, hole }; lines: convex pieces { area, c, ring };
 *  c: a colour of MARKING_COLORS. things: { area, t, x, z, h, ... }, +z their back. fences: { area, kind, h, pts, osm }. */
export function sportsPlan() {
  if (made) return made;
  const out = { paint: [], lines: [], things: [], fences: [], light: [] };
  const sheet = (f, frame) => new Sheet(out, f.area, ...frame);
  const flat = (f, c, ring, hole = null) => out.paint.push({ area: f.area, c, ring, hole });
  /** A fence of the map. inward: so many metres off its line, where the map has a walk running along the same line. */
  const mapped = (area, osm, kind, h, more = {}) => { const from = fenceOf(osm), r = more.inward && grow(from.slice(0, -2), -more.inward); out.fences.push({ area, kind, h, pts: r ? [...r, r[0], r[1]] : from, from, osm, ...more }); };
  const mast = (area, x, z, tx, tz, top, more = {}) => out.things.push({ area, t: 'mast', x, z, h: Math.atan2(x - tx, z - tz), top, ...more });
  /** What the masts of a field throw on it: a few wide pools of light along its middle line (a baked map: src/look-fields.js). */
  const pools = (s, list, far) => { for (const [a, b] of list) { const [x, z] = s.at(a, b); out.light.push({ area: s.area, x, z, far }); } };

  // soccer
  for (const [i, o] of [[5, SOCCER.full], [6, SOCCER.small], [7, SOCCER.full], [11, SOCCER.full], [12, SOCCER.full]]) { const f = field(i), r = rectangle(f.ring); soccer(sheet(f, [r.x, r.z, r.ux, r.uz]), r.L, r.W, o); }
  { const f = field(30), g = f.ring, L = Math.hypot(g[2] - g[0], g[3] - g[1]), ux = (g[2] - g[0]) / L, uz = (g[3] - g[1]) / L; // the school's: a corner is cut out of it
    const l = 48, w = 31, m = 3.6 + w / 2; soccer(sheet(f, [g[0] + ux * L / 2 + uz * m, g[1] + uz * L / 2 - ux * m, ux, uz]), l, w, SOCCER.small); }
  { // the stadium: soccer in white, lacrosse fainter under it; turf out to the running track of four lanes
    const f = field(13), r = rectangle(f.ring), s = sheet(f, [r.x, r.z, r.ux, r.uz]), lane = 1.07;
    flat(f, 'trackRubber', TRACK.outer, TRACK.inner); flat(f, 'fieldTurf', TRACK.inner);
    const rings = [0, 1, 2, 3, 4].map((k) => grow(TRACK.inner, k * lane));
    for (const g of rings) { const h = grow(g, 0.05), n = g.length; for (let i = 0; i < n; i += 2) { const k = (i + 2) % n; out.lines.push({ area: 13, c: 'courtLine', on: 'track', ring: [g[i], g[i + 1], g[k], g[k + 1], h[k], h[k + 1], h[i], h[i + 1]] }); } }
    s.c = 'fieldFaint'; lacrosse(s); s.c = 'fieldLine'; soccer(s, r.L, r.W);
    for (const e of [1, -1]) s.thing('bench', e * 14, -(r.W / 2 + 1.7), [0, -1], { w: 7 });
    for (const [a, b] of [[30, 45.4], [-30, 45.4], [51.4, -48.6], [-60, -46]]) { const [x, z] = s.at(a, b); mast(13, x, z, r.x, r.z, 24); } // between track and wall, and at the ends of the grandstand
    pools(s, [[-36, 14], [-36, -14], [0, 14], [0, -14], [36, 14], [36, -14]], 42);
  }
  { const f = field(26), g = f.ring, r = rectangle([g[0], g[1], ...g.slice(6)]), s = sheet(f, [r.x, r.z, r.ux, r.uz]); // on the roof: its masts stand in the model (GARAGE_MASTS)
    for (const e of [1, -1]) for (const d of [1, -1]) { const [x, z] = s.at(e * 34, d * 38.6); mast(26, x, z, r.x, r.z, 16, { y: 3.5, model: true }); }
    pools(s, [[-32, 0], [0, 12], [0, -12], [32, 0]], 40); }

  // tennis
  flat(field(10), 'courtClay', fenceOf('way/1408814261').slice(0, -2)); flat(field(14), 'courtOut', fenceOf('way/130209088').slice(0, -2));
  for (const i of [10, 14, 15, 16, 18, 19, 20, 21, 22, 25, 28, 29, 31]) {
    const f = field(i), r = rectangle(f.ring), s = sheet(f, [r.x, r.z, r.ux, r.uz]), l = 39 * FT, w = 18 * FT, m = 1; s.c = 'courtLine';
    const box = (d) => [[-l - d, -w - d], [l + d, -w - d], [l + d, w + d], [-l - d, w + d]];
    if (i > 22) s.fill('courtOut', box(m)); if (i > 22 || (i > 13 && i < 17)) s.fill('courtIn', box(0));
    tennis(s);
  }
  mapped(10, 'way/1408814261', 'chain', 3); mapped(14, 'way/130209088', 'chain', 3);
  { const g = fenceOf('way/130209088'), c = [0, 2, 4, 6].reduce(([x, z], i) => [x + g[i] / 4, z + g[i + 1] / 4], [0, 0]); for (const i of [0, 2, 4, 6]) mast(14, g[i] + (g[i] - c[0]) * 0.04, g[i + 1] + (g[i + 1] - c[1]) * 0.04, c[0], c[1], 9); pools(sheet(field(14), [c[0], c[1], 1, 0]), [[-8, 0], [8, 0]], 28); }

  // basketball
  for (const i of [27, 32, 33, -1]) { const f = field(i), r = rectangle(f.ring), s = sheet(f, [r.x, r.z, r.ux, r.uz]), e = i === 33 ? 0.35 : i < 0 ? 1 : 0; flat(f, 'courtAsphalt', e ? f.ring : grow(f.ring, 1)); s.c = 'courtLine'; basketball(s, r.L - 2 * e, r.W - 2 * e); }
  { const f = field(17), r = rectangle(f.ring), g = f.ring, L = Math.hypot(g[2] - g[4], g[3] - g[5]), s = sheet(f, [r.x, r.z, (g[2] - g[4]) / L, (g[3] - g[5]) / L]); flat(f, 'courtAsphalt', g); s.c = 'courtLine'; basketball(s, 47 * FT, 50 * FT, [1], true); }

  // diamonds
  const ball = (i, o, set) => {
    const f = field(i), fr = corner(f.ring, set), s = sheet(f, fr), [x, z, ux, uz] = fr, far = (e) => reach(f.ring, x + ux, z + uz, (ux - e * uz) * R2, (uz + e * ux) * R2) - 0.35;
    diamond(s, o, [far(-1), far(1)]); return s;
  };
  { const s = ball(0, DIAMOND.little, 11.5); benches(s, 11, 5, 4.5); 
    const g = fenceOf('way/1044043443'), k = g.indexOf(-312.35), cut = (h, pts, more) => out.fences.push({ area: 0, kind: 'chain', h, pts, ...more }); // the long fence by the parkway is the backstop where it crosses the corner
    cut(1.2, g.slice(0, k + 2)); cut(4, g.slice(k, k + 4), { backstop: true }); cut(1.2, g.slice(k + 2));
    for (const id of ['way/1044043444', 'way/1044043445']) mapped(0, id, 'chain', 1.2); lights(s, 0, 54, 18); }
  { const s = ball(1, DIAMOND.softball, 9.5); benches(s, 12, 4.6, 5); mapped(1, 'way/835902882', 'chain', 4.6, { backstop: true }); mapped(1, 'way/835902881', 'chain', 3); mapped(1, 'way/835902883', 'chain', 3); }
  { const s = ball(2, DIAMOND.softball, 8.5); benches(s, 13, 4.3, 11, 'dugout', { d: 2.4 }); backstop(s, 7.4, 6, 8, 7); lights(s, 2, 60, 20);
    // the outfield wall of 1.8 m from line to line, along the edge of the field; a blank board behind it
    const g = field(2).ring, n = g.length / 2, L = (k) => Math.hypot(g[2 * ((k + 1) % n)] - g[2 * k], g[2 * ((k + 1) % n) + 1] - g[2 * k + 1]), wall = []; for (let k = 1; k < n - 1; k++) if (L(k) < 24 || wall.length) wall.push(g[2 * k], g[2 * k + 1]);
    out.fences.push({ area: 2, kind: 'pad', h: 1.83, pts: wall }); s.thing('board', 73, -17, [1, -0.2], { w: 27.5 * FT, tall: 8.5 * FT, y: 3 });
    mapped(2, 'way/1026274034', 'chain', 1.8, { inward: 0.7 }); }
  { const s = ball(8, DIAMOND.baseball, 0); benches(s, 15, 5.5, 6); backstop(s, 8.5, 4.5, 7, 7); }
  { const f = field(9), s = sheet(f, [-522.5, 367.5, 0.595, 0.804]), u = (e, less) => reach(f.ring, -522.5, 367.5, (0.595 - e * 0.804) * R2, (0.804 + e * 0.595) * R2) - less; diamond(s, DIAMOND.little, [u(-1, 0.35), u(1, 3)]); // (a path runs along the end of the first-base line)
     benches(s, 9, 4.5, 4.5); backstop(s, 5, 4, 6, 5); }

  // the soccer fields beyond the river: a fence round them, cut at the map's edge by whoever draws it
  mapped(7, 'way/980718786', 'chain', 1.2, { inward: 0.6 });

  // small stands: the long side near the field is the front
  for (const q of STANDS) {
    if (q.ring.length !== 8 || q.ring[0] > 700 || q.osm === 'way/1026274039') continue; // the ballpark's own, and those on the garage
    const r = rectangle(q.ring), [sx, sz, deep] = STAND_MOVED[q.osm] ?? [0, 0, r.W], f = [0, 1, 2].map(field).sort((a, b) => dist(a.ring, r) - dist(b.ring, r))[0], c = middle(f.ring);
    let nx = -r.uz, nz = r.ux; if ((c[0] - r.x) * nx + (c[1] - r.z) * nz > 0) { nx = -nx; nz = -nz; }
    out.things.push({ area: f.area, t: 'stand', x: r.x + sx, z: r.z + sz, h: Math.atan2(nx, nz), w: r.L, d: deep, osm: q.osm });
  }
  return (made = out);

  /** Four masts round a diamond: behind the infield and beside the outfield, clear of the foul lines. */
  function lights(s, area, far, top) { for (const e of [1, -1]) for (const [u, v] of [[8, 13], [far * 0.75, 12]]) { const [x, z] = s.at((u - v) * R2, e * (u + v) * R2), [tx, tz] = s.at(far * 0.4, 0); mast(area, x, z, tx, tz, top); } pools(s, [[14, 0], [far * 0.62, -16], [far * 0.62, 16]], 42); }
}
const middle = (r) => { let x = 0, z = 0; for (let i = 0; i < r.length; i += 2) { x += r[i]; z += r[i + 1]; } return [(x * 2) / r.length, (z * 2) / r.length]; };
const dist = (ring, p) => { const c = middle(ring); return Math.hypot(c[0] - p.x, c[1] - p.z); };

/** Does a thing stand wholly on the map? Beyond its edge nothing is drawn. */
export const onMap = (t, b) => { const m = (t.w ?? 1) / 2 + 1.5; return !t.model && t.x > b.minX + m && t.x < b.maxX - m && t.z > b.minZ + m && t.z < b.maxZ - m; };
/** Is (x, z) on a playing field or on the hard ground of a court? No tree, bin or bird belongs there. */
export function onField(x, z) {
  const p = sportsPlan(); field_ ??= [...FIELDS.filter((f) => !IN_MODELS.includes(f.area)).map((f) => f.ring), ...p.paint.filter((q) => q.c.startsWith('court') || q.c === 'fieldTurf' || q.c === 'trackRubber').map((q) => q.ring)].map((r) => { const X = r.filter((_, i) => !(i % 2)), Z = r.filter((_, i) => i % 2); return { r, x0: Math.min(...X), x1: Math.max(...X), z0: Math.min(...Z), z1: Math.max(...Z) }; });
  return field_.some((f) => x > f.x0 && x < f.x1 && z > f.z0 && z < f.z1 && within(f.r, x, z));
}
let field_ = null;
export const within = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };

/** The part of a convex piece ([x, z, ...]) inside the box. */
export function clipBox(ring, { minX, maxX, minZ, maxZ }) {
  let p = []; for (let i = 0; i < ring.length; i += 2) p.push([ring[i], ring[i + 1]]);
  for (const [k, lim, s] of [[0, minX, 1], [0, maxX, -1], [1, minZ, 1], [1, maxZ, -1]]) {
    if (p.every((q) => s * (q[k] - lim) >= 0)) continue;
    const q = []; p.forEach((a, i) => { const b = p[(i + 1) % p.length], da = s * (a[k] - lim), db = s * (b[k] - lim); if (da >= 0) q.push(a); if ((da >= 0) !== (db >= 0)) { const t = da / (da - db); q.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } });
    p = q; if (p.length < 3) return null;
  }
  return p.flat();
}
