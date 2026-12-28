// What stands in the courts behind the buildings, away from the lanes (alley_bins.js has those): the outdoor units of the
// cooling on a small slab, wheeled carts, and in the lots a stack of pallets or crates by the wall. v: 0 a unit with its fan
// on top, 1 a narrow one with the fan in front, 2 pallets, 3 crates. Sizes are the common ones (units 0.8 and 0.95 m wide,
// pallets 1.2 x 1.0 x 0.14 m); how many and where is a rule, nothing was surveyed: ESTIMATE. +z: away from the wall. All blank.
import * as K from '../../tools/streets/kit.mjs';
import { rand } from './shared.js';
import { cdsZone } from '../cds-grounds.js';
import { metcalfZone } from '../metcalf-plaza.js';
export const id = 'yard_things';
export const materials = {
  yard_things_case: { color: 0xb9b6a8, kind: 'paint', vary: 0.1 }, yard_things_coil: { color: 0x6d6f6c, kind: 'metal', vary: 0.08 }, yard_things_fan: { color: 0x33363a, kind: 'plastic', vary: 0.05 },
  yard_things_slab: { color: 0xa8a498, kind: 'concrete', vary: 0.1 }, yard_things_wood: { color: 0xa88f6a, kind: 'wood', vary: 0.14 }, yard_things_wood_dark: { color: 0x6f5e47, kind: 'wood', vary: 0.1 },
  yard_things_crate: { color: 0x4d5a63, kind: 'plastic', vary: 0.16 },
};
export const UNIT = { w: 0.8, d: 0.8, h: 0.82, foot: 0.09 }, NARROW = { w: 0.95, d: 0.36, h: 0.82, foot: 0.09 }, PALLETS = { w: 1.2, d: 1.0, h: 0.84, one: 0.14 }, CRATES = { w: 0.6, d: 0.4, h: 1.2, one: 0.3 };
export const boxOf = (v) => [UNIT, NARROW, PALLETS, CRATES][v];
export const types = { yardthing: { size: 0.5, solid: (it) => { const b = boxOf(it.v); return [b.w / 2, b.d / 2, b.h + (b.foot ?? 0)]; },
  mid(o, v) {
    const b = boxOf(v);
    if (v < 2) {
      K.box(o, 'yard_things_slab', b.w + 0.16, b.foot, b.d + 0.16, { bevel: 0, open: '-y' });
      K.box(o, 'yard_things_coil', b.w - 0.03, b.h - 0.12, b.d - 0.03, { bevel: 0, open: '-y+y', at: [0, b.foot + 0.05, 0] });
      K.box(o, 'yard_things_case', b.w, 0.07, b.d, { bevel: 0, at: [0, b.foot + b.h - 0.07, 0] }); K.box(o, 'yard_things_case', b.w, 0.06, b.d, { bevel: 0, open: '-y', at: [0, b.foot, 0] });
      const y = b.foot + b.h + 0.004; if (v) o.quad('yard_things_fan', [-0.36, b.foot + 0.12, b.d / 2 + 0.004], [0.24, b.foot + 0.12, b.d / 2 + 0.004], [0.24, b.foot + 0.7, b.d / 2 + 0.004], [-0.36, b.foot + 0.7, b.d / 2 + 0.004]);
      else o.poly('yard_things_fan', K.circle(0.31, 8).map(([x, z]) => [x, y, -z]));
    } else if (v === 2) for (let i = 0; i < 6; i++) { K.box(o, 'yard_things_wood_dark', b.w - 0.06, 0.09, b.d - 0.1, { bevel: 0, open: '-y+y', at: [0, i * b.one, 0] }); K.box(o, 'yard_things_wood', b.w, 0.05, b.d, { bevel: 0, at: [0, i * b.one + 0.09, 0] }); }
    else for (let i = 0; i < 4; i++) K.box(o, 'yard_things_crate', b.w - (i % 2) * 0.03, b.one - 0.02, b.d - (i % 2) * 0.03, { bevel: 0, at: [0, i * b.one, 0] });
  },
  far(o, v) { const b = boxOf(v); K.box(o, v < 2 ? 'yard_things_case' : v === 2 ? 'yard_things_wood' : 'yard_things_crate', b.w, b.h, b.d, { bevel: 0, at: [0, b.foot ?? 0, 0] }); },
} };

const BALLPARK = 'relation/18354422'; // the hole in its outline is the field, no courtyard
// doors that only the close models draw (tools/closeup/fronts_centre.py), x z: the wall beside them is kept free
const DOORS = [[-65.5, -120.6], [-62.7, -120], [-45.6, -86.6], [-42.3, -86.1], [-0.5, -145.4], [-1.9, -79.4], [20.6, -84.7], [37.8, -124.8], [51.5, -114.4], [-178.6, -132.9],
  [414.1, 19.6], [416.2, 19.9]]; // the last two: the glazed pairs in the south-east recess of 665 Commonwealth Avenue

export function place(P) {
  const cover = P.ground.cover; if (!cover) return;
  const groups = [], near = (p, r) => groups.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < r), blocked = (x, z) => !P.collision.isFree(x, z, 0.04);
  /** a bay with a car stands in this box */
  const bays = new Map(), key = (x, z) => Math.floor(x / 6) * 100003 + Math.floor(z / 6); for (const b of cover.stalls) { const k = key(b.x, b.z); if (!bays.has(k)) bays.set(k, []); bays.get(k).push(b); }
  const inBay = (x, z, r) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const b of bays.get(key(x + 6 * i, z + 6 * j)) ?? []) { const dx = x - b.x, dz = z - b.z, s = Math.sin(b.h), c = Math.cos(b.h); if (Math.abs(dx * c - dz * s) < 1.3 + r && Math.abs(dx * s + dz * c) < 2.7 + r) return true; } return false; };
  /** from the wall outward, and to both sides: a street before the next wall means this is a front */
  const front = (x, z, nx, nz) => [[0, 1], [0.6, 0.8], [-0.6, 0.8]].some(([a, b]) => faces(x, z, nx * b - nz * a, nz * b + nx * a));
  const faces = (x, z, nx, nz) => { for (let d = 2; d < 30; d += 1.2) { const a = x + nx * d, b = z + nz * d; if ((P.street(a, b)?.d ?? 9) < 1) return true; if (d > 3 && blocked(a, b)) return false; } return false; };
  // the paving by kind, found by 40 m squares
  const squares = new Map(), sq = (a, b) => Math.floor(a / 40) * 100003 + Math.floor(b / 40);
  for (const kind of ['court', 'lot']) for (const rings of cover.areas[kind]) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; const r = rings[0]; for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); z0 = Math.min(z0, r[i + 1]); z1 = Math.max(z1, r[i + 1]); }
    for (let a = Math.floor(x0 / 40); a <= x1 / 40; a++) for (let b = Math.floor(z0 / 40); b <= z1 / 40; b++) { const k = a * 100003 + b; if (!squares.has(k)) squares.set(k, []); squares.get(k).push({ kind, rings }); }
  }
  const pavedAt = (x, z) => squares.get(sq(x, z))?.find((q) => P.inRings(q.rings, x, z))?.kind ?? null;
  for (const house of P.collision.solids) if (!(house.base > 0.5) && house.top > 2.4) /* no planter, no garden wall */ for (const ring of (house.osm === BALLPARK ? house.rings.slice(0, 1) : house.rings) ?? []) for (let i = 0; i < ring.length; i += 2) {
    const k = (i + 2) % ring.length, ax = ring[i], az = ring[i + 1], L = Math.hypot(ring[k] - ax, ring[k + 1] - az); if (L < 2.5) continue;
    const ux = (ring[k] - ax) / L, uz = (ring[k + 1] - az) / L, n = Math.max(1, Math.floor(L / 6));
    for (let j = 0; j < n; j++) {
      const t = ((j + 0.5) / n) * L, mx = ax + ux * t, mz = az + uz * t, R = (w) => rand(id, mx, mz, w); if (R('here') > 0.5) continue;
      const g = blocked(mx - uz * 0.6, mz + ux * 0.6) ? -1 : 1, nx = -uz * g, nz = ux * g, kind = pavedAt(mx + nx * 0.9, mz + nz * 0.9); // the side to stand on
      if (!kind) continue;
      if (DOORS.some((d) => Math.hypot(d[0] - mx, d[1] - mz) < 3.4)) continue;
      let out = 0; while (out < 0.55 && blocked(mx + nx * out, mz + nz * out)) out += 0.04; // what stops a walker begins a little before the wall
      if (out >= 0.55) continue;
      const wx = mx + nx * out, wz = mz + nz * out;
      if (near([wx, wz], 26) || (P.collision.solidAt(mx - nx * 0.4, mz - nz * 0.4)?.plain && R('plain') > 0.35) || P.street(wx, wz) || front(wx, wz, nx, nz) || metcalfZone(wx, wz) || cdsZone(wx, wz)) continue;
      const what = R('what'), tx = nz, tz = -nx, h = P.headingOf(nx, nz); let a = 0, got = 0;
      const put = (t, v, b, gap, turn = 0) => {
        const back = b.d / 2 + gap, px = wx + nx * back + tx * a, pz = wz + nz * back + tz * a;
        const way = b.d / 2 + 0.55; if (blocked(px + nx * way, pz + nz * way) || !P.collision.isFree(px + nx * way, pz + nz * way, 0.45)) return; // room to walk past
        if (P.collision.solidAt(px, pz) || inBay(px, pz, b.w / 2) || P.opening(px - nx * back, pz - nz * back, b.w / 2) || !blocked(px - nx * (back + 0.25), pz - nz * (back + 0.25)) || !P.room(px, pz, h + turn, b.w + 0.05, b.d, { apart: 0.05 })) return;
        P.addBox(t, px, pz, h + turn, v, b.w, b.d, t === 'yardthing' && v < 2 ? { back: gap + out } : null); got++; // back: how far the wall is behind it
      };
      if (kind === 'lot' && what < 0.3) { put('yardthing', 2, PALLETS, 0.15, 0.1 * (R('t') - 0.5)); a = 1.25; if (R('more') < 0.5) put('yardthing', 3, CRATES, 0.12, 0.2 * (R('t2') - 0.5)); }
      else if (what < 0.62) { const v = R('v') < 0.6 ? 0 : 1, b = boxOf(v), m = 1 + Math.floor(R('n') * 3); for (let q = 0; q < m; q++) { put('yardthing', v, b, 0.32); a += b.w + 0.4; } }
      else { const m = 2 + Math.floor(R('n') * 2.4); for (let q = 0; q < m; q++) { put('alleybin', [2, 4, 3, 2][Math.floor(R(`c${q}`) * 4)], { w: 0.58, d: 0.72 }, 0.12, 0.24 * (R(`t${q}`) - 0.5)); a += 0.68 + 0.14 * R(`g${q}`); } }
      if (got) groups.push([wx, wz]);
    }
  }
}
