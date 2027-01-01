// Moving things that other moving things must not run into: cars, buses, trains, people, bikes
// and the player. Rebuilt every frame, read one frame late.
//
// Each system ADDS its own bodies during its update and READS everyone's bodies from the frame
// before (double buffered, so update order does not matter and nobody sees a half-built list).
// main.js calls swap() once per frame before the systems run, then adds the player.
//
//   obstacles.addCircle(x, z, r, vx, vz, kind, y)      y: how high it stands (on a raised bridge), else 0;
//                                                   NaN: not known, it is in everyone's way
//   obstacles.addBox(x, z, heading, halfLength, halfWidth, vx, vz, kind, y, open, id)   open: 1 a bus at its stop, doors open, 2 DRIVEN;
//                                                                           id: which one it is, for who pushes it (src/loose.js): k + 1 parked
//                                                                           car k, -(i + 1) the vehicle in slot i of the traffic, 0 nobody asks
//                                                                           heading as in collision.js:
//                                                                           forward = (-sin h, -cos h)
//   obstacles.count, .x .z .r .hl .hw .heading .vx .vz .kind .open .id (typed arrays of LAST frame's bodies;
//       for a circle hl = hw = r; r of a box is its bounding radius)
//   obstacles.added       the same fields, of what this frame has added so far: for who is set down anew, after a leap
//   obstacles.forNear(x, z, radius, fn)    fn(i) for last frame's bodies whose bounds reach the disc
//   obstacles.blocked(x, z, r, ignoreKind?, y?) -> index of a body overlapping the circle, or -1
//   obstacles.sweep(x0, z0, x, z, r, out, ignoreKind, y, flies?)   the same for who comes from (x0, z0): through no body, however long the picture
//   obstacles.pushOut(x, z, r, out, ignoreKind?, y?) -> out {x, z, hit}: the circle moved out of every body
//                                                   (y given: not out of those a storey above or below)
//
// No allocation after construction.

/** In `open` of a car: the player drives it (src/driving.js). Walkers step out of its way, birds know him. */
export const DRIVEN = 2;
export const KIND = { player: 0, person: 1, bike: 2, car: 3, bus: 4, train: 5, other: 6 };
const CAPACITY = 2048;
/** Metres: two things whose heights differ by more pass over and under each other. */
export const STOREY = 2.5;
const SWEEP = 0.25, WEDGED = 0.02, TOPS = [-9, -9, -9, 1.5, 3, 3.4, 1.2]; // m: a step of sweep(); so deep between two of them: no farther; by kind, over that one flies (people: always)

function makeBuffer() {
  return {
    count: 0,
    x: new Float32Array(CAPACITY), z: new Float32Array(CAPACITY), r: new Float32Array(CAPACITY),
    hl: new Float32Array(CAPACITY), hw: new Float32Array(CAPACITY), heading: new Float32Array(CAPACITY),
    vx: new Float32Array(CAPACITY), vz: new Float32Array(CAPACITY), kind: new Uint8Array(CAPACITY),
    box: new Uint8Array(CAPACITY), y: new Float32Array(CAPACITY), open: new Uint8Array(CAPACITY), id: new Int32Array(CAPACITY),
  };
}

export function createObstacles() {
  let read = makeBuffer(), write = makeBuffer(), air = false;
  const o = {
    KIND,
    get count() { return read.count; },
    get x() { return read.x; }, get z() { return read.z; }, get r() { return read.r; },
    get hl() { return read.hl; }, get hw() { return read.hw; }, get heading() { return read.heading; },
    get vx() { return read.vx; }, get vz() { return read.vz; }, get kind() { return read.kind; },
    get box() { return read.box; }, get y() { return read.y; }, get open() { return read.open; }, get id() { return read.id; },

    get added() { return write; },

    /** main.js only: last frame's writes become this frame's reads. */
    swap() { const t = read; read = write; write = t; write.count = 0; },

    addCircle(x, z, r, vx = 0, vz = 0, kind = KIND.other, y = 0) {
      const i = write.count; if (i >= CAPACITY) return -1;
      write.x[i] = x; write.z[i] = z; write.r[i] = r; write.hl[i] = r; write.hw[i] = r; write.heading[i] = 0;
      write.vx[i] = vx; write.vz[i] = vz; write.kind[i] = kind; write.box[i] = 0; write.y[i] = y; write.open[i] = 0; write.id[i] = 0; write.count = i + 1; return i;
    },
    addBox(x, z, heading, halfLength, halfWidth, vx = 0, vz = 0, kind = KIND.other, y = 0, open = 0, id = 0) {
      const i = write.count; if (i >= CAPACITY) return -1;
      write.x[i] = x; write.z[i] = z; write.r[i] = Math.hypot(halfLength, halfWidth); write.hl[i] = halfLength; write.hw[i] = halfWidth;
      write.heading[i] = heading; write.vx[i] = vx; write.vz[i] = vz; write.kind[i] = kind; write.box[i] = 1; write.y[i] = y; write.open[i] = open; write.id[i] = id; write.count = i + 1; return i;
    },

    forNear(x, z, radius, fn) {
      for (let i = 0; i < read.count; i++) {
        const dx = read.x[i] - x, dz = read.z[i] - z, rr = radius + read.r[i];
        if (dx * dx + dz * dz <= rr * rr) fn(i);
      }
    },

    /** Signed penetration of circle (x,z,r) into body i; > 0 means overlapping. Writes the push
     *  direction (unit, away from the body) into nx/nz on `tmp`. */
    blocked(x, z, r, ignoreKind = -1, y = NaN) {
      for (let i = 0; i < read.count; i++) {
        if (read.kind[i] === ignoreKind || Math.abs(read.y[i] - y) > STOREY) continue;
        if (depth(i, x, z, r) > 0) return i;
      }
      return -1;
    },

    /** The way from (x0, z0) to (x, z) in steps, out of every body at each: who goes 1.4 m in a picture comes to stand before the car, not behind it.
     *  flies: only what is as high as he is, and people not (src/falls.js). */
    sweep(x0, z0, x, z, r, out, ignoreKind = -1, y = NaN, flies = false) {
      const D = Math.sqrt((x - x0) ** 2 + (z - z0) ** 2), n = D < SWEEP || D > 12 ? 1 : Math.ceil(D / SWEEP), dx = (x - x0) / n, dz = (z - z0) / n; let hit = -1; if (n === 1) { x0 = x - dx; z0 = z - dz; } air = flies;
      out.x = x0; out.z = z0; for (let q = 0; q < n; q++) { const px = out.x, pz = out.z; o.pushOut(px + dx, pz + dz, r, out, ignoreKind, y); if (out.hit < 0) continue; hit = out.hit;
        if (D <= 12) { const e = inside(out.x, out.z, r, ignoreKind, y); if (e > WEDGED && e >= inside(px, pz, r, ignoreKind, y)) { out.x = px; out.z = pz; break; } } } air = false; out.hit = hit; return out;
    },
    pushOut(x, z, r, out, ignoreKind = -1, y = NaN) {
      out.x = x; out.z = z; out.hit = -1;
      for (let pass = 0; pass < 3; pass++) {
        let moved = false;
        for (let i = 0; i < read.count; i++) {
          if (read.kind[i] === ignoreKind || Math.abs(read.y[i] - y) > STOREY || (air && y - read.y[i] > TOPS[read.kind[i]])) continue;
          const d = depth(i, out.x, out.z, r);
          if (d > 0) {
            if (read.kind[i] === KIND.train || read.kind[i] === KIND.bike) aside(i, out.x, out.z);
            out.x += tmp.nx * d; out.z += tmp.nz * d; out.hit = i; moved = true;
          }
        }
        if (!moved) break;
      }
      return out;
    },
  };

  const tmp = { nx: 0, nz: 0 };
  /** How deep a circle there is in the worst of them, m: two cars that stand in a V push him to and fro, and he would work his way in between. */
  function inside(x, z, r, ignoreKind, y) {
    let worst = 0; for (let i = 0; i < read.count; i++) { if (read.kind[i] === ignoreKind || Math.abs(read.y[i] - y) > STOREY || (air && y - read.y[i] > TOPS[read.kind[i]])) continue; const d = depth(i, x, z, r); if (d > worst) worst = d; } return worst;
  }
  /** Before the nose of a train or the wheel of a bike, or behind: out to the side as well, or he would be carried along before it for as long as it runs. */
  function aside(i, x, z) {
    const h = read.heading[i], c = Math.cos(h), s = Math.sin(h);
    if (Math.abs(tmp.nx * s + tmp.nz * c) < 0.7) return;
    const side = (x - read.x[i]) * c - (z - read.z[i]) * s < 0 ? -1 : 1;
    tmp.nx += c * side; tmp.nz -= s * side;
  }
  function depth(i, x, z, r) {
    const dx = x - read.x[i], dz = z - read.z[i];
    const reach = r + read.r[i];
    if (dx * dx + dz * dz > reach * reach) return 0;
    if (!read.box[i]) {
      const d = Math.hypot(dx, dz) || 1e-6;
      tmp.nx = dx / d; tmp.nz = dz / d;
      return reach - d;
    }
    // box: into its own frame (forward = (-sin h, -cos h), right = (cos h, -sin h))
    const h = read.heading[i], s = Math.sin(h), c = Math.cos(h);
    const f = -dx * s - dz * c, rt = dx * c - dz * s;
    const hl = read.hl[i], hw = read.hw[i];
    const cf = Math.max(-hl, Math.min(hl, f)), cr = Math.max(-hw, Math.min(hw, rt));
    let ef = f - cf, er = rt - cr;
    let d = Math.hypot(ef, er), pen;
    if (d > 1e-6) { if (d >= r) return 0; pen = r - d; ef /= d; er /= d; }
    else { // centre inside the box: leave by the nearest side
      const pf = hl - Math.abs(f), pr = hw - Math.abs(rt);
      if (pf < pr) { ef = Math.sign(f) || 1; er = 0; pen = pf + r; } else { ef = 0; er = Math.sign(rt) || 1; pen = pr + r; }
    }
    tmp.nx = -ef * s + er * c; tmp.nz = -ef * c - er * s;
    return pen;
  }
  return o;
}
