// What happens when cars run into something (docs/driving.md, "Hits"): bodies in the plane with a mass and a moment of inertia, one blow at
// the point where they touch, and tyres that take the rest away again. Pure: no three.js, no picture, no chance; nothing is allocated after
// createBodies(). Who is a body, and when, is the business of src/loose.js and src/driving.js.
//
//   const B = createBodies(48)
//   i = B.put(x, z, h, hl, hw, kg, grip)        a body at rest; B.free(i) when it is done with
//   B.x .z .h .vx .vz .w (rad/s, to the left over 0) .hl .hw .im (1/kg, 0: nothing moves it) .ii
//   meet(ax, az, ah, ahl, ahw, bx, bz, bh, bhl, bhw, M)   -> how deep two boxes stand in each other, m; M: the way out for the first
//                                                (nx, nz) and where they touch, one point or two (n, px, pz, qx, qz)
//   B.blow(i, j, px, pz, nx, nz, ux, uz)         one blow at (px, pz), n: the way out for i; j < 0: into something that stands, or that drives
//                                                at (ux, uz) whatever happens. Returns the speed they met at, m/s (0: they part already)
//   B.hit(i, j, M, ux, uz)                       the same where meet() says: two sides flat on each other get it in the middle of where they touch
//   B.hold(i, t)                                 what the tyres of a car that nobody drives do in t seconds
//
// A blow: along n so much that they part at `bounce()` times the speed they met at, then sideways against the rubbing, at most RUB times that.
// Both take energy away or leave it, never add any. Heading: forward is (-sin h, -cos h), to the right (cos h, -sin h).

export const IMPACT = {
  rub: 0.36,                     // metal and rubber on a wall or on each other
  soft: 0.3, hard: 0.055,        // share of the speed that comes back: slow (2 m/s), and very fast
  fades: 7, quiet: 0.55,         // m/s: how soon it goes from one to the other; slower than this they just lean on each other
  locked: 4.8, aside: 6.6,       // m/s^2: a parked car along its wheels (in gear and with the brake on, not all four held) and across them
  braked: 6.6,                   // ... along them with the driver's foot on the brake
  rest: 0.03, turns: 0.03,       // m/s and rad/s under which it stands
  step: 1 / 120, far: 0.14,      // s and m of one step at most
};
/** kg, by the kinds of src/car-pace.js. */
export const WEIGHT = { small: 1250, sedan: 1550, wagon: 1650, suv: 2050, pickup: 2200, van: 2300, truck: 6200, bus: 13500 };

/** The share of the closing speed v (m/s) that comes back. */
export function bounce(v) {
  const I = IMPACT; if (v <= I.quiet) return 0;
  return (I.hard + I.soft * Math.exp(-v / I.fades)) * Math.min(1, (v - I.quiet) / 0.6);
}
/** So many steps for dt seconds at v m/s: none is longer than IMPACT.step, in none does anything go farther than IMPACT.far. */
export const stepsFor = (dt, v) => Math.max(1, Math.ceil(dt / IMPACT.step - 1e-6), Math.ceil((v * dt) / IMPACT.far - 1e-6));
/** The inertia of a box of that size about its middle for each kilogram, m^2. */
export const inertia = (hl, hw) => (hl * hl + hw * hw) / 3;

// ---- two boxes ---------------------------------------------------------------------------------------------------------
export const contact = () => ({ nx: 0, nz: 0, n: 0, px: 0, pz: 0, qx: 0, qz: 0 });
/** See above. 0: they do not touch (M is not written then). */
export function meet(ax, az, ah, al, aw, bx, bz, bh, bl, bw, M) {
  const dx = ax - bx, dz = az - bz, ra = al + aw + bl + bw; if (dx > ra || -dx > ra || dz > ra || -dz > ra) return 0;
  const sa = Math.sin(ah), ca = Math.cos(ah), sb = Math.sin(bh), cb = Math.cos(bh), c = Math.abs(ca * cb + sa * sb), q = Math.abs(sa * cb - ca * sb);
  const f = -dx * sa - dz * ca, s = dx * ca - dz * sa, u = -dx * sb - dz * cb, v = dx * cb - dz * sb; // the way from b to a along the axes of each
  const p0 = al + bl * c + bw * q - Math.abs(f), p1 = aw + bl * q + bw * c - Math.abs(s), p2 = bl + al * c + aw * q - Math.abs(u), p3 = bw + al * q + aw * c - Math.abs(v);
  if (p0 <= 0 || p1 <= 0 || p2 <= 0 || p3 <= 0) return 0;
  // the axis that parts them best; a hair of favour for the first, so that it does not change from step to step
  let pen = p0, axis = 0; if (p1 < pen - 1e-4) { pen = p1; axis = 1; } if (p2 < pen - 1e-4) { pen = p2; axis = 2; } if (p3 < pen - 1e-4) { pen = p3; axis = 3; }
  let nx, nz; if (axis === 0) { const t = f < 0 ? -1 : 1; nx = -sa * t; nz = -ca * t; } else if (axis === 1) { const t = s < 0 ? -1 : 1; nx = ca * t; nz = -sa * t; } else if (axis === 2) { const t = u < 0 ? -1 : 1; nx = -sb * t; nz = -cb * t; } else { const t = v < 0 ? -1 : 1; nx = cb * t; nz = -sb * t; }
  M.nx = nx; M.nz = nz;
  // where: the side of the other one that faces this way, cut to the width of the face it lies on
  const mine = axis < 2, rx = mine ? ax : bx, rz = mine ? az : bz, rs = mine ? sa : sb, rc = mine ? ca : cb, ix = mine ? bx : ax, iz = mine ? bz : az, is = mine ? sb : sa, ic = mine ? cb : ca, il = mine ? bl : al, iw = mine ? bw : aw;
  const ox = mine ? -nx : nx, oz = mine ? -nz : nz, along = (axis & 1) === 0, face = along ? (mine ? al : bl) : (mine ? aw : bw), half = along ? (mine ? aw : bw) : (mine ? al : bl); // (ox, oz): out of the face
  const tx = along ? rc : -rs, tz = along ? -rs : -rc; // along the face
  const df = -(-ox * is - oz * ic), ds = -(ox * ic - oz * is), lie = Math.abs(df) >= Math.abs(ds); // which of the other's sides looks at the face
  let x0, z0, x1, z1; if (lie) { const t = df < 0 ? -1 : 1, cx = ix - is * il * t, cz = iz - ic * il * t; x0 = cx + ic * iw; z0 = cz - is * iw; x1 = cx - ic * iw; z1 = cz + is * iw; } else { const t = ds < 0 ? -1 : 1, cx = ix + ic * iw * t, cz = iz - is * iw * t; x0 = cx - is * il; z0 = cz - ic * il; x1 = cx + is * il; z1 = cz + ic * il; }
  let t0 = (x0 - rx) * tx + (z0 - rz) * tz, t1 = (x1 - rx) * tx + (z1 - rz) * tz; if (t0 > t1) { let k = t0; t0 = t1; t1 = k; k = x0; x0 = x1; x1 = k; k = z0; z0 = z1; z1 = k; }
  const span = t1 - t0; if (span > 1e-6) { const a = Math.max(0, Math.min(1, (-half - t0) / span)), b = Math.max(0, Math.min(1, (half - t0) / span)), ex = x1 - x0, ez = z1 - z0; x1 = x0 + ex * b; z1 = z0 + ez * b; x0 += ex * a; z0 += ez * a; }
  const d0 = (x0 - rx) * ox + (z0 - rz) * oz - face, d1 = (x1 - rx) * ox + (z1 - rz) * oz - face; // (under 0: inside)
  // both, where the two lie flat on each other; else only the one that is deeper in
  if (Math.abs(d0 - d1) < 0.03) { M.n = 2; M.px = x0; M.pz = z0; M.qx = x1; M.qz = z1; } else { M.n = 1; M.px = d0 < d1 ? x0 : x1; M.pz = d0 < d1 ? z0 : z1; }
  return pen;
}
/** A circle at (x, z), r wide, in a box: how deep; M as above, n the way out for the box. */
export function meetRound(ax, az, ah, al, aw, x, z, r, M) {
  const dx = x - ax, dz = z - az, sn = Math.sin(ah), cs = Math.cos(ah), f = -dx * sn - dz * cs, s = dx * cs - dz * sn, cf = f < -al ? -al : f > al ? al : f, cr = s < -aw ? -aw : s > aw ? aw : s;
  let ef = f - cf, es = s - cr, d = Math.sqrt(ef * ef + es * es), pen; if (d >= r) return 0;
  if (d > 1e-6) { pen = r - d; ef /= -d; es /= -d; } else { const a = al - Math.abs(f), b = aw - Math.abs(s); if (a < b) { pen = a + r; ef = f > 0 ? -1 : 1; es = 0; } else { pen = b + r; ef = 0; es = s > 0 ? -1 : 1; } }
  M.nx = -ef * sn + es * cs; M.nz = -ef * cs - es * sn; M.n = 1; M.px = ax - cf * sn + cr * cs; M.pz = az - cf * cs - cr * sn; return pen;
}

// ---- the bodies ----------------------------------------------------------------------------------------------------------
export function createBodies(most = 48) {
  const f = () => new Float64Array(most), B = { most, n: 0, on: new Uint8Array(most), x: f(), z: f(), h: f(), vx: f(), vz: f(), w: f(), hl: f(), hw: f(), im: f(), ii: f(), along: f(), across: f(), still: f(), put, free, weigh, blow, hit, hold, energy, last: 0 };
  /** n: the highest place in use and one. -1: full. */
  function put(x, z, h, hl, hw, kg, along = IMPACT.locked, across = IMPACT.aside, at = -1) {
    let i = at; if (i < 0) { i = 0; while (i < most && B.on[i]) i++; if (i >= most) return -1; }
    B.on[i] = 1; B.n = Math.max(B.n, i + 1); B.x[i] = x; B.z[i] = z; B.h[i] = h; B.vx[i] = B.vz[i] = B.w[i] = B.still[i] = 0; B.hl[i] = hl; B.hw[i] = hw; B.along[i] = along; B.across[i] = across; weigh(i, kg); return i;
  }
  /** kg Infinity: nothing moves it. */
  function weigh(i, kg) { B.im[i] = kg < Infinity ? 1 / kg : 0; B.ii[i] = kg < Infinity ? 1 / (kg * inertia(B.hl[i], B.hw[i])) : 0; }
  function free(i) { B.on[i] = 0; while (B.n > 0 && !B.on[B.n - 1]) B.n--; }
  /** J, of the driving and the turning. */
  function energy(i) { return B.im[i] ? (0.5 * (B.vx[i] ** 2 + B.vz[i] ** 2)) / B.im[i] + (0.5 * B.w[i] ** 2) / B.ii[i] : 0; }

  function blow(i, j, px, pz, nx, nz, ux = 0, uz = 0, rub = IMPACT.rub) {
    const { x, z, vx, vz, w, im, ii } = B, rx = px - x[i], rz = pz - z[i], o = j >= 0, sx = o ? px - x[j] : 0, sz = o ? pz - z[j] : 0, mj = o ? im[j] : 0, kj = o ? ii[j] : 0;
    let dx = vx[i] + w[i] * rz - (o ? vx[j] + w[j] * sz : ux), dz = vz[i] - w[i] * rx - (o ? vz[j] - w[j] * sx : uz); // how the point of i moves as j sees it
    const met = -(dx * nx + dz * nz); B.last = 0; if (met <= 0) return 0;
    const an = rz * nx - rx * nz, bn = sz * nx - sx * nz, mass = im[i] + mj + ii[i] * an * an + kj * bn * bn; if (!(mass > 0)) return 0;
    const J = (met * (1 + bounce(met))) / mass;
    vx[i] += nx * J * im[i]; vz[i] += nz * J * im[i]; w[i] += an * J * ii[i]; if (o) { vx[j] -= nx * J * mj; vz[j] -= nz * J * mj; w[j] -= bn * J * kj; }
    // the rubbing: against what is left of the sliding, never past it
    const tx = -nz, tz = nx; dx = vx[i] + w[i] * rz - (o ? vx[j] + w[j] * sz : ux); dz = vz[i] - w[i] * rx - (o ? vz[j] - w[j] * sx : uz);
    const slip = dx * tx + dz * tz, at = rz * tx - rx * tz, bt = sz * tx - sx * tz, m2 = im[i] + mj + ii[i] * at * at + kj * bt * bt; let R = -slip / m2; const top = rub * J; if (R > top) R = top; else if (R < -top) R = -top;
    vx[i] += tx * R * im[i]; vz[i] += tz * R * im[i]; w[i] += at * R * ii[i]; if (o) { vx[j] -= tx * R * mj; vz[j] -= tz * R * mj; w[j] -= bt * R * kj; }
    B.last = Math.sqrt(J * J + R * R); return met; // (B.last: how hard it was, kg m/s)
  }

  /** See above. Flat on each other: first the middle, then the end that still comes closer because they turn (never both: so it does not matter which is asked first). */
  function hit(i, j, M, ux = 0, uz = 0) {
    if (M.n < 2) return blow(i, j, M.px, M.pz, M.nx, M.nz, ux, uz);
    let met = blow(i, j, (M.px + M.qx) / 2, (M.pz + M.qz) / 2, M.nx, M.nz, ux, uz), hard = B.last; const a = blow(i, j, M.px, M.pz, M.nx, M.nz, ux, uz); hard += B.last; const b = blow(i, j, M.qx, M.qz, M.nx, M.nz, ux, uz); hard += B.last;
    B.last = hard; if (a > met) met = a; return b > met ? b : met;
  }

  /** Four tyres that slide or are held: along the wheels less than across them, and against the turning. True: it moves still. */
  function hold(i, t) {
    const { vx, vz, w, h, hl, hw } = B, sn = Math.sin(h[i]), cs = Math.cos(h[i]), f = -vx[i] * sn - vz[i] * cs, s = vx[i] * cs - vz[i] * sn, arm = hl[i] * 0.6, y = w[i] * arm; // (the wheels are some 0.6 of its half length from the middle)
    const v = Math.sqrt(f * f + s * s + y * y); if (v < 1e-9) { vx[i] = vz[i] = w[i] = 0; return false; }
    const kf = Math.max(0, 1 - (B.along[i] * t) / v), ks = Math.max(0, 1 - (B.across[i] * t) / v), ky = Math.max(0, 1 - (B.across[i] * t * ((arm * arm) / inertia(hl[i], hw[i]))) / v), F = f * kf, S = s * ks;
    w[i] *= ky; vx[i] = -F * sn + S * cs; vz[i] = -F * cs - S * sn;
    if (F * F + S * S < IMPACT.rest * IMPACT.rest && Math.abs(w[i]) < IMPACT.turns) { vx[i] = vz[i] = w[i] = 0; return false; } return true;
  }
  return B;
}
