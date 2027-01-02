// Roads below the streets. The turnpike's cutting: the motorway and the railway beside it run about six metres down,
// and the avenue, the bridges and the squares pass over them. And the places at the east edge of the map where a road
// dips under Massachusetts Avenue. Pure: no three.js, no DOM.
//
//   const C = createCutting(groundData)
//     C.sections        [{ st: stations, openings: [ring...], covers: [...], ... }]
//     C.floorY(x, z)    height of the roadway down there; NaN away from the cutting
//     C.bedY(x, z)      height of the track's bed down there; NaN away from it
//     C.open(x, z, pad) is there open sky over the cutting here (and so a hole in the street level)?
//     C.within(x, z)    inside its two walls, open or covered
//     C.walls()         collision walls along every edge one could fall over
//     C.lane(l)         does this lane of the road network run down there?
//   DEEP                the layer of a lane that runs down there (tools/bake_roadnet.mjs sets it)
//   clipWater(g)        the Muddy River goes through pipes under the motorway: its two ends as two pieces of water
//
// WHY. The campus is modelled flat at y = 0, and the map only says which way passes over which. As long as both
// were painted on the same flat ground the traffic had to be taken away under every bridge: cars drove into
// nothing and came out of nothing on the other side. MAP: where the ways run and which one is above; READ: the
// Massachusetts Turnpike Extension runs in a railway cutting through the Back Bay; ESTIMATE: 6 m of depth (4.8 m
// of clear height under a deck of 1.1 m; the laser survey of 2021 has 6.2 to 7.5 m from road to road at the bridges,
// refs/survey/street-levels.md) and the ramp at the west end, where it climbs on to its viaduct (viaduct.js). The tracks
// stay down there and go on in a pit of their own (`pit`), under the viaduct, up to the level of the yard.
//
// Each section is laid out along a line half way between the two carriageways (or down the middle of its only one). At every station the ways that
// belong to it are looked up in the map (`own`), so its walls follow the map. u: metres to the right of the line.

import { atOnce } from '../baked.js';
import { PIKE, isPike as motorway, pikeLine } from './viaduct.js';

export const DEEP = -2;
export const FLOOR = -6, DECK = 1.1;     // m: depth of the roadway; thickness of a deck
const STEP = 8;                          // m between stations
const SHOULDER = 1.7, TRACKBED = 2.3;    // m from a carriageway's edge, from a track's middle to the wall
export const DIVIDE = 1.32;              // m from a carriageway's edge to where the tracks' bed begins
const PIT = 200;                         // m from where the road comes up to where the tracks do (3 %)
const hyp = Math.hypot;

/** The roads of a class that run through one of these points. */
const through = (k, ...at) => (r) => r.k === k && at.some(([x, z]) => { for (let i = 0; i + 3 < r.pts.length; i += 2) { const ax = r.pts[i], az = r.pts[i + 1], ex = r.pts[i + 2] - ax, ez = r.pts[i + 3] - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))); if (hyp(ax + ex * t - x, az + ez * t - z) < 1.2) return true; } return false; });
// the walks on both sides of Massachusetts Avenue, west and east edge
const MASS_W = [[1415.4, -240], [1447.1, -152.4], [1466.6, -94], [1470.6, -80]], MASS_E = [[1439.2, -241], [1443.9, -229.4], [1458.2, -188.2], [1468.4, -159.8], [1486, -112]];
// flow: which way its cars go, along the line (1) or against it (-1); lanes: how many (without: two carriageways of four)
export const SECTIONS = [
  {
    id: 'west', own: motorway, rails: true,
    line: [[-485.2, -196.3], [-428.5, -167.1], [-405.1, -154.4], [-388.9, -144.7], [-365.4, -129.6], [-344.2, -114.6], [-215.9, -17.3], [-194.8, -1.6], [-175.8, 11.4], [-162.1, 20.1], [-148, 28.5], [-116.3, 46.2], [-92.3, 58.8], [-63.8, 72.2], [-50.1, 78], [-27.6, 86.7], [-4.9, 94.8], [18.8, 102.4], [64.3, 115.1], [452.8, 215.6], [510.9, 229.5], [600, 249.5]],
    floor: [[-441, -173.5, 0], [-345, -115.2, -5.6], [-300, -81, FLOOR]], bed: FLOOR, // the tracks stay down: they pass under the road where it climbs on to its viaduct
    from: [-441, -173.5], north: 0.25,
    // decks, from the west: the edge one meets first and the edge one leaves by, both from the north wall to the south wall
    decks: [
      { id: 'avenue', a: [[-291.8, -104], [-292.9, -97.2], [-294, -93.5], [-295.6, -90.9], [-298, -89.4], [-300.2, -88.6], [-389.8, -102.9], [-404, -105.2]], b: [[-183, -20.1], [-192.5, -21.7], [-272.7, -36.1], [-273.9, -27.2], [-274.1, -20.4], [-273.4, -14]] },
      { id: 'carlton', a: [[-165.6, -9], [-164.4, -2], [-159.3, 51.3], [-159.3, 54.5], [-160.6, 60]], b: [[-142.7, 2], [-142.1, 9.7], [-137, 70.5], [-136.4, 78]] },
      { id: 'st-marys', a: [[55.4, 83], [53.7, 93.5], [45.6, 141], [44.6, 142.1], [42.4, 143.6], [38, 149]], b: [[68.2, 88.6], [66.9, 96.6], [58.5, 148.3], [57.8, 152]] },
    ],
    mouth: [[597.3, 207.4], [466.7, 256]], // the walk along Beacon Street
  },
  {
    id: 'east', own: motorway, rails: true,
    line: [[740, 242], [807.3, 241.7], [1292.2, 239.3], [1414.4, 239.4], [1438.3, 240.1], [1469.9, 242.6], [1513.9, 248.9], [1562, 256]],
    floor: [[740, 242, FLOOR]],
    north: 0.1, // a sidewalk runs close along the wall
    // the slip road down from Newbury Street: where it leaves the street, where it is down
    ramp: { from: [1543.7, 208.8], top: 1484, foot: 1396 },
    entry: [[831, 204.8], [824.8, 209], [757, 296.2]], // the walk along Brookline Avenue
    decks: [
      { id: 'charlesgate', a: [[1219.4, 208], [1221.6, 218.5], [1228.8, 242.1], [1231, 256.5], [1231.7, 270.2], [1231.7, 286]], b: [[1268, 211], [1263.8, 220.7], [1254.4, 255.4], [1254.1, 290]] },
    ],
    mouth: [[1521.5, 215], [1520.4, 235], [1519, 245], [1519.2, 258], [1520.6, 267.7], [1524.4, 284]],
  },
  // the avenue's middle lanes under Massachusetts Avenue, to the edge of the map
  {
    id: 'avenue-in', own: through('primary', [1480, 99.1], [1557, 92.6]), lanes: 2, flow: -1, north: 0.6, south: 0.6,
    line: [[1430.9, 91.2], [1449.6, 95.6], [1461.1, 97.5], [1479.5, 99.1], [1491.5, 99.5], [1503.5, 99.3], [1521.5, 98.1], [1549.1, 94.1], [1564, 91.2]],
    from: [1449.6, 95.6], floor: [[1449.6, 95.6, -0.15], [1532, 96.6, -5.2]], decks: [], mouth: [[1528.6, 80], [1533.8, 94.7], [1540.6, 114]],
  },
  {
    id: 'avenue-out', own: through('primary', [1474.7, 110.5], [1558, 101.9]), lanes: 2, flow: 1, north: 0.6, south: 0.6,
    line: [[1400.8, 127.6], [1414.5, 125.6], [1444.1, 116.7], [1462.4, 112.3], [1474.7, 110.5], [1487.3, 109.3], [1524.5, 107.2], [1552.1, 103.1], [1564, 100.6]],
    from: [1455.5, 114], floor: [[1455.5, 114, -0.15], [1535, 105.7, -5.2]], decks: [], mouth: [[1530.6, 85.6], [1533.8, 94.7], [1538.5, 108], [1544.6, 125]],
  },
  // the river road and its two slip roads under the bridge at the east edge
  {
    id: 'storrow-west', own: through('motorway', [1440, -221.4]), lanes: 3, flow: -1, north: 0.1, south: 0.7,
    line: [[1325.9, -204.9], [1564, -239.4]],
    from: [1342, -207.2], to: [1532, -234.8], floor: [[1342, -207.2, 0], [1417, -218.1, -4.7], [1448, -222.6, -4.7], [1532, -234.8, 0]], decks: [{ id: 'bridge-a', a: MASS_W, b: MASS_E }],
  },
  {
    id: 'storrow-east', own: through('motorway', [1400, -158], [1451, -175.4], [1500, -193.2]), lanes: 2, flow: 1, north: 0.7, south: 0.7,
    line: [[1343.2, -139.8], [1357.8, -143.8], [1440.4, -171.5], [1461.7, -179.4], [1487.7, -189.1], [1506.8, -195.4], [1522.9, -199.7], [1564, -209.4]],
    from: [1350, -141.7], to: [1552, -206.6], floor: [[1350, -141.7, 0], [1436, -170, -4.7], [1465, -180.6, -4.7], [1552, -206.6, 0]], decks: [{ id: 'bridge-b', a: MASS_W, b: MASS_E }],
  },
  {
    id: 'storrow-slip', own: through('motorway_link', [1359.1, -129.8], [1450, -160.1], [1540, -192.5]), lanes: 2, flow: 1, north: 0.7, south: 0.7,
    line: [[1336.7, -123.3], [1359.1, -129.8], [1380.4, -134.6], [1520.3, -185.8], [1564, -200.6]],
    from: [1384.5, -136.1], to: [1556, -197.9], floor: [[1384.5, -136.1, 0], [1441, -156.8, -4.7], [1472, -168.1, -4.7], [1556, -197.9, 0]], decks: [{ id: 'bridge-c', a: MASS_W, b: MASS_E }],
  },
];

const inRing = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < ((r[j][0] - r[i][0]) * (z - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
/** Where segment p-q crosses segment a-b: [t along p-q, s along a-b] or null. */
function cross(p, q, a, b) {
  const rx = q[0] - p[0], rz = q[1] - p[1], sx = b[0] - a[0], sz = b[1] - a[1], d = rx * sz - rz * sx; if (Math.abs(d) < 1e-9) return null;
  const t = ((a[0] - p[0]) * sz - (a[1] - p[1]) * sx) / d, s = ((a[0] - p[0]) * rz - (a[1] - p[1]) * rx) / d;
  return t >= 0 && t <= 1 && s >= 0 && s <= 1 ? [t, s] : null;
}

export const createCutting = (g) => atOnce(cuttingSteps(g));
/** The same, for inSteps() (src/baked.js). */
export function* cuttingSteps(g) {
  const sections = []; for (const spec of SECTIONS) { const c = yield* build(spec); if (c) sections.push(c); }
  const west = sections.find((c) => c.id === 'west'), pit = west && railPit(west); if (pit) sections.push(pit);

  function* build(spec) {
    const line = spec.line, cum = [0];
    for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + hyp(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
    const total = cum[cum.length - 1];
    const project = (x, z) => { let b = Infinity, s = 0; for (let i = 0; i + 1 < line.length; i++) { const [ax, az] = line[i], ex = line[i + 1][0] - ax, ez = line[i + 1][1] - az, L2 = ex * ex + ez * ez, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / L2)), d = hyp(ax + ex * t - x, az + ez * t - z); if (d < b) { b = d; s = cum[i] + t * Math.sqrt(L2); } } return s; };
    const at = (s) => { let i = 0; while (i + 2 < line.length && s > cum[i + 1]) i++; const t = (s - cum[i]) / (cum[i + 1] - cum[i]); return [line[i][0] + (line[i + 1][0] - line[i][0]) * t, line[i][1] + (line[i + 1][1] - line[i][1]) * t]; };
    // the floor: straight grades with rounded changes between them
    const keys = spec.floor.map(([x, z, y]) => [project(x, z), y]);
    const grade = (s) => { if (s <= keys[0][0]) return keys[0][1]; for (let i = 0; i + 1 < keys.length; i++) if (s <= keys[i + 1][0]) return keys[i][1] + ((keys[i + 1][1] - keys[i][1]) * (s - keys[i][0])) / (keys[i + 1][0] - keys[i][0]); return keys[keys.length - 1][1]; };
    const key0 = keys[0], last0 = keys[keys.length - 1], top = (k) => k[1] > -1; // (where it leaves the street's level it does so exactly)
    const yAt = (s) => { const d = Math.max(0, Math.min(5, top(key0) ? (s - key0[0]) / 3 : 5, top(last0) ? (last0[0] - s) / 3 : 5)); let y = 0; for (let k = -3; k <= 3; k++) y += grade(s + k * d); return y / 7; };
    // ---- the ways that run in it
    const roads = g.roads.filter((r) => spec.own(r) && (!r.deck || motorway(r))), rails = spec.rails ? g.rails.filter((r) => !r.deck && (r.l ?? 0) >= 0) : [];
    const hits = (list, p, n, hw) => { const out = []; for (const w of list) for (let i = 0; i + 3 < w.pts.length; i += 2) {
      const c = cross([p[0] - n[0] * 60, p[1] - n[1] * 60], [p[0] + n[0] * 60, p[1] + n[1] * 60], [w.pts[i], w.pts[i + 1]], [w.pts[i + 2], w.pts[i + 3]]); if (!c) continue;
      const ex = w.pts[i + 2] - w.pts[i], ez = w.pts[i + 3] - w.pts[i + 1], cos = Math.abs(-ez * n[0] + ex * n[1]) / hyp(ex, ez); if (cos < 0.7) continue; // (a way that crosses, not one that runs along)
      out.push({ u: c[0] * 120 - 60, h: hw(w) / cos });
    } return out.sort((a, b) => a.u - b.u); };
    const slip = spec.ramp && g.roads.find((r) => r.k === 'motorway_link' && hyp(r.pts[0] - spec.ramp.from[0], r.pts[1] - spec.ramp.from[1]) < 1);
    const s0 = spec.from ? project(...spec.from) : 0, s1 = spec.to ? project(...spec.to) : total, st = [], n = Math.ceil((s1 - s0) / STEP);
    let up = null, down = null, t1 = null, t2 = null; // the last known: a way that ends in a tunnel goes on as it was
    for (let k = 0; k <= n; k++) {
      if (!(k & 7)) yield;
      const s = s0 + ((s1 - s0) * k) / n, p = at(s), a = at(Math.max(0, s - 6)), b = at(Math.min(total, s + 6)), L = hyp(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L, nx = -tz, nz = tx;
      const R = hits(roads, p, [nx, nz], (w) => w.w / 2), T = hits(rails, p, [nx, nz], () => 0).filter((t) => t.u > 5);
      const one = spec.lanes && R.reduce((a, b) => (!a || Math.abs(b.u) < Math.abs(a.u) ? b : a), null), l = spec.lanes ? one : R.filter((r) => r.u < 0).pop(), r = spec.lanes ? one : R.find((q) => q.u > 0);
      if (l) up = l; if (r) down = r; if (T.length) { t1 = T[0].u; t2 = T[T.length - 1].u; }
      st.push({ s, x: p[0], z: p[1], tx, tz, nx, nz, y: yAt(s), bed: spec.bed ?? yAt(s), up, down, t1, t2, slip: null });
    }
    // before the first one known: as there
    for (const k of ['up', 'down', 't1', 't2']) { const f = st.find((q) => q[k] !== null)?.[k]; for (const q of st) { if (q[k] !== null) break; q[k] = f ?? null; } }
    if (!st[0].up || !st[0].down) return null; // the map has moved: nothing is dug
    // the slip road beside the carriageway: its own way down, and the wall moves out round it
    if (slip) for (let k = 0; k < st.length; k++) {
      const q = st[k], c = hits([slip], [q.x, q.z], [q.nx, q.nz], (w) => w.w / 2)[0]; if (!c || q.x > spec.ramp.top) continue;
      const t = Math.max(0, Math.min(1, (spec.ramp.top - q.x) / (spec.ramp.top - spec.ramp.foot))), e = t * t * (3 - 2 * t) * 0.35 + t * 0.65;
      q.slip = { u: c.u, h: c.h, y: q.y * e };
      if (c.u - c.h - 0.3 > q.up.u - q.up.h - (spec.north ?? SHOULDER)) q.slip = null; // it has joined the carriageway
      else if (!st[k + 1]?.slip && st[k + 1] && st[k + 1].x > spec.ramp.top) { st.splice(k + 1, 0, { ...q, slip: null, head: true }); k++; } // the wall steps out: two stations in one place
    }
    for (const q of st) { q.l = q.up.u - q.up.h - (spec.north ?? SHOULDER); if (q.slip) q.l = q.slip.u - q.slip.h - 0.3; q.r = q.t2 === null ? q.down.u + q.down.h + (spec.south ?? SHOULDER) : Math.max(q.t2 + TRACKBED, q.down.u + q.down.h + SHOULDER); }
    const P = (q, u) => [q.x + q.nx * u, q.z + q.nz * u];
    const north = st.map((q) => P(q, q.l)), south = st.map((q) => P(q, q.r));
    // ---- where an edge of a deck meets the two walls
    function edge(pts, id) {
      const find = (wall, from) => { for (let i = from; i + 1 < pts.length; i++) for (let k = 0; k + 1 < wall.length; k++) { const c = cross(pts[i], pts[i + 1], wall[k], wall[k + 1]); if (c) return { i, k: k + c[1], p: [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * c[0], pts[i][1] + (pts[i + 1][1] - pts[i][1]) * c[0]] }; } return null; };
      const a = find(north, 0), b = a && find(south, a.i); if (!b) throw new Error(`cutting: the edge "${id}" does not reach from wall to wall`);
      return { id, pts: [a.p, ...pts.slice(a.i + 1, b.i + 1), b.p], n: a.k, s: b.k };
    }
    const m = st.length - 1, first = { id: 'start', pts: [north[0], south[0]], n: 0, s: 0, flush: true }, last = { id: 'end', pts: [north[m], south[m]], n: m, s: m, flush: true };
    const between = (wall, a, b) => { const out = []; for (let k = Math.floor(a) + 1; k < b; k++) out.push(wall[k]); return out; };
    const ring = (a, b) => [...a.pts, ...between(south, a.s, b.s), ...[...b.pts].reverse(), ...between(north, b.n < a.n ? b.n : a.n, Math.max(a.n, b.n)).reverse()];
    const marks = []; // edges in the order one meets them, the sky between them open or not
    if (spec.entry) marks.push({ e: first, open: false }, { e: edge(spec.entry, 'entry'), open: true }); else marks.push({ e: first, open: true });
    for (const d of spec.decks) marks.push({ e: edge(d.a, `${d.id} a`), open: false }, { e: edge(d.b, `${d.id} b`), open: true });
    if (spec.mouth) marks.push({ e: edge(spec.mouth, 'mouth'), open: false }); marks.push({ e: last, open: false });
    const openings = [], covers = [];
    for (let i = 0; i + 1 < marks.length; i++) { const a = marks[i].e, b = marks[i + 1].e; (marks[i].open ? openings : covers).push({ ring: ring(a, b), a, b, north: [a.pts[0], ...between(north, a.n, b.n), b.pts[0]], south: [a.pts[a.pts.length - 1], ...between(south, a.s, b.s), b.pts[b.pts.length - 1]] }); }
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const p of [...north, ...south]) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    // stations by x, so that a vehicle finds its own without a search
    const table = new Int16Array(Math.ceil((x1 - x0) / 4) + 2); for (let i = 0, k = 0; i < table.length; i++) { while (k + 2 < st.length && st[k + 1].x < x0 + i * 4) k++; table[i] = k; }
    return { id: spec.id, lanes: spec.lanes ?? 0, flow: spec.flow ?? 0, closed: !!spec.mouth, cls: new Set(roads.filter((r) => st.length && spec.own(r)).map((r) => r.k)), st, openings, covers, x0, x1, z0, z1, table, north, south, yAt, project };
  }

  /** The tracks' own pit west of the place where the road comes up: under the viaduct, rising to the level of the yard. */
  function railPit(west) {
    const L = pikeLine(g); if (!L) return null;
    const w0 = west.st[0], line = [...L.pts].reverse(), cum = [0]; for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + hyp(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
    const total = cum[cum.length - 1], at = (s) => { let i = 0; while (i + 2 < line.length && s > cum[i + 1]) i++; const t = (s - cum[i]) / (cum[i + 1] - cum[i]); return [line[i][0] + (line[i + 1][0] - line[i][0]) * t, line[i][1] + (line[i + 1][1] - line[i][1]) * t]; };
    const n = Math.ceil(PIT / STEP), st = [], none = { u: 1e4, h: 0 }; let l = null, r = null;
    for (let k = 0; k < n; k++) {
      const s = total - PIT + (PIT * k) / n, p = at(s), a = at(s - 6), b = at(Math.min(total, s + 6)), len = hyp(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / len, tz = (b[1] - a[1]) / len, nx = -tz, nz = tx, T = [];
      for (const w of g.rails) if (!w.deck && (w.l ?? 0) >= 0) for (let i = 0; i + 3 < w.pts.length; i += 2) {
        const c = cross([p[0] - nx * 40, p[1] - nz * 40], [p[0] + nx * 40, p[1] + nz * 40], [w.pts[i], w.pts[i + 1]], [w.pts[i + 2], w.pts[i + 3]]); if (!c) continue;
        const u = c[0] * 80 - 40; if (u > -6.4 && u < 26) T.push(u); // (the freight line to the river bridge, north of them, stays at the street's level)
      }
      if (T.length) { l = Math.min(w0.down.u + w0.down.h + DIVIDE, Math.min(...T) - TRACKBED); // (the wall never comes out from under the road)
        r = Math.max(...T) + TRACKBED; } if (l === null) return null;
      const y = (FLOOR * k) / n; st.push({ s: s - total + PIT, x: p[0], z: p[1], tx, tz, nx, nz, y, bed: y, up: none, down: none, t1: null, t2: null, slip: null, l, r });
    }
    st.push({ ...w0, s: PIT, y: FLOOR, bed: FLOOR, up: none, down: none, l: w0.down.u + w0.down.h + DIVIDE, r: w0.r });
    const P = (q, u) => [q.x + q.nx * u, q.z + q.nz * u], north = st.map((q) => P(q, q.l)), south = st.map((q) => P(q, q.r)), m = n;
    const a = { id: 'start', pts: [north[0], south[0]], n: 0, s: 0, flush: true }, b = { id: 'end', pts: [north[m], south[m]], n: m, s: m, flush: true };
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const p of [...north, ...south]) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    const table = new Int16Array(Math.ceil((x1 - x0) / 4) + 2); for (let i = 0, k = 0; i < table.length; i++) { while (k + 2 < st.length && st[k + 1].x < x0 + i * 4) k++; table[i] = k; }
    const ring = [north[0], ...south, ...[...north].slice(1).reverse()], rim = north.filter((_, k) => PIT - st[k].s >= PIKE.shut - 4);
    return { id: 'rail-west', pit: true, lanes: 0, flow: 0, closed: false, cls: new Set(), st, openings: [{ ring, a, b, north, south, rim }], covers: [], x0, x1, z0, z1, table, north, south };
  }

  const q = { in: false, s: 0, u: 0, y: 0, bed: 0, l: 0, r: 0, along: false, shut: false, sec: null, st: null };
  /** The place in a section: q.in, q.u, q.y; nothing is made. */
  function find(x, z, pad = 0) {
    q.in = false;
    for (let j = 0; j < sections.length; j++) {
      const c = sections[j]; if (x < c.x0 - pad || x > c.x1 + pad || z < c.z0 - pad || z > c.z1 + pad) continue;
      const k0 = c.table[Math.max(0, Math.min(c.table.length - 1, Math.floor((x - c.x0) / 4)))]; let best = Infinity;
      for (let k = Math.max(0, k0 - 5); k < Math.min(c.st.length - 1, k0 + 6); k++) {
        const a = c.st[k], b = c.st[k + 1], ex = b.x - a.x, ez = b.z - a.z, L2 = ex * ex + ez * ez; if (L2 < 1e-4) continue; // (two stations in one place: the head of the slip road)
        const t = Math.max(0, Math.min(1, ((x - a.x) * ex + (z - a.z) * ez) / L2)), dx = x - a.x - ex * t, dz = z - a.z - ez * t, d = dx * dx + dz * dz;
        if (d >= best) continue; best = d;
        q.s = a.s + (b.s - a.s) * t; q.u = dx * a.nx + dz * a.nz; q.y = a.y + (b.y - a.y) * t; q.bed = a.bed + (b.bed - a.bed) * t; q.l = a.l + (b.l - a.l) * t; q.r = a.r + (b.r - a.r) * t;
        q.sec = c; q.st = a; q.along = (k > 0 || (x - a.x) * a.tx + (z - a.z) * a.tz >= -pad) && (k + 2 < c.st.length || (x - b.x) * b.tx + (z - b.z) * b.tz <= pad);
      }
      q.shut = c.closed && q.s >= c.st[c.st.length - 1].s - 0.01;
      if (best < Infinity && q.along && q.u > q.l - pad && q.u < q.r + pad) { q.in = true; return q; }
    }
    return q;
  }
  const bedY = (x, z) => (find(x, z, 0.6).in ? q.bed : NaN);
  const floorY = (x, z) => (find(x, z, 0.6).in && !q.sec.pit ? q.y : find(x, z, 30).in && x > 1500 && Math.abs(q.u) < 24 && q.sec.closed ? q.y : NaN); // (the tunnels go on past the last thing that is drawn)
  const within = (x, z, pad = 0) => find(x, z, pad).in;
  function open(x, z, pad = 0) {
    for (const c of sections) {
      if (x < c.x0 - pad || x > c.x1 + pad || z < c.z0 - pad || z > c.z1 + pad) continue;
      for (const o of c.openings) { if (inRing(o.ring, x, z)) return true; if (pad > 0) for (let i = 0, j = o.ring.length - 1; i < o.ring.length; j = i++) { const [ax, az] = o.ring[j], ex = o.ring[i][0] - ax, ez = o.ring[i][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))); if (hyp(ax + ex * t - x, az + ez * t - z) < pad) return true; } }
    }
    return false;
  }
  /** Every edge of an opening, as runs of points: { pts, side }, the opening on the left (-1) or right (1) of the run. */
  function rims() {
    const out = [];
    for (const c of sections) for (const o of c.openings) {
      if (o.rim) out.push({ pts: o.rim, side: 1, kind: 'wall', sec: c }); // (under the bank of the road there is no edge to fall over)
      else out.push({ pts: o.north, side: 1, kind: 'wall', sec: c });
      out.push({ pts: o.south, side: -1, kind: 'wall', sec: c });
      if (!o.a.flush) out.push({ pts: o.a.pts, side: -1, kind: 'deck', id: o.a.id, sec: c });
      if (!o.b.flush) out.push({ pts: o.b.pts, side: 1, kind: 'deck', id: o.b.id, sec: c });
    }
    return out;
  }
  function walls() {
    const W = [];
    for (const { pts, side } of rims()) for (let i = 0; i + 1 < pts.length; i++) { // the parapet's outer face
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = hyp(bx - ax, bz - az); if (L < 0.02) continue;
      const nx = (bz - az) / L * side * 0.3, nz = -(bx - ax) / L * side * 0.3; W.push({ ax: ax + nx, az: az + nz, bx: bx + nx, bz: bz + nz, base: -1, top: 2.6, name: 'cutting' });
    }
    for (const c of sections) for (const o of c.openings) for (const { flush, pts } of [o.a, o.b]) if (flush) W.push({ ax: pts[0][0], az: pts[0][1], bx: pts[1][0], bz: pts[1][1], base: -1, top: 2.6, name: 'cutting' });
    return W;
  }
  /** Does this lane of the road network (points [x, z]) run down here? */
  const lane = (l) => {
    if ((l.layer ?? 0) > 0 && l.cls !== 'motorway') return false; // (it passes over)
    for (let i = 0; i + 1 < l.pts.length; i++) for (const t of [0.001, 0.1, 0.4, 0.7, 0.95, 0.999]) {
      const [ax, az] = l.pts[i], ex = l.pts[i + 1][0] - ax, ez = l.pts[i + 1][1] - az, x = ax + ex * t, z = az + ez * t; if (!find(x, z).in || q.sec.pit || ((t < 0.1 || t > 0.95) && q.sec.id !== 'west')) continue;
      const c = q.sec, a = q.st, m = q.u < 0 ? a.up : a.down;
      if (Math.abs(ex * a.tx + ez * a.tz) > 0.85 * hyp(ex, ez) && Math.abs(q.u - m.u) < m.h && c.cls.has(l.cls)) return true;
    }
    return false;
  };
  return { sections, find, floorY, bedY, within, open, rims, walls, lane };
}

/** A ring [x, z, ...] cut off at a line z = at: what lies on the side `keep` (-1: smaller z, 1: larger). */
function clip(r, at, keep) {
  const out = [];
  for (let i = 0; i < r.length; i += 2) {
    const j = (i + 2) % r.length, a = (r[i + 1] - at) * keep, b = (r[j + 1] - at) * keep;
    if (a >= 0) out.push(r[i], r[i + 1]);
    if ((a >= 0) !== (b >= 0)) { const t = a / (a - b); out.push(r[i] + (r[j] - r[i]) * t, at); }
  }
  return out;
}
/** The Muddy River goes through pipes under the motorway and the railway: it ends at the north wall and comes out under Ipswich Street. */
const PIPES = { x: [1250, 1310], z: [223.4, 273] };
export function clipWater(g) {
  const out = [];
  for (const p of g.areas.water) {
    const r = p[0]; let hit = false;
    for (let i = 0; i < r.length && !hit; i += 2) { const j = (i + 2) % r.length; hit = Math.max(r[i], r[j]) > PIPES.x[0] && Math.min(r[i], r[j]) < PIPES.x[1] && Math.max(r[i + 1], r[j + 1]) > PIPES.z[0] && Math.min(r[i + 1], r[j + 1]) < PIPES.z[1]; }
    if (!hit) { out.push(p); continue; }
    for (const [at, keep] of [[PIPES.z[0], -1], [PIPES.z[1], 1]]) { const q = clip(r, at, keep); if (q.length >= 6) out.push([q]); }
  }
  g.areas.water = out;
}
