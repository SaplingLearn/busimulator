// Round manhole covers in the driving lanes, and a few weave covers in the walks. All blank.
// Sizes: docs/streets/markings_covers.md section 2 (READ: covers 0.651, 0.756, signal 0.699, walk 0.648 round and
// 0.699 square; frame ring 25 mm in sight, gap 5 to 8 mm). Where they are is by rule: no public record exists.
import { LAY, circle, disc, level, ring, slab, border } from '../kit.mjs';

export const id = 'manholes';
export const order = 30;
export const budget = 400;
export const materials = { manholes_bar: { color: 0x565451, kind: 'iron', vary: 0.08 } }; // (as pale as other worn iron the bars looked like scraps of a crosswalk)

const TAU = Math.PI * 2, RIM = 0.025, GAP = 0.007;
// radius of the opening. ribbed: the avenue's south legs (LOOK, central.md)
const R = { bars: 0.3325, plain: 0.3325, big: 0.385, ribbed: 0.385, signal: 0.3565, walk: 0.331, square: 0.3565 };
// half length (along the street) and half width of the sawn collars (ESTIMATE 1.2 to 1.5 m, longer than wide)
const COLLARS = [[0.75, 0.6], [0.85, 0.66], [0.68, 0.56]];
// mean metres between covers along a STREET, all its lanes and both its carriageways together
const EVERY = { main: 21, side: 30, trunk: 45 };       // avenue READ (50 in 1,042 m), the rest ESTIMATE
const COST = 133;                                       // triangles of the dearest version, for the cell's budget

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Is a disc of radius r wholly on one of these surfaces? Finer than S.free, which looks at four points. */
function wholly(S, x, z, r, on) {
  for (const k of [r, r * 0.5]) for (let i = 0; i < 12; i++) if (!on.includes(S.surface(x + k * Math.cos((i / 12) * TAU), z + k * Math.sin((i / 12) * TAU)))) return false;
  return on.includes(S.surface(x, z));
}

export function claim(S) {
  const cells = new Map(), room = (x, z) => { const k = `${Math.floor(x / 25)},${Math.floor(z / 25)}`; return [k, cells.get(k) ?? 0]; };
  const take = (x, z, r, item, on) => {
    const [k, n] = room(x, z);
    if ((n + 1) * COST > budget || !S.claim(id, x, z, r, item, { on })) return false;
    cells.set(k, n + 1); return true;
  };

  // two service lines a street: the lane next to the middle for those who drive one way, the outer one for the
  // others. A dual carriageway so gets one line on each side, a two-way street one in each half.
  const last = new Map(), spots = [];
  for (const l of S.net.lanes) if (l.kind === 'lane') { const k = `${l.road},${l.dir}`; last.set(k, Math.max(last.get(k) ?? 0, l.index)); }
  S.inLanes(1.5, (p) => {
    const l = p.lane, one = p.tx + 0.37 * p.tz > 0;
    if (l.index !== (one ? 0 : last.get(`${l.road},${l.dir}`))) return;
    if (l.stop && p.s > l.length - 3.5) return;                                   // off the stop line
    const kind = l.cls.startsWith('trunk') ? 'trunk' : /^(primary|secondary|tertiary)/.test(l.cls) ? 'main' : 'side';
    spots.push({ ...p, kind, key: S.rand(id, p.x, p.z, 'first') });
  }, 1);
  spots.sort((a, b) => a.key - b.key || a.x - b.x || a.z - b.z);

  const put = (p, type, collar) => {
    const l = p.lane, c = collar >= 0 ? COLLARS[collar] : null, r0 = R[type];
    // 0.3 to 1.0 m off the lane's middle, the same all along a block but for a hand's breadth; inside the lane's lines
    const most = l.width / 2 - 0.2 - (c ? c[1] : r0 + 0.1), side = S.rand(id, 'side', l.id) < 0.5 ? -1 : 1;
    const off = side * clamp(0.3 + 0.7 * S.rand(id, 'off', l.id) ** 1.4 + 0.16 * (S.rand(id, p.x, p.z, 'off') - 0.5), 0.3, Math.max(0.3, Math.min(1, most)));
    const x = p.x + p.nx * off, z = p.z + p.nz * off, reach = c ? Math.hypot(...c) : r0 + 0.1;
    if (!wholly(S, x, z, reach + 0.35, ['carriageway']) || S.parked(x, z, reach)) return null;
    const item = { h: p.h, type, collar, spin: Math.floor(S.rand(id, x, z, 'spin') * 8), lip: Math.floor(S.rand(id, x, z, 'lip') * 4), pale: S.rand(id, x, z, 'pale') < 0.55, rusty: S.rand(id, x, z, 'rust') < (p.kind === 'main' ? 0.1 : 0.3) };
    return take(x, z, reach, item, 'carriageway') ? { x, z } : null;
  };

  // signal manholes: one at each signalled corner group, 3 to 16 m before or behind its crossings (ESTIMATE)
  const signal = [];
  for (const q of S.signals.poles) {
    if (signal.some((m) => Math.hypot(m.x - q.x, m.z - q.z) < 28)) continue;
    for (const p of spots) {
      if (p.kind === 'trunk' || Math.hypot(p.x - q.x, p.z - q.z) > 16) continue;
      const m = put(p, 'signal', S.rand(id, p.x, p.z, 'sc') < 0.3 ? 2 : -1);
      if (m) { signal.push(m); break; }
    }
  }
  // the pipes' own: random order, each keeps its distance ALONG the street from those on either line
  const grid = new Map(), cell = (v) => Math.floor(v / 40);
  for (const p of spots) {
    const far = EVERY[p.kind] * 0.72, wide = p.kind === 'side' ? 9 : 26;          // 0.72: random filling then comes to the mean above
    if (signal.some((m) => Math.hypot(m.x - p.x, m.z - p.z) < 5)) continue;
    let near = false;
    for (let i = cell(p.x) - 1; i <= cell(p.x) + 1 && !near; i++) for (let j = cell(p.z) - 1; j <= cell(p.z) + 1 && !near; j++) for (const q of grid.get(`${i},${j}`) ?? []) {
      if (Math.abs(p.tx * q.tx + p.tz * q.tz) < 0.8) continue;
      const dx = q.x - p.x, dz = q.z - p.z;
      if (Math.abs(dx * p.tx + dz * p.tz) < far && Math.abs(dx * p.nx + dz * p.nz) < wide) { near = true; break; }
    }
    if (near) continue;
    const t = S.rand(id, p.x, p.z, 'type'), c = S.rand(id, p.x, p.z, 'collar');
    const type = t < 0.42 ? 'bars' : t < 0.68 ? 'plain' : t < 0.84 ? 'ribbed' : 'big';
    if (put(p, type, c < 0.4 ? Math.floor((c / 0.4) * 3) : -1)) { const k = `${cell(p.x)},${cell(p.z)}`; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(p); }
  }

  // walks: few (ESTIMATE), nearer the building than the kerb, clear of the ways across
  for (const kerb of S.kerbs) {
    if (kerb.layer !== 0 || kerb.walk < 2 || kerb.length < 25) continue;
    const every = kerb.main ? 95 : 150;
    S.along(kerb, every, (p) => {
      if (p.gap || S.rand(id, p.x, p.z, 'walk') < 0.3) return;
      const square = S.rand(id, p.x, p.z, 'square') < 0.4, back = 1.15 + 0.45 * S.rand(id, p.x, p.z, 'back');
      const x = p.x + p.nx * back, z = p.z + p.nz * back, reach = square ? 0.56 : 0.42;
      if (S.crossings.some((c) => Math.hypot(c.x - x, c.z - z) < 3.5) || !wholly(S, x, z, reach + 0.05, ['sidewalk'])) return;
      take(x, z, reach, { h: p.h, type: square ? 'square' : 'walk', collar: -1, spin: Math.floor(S.rand(id, x, z, 'spin') * 8), lip: 0 }, 'sidewalk');
    }, every * (0.2 + 0.6 * S.rand(id, kerb.pts[0], kerb.pts[1], 'from')));
  }
}

// Heights, each 3 mm over the one below: collar or lip 4, the dark of the gap 7, ring and lid 10, bars 13, holes 16 mm.
const DARK = LAY.ring, TOP = LAY.lid, BAR = LAY.relief, HOLE = 0.016;

export function build(S, out) {
  for (const c of S.claimed(id)) out.at(c.x, c.z, c.h, (o) => {
    const r = R[c.type];
    if (c.type === 'square') return square(o, r);
    if (c.collar >= 0) { const [a, b] = COLLARS[c.collar]; slab(o, c.pale ? 'grout' : 'asphalt_dark', 2 * a, 2 * b, { y: LAY.sheet, edge: 0 }); border(o, c.pale ? 'asphalt_dark' : 'rubber', 2 * a, 2 * b, 0.016, LAY.sheet, 0); } // sawn, the joint sealed
    else if (c.type === 'walk') disc(o, 'grout', r + 0.07, { n: 24, y: LAY.sheet });
    else lip(o, r, c.lip);
    o.put([0, 0, 0], [0, (c.spin / 8) * TAU, 0], () => cover(o, r, c.type, c.rusty ? 'rust' : 'manholes_bar'));
  });
}

/** The darker asphalt round the frame, 30 to 80 mm wide and not quite round. */
function lip(o, r, k) {
  o.poly('asphalt_dark', circle(1, 24).map(([x, z], i) => { const q = r + RIM + 0.052 + 0.014 * Math.sin(i * TAU / 24 * 2 + k * 1.7) + 0.009 * Math.sin(i * TAU / 24 * 3 + k * 2.9); return [x * q, LAY.sheet, z * q]; }));
}

const slot = (o, mat, x, z, w, d, y) => level(o, mat, x, z, w, d, y);

function cover(o, r, type, rim) {
  const n = 24, lid = r - GAP, mat = type === 'walk' ? 'cast_iron_weave' : type === 'ribbed' ? 'cast_iron' : 'cast_iron_lid';
  ring(o, rim, r, r + RIM, { n, y: TOP, edge: 0 });
  disc(o, 'gap_dark', r + RIM * 0.5, { n, y: DARK });
  disc(o, mat, lid, { n, y: TOP });
  const hole = (x, z, q = 0.016, m = 6) => disc(o, 'gap_dark', q, { n: m, y: HOLE, at: [x, 0, z] });
  if (type === 'bars') { for (const s of [-1, 1]) slot(o, 'manholes_bar', 0, s * 0.12, 0.47, 0.09, BAR); hole(0, 0); }
  else if (type === 'plain' || type === 'walk') hole(0, 0);
  else if (type === 'big') for (const s of [-1, 1]) slot(o, 'gap_dark', s * lid * 0.8, 0, 0.022, 0.06, HOLE);
  else if (type === 'signal') { slot(o, 'manholes_bar', 0, 0, 0.44, 0.1, BAR); for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * TAU; hole(Math.cos(a) * lid * 0.74, Math.sin(a) * lid * 0.74, 0.015, 4); } }
  else if (type === 'ribbed') { for (let i = -4; i <= 4; i++) { const z = i * 0.074; slot(o, 'manholes_bar', 0, z, 2 * Math.sqrt((lid - 0.03) ** 2 - z * z), 0.034, BAR); } }
}

/** A square one in its frame, in a thin bed of mortar. */
function square(o, r) {
  slab(o, 'grout', 2 * (r + RIM + 0.03), 2 * (r + RIM + 0.03), { y: LAY.sheet, edge: 0.003 });
  border(o, 'manholes_bar', 2 * r, 2 * r, RIM, TOP, 0);
  level(o, 'gap_dark', 0, 0, 2 * r + RIM, 2 * r + RIM, DARK);
  level(o, 'cast_iron_weave', 0, 0, 2 * (r - GAP), 2 * (r - GAP), TOP);
  for (const s of [-1, 1]) slot(o, 'gap_dark', 0, s * r * 0.8, 0.06, 0.02, HOLE);
}
