// What surveyors and the utilities leave on the ground: a pin in the kerb or the walk with a faded ring of paint,
// sprayed dashes and arrows that follow a pipe or cable from the road over the kerb to a building, and small coloured
// tags in round asphalt plugs. A few places at a time, never everywhere. No letters, no digits.
// Study: docs/streets/markings_covers.md section 2. Line 40 to 60 mm wide, orange and blue: LOOK. The other colours: general
// knowledge. Tag 40 to 60 mm, pin 40 mm, how many of each, dash 0.24 to 0.42 m, plug 0.3 m: ESTIMATE.
import { LAY, circle, disc } from '../kit.mjs';

export const id = 'survey_marks';
export const order = 70;
export const budget = 800;

const COLORS = { orange: 0xcf9f4a, blue: 0x6f93b0, yellow: 0xcdb95a, red: 0xba7a6c, green: 0x7a9f7c, pink: 0xcb8f9f };
const ROAD = 0x838489, WALK = 0xcac5ba;           // what the thin edge of the spray lets through (the model's ground)
const mix = (a, b, t) => [16, 8, 0].reduce((v, s) => v | (Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t) << s), 0);
export const materials = {};
for (const [name, c] of Object.entries(COLORS)) {
  materials[`survey_marks_${name}`] = { color: c, kind: 'concrete', vary: 0.07 };         // grain of the ground shows through
  for (const [on, ground] of [['road', ROAD], ['walk', WALK]]) { // two steps of thinning out: the edge of the stroke, the mist round it
    materials[`survey_marks_${name}_${on}`] = { color: mix(c, ground, 0.45), kind: 'concrete', vary: 0.05 };
    materials[`survey_marks_${name}_${on}_mist`] = { color: mix(c, ground, 0.8), kind: 'concrete', vary: 0.04 };
  }
}

const TAU = Math.PI * 2, CELL = 25, CLUSTERS = 16, AVENUE = 8;
const COST = { dash: 46, arrow: 74, tag: 20, pin: 34 };
const PAVED = ['sidewalk', 'plaza', 'path', 'base', 'cycletrack'];
const LENGTHS = [0.24, 0.32, 0.42];
const pick = (list, r) => list[Math.min(list.length - 1, Math.floor(r * list.length))];

export function claim(S) {
  const cells = new Map();
  /** One small thing: on the road or on the walk, never over the kerb between them. */
  const take = (x, z, h, r, what, more = {}) => {
    const k = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`, n = cells.get(k) ?? 0, on = S.surface(x, z), road = on === 'carriageway';
    if (n + COST[what] > budget - 10 || !(road || PAVED.includes(on))) return false;       // 10: what may reach over from the next cell
    const c = Math.sin(h), s = Math.cos(h);
    for (const t of [-r, r]) { const q = S.surface(x + c * t, z + s * t); if (road ? q !== 'carriageway' : !PAVED.includes(q)) return false; }
    if (!S.claim(id, x, z, r, { h, what, road, ...more })) return false;
    cells.set(k, n + COST[what]); return true;
  };

  const wide = new Set(), avenue = []; S.inLanes(4, (p) => { if (p.lane.main && p.lane.cls === 'primary') avenue.push({ x: p.x, z: p.z }); });
  for (const p of avenue) for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) if (i * i + j * j <= 36) wide.add(`${Math.floor(p.x / 40) + i},${Math.floor(p.z / 40) + j}`);
  const nearAvenue = (x, z) => wide.has(`${Math.floor(x / 40)},${Math.floor(z / 40)}`);   // within about 260 m of its lanes
  const iron = [...S.claimed('valve_boxes'), ...S.claimed('manholes'), ...S.claimed('hand_holes')];

  // ---- where: a kerb with a walk and a building behind it, best where there is iron on both sides of the kerb
  const spots = [];
  for (const kerb of S.kerbs) {
    if (kerb.layer !== 0 || kerb.walk < 2 || kerb.length < 14) continue;
    S.along(kerb, 3, (p) => {
      if (p.gap || p.s < 4 || p.s > kerb.length - 4 || !nearAvenue(p.x, p.z) || S.near(S.crossings, p.x, p.z, 5).length) return;
      let deep = 0;
      for (let d = 0.4; d < 9; d += 0.3) { const q = S.surface(p.x + p.nx * d, p.z + p.nz * d); if (q === 'building') { deep = d; break; } if (!PAVED.includes(q)) break; }
      if (deep < 1.6) return;
      const near = S.near(iron, p.x, p.z, 6).map((c) => ({ c, u: (c.x - p.x) * p.nz - (c.z - p.z) * p.nx, v: (c.x - p.x) * p.nx + (c.z - p.z) * p.nz })).filter((e) => Math.abs(e.u) < 2.2);
      const box = near.find((e) => e.v > 0.2 && e.v < deep), main = near.find((e) => e.v < -0.9 && e.v > -4.5);
      const main_ = S.near(avenue, p.x, p.z, 9).length > 0;
      spots.push({ ...p, deep, box, main, avenue: main_, key: S.rand(id, p.x, p.z, 'key') + (box ? 1 : 0) + (main ? 0.7 : 0) });
    });
  }
  spots.sort((a, b) => b.key - a.key || a.x - b.x || a.z - b.z);

  const done = [], count = { true: 0, false: 0 }, MOST = { blue: 6, yellow: 3, orange: 8, free: 8 }, used = {};
  const colorOf = (p) => (p.box?.c.id === 'hand_holes' ? 'orange' : p.box?.c.id === 'valve_boxes' ? (p.box.c.type === 'gas' ? 'yellow' : 'blue') : null);
  for (const p of spots) {
    if (done.length >= CLUSTERS) break;
    if (count[p.avenue] >= (p.avenue ? AVENUE : CLUSTERS - AVENUE) || S.near(done.slice(), p.x, p.z, 85).length) continue;
    const c = colorOf(p) ?? 'free'; if ((used[c] ?? 0) >= MOST[c]) continue;
    if (cluster(p, done.length)) { done.push({ x: p.x, z: p.z }); count[p.avenue]++; used[c] = (used[c] ?? 0) + 1; }
  }

  /** One place where they looked for pipes: a line from the road to the house, and beside it one or two more. */
  function cluster(p, n) {
    const R = (...w) => S.rand(id, p.x, p.z, ...w), world = (u, v) => [p.x + p.nz * u + p.nx * v, p.z - p.nx * u + p.nz * v];
    let made = 0;
    /** Dashes along a line of [u, v] points, u along the kerb, v into the walk. ends: arrows at the first and last. */
    const line = (pts, color, why, { first = false, last = false, most = 12 } = {}) => {
      const seg = [], own = []; let L = 0;
      for (let i = 0; i + 1 < pts.length; i++) { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); seg.push([L, l, pts[i], pts[i + 1]]); L += l; }
      const at = (s) => { const g = seg.find((q) => s <= q[0] + q[1]) ?? seg.at(-1), t = (s - g[0]) / g[1]; return [g[2][0] + (g[3][0] - g[2][0]) * t, g[2][1] + (g[3][1] - g[2][1]) * t, Math.atan2(g[3][0] - g[2][0], g[3][1] - g[2][1])]; };
      const put = (s, len, what, flip = 0) => {
        const [u, v, a] = at(s), c = Math.abs(Math.cos(a)) * len / 2;
        if (Math.abs(v) < c + 0.035) return false;                                         // a gap at the kerb line itself
        const t = a + 0.12 * (R(why, s, 'turn') - 0.5) + flip, [dx, dz] = [Math.sin(t), Math.cos(t)];
        const [x, z] = world(u + 0.03 * (R(why, s, 'aside') - 0.5), v);
        return take(x, z, Math.atan2(p.nz * dx + p.nx * dz, -p.nx * dx + p.nz * dz), len / 2 + 0.045, what, { color, len, shape: Math.floor(R(why, s, 'shape') * 6) });
      };
      let s = 0.02, end = L - 0.02, k = 0;
      // arrows first: they point at what was found
      if (last) for (let q = 0; q < 4; q++) if (put(end - 0.19 - q * 0.06, 0.34, 'arrow')) { end -= 0.44 + q * 0.06; own.push(1); break; }
      if (first) for (let q = 0; q < 4; q++) if (put(s + 0.19 + q * 0.06, 0.34, 'arrow', Math.PI)) { s += 0.44 + q * 0.06; own.push(1); break; }
      while (s < end - 0.2 && k < most) {
        const len = pick(LENGTHS, R(why, k, 'len')), [, v, a] = at(s + len / 2), c = Math.abs(Math.cos(a)) * len / 2;
        if (s + len > end) break;
        if (Math.abs(v) < c + 0.04) { s += 0.05; continue; }                               // step on to the other side of the kerb
        if (R(why, k, 'skip') > 0.08 && put(s + len / 2, len, 'dash')) own.push(1);
        s += len + 0.14 + 0.22 * R(why, k, 'gap'); k++;
      }
      made += own.length; return own.length;
    };

    const kind = colorOf(p) ?? pick(['orange', 'orange', 'green', 'orange', 'red', 'orange', 'pink', 'orange'], ((n * 3) % 8) / 8);
    const u0 = p.box ? p.box.u : 0, wall = p.deep - 0.35, start = p.main ? [p.main.u, p.main.v + (p.main.c.r + 0.03)] : [u0 + 0.5 * (R('lean') - 0.5), -1.3 - 1.2 * R('out')];
    if (p.box) {
      const r = p.box.c.r + 0.03;
      line([start, [u0, Math.min(-0.3, start[1] * 0.4)], [u0, p.box.v - r]], kind, 'a', { first: !!p.main, last: true, most: 7 });
      if (wall > p.box.v + r + 0.5) line([[u0, p.box.v + r], [u0 + 0.25 * (R('bend') - 0.5), wall]], kind, 'b', { most: 4 });
    } else line([start, [u0, Math.min(-0.3, start[1] * 0.4)], [u0, wall]], kind, 'a', { first: !!p.main, last: true, most: 10 });
    if (made < 4) return made > 0;
    // a second service: beside the first, or along the kerb in the walk
    const other = pick(Object.keys(COLORS).filter((c) => c !== kind), R('other') ** 1.6), side = R('side') < 0.5 ? -1 : 1, off = side * (0.45 + 0.7 * R('off'));
    if (R('second') < 0.4) line([[u0 + off, -0.7 - R('o2')], [u0 + off * 1.1, wall * 0.8]], other, 'c', { last: R('l2') < 0.5, most: 5 });
    else if (R('second') < 0.8) { const v = Math.min(wall - 0.2, 0.5 + 0.8 * R('v')); line([[u0 + side * 0.3, v], [u0 + side * 3.4, v + 0.1]], other, 'd', { last: true, most: 4 }); }
    // a hole they drilled to look, filled again, with its tag
    if (R('tag') < 0.6) for (let i = 0; i < 5; i++) { const [x, z] = world(u0 - side * (0.4 + 1.2 * R('tu', i)), -0.6 - 1.6 * R('tv', i)); if (S.surface(x, z) === 'carriageway' && !S.parked(x, z) && take(x, z, p.h, 0.19, 'tag', { color: pick(['green', 'green', 'blue', 'orange', 'yellow'], R('tc')), shape: i })) break; }
    return true;
  }

  // ---- more plugs with a tag, each in the lane beside a manhole that was dug up (it has a new collar)
  let tags = 0;
  for (const m of [...S.claimed('manholes')].filter((c) => c.collar >= 0).sort((a, b) => S.rand(id, a.x, a.z) - S.rand(id, b.x, b.z))) {
    if (tags >= 24) break;
    const a = m.h + (S.rand(id, m.x, m.z, 'way') < 0.5 ? 1 : -1) * Math.PI / 2, d = m.r + 0.3 + 0.5 * S.rand(id, m.x, m.z, 'd');
    if (!nearAvenue(m.x, m.z) || S.near(S.crossings, m.x, m.z, 5).length) continue;
    if (take(m.x + Math.sin(a) * d, m.z + Math.cos(a) * d, m.h, 0.19, 'tag', { color: pick(['green', 'green', 'green', 'blue', 'yellow'], S.rand(id, m.x, m.z, 'c')), shape: tags })) tags++;
  }

  // ---- survey pins: at one junction in four, on the kerb stone or in the walk behind it
  const pins = [];
  for (const j of S.net.intersections) {
    const R = (...w) => S.rand(id, j.x, j.z, ...w);
    if (j.kind !== 'junction' || R('pin') > 0.28 || !nearAvenue(j.x, j.z) || S.near(pins.slice(), j.x, j.z, 40).length) continue;
    const [x, z] = [j.x, j.z]; let best = null;
    for (const k of kerbPoints(S)(x, z, 18)) { const q = R(k.x, k.z); if (!best || q < best.q) best = { ...k, q }; }
    if (!best) continue;
    const drill = R('drill') < 0.5, v = drill ? 0.09 : 0.24 + 0.5 * R('v');
    if (take(best.x + best.nx * v, best.z + best.nz * v, best.h + 0.3 * (R('turn') - 0.5), 0.085, 'pin', { drill, color: R('c') < 0.55 ? 'pink' : 'orange', shape: Math.floor(R('s') * 6) })) pins.push({ x, z });
  }
}

/** Points of the kerbs near a place, clear of the ways across (made once). */
let points = null;
function kerbPoints(S) {
  if (points?.S !== S) {
    points = { S, list: [] };
    for (const k of S.kerbs) if (k.layer === 0 && k.walk >= 2) S.along(k, 1.7, (p) => { if (!p.gap && S.surface(p.x + p.nx * 0.5, p.z + p.nz * 0.5) === 'sidewalk' && !S.near(S.crossings, p.x, p.z, 3.5).length) points.list.push(p); });
  }
  return (x, z, r) => S.near(points.list, x, z, r);
}

// the mist of the spray 4 mm, the thin edge of the stroke 7, its full middle 10, what is worn off it 13
export function build(S, out) {
  for (const c of S.claimed(id)) { const m = `survey_marks_${c.color}`, thin = `${m}_${c.road ? 'road' : 'walk'}`; out.at(c.x, c.z, c.h, (o) => ({ dash, arrow, tag, pin })[c.what](o, c, m, thin, `${thin}_mist`)); }
}

/** A number in -1 .. 1 that is always the same for the same shape and corner. */
const wob = (k, i) => { const v = Math.sin(k * 12.9898 + i * 78.233) * 43758.5453; return 2 * (v - Math.floor(v)) - 1; };
// a stroke's half width along its way: [share of the length, plus so many half widths, half width]. Round where the can
// started, fat just behind, running thin
const RUNGS = [[0, -1, 0.34], [0, -0.72, 0.74], [0, -0.1, 1], [0.32, 0, 1.03], [0.66, 0, 0.93], [1, -0.4, 0.86], [1, 0.35, 0.62], [1, 0.8, 0.26]];
/** One sprayed layer along z from z0 to z1, w half its width: a strip whose two edges waver on their own [14]. */
function stroke(o, mat, z0, z1, w, k, y, rough = 0.1, bow = 0) {
  const R = RUNGS.map(([t, e, h], i) => { const m = bow * Math.sin(t * Math.PI) + 0.12 * w * wob(k, i + 40); return [m - w * h * (1 + rough * wob(k, i)), m + w * h * (1 + rough * wob(k, i + 20)), z0 + (z1 - z0) * t + e * w]; });
  for (let i = 0; i + 1 < R.length; i++) { const [a, b, z] = R[i], [c, d, q] = R[i + 1]; o.quad(mat, [c, y, q], [d, y, q], [b, y, z], [a, y, z]); }
}
const width = (k) => 0.021 + 0.0025 * (k % 3);     // half of 42 to 52 mm
/** Drops beside the stroke, 4 to 9 mm. */
function drops(o, mat, l, w, k, n) {
  for (let i = 0; i < n; i++) { const x = (wob(k, i + 60) > 0 ? 1 : -1) * w * (2.7 + 0.8 * Math.abs(wob(k, i + 70))), z = l * (0.8 * wob(k, i + 80) + 0.2 * i), q = 0.003 + 0.002 * Math.abs(wob(k, i + 90)); o.quad(mat, [x - q, LAY.sheet, z], [x, LAY.sheet, z + q * 1.2], [x + q, LAY.sheet, z], [x, LAY.sheet, z - q]); }
}

function dash(o, c, mat, thin, mist) {
  const l = c.len / 2, w = width(c.shape), k = c.shape, bow = 0.006 * wob(k, 9);
  stroke(o, mist, -l, l, w * 1.75, k + 11, LAY.sheet, 0.16, bow);
  stroke(o, thin, -l, l, w * 1.16, k, LAY.ring, 0.1, bow);
  stroke(o, mat, -l + 0.008, l * (0.7 + 0.2 * wob(k, 4)), w * 0.74, k + 7, LAY.lid, 0.16, bow);
  drops(o, thin, l, w, k, 1 + (k % 2));
}

/** Points along +z. */
function arrow(o, c, mat, thin, mist) {
  const l = c.len / 2, w = width(c.shape), k = c.shape, tip = l - w, arm = 0.115;
  stroke(o, mist, -l, tip - 0.03, w * 1.7, k + 11, LAY.sheet, 0.14);
  stroke(o, thin, -l, tip, w * 1.12, k, LAY.ring);
  stroke(o, mat, -l + 0.008, tip - 0.02, w * 0.72, k + 7, LAY.lid, 0.14);
  // two short strokes from the point backwards, over the shaft's end
  for (const s of [-1, 1]) o.put([0, 0, tip], [0, Math.PI + s * (0.7 + 0.08 * wob(k, s + 3)), 0], () => {
    const up = s > 0 ? 0.002 : 0;
    stroke(o, thin, 0, arm * (1 + 0.12 * wob(k, s + 5)), w * 1.05, k + 3 + s, 0.012 + up); stroke(o, mat, 0.004, arm * 0.8, w * 0.68, k + 5 + s, 0.016 + up, 0.14);
  });
}

/** A round plug of new asphalt with a small coloured disc in it. */
function tag(o, c, mat) { // (a cap of plastic, sunk a little)
  o.poly('asphalt_dark', circle(1, 12).map(([x, z], i) => { const r = 0.15 * (1 + 0.035 * wob(c.shape, i)); return [x * r, LAY.sheet, z * r]; }));
  disc(o, mat, 0.022 + 0.003 * (c.shape % 3), { n: 8, y: LAY.ring, at: [0.03 * wob(c.shape, 9), 0, 0.03 * wob(c.shape, 10)] });
}

function pin(o, c, mat, pale, mist) {
  // what is left of the ring of paint: some pieces gone, some thin
  const n = 11, gone = c.shape;
  for (let i = 0; i < n; i++) {
    if (i === gone || i === (gone + 4) % n) continue;
    const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, y = LAY.sheet;
    const r0 = (q) => 0.042 + 0.004 * wob(q % n, gone), r1 = (q) => 0.068 + 0.008 * wob(q % n, gone + 1);
    const p = (r, q) => [r * Math.cos(q), y, -r * Math.sin(q)];
    o.quad([mat, pale, mist, pale][(i * 3 + gone) % 4], p(r0(i), a), p(r1(i), a), p(r1(i + 1), b), p(r0(i + 1), b));
  }
  if (c.drill) {                                   // a hole with a cross cut through it
    const y = LAY.sheet, w = 0.0015, l = 0.034;
    o.quad('gap_dark', [-l, y, w], [l, y, w], [l, y, -w], [-l, y, -w]);
    for (const s of [-1, 1]) o.quad('gap_dark', [-w, y, s > 0 ? l : -w], [w, y, s > 0 ? l : -w], [w, y, s > 0 ? w : -l], [-w, y, s > 0 ? w : -l]);
    disc(o, 'gap_dark', 0.007, { n: 6, y: LAY.ring });
  } else {
    disc(o, 'galvanised', 0.02, { n: 8, y: LAY.ring });
    disc(o, 'cast_iron', 0.006, { n: 6, y: LAY.lid });
  }
}
