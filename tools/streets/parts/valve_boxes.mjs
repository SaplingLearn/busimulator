// Small round iron boxes over the valves of the water and gas pipes, in the road and in the walks. All blank.
// Sizes: docs/streets/markings_covers.md section 2. READ: street valve box 0.184 m in a 0.216 m tube, service box
// 0.149 m, kerb box 0.100 m, large gate cover 0.400 x 0.451 m. ESTIMATE: gas boxes 0.13 to 0.18 m, how many, how
// deep, every collar. Where they are is by rule: one between each hydrant and the main (READ A-07a), a loose
// group at each junction, a kerb box for each building (both ESTIMATE).
import { circle, disc, level, border } from '../kit.mjs';

export const id = 'valve_boxes';
export const order = 45;
export const budget = 250;
export const materials = {     // what is left of a mark sprayed on a lid (the study's own faded blue)
  valve_boxes_blue: { color: 0x587084, kind: 'paint', vary: 0.1 },
  valve_boxes_yellow: { color: 0x9c8648, kind: 'paint', vary: 0.1 },
};

const TAU = Math.PI * 2;
// Radius of the lid, wall of the tube in sight, sides, most triangles.
const TYPES = {
  valve: { r: 0.092, wall: 0.016, n: 10, cost: 40 },
  service: { r: 0.0745, wall: 0.013, n: 8, cost: 32 },
  gas: { r: 0.078, wall: 0.012, n: 8, cost: 32 },
  kerb: { r: 0.05, wall: 0.011, n: 8, cost: 32 },
  gate: { r: 0.3, cost: 30 },
};
// Each sheet 3 mm over the one below: collar or lip, tube, the dark of the gap, lid, slot or mark.
const LIP = 0.004, TUBE = 0.007, DARK = 0.010, LID = 0.013, TOP = 0.016;

/** Is a disc of radius r wholly on one of these surfaces? */
function wholly(S, x, z, r, on) {
  for (let i = 0; i < 8; i++) if (!on.includes(S.surface(x + r * Math.cos((i / 8) * TAU), z + r * Math.sin((i / 8) * TAU)))) return false;
  return on.includes(S.surface(x, z));
}

/** Points in a grid of `c` metres, to find the nearest. */
function index(c) {
  const map = new Map(), at = (i, j) => i * 100003 + j;
  return {
    add(p) { const k = at(Math.floor(p.x / c), Math.floor(p.z / c)); if (map.has(k)) map.get(k).push(p); else map.set(k, [p]); },
    nearest(x, z, test) {
      let best = null, d = c;
      const i = Math.floor(x / c), j = Math.floor(z / c);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const p of map.get(at(i + a, j + b)) ?? []) { const q = Math.hypot(p.x - x, p.z - z); if (q < d && (!test || test(p))) { d = q; best = p; } }
      return best && { ...best, d };
    },
  };
}

export function claim(S) {
  const kerbs = index(4), lanes = index(4), arms = index(16), cells = new Map();
  for (const k of S.kerbs) if (k.layer === 0) S.along(k, 0.5, (p) => kerbs.add({ ...p, walk: k.walk }));
  S.inLanes(1, (p) => lanes.add({ x: p.x, z: p.z, h: p.h, half: p.lane.width / 2 }));
  S.inLanes(5, (p) => arms.add({ x: p.x, z: p.z, h: p.h }), 1);

  const take = (x, z, h, type, more, on) => {
    const T = TYPES[type], R = (w) => S.rand(id, x, z, w), k = `${Math.floor(x / 25)},${Math.floor(z / 25)}`, n = cells.get(k) ?? 0;
    if (n + T.cost > budget) return false;
    const square = type !== 'gate' && R('square') < (on === 'sidewalk' ? 0.4 : 0.12);
    const r = type === 'gate' ? 0.37 : T.r + (square ? 0.15 : 0.075);
    if (!wholly(S, x, z, r + 0.05, [on]) || S.near(S.signs, x, z, r + 0.2).length) return false;
    const item = {
      h: h + (type === 'gate' ? 0.06 : 0.16) * (R('turn') - 0.5), type, square, low: R('low') < 0.4, rim: R('rim') < 0.3 ? 'rust' : 'cast_iron', bed: R('bed') < 0.5 ? 'grout' : 'asphalt_dark', long: 0.03 * Math.floor(R('long') * 3), lip: Math.floor(R('lip') * 4),
      spin: Math.floor(R('spin') * 12), iron: R('iron') < 0.1 ? 'rust' : R('iron') < 0.6 ? 'cast_iron' : 'cast_iron_worn', mark: false, ...more,
    };
    if (S.claimAt(x, z, r + 0.12)?.id === 'tree_pits' || !S.claim(id, x, z, r, item, { on })) return false;
    cells.set(k, n + T.cost); return true;
  };
  /** In the road: off the parked cars, and not on a line between two lanes. */
  const road = (x, z, h, type, more) => {
    if (S.parked(x, z, 0.15)) return false;
    const l = lanes.nearest(x, z);
    if (l && Math.abs(l.d - l.half) < 0.22) return false;
    return take(x, z, h, type, more, 'carriageway');
  };

  // 1. Between each hydrant and the main: straight out, 1.5 to 3 m into the road; past the parked cars where there are some
  for (const f of S.furniture) {
    if (f.t !== 'hydrant') continue;
    const k = kerbs.nearest(f.x, f.z); if (!k) continue;
    const s = f.x * 7.3 + f.z, first = 1.5 + 1.3 * S.rand(id, s, 'out'), aside = 0.16 * (S.rand(id, s, 'aside') - 0.5);
    for (let i = 0; i < 16; i++) {
      const out = i < 8 ? 1.5 + ((first - 1.5 + i * 0.19) % 1.5) : 3 + (i - 7) * 0.15;
      if (road(k.x - k.nx * out + k.nz * aside, k.z - k.nz * out - k.nx * aside, k.h, 'valve', { mark: S.rand(id, s, 'mark') < 0.2 && 'blue' })) break;
    }
  }

  // 2. At each junction, where the pipes meet: one valve on each arm, 0.8 to 2.4 m from the tee
  const done = [];
  for (const n of S.net.intersections) {
    if (n.kind !== 'junction' || done.some((d) => Math.hypot(d.x - n.x, d.z - n.z) < 24)) continue;
    const R = (...w) => S.rand(id, n.x, n.z, ...w), near = arms.nearest(n.x, n.z); if (!near) continue;
    const want = 2 + Math.floor(R('n') * 3), big = R('gate') < 0.14;
    let best = [];
    // the tee lies where there is room: try near the middle first
    for (let t = 0; t < 14 && best.length < want; t++) {
      const a = R('tee', t) * TAU, q = 1.2 + t * 0.6, tx = n.x + Math.cos(a) * q, tz = n.z + Math.sin(a) * q, spots = [];
      for (let i = 0, arm = Math.floor(R('arm') * 4); i < 4 && spots.length < want; i++) for (let m = 0; m < 3; m++) {
        const b = near.h + (arm + i) * Math.PI / 2 + 0.3 * (R('b', t, i, m) - 0.5), d = 0.8 + 1.6 * R('d', t, i, m), x = tx + Math.sin(b) * d, z = tz + Math.cos(b) * d, l = lanes.nearest(x, z);
        if (S.parked(x, z, 0.4) || !wholly(S, x, z, 0.5, ['carriageway']) || !S.free(x, z, 0.38) || (l && Math.abs(l.d - l.half) < 0.22)) continue;
        spots.push([x, z]); break;
      }
      if (spots.length > best.length) best = spots;
    }
    if (best.length < 2) continue;
    done.push(n);
    best.forEach(([x, z], i) => road(x, z, near.h, i === 0 && big ? 'gate' : i === 2 && R('gas') < 0.5 ? 'gas' : 'valve', { mark: R('mark', i) < 0.14 && (i === 2 ? 'yellow' : 'blue') }));
  }

  // 3. For each building: a kerb box in the walk in front of its longest street wall, a gas box or a box in the road for some
  const fronts = new Map();
  for (const w of S.walls) {
    if (w.length < 4) continue;
    const mx = (w.ax + w.bx) / 2, mz = (w.az + w.bz) / 2; let k = null;
    for (let d = 0.5; d < 16; d += 0.4) { const s = S.surface(mx + w.nx * d, mz + w.nz * d); if (s === 'building') break; if (s === 'carriageway' || s === 'crossing') { k = kerbs.nearest(mx + w.nx * d, mz + w.nz * d, (p) => p.walk > 1 && p.nx * w.nx + p.nz * w.nz < -0.7); break; } }
    if (k && !(fronts.get(w.osm)?.length > w.length)) fronts.set(w.osm, { ...w, k });
  }
  for (const w of fronts.values()) {
    const R = (...a) => S.rand(id, w.ax, w.bz, ...a);
    // the pipe seldom enters in the very middle of the front
    const put = (what, back0, back1, fn) => {
      for (let i = 0; i < 8; i++) {
        const along = (R(what, 'along', i) - 0.5) * Math.min(w.length * 0.6, 14), k = kerbs.nearest(w.k.x + w.k.nz * along, w.k.z - w.k.nx * along, (p) => !p.gap && p.walk > 1);
        if (!k) continue;
        const b = back0 + (back1 - back0) * R(what, 'back', i);
        if (fn(k.x + k.nx * b, k.z + k.nz * b, k.h)) return { x: k.x, z: k.z, k };
      }
      return null;
    };
    const dry = (x, z) => !S.crossings.some((c) => Math.abs(c.x - x) < 2.5 && Math.abs(c.z - z) < 2.5);    // the ramps are others' ground
    put('kerb', 0.32, 0.75, (x, z, h) => dry(x, z) && take(x, z, h, 'kerb', { mark: R('kerbmark') < 0.22 && 'blue' }, 'sidewalk'));
    if (R('gas?') < 0.45) put('gas', 0.4, 1.3, (x, z, h) => dry(x, z) && take(x, z, h, 'gas', { size: 0.83 + 0.16 * Math.floor(R('gassize') * 3), mark: R('gasmark') < 0.3 && 'yellow' }, 'sidewalk'));
    else if (R('gas?') < 0.7) put('service', -3.2, -1.2, (x, z, h) => road(x, z, h, 'service', {}));
  }
}

export function build(S, out) {
  for (const c of S.claimed(id)) out.at(c.x, c.z, c.h, (o) => (c.type === 'gate' ? gate(o) : box(o, c)));
}

/** A not quite round sheet; k picks its shape. */
const blob = (o, mat, r, n, y, k, rough = 0.065) => o.poly(mat, circle(1, n).map(([x, z], i) => { const q = r * (1 + rough * Math.sin(i * TAU / n * 2 + k * 1.7) + rough * 0.6 * Math.sin(i * TAU / n * 3 + k * 2.9)); return [x * q, y, z * q]; }));

function box(o, c) {
  const T = TYPES[c.type], k = c.size ?? 1, r = T.r * k, n = T.n, walk = c.type === 'kerb' || c.size;
  // what it is set in: a square of concrete, or the darker lip round it (30 to 80 mm: READ), mortar in a walk
  if (c.square) { const w = 2 * (r + T.wall + (walk ? 0.05 : 0.075)); level(o, walk ? 'concrete' : c.bed, 0, 0, w + c.long, w, LIP); }
  else blob(o, walk ? 'grout' : 'asphalt_dark', r + T.wall + (walk ? 0.022 : 0.045), n, LIP, c.lip);
  o.put([0, 0, 0], [0, (c.spin / 12) * TAU, 0], () => {
    // a low lid shows more of the dark, and more on one side: it lies a little askew in its tube
    const lid = r - (c.low ? 0.009 : 0.004), off = c.low ? 0.004 : 0;
    disc(o, c.iron === 'rust' ? 'rust' : c.rim, r + T.wall, { n, y: TUBE });
    disc(o, 'gap_dark', r + 0.002, { n, y: DARK });
    disc(o, c.mark ? `valve_boxes_${c.mark}` : c.iron, lid, { n, y: LID, at: [off, 0, off * 0.5] });
    if (c.mark) o.put([off + lid * 0.12, 0, -lid * 0.1], null, () => blob(o, 'cast_iron_worn', lid * 0.72, 8, TOP, c.lip, 0.09));    // the paint is worn off where feet and wheels touch
    else if (c.type === 'kerb') level(o, 'gap_dark', off, 0, 0.03, 0.009, TOP);
    else if (c.type === 'valve' || c.type === 'gas') level(o, 'gap_dark', off + lid * 0.72, 0, 0.012, 0.03, TOP);
  });
}

/** The cover of a large gate: diamonds, a smooth raised cross, two half-round pick holes. */
function gate(o) {
  const w = 0.4, d = 0.451, f = 0.02;
  o.poly('asphalt_dark', [[-0.265, 0.283], [0.258, 0.29], [0.27, -0.281], [-0.256, -0.292]].map(([x, z]) => [x, LIP, z]));
  border(o, 'cast_iron', w + 0.012, d + 0.012, f, TUBE, 0);
  level(o, 'gap_dark', 0, 0, w + 0.012, d + 0.012, LIP + 0.003);
  level(o, 'cast_iron_lid', 0, 0, w, d, DARK);
  level(o, 'cast_iron_worn', 0, 0, 0.075, d - 0.1, LID);
  for (const s of [-1, 1]) {
    level(o, 'cast_iron_worn', s * 0.1062, 0, 0.1375, 0.075, LID);
    o.poly('gap_dark', [0, 1, 2, 3].map((i) => { const a = (i / 3) * Math.PI; return [0.022 * Math.cos(a), LID, s * (d / 2) - s * 0.022 * Math.sin(a)]; })[s > 0 ? 'slice' : 'reverse']());
  }
}
