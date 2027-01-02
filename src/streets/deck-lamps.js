// The lamps of the river side: which recorded lamps stand on a raised way, how high, and which look they have.
// The city's list and the map know a lamp's place on the plan and nothing of its height; what stands inside the
// outline of a bridge or flyover belongs to it (nothing below has room for a post of 9 m). Pure.
//
//   deckLamps(decks, placed, { data, extra })   changes `placed` (src/citylights.js placeCityLamps) in place:
//     - lamps on a deck get `y`, the height of their foot, `floor` and `slope` for their pool of light, and stand behind its kerb wall or barrier
//     - on the river bridge every recorded lamp has its partner on the other walk (MAP: ten pairs, opposite each
//       other); between the towers they hang on both arches (LOOK 2018)
//     - along the parkway and on the bridges they are the tall green ones ('river', src/lamp-looks.js)
//     - lamps by rule that would stand under a deck go; `extra` are the rule's own where no list covers the ground

import { atOnce } from '../baked.js';
import { BRIDGE, archChords } from './decks.js';
import { landY } from '../land.js';
import { bankY } from './bank.js';
import { soilY } from '../raised-beds.js';

const TALL = 9.5, SMALL = 4.5;     // m of clear height a street lamp and a path lamp need
const FOOT = 0.3;                  // m from a flyover's edge to its lamps: their foot (0.25) stays behind the barrier's outer face
const EDGE = 0.55;                 // m from an opening over the cutting: its parapet and half a lamp's foot
const PAIR = 12;                   // m along the bridge: closer ones are one pair

export const deckLamps = (...o) => atOnce(deckLampSteps(...o));
/** The same, for inSteps() (src/baked.js). */
export function* deckLampSteps(decks, placed, { data, extra = [] }) {
  const q = {}, listed = (x, z) => !!data.records?.covered('lamps', x, z);
  const own = new Map(); // leg -> recorded lamps on it
  for (let i = placed.length - 1; i >= 0; i--) {
    if (!(i & 31)) yield;
    const L = placed[i]; let leg = null, near = false, beside = false;
    for (const l of decks.legs) {
      const big = l.kind === 'bridge' || l.kind === 'flyover';
      if (l.kind === 'bridge') { decks.on(l, L.x, L.z, 8, q); beside ||= q.hit; }
      decks.on(l, L.x, L.z, big ? 1.5 : 0.7, q); if (!q.hit) continue;
      near = true;
      if (big && L.look === 'highway' && (!leg || q.top > leg.y)) leg = { l, s: q.s, u: q.u, y: q.top };
    }
    if (leg) { if (!own.has(leg.l)) own.set(leg.l, []); own.get(leg.l).push(leg); }
    if (leg || near || decks.over(L.x, L.z) < (L.kind === 1 ? SMALL : TALL)) placed.splice(i, 1);
    else if (L.look === 'highway' && (beside || parkway(data, L.x, L.z))) L.look = 'river';
  }
  placed.push(...extra.filter((L) => !listed(L.x, L.z) && !placed.some((o) => Math.hypot(o.x - L.x, o.z - L.z) < 14)).map((L) => ({ ...L, look: L.look ?? 'river' })));

  const put = (l, s, u, more = {}) => { const p = decks.station(l, s), e = u < 0 ? -1 : 1; placed.push({ x: p.x + p.nx * u, z: p.z + p.nz * u, kind: 0, cls: 'trunk', look: l.pike || l.slip ? 'highway' : 'river', dx: -p.nx * e, dz: -p.nz * e, ax: p.tx, az: p.tz, layer: l.layer ?? 1, y: p.y, floor: p.y, slope: (decks.station(l, Math.min(l.length, s + 4)).y - decks.station(l, Math.max(0, s - 4)).y) / 8, ...more }); };
  for (const l of decks.legs) {
    yield;
    const list = own.get(l) ?? [];
    if (l.kind === 'bridge') {
      const [t0, t1] = decks.arch(l), pairs = [];
      for (const a of list.sort((a, b) => a.s - b.s)) { const g = pairs[pairs.length - 1]; if (g && a.s - g[0].s < PAIR) g.push(a); else pairs.push([a]); }
      for (const g of pairs) {
        const s = Math.max(1, Math.min(l.length - 1, g.reduce((n, a) => n + a.s, 0) / g.length)), p = decks.station(l, s);
        if (s > t0 && s < t1) for (const u of BRIDGE.ribs) put(l, s, u, { look: 'arch', y: archChords(p.y, (s - t0) / (t1 - t0)).bot - 0.35 });
        else for (const u of [-p.rl - 0.75, p.rr + 0.75]) put(l, s, u);
      }
    } else if (l.kind === 'flyover') {
      for (const a of list) { const p = decks.station(l, a.s); put(l, a.s, a.u < 0 ? -p.l + FOOT : p.r - FOOT); }
      // (a leg without a single recorded lamp, where no list covers it: one every 36 m on its left)
      if (!list.length && l.id !== 'cg-ne' && !l.slip) for (let s = l.id === 'cg-main' ? 12 : 58, k = 0; s < l.length - 12; s += 36, k++) {
        const e = l.id === 'cg-main' && k % 2 ? 1 : -1, p = decks.station(l, s), u = e < 0 ? -p.l + FOOT : p.r - FOOT;
        if (!decks.joined(l, p.x + p.nx * (u + e * 0.6), p.z + p.nz * (u + e * 0.6), p.y)) put(l, s, u);
      }
    } else if (l.kind === 'footbridge' && l.length > 15) { const p = decks.station(l, l.length / 2); put(l, l.length / 2, -p.l + 0.12, { kind: 1, look: 'path', cls: 'path' }); }
  }
  yield;
  // none in the parapet of an opening over the cutting: a step back from it
  for (const L of placed) if (L.y === undefined && decks.cut.open(L.x, L.z, EDGE)) for (let k = 0; k < 32; k++) { const r = 0.25 * (1 + (k >> 3)), a = (k & 7) * Math.PI / 4, x = L.x + Math.cos(a) * r, z = L.z + Math.sin(a) * r; if (!decks.cut.open(x, z, EDGE)) { L.x = x; L.z = z; break; } }
  // on the ground that lies lower than the avenue (src/land.js), on the noise bank and in a raised bed: their foot and their pool of light
  yield;
  for (const L of placed) if (L.y === undefined) { const y = landY(L.x, L.z) + bankY(L.x, L.z) + soilY(L.x, L.z); if (y) L.y = y; }
  return placed;
}

const REACH = 26; // m from the middle of a carriageway of the parkway: its lamps and those of the river path beside it
function parkway(data, x, z) {
  for (const r of data.roads) if (r.parkway) for (let i = 0, p = r.pts; i + 3 < p.length; i += 2) {
    const ex = p[i + 2] - p[i], ez = p[i + 3] - p[i + 1], t = Math.max(0, Math.min(1, ((x - p[i]) * ex + (z - p[i + 1]) * ez) / (ex * ex + ez * ez || 1)));
    if (Math.hypot(p[i] + ex * t - x, p[i + 1] + ez * t - z) < REACH) return true;
  }
  return false;
}
