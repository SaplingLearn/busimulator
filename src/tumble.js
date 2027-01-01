// One light thing that a car has hit (docs/driving.md, "Hits"): a box of 20 to 60 kg that flies, tumbles, rolls and comes to rest. Pure: no
// three.js, no chance, nothing allocated after createTumbler(). What is loose, and where it is drawn, is the business of src/light-things.js.
//
//   const T = createTumbler(8, world)        world: { ground(x, z, y) -> m, wall(x, z, r, lo, hi, out) -> bool, out: the way out of it (nx, nz) and d, m }
//   T.put(i, x, y, z, h, hx, hy, hz, kg)     it stands at (x, y, z), turned by h; hx, hy, hz: half its width, height and depth
//   T.shove(i, px, py, pz, jx, jy, jz)       a blow of (jx, jy, jz) kg m/s at that point
//   T.step(i, t)                             false: it lies still, and is asleep until the next blow. T.last: how hard it met something, m/s;
//                                            T.walled[i]: there was a wall
//
// Its eight corners meet the ground, three circles along its longest side the walls. One number for its inertia, whichever way it turns: one sees
// no difference in a bin. Energy never grows but for what lifts it out of the ground (a few cm).
export const TUMBLE = {
  step: 1 / 120, g: 9.81,
  back: 0.3, rub: 0.42,     // share of the speed that comes back from the ground or a wall; how much it rubs
  air: 0.12, roll: 1.5,     // 1/s: how fast it stops turning in the air, and on the ground
  rest: 0.14, turns: 0.4, settle: 0.35, // m/s and rad/s and s: then it lies
  top: 17, spins: 13,       // m/s, rad/s: never more
};

export function createTumbler(most, world) {
  const f = () => new Float64Array(most), T = { most, x: f(), y: f(), z: f(), vx: f(), vy: f(), vz: f(), wx: f(), wy: f(), wz: f(), qx: f(), qy: f(), qz: f(), qw: f(), hx: f(), hy: f(), hz: f(), kg: f(), ii: f(), still: f(), awake: new Uint8Array(most), walled: new Uint8Array(most), put, shove, step, axis, low, energy, last: 0 };
  const A = new Float64Array(9), out = world.out; // (the three axes of the box in the world, one after the other)
  function put(i, x, y, z, h, hx, hy, hz, kg) {
    T.hx[i] = hx; T.hy[i] = hy; T.hz[i] = hz; T.kg[i] = kg; T.ii[i] = 1 / (kg * (2 / 9) * (hx * hx + hy * hy + hz * hz)); T.x[i] = x; T.y[i] = y + hy; T.z[i] = z;
    T.qx[i] = T.qz[i] = 0; T.qy[i] = Math.sin(h / 2); T.qw[i] = Math.cos(h / 2); T.vx[i] = T.vy[i] = T.vz[i] = T.wx[i] = T.wy[i] = T.wz[i] = T.still[i] = 0; T.awake[i] = 0;
  }
  /** The axes of box i in `A`: three numbers each, x, y and z of its own. */
  function axis(i) {
    const x = T.qx[i], y = T.qy[i], z = T.qz[i], w = T.qw[i]; A[0] = 1 - 2 * (y * y + z * z); A[1] = 2 * (x * y + w * z); A[2] = 2 * (x * z - w * y); A[3] = 2 * (x * y - w * z); A[4] = 1 - 2 * (x * x + z * z); A[5] = 2 * (y * z + w * x); A[6] = 2 * (x * z + w * y); A[7] = 2 * (y * z - w * x); A[8] = 1 - 2 * (x * x + y * y); return A;
  }
  function shove(i, px, py, pz, jx, jy, jz) {
    const rx = px - T.x[i], ry = py - T.y[i], rz = pz - T.z[i], m = 1 / T.kg[i], k = T.ii[i]; T.vx[i] += jx * m; T.vy[i] += jy * m; T.vz[i] += jz * m; T.wx[i] += (ry * jz - rz * jy) * k; T.wy[i] += (rz * jx - rx * jz) * k; T.wz[i] += (rx * jy - ry * jx) * k;
    const v = Math.sqrt(T.vx[i] ** 2 + T.vy[i] ** 2 + T.vz[i] ** 2), w = Math.sqrt(T.wx[i] ** 2 + T.wy[i] ** 2 + T.wz[i] ** 2); if (v > TUMBLE.top) { const q = TUMBLE.top / v; T.vx[i] *= q; T.vy[i] *= q; T.vz[i] *= q; } if (w > TUMBLE.spins) { const q = TUMBLE.spins / w; T.wx[i] *= q; T.wy[i] *= q; T.wz[i] *= q; }
    T.awake[i] = 1; T.still[i] = 0;
  }
  /** What a thing that stands still does at (rx, ry, rz) from the middle of i, the way out being n: back, and rubbing. The speed they met at. */
  function against(i, rx, ry, rz, nx, ny, nz, back) {
    const m = 1 / T.kg[i], k = T.ii[i], ux = T.vx[i] + T.wy[i] * rz - T.wz[i] * ry, uy = T.vy[i] + T.wz[i] * rx - T.wx[i] * rz, uz = T.vz[i] + T.wx[i] * ry - T.wy[i] * rx, un = ux * nx + uy * ny + uz * nz; if (un >= 0) return 0;
    const ax = ry * nz - rz * ny, ay = rz * nx - rx * nz, az = rx * ny - ry * nx, J = (-un * (1 + (un < -0.8 ? back : 0))) / (m + k * (ax * ax + ay * ay + az * az));
    let sx = ux - un * nx, sy = uy - un * ny, sz = uz - un * nz; const s = Math.sqrt(sx * sx + sy * sy + sz * sz); let jx = nx * J, jy = ny * J, jz = nz * J;
    if (s > 1e-6) { sx /= s; sy /= s; sz /= s; const bx = ry * sz - rz * sy, by = rz * sx - rx * sz, bz = rx * sy - ry * sx, F = Math.min(TUMBLE.rub * J, s / (m + k * (bx * bx + by * by + bz * bz))); jx -= sx * F; jy -= sy * F; jz -= sz * F; }
    T.vx[i] += jx * m; T.vy[i] += jy * m; T.vz[i] += jz * m; T.wx[i] += (ry * jz - rz * jy) * k; T.wy[i] += (rz * jx - rx * jz) * k; T.wz[i] += (rx * jy - ry * jx) * k; return -un;
  }
  /** How far its lowest corner is under its middle, m. */
  function low(i) { const a = axis(i); return Math.abs(a[1]) * T.hx[i] + Math.abs(a[4]) * T.hy[i] + Math.abs(a[7]) * T.hz[i]; }
  function energy(i) { return 0.5 * T.kg[i] * (T.vx[i] ** 2 + T.vy[i] ** 2 + T.vz[i] ** 2) + (0.5 * (T.wx[i] ** 2 + T.wy[i] ** 2 + T.wz[i] ** 2)) / T.ii[i] + T.kg[i] * TUMBLE.g * T.y[i]; }

  function step(i, t) {
    if (!T.awake[i]) return false; const { x, y, z, vx, vy, vz, wx, wy, wz, qx, qy, qz, qw } = T; T.last = 0; T.walled[i] = 0;
    vy[i] -= TUMBLE.g * t; x[i] += vx[i] * t; y[i] += vy[i] * t; z[i] += vz[i] * t;
    const a = wx[i] * t * 0.5, b = wy[i] * t * 0.5, c = wz[i] * t * 0.5, X = qx[i], Y = qy[i], Z = qz[i], W = qw[i]; let x1 = X + a * W + b * Z - c * Y, y1 = Y + b * W + c * X - a * Z, z1 = Z + c * W + a * Y - b * X, w1 = W - a * X - b * Y - c * Z; const L = 1 / Math.sqrt(x1 * x1 + y1 * y1 + z1 * z1 + w1 * w1); qx[i] = x1 * L; qy[i] = y1 * L; qz[i] = z1 * L; qw[i] = w1 * L;
    const M = axis(i), hx = T.hx[i], hy = T.hy[i], hz = T.hz[i];
    // the ground under its middle: the deepest corners first, twice over
    const g = world.ground(x[i], z[i], y[i]), reach = low(i); let on = 0, deep = 0;
    if (y[i] - reach < g) for (let round = 0; round < 2; round++) for (let q = 0; q < 8; q++) {
      const u = q & 1 ? hx : -hx, v = q & 2 ? hy : -hy, w = q & 4 ? hz : -hz, ry = M[1] * u + M[4] * v + M[7] * w, d = g - (y[i] + ry); if (d <= 0) continue; if (!round) { on++; if (d > deep) deep = d; }
      const met = against(i, M[0] * u + M[3] * v + M[6] * w, ry, M[2] * u + M[5] * v + M[8] * w, 0, 1, 0, TUMBLE.back); if (met > T.last) T.last = met;
    }
    if (deep > 0.004) y[i] += (deep - 0.004) * 0.3;
    // walls: circles along its longest side, so wide that no step leaps one
    const k = hy >= hx && hy >= hz ? 3 : hx >= hz ? 0 : 6, long = Math.max(hx, hy, hz), r = Math.max(0.16, Math.min(hx, hy, hz)), e = Math.max(0, long - r), flat = Math.sqrt(M[k] ** 2 + M[k + 2] ** 2) * e, n = flat > 0.12 ? 3 : 1;
    for (let q = 0; q < n; q++) {
      const s = q === 0 ? 0 : q === 1 ? e : -e, rx = M[k] * s, ry = M[k + 1] * s, rz = M[k + 2] * s, py = y[i] + ry; if (!world.wall(x[i] + rx, z[i] + rz, r, py - r * 0.6, py + r * 0.6, out)) continue;
      T.walled[i] = 1; x[i] += out.nx * out.d; z[i] += out.nz * out.d; const met = against(i, rx - out.nx * r, ry, rz - out.nz * r, out.nx, 0, out.nz, TUMBLE.back); if (met > T.last) T.last = met;
    }
    const still = Math.max(0, 1 - (on ? TUMBLE.roll : TUMBLE.air) * t); wx[i] *= still; wy[i] *= still; wz[i] *= still;
    if (on && vx[i] ** 2 + vy[i] ** 2 + vz[i] ** 2 < TUMBLE.rest ** 2 && wx[i] ** 2 + wy[i] ** 2 + wz[i] ** 2 < TUMBLE.turns ** 2) { T.still[i] += t; if (T.still[i] > TUMBLE.settle) { vx[i] = vy[i] = vz[i] = wx[i] = wy[i] = wz[i] = 0; T.awake[i] = 0; return false; } } else T.still[i] = 0;
    return true;
  }
  return T;
}
