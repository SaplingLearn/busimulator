// The network's paint (roadnet.json `paint` and `marks`: src/road-paint.js, src/road-marks.js) knows the plan and no
// heights. This sorts it into what lies on the raised river bridge, which src/streets/bridges.js draws up there, and
// the rest, which src/markings.js draws on the street. Pure.
//
//   splitPaint(net, decks) -> { low: { lines, stops, fields, glyphs }, high: { leg, lines, stops, fields, glyphs } }
//     high.lines   [[kind, [x, z, ...]]] with a point at least every STEP m, so that they follow the climb
//
// The flyovers paint their own lines (bridges.js); what the network has for them is left out.

import { PAINT_LINES } from '../road-paint.js';

const RUN_ON = new Set(['centre', 'bike']), JOINT = 32; // m
const STEP = 1.5, LOW = 0.02; // m: a deck lower than this is still the street

/** A generator, for inSteps() (src/baked.js). */
export function* splitPaint(net, decks) {
  const legs = decks.legs.filter((l) => l.kind === 'bridge' || l.kind === 'flyover'), bridge = legs.find((l) => l.kind === 'bridge') ?? null, q = {};
  const none = () => ({ lines: [], stops: [], fields: [], glyphs: [] }), low = none(), high = { leg: bridge, ...none() };
  /** the leg whose carriageway is what one sees at (x, z), or null for the ground */
  const at = (x, z) => {
    let best = null, top = LOW;
    for (const l of legs) { decks.on(l, x, z, 0.05, q); if (q.hit && q.road && q.top > top) { top = q.top; best = l; } }
    return best;
  };
  const near = (p, from = 0) => { for (let i = from; i + 1 < p.length; i += 2) for (const l of legs) if (p[i] > l.x0 - 60 && p[i] < l.x1 + 60 && p[i + 1] > l.z0 - 60 && p[i + 1] < l.z1 + 60) return true; return false; };
  const give = (l) => (l === null ? low : l === bridge ? high : null);

  const plain = (p) => { const o = [p[0], p[1]]; for (let i = 2; i + 3 < p.length; i += 2) if (Math.abs((p[i] - p[i - 2]) * (p[i + 3] - p[i + 1]) - (p[i + 1] - p[i - 1]) * (p[i + 2] - p[i])) > 0.002) o.push(p[i], p[i + 1]); o.push(p[p.length - 2], p[p.length - 1]); return o; };

  for (const [k, p] of net.paint.lines) {
    yield;
    if (!near(p)) { low.lines.push([k, p]); continue; }
    let cur = null, whose;
    const flush = () => { const o = cur && cur.length > 3 && give(whose); if (o) o.lines.push([k, whose ? cur : plain(cur)]); cur = null; };
    for (let i = 0; i + 3 < p.length; i += 2) {
      const [ax, az, bx, bz] = [p[i], p[i + 1], p[i + 2], p[i + 3]], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / STEP));
      for (let j = 0; j < n; j++) {
        const x0 = ax + ((bx - ax) * j) / n, z0 = az + ((bz - az) * j) / n, x1 = ax + ((bx - ax) * (j + 1)) / n, z1 = az + ((bz - az) * (j + 1)) / n, l = at((x0 + x1) / 2, (z0 + z1) / 2);
        if (!cur || l !== whose) { flush(); cur = [x0, z0]; whose = l; }
        cur.push(x1, z1);
      }
    }
    flush();
  }
  // the lines of the bridge and of its approach are one: over the joint where the lanes open out they run on
  const end = (p, last) => { const n = p.length, i = last ? n - 2 : 0, j = last ? Math.max(0, n - 8) : Math.min(n - 2, 6), L = Math.hypot(p[i] - p[j], p[i + 1] - p[j + 1]) || 1; return [p[i], p[i + 1], (p[i] - p[j]) / L, (p[i + 1] - p[j + 1]) / L]; };
  const turn = (p) => { const o = []; for (let i = p.length - 2; i >= 0; i -= 2) o.push(p[i], p[i + 1]); return o; };
  for (let again = true; again;) {
    again = false;
    for (const A of high.lines) for (const B of high.lines) {
      if (again || A === B || A[0] !== B[0] || !RUN_ON.has(PAINT_LINES[A[0]].name)) continue;
      for (const [a, b] of [[A[1], B[1]], [A[1], turn(B[1])], [turn(A[1]), B[1]], [turn(A[1]), turn(B[1])]]) {
        const [x, z, ux, uz] = end(a, true), [u, v, vx, vz] = end(b, false), dx = u - x, dz = v - z, gap = Math.hypot(dx, dz);
        if (again || gap > JOINT || gap < 0.01 || (dx * ux + dz * uz) / gap < 0.97 || -(dx * vx + dz * vz) / gap < 0.97) continue;
        const n = Math.ceil(gap / STEP), mid = []; for (let k = 1; k < n; k++) mid.push(x + (dx * k) / n, z + (dz * k) / n);
        A[1] = [...a, ...mid, ...b]; high.lines.splice(high.lines.indexOf(B), 1); again = true;
      }
      if (again) break;
    }
  }
  for (const s of net.paint.stops) give(at(s[0], s[1]))?.stops.push(s);
  for (const f of net.marks.fields) { let x = 0, z = 0; for (let i = 1; i < f.length; i += 2) { x += (2 * f[i]) / (f.length - 1); z += (2 * f[i + 1]) / (f.length - 1); } give(at(x, z))?.fields.push(f); }
  for (const g of net.marks.glyphs) give(at(g[1], g[2]))?.glyphs.push(g);
  return { low, high };
}
