// Which of a building's faces the sun's shadow map needs while one is inside. A house's rooms throw their shadow so that the sun comes in
// through the windows only (src/interiors-building.js); of a big one that is 127,000 triangles, and nearly all of them stand where no
// shadow of theirs falls into a room that is in the picture.
//
// So the triangles lie sorted by small boxes (`cellsOf`, in the worker), and a box is drawn only when it, moved away from the sun, meets a
// room in view. That leaves out nothing that could be seen: tools/test_sun_cells.mjs follows rays from the rooms to the sun.
// Which rooms those are changes at a threshold or a turn of the head, not from picture to picture: then the list of corners is written anew.
import * as THREE from 'three';

const SIDE = 7, TALL = 3.2;  // m: a box
const LONG = 12, WIDE = 32;  // m: triangles longer than this lie in boxes of their own, so large, or they would stretch the small ones
const PAD = 1.2;             // m round a room: what stands in its openings, and the soft edge of a shadow
const TURNED = 0.004;        // rad: the sun has moved on by so much

/** Sorts triangles into boxes. index: corners, 3 a triangle; pos: 3 numbers a corner. { index, at: where each box begins in it, and the end; box: 6 numbers each }. */
export function cellsOf(index, pos) {
  const n = index.length / 3, own = new Map(), cell = new Uint32Array(n), many = [];
  for (let t = 0; t < n; t++) {
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let k = 0; k < 3; k++) { const o = index[t * 3 + k] * 3, x = pos[o], y = pos[o + 1], z = pos[o + 2]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    const long = Math.max(x1 - x0, z1 - z0) > LONG ? 1 : 0, s = long ? WIDE : SIDE, f = (v, w) => Math.floor((v / w) + 512);
    const key = ((f((x0 + x1) / 2, s) * 1024 + f((z0 + z1) / 2, s)) * 1024 + f((y0 + y1) / 2, TALL)) * 2 + long;
    let c = own.get(key); if (c === undefined) { own.set(key, c = many.length); many.push(0); }
    cell[t] = c; many[c]++;
  }
  const at = new Uint32Array(many.length + 1), box = new Float32Array(many.length * 6), out = new Uint32Array(index.length);
  for (let c = 0; c < many.length; c++) { at[c + 1] = at[c] + many[c] * 3; box.fill(Infinity, c * 6, c * 6 + 3); box.fill(-Infinity, c * 6 + 3, c * 6 + 6); }
  const next = at.slice();
  for (let t = 0; t < n; t++) for (let k = 0, b = cell[t] * 6; k < 3; k++) {
    const i = index[t * 3 + k]; out[next[cell[t]]++] = i;
    for (let a = 0; a < 3; a++) { const v = pos[i * 3 + a]; if (v < box[b + a]) box[b + a] = v; if (v > box[b + 3 + a]) box[b + 3 + a] = v; }
  }
  return { index: out, at, box };
}
/** The corners 0 .. n - 1, for triangles that have no index. */
export const inOrder = (n) => { const o = new Uint32Array(n); for (let i = 0; i < n; i++) o[i] = i; return o; };

/** Does box `b` (at o), moved along (dx, dy, dz), away from the sun, meet one of the n boxes of `rooms`? */
export function meets(b, o, rooms, n, dx, dy, dz) {
  for (let r = 0; r < n; r++) {
    let t0 = 0, t1 = Infinity;
    for (let a = 0, i = r * 6; a < 3; a++) { // the box shrunk to a point, the room grown by it
      const d = a === 0 ? dx : a === 1 ? dy : dz, lo = rooms[i + a] - b[o + 3 + a], hi = rooms[i + 3 + a] - b[o + a];
      if (Math.abs(d) < 1e-6) { if (lo > 0 || hi < 0) { t1 = -1; break; } continue; }
      const p = lo / d, q = hi / d;
      t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q));
    }
    if (t0 <= t1) return true;
  }
  return false;
}

/** The faces of a house that throw shadows, in boxes, as one geometry. tail: so many corners at its end that are drawn or not as a whole. */
export class SunCells {
  constructor(geometry, { index, at, box }, tail = 0) {
    this.all = index; this.at = at; this.box = box; this.on = new Uint8Array(at.length - 1).fill(1);
    this.body = at.length ? at[at.length - 1] : 0; this.tail = tail; this.n = this.body;
    const all = new Uint32Array(index.length + tail); all.set(index); for (let i = 0; i < tail; i++) all[index.length + i] = index.length + i;
    geometry.setIndex(this.attribute = new THREE.BufferAttribute(all, 1).setUsage(THREE.DynamicDrawUsage)); // (all of it at first)
  }
  /** Choose the boxes for these rooms. True when there are some that were not drawn before. */
  pick(rooms, n, dx, dy, dz) {
    const { on, box, at, all } = this; let more = false, other = false;
    for (let c = 0; c < on.length; c++) { const w = meets(box, c * 6, rooms, n, dx, dy, dz) ? 1 : 0; if (w === on[c]) continue; on[c] = w; other = true; if (w) more = true; }
    if (!other) return false;
    const to = this.attribute.array; let k = 0;
    for (let c = 0; c < on.length; c++) if (on[c]) for (let i = at[c]; i < at[c + 1]; i++) to[k++] = all[i];
    this.n = k; for (let i = 0; i < this.tail; i++) to[k + i] = this.body + i;
    this.attribute.clearUpdateRanges(); this.attribute.addUpdateRange(0, k + this.tail); this.attribute.needsUpdate = true;
    return more;
  }
}

/** Every picture, once it is known which rooms are in view and where the sun stands. key: the sun's light, or the moon's. */
export function createSunCells(renderer) {
  let rooms = new Float32Array(64 * 6), mine = new Float32Array(64 * 6), n = 0, sign = 0, was = 0, x = 0, y = 0, z = 0; // rooms: middle, half sizes; mine: the same as boxes, as the house that is asked stands
  const own = [], dir = new THREE.Vector3(); // own: whose room each is
  const lit = (I) => I?.casters?.visible && I.sun;
  return {
    update(houses, key) {
      n = 0; sign = 0;
      for (const h of houses.values()) {
        const I = h.inside; if (!lit(I)) continue;
        sign = (sign * 31 + I.data.x * 8 | 0) + 7 | 0;
        for (let i = 0; i < I.seen.length; i++) {
          if (!I.seen[i].on) continue;
          sign = Math.imul(sign, 31) + i + 1 | 0;
          if (n * 6 === rooms.length) { const r = rooms; rooms = new Float32Array(r.length * 2); rooms.set(r); mine = new Float32Array(rooms.length); }
          const r = I.data.rooms[i], b = r.box, hx = (b.x1 - b.x0) / 2 + PAD, hz = (b.z1 - b.z0) / 2 + PAD, mx = (b.x0 + b.x1) / 2, mz = (b.z0 + b.z1) / 2;
          rooms[n * 6] = I.data.x + mx * I.cos + mz * I.sin; rooms[n * 6 + 1] = r.y - PAD; rooms[n * 6 + 2] = I.data.z - mx * I.sin + mz * I.cos;
          rooms[n * 6 + 3] = hx; rooms[n * 6 + 4] = r.y + r.h + PAD; rooms[n * 6 + 5] = hz; own[n++] = I;
        }
      }
      if (!n || !(key.intensity > 0.001)) { was = 0; return; }
      dir.copy(key.target.position).sub(key.position).normalize();
      if (sign === was && Math.abs(dir.x - x) + Math.abs(dir.y - y) + Math.abs(dir.z - z) < TURNED) return;
      was = sign; x = dir.x; y = dir.y; z = dir.z;
      let more = false;
      for (const h of houses.values()) {
        const I = h.inside; if (!lit(I)) continue;
        for (let i = 0; i < n; i++) {
          const J = own[i], o = i * 6, wx = rooms[o] - I.data.x, wz = rooms[o + 2] - I.data.z, c = Math.abs(I.cos * J.cos + I.sin * J.sin), s = Math.abs(I.sin * J.cos - I.cos * J.sin);
          const cx = wx * I.cos - wz * I.sin, cz = wx * I.sin + wz * I.cos, hx = rooms[o + 3] * c + rooms[o + 5] * s, hz = rooms[o + 3] * s + rooms[o + 5] * c;
          mine[o] = cx - hx; mine[o + 1] = rooms[o + 1]; mine[o + 2] = cz - hz; mine[o + 3] = cx + hx; mine[o + 4] = rooms[o + 4]; mine[o + 5] = cz + hz;
        }
        const dx = x * I.cos - z * I.sin, dz = x * I.sin + z * I.cos;
        for (let k = 0; k < 2; k++) more = I.sun[k].pick(mine, n, dx, y, dz) || more;
      }
      if (more) renderer.shadowMap.needsUpdate = true; // (low and medium keep the map for a picture)
    },
  };
}
