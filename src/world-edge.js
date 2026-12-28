// Where the player's world ends: one closed outline round the part of the city that is really built. Data and
// arithmetic only, no three.js: the game, the tests and the bakes read it.
//
//   Commonwealth Avenue from Packard's Corner to the end of the fronts at Charlesgate, both sides of the campus, Bay State
//   Road, Cummington Mall, the western campus up to the railway, the southern one round Beacon Street, the river path on
//   the Boston side and the bridge up to the Cambridge bank. Not in it: the ballpark and what lies south of the turnpike.
//
// It follows sidewalks, alleys, fences and the water, and nothing is drawn there. It holds for the player only, on foot, on the
// bike and in the air (src/collision.js `forPlayer`); cars, trams and people cross it as if it were not there. What lies outside
// is scenery: src/beyond.js draws the town round the map, `beyond()` says what may be left out before that.
//
// To move the border change BORDER, then: node tools/test_edge.mjs, npm run robot -- --near x,z,60 at the place.
// World metres, x east, z SOUTH.

export const BORDER = [
  // the west end: Malvern Street, the back of the big halls, the railway
  [-1443, -390], [-1427, -482], [-1414, -500], [-1404, -564],
  [-1365, -557], [-1265, -541], [-1165, -521], [-1090, -505], [-1012, -489], [-960, -474], [-905, -462],
  // over the turnpike and out onto the river
  [-862, -545], [-800, -545], [-720, -470], [-620, -385], [-480, -318], [-400, -300],
  // the bridge, up to the Cambridge bank
  [-310, -332], [-215, -332],
  [-150, -300], [0, -285], [300, -270], [600, -268], [900, -215], [1060, -195], [1140, -225],
  // Charlesgate
  [1178, -172], [1204, -60], [1206, 20], [1205, 130], [1204, 214],
  // the fence above the turnpike, Brookline Avenue's bridge, the south side of Beacon Street
  [1194, 222], [880, 228], [856, 216], [836, 206], [806, 243], [700, 246], [602, 246], [540, 268], [482, 292],
  [420, 314], [354, 338], [360, 370], [237, 412], [215, 430], [60, 452], [38, 436],
  // St Mary's Street, the street behind Mountfort Street, the ramps of the bridge
  [15, 332], [37, 200], [-130, 176], [-230, 160], [-228, 104], [-304, 90], [-313, 64],
  // Dummer Street and the alleys behind the southern fronts
  [-530, 27], [-700, 3], [-885, -27], [-905, -34], [-905, -91], [-1046, -115], [-1128, -113], [-1162, -127], [-1228, -136],
  [-1262, -138], [-1314, -144], [-1325, -158], [-1367, -163], [-1398, -130], [-1423, -141], [-1440, -156], [-1462, -190],
  // before the east doors of the food hall at Malvern Street; 2 m farther west the drawn ground ends
  [-1466.5, -222], [-1466.5, -268], [-1455.3, -285],
];

/** How far (m) from the border a move outward begins to fade, per m/s of it: a glide to a stop, no blow. */
const GLIDE = 0.28;

/** poly: [[x, z], ...], closed, any winding. */
export function createEdge(poly = BORDER) {
  const n = poly.length, ax = new Float64Array(n), az = new Float64Array(n), ex = new Float64Array(n), ez = new Float64Array(n), inv = new Float64Array(n);
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  poly.forEach(([x, z], i) => {
    const [bx, bz] = poly[(i + 1) % n];
    ax[i] = x; az[i] = z; ex[i] = bx - x; ez[i] = bz - z; inv[i] = 1 / (ex[i] * ex[i] + ez[i] * ez[i]);
    minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
  });
  const C = { x: 0, z: 0 }; // the nearest point of the border, of the last distance()

  function inside(x, z) {
    if (x < minX || x > maxX || z < minZ || z > maxZ) return false;
    let odd = false;
    for (let i = 0; i < n; i++) if ((az[i] > z) !== (az[i] + ez[i] > z) && x < ax[i] + (z - az[i]) / ez[i] * ex[i]) odd = !odd;
    return odd;
  }
  /** Metres to the border: over 0 inside, under 0 outside. */
  function distance(x, z) {
    let best = Infinity;
    for (let i = 0; i < n; i++) {
      const t = Math.min(1, Math.max(0, ((x - ax[i]) * ex[i] + (z - az[i]) * ez[i]) * inv[i])), cx = ax[i] + ex[i] * t, cz = az[i] + ez[i] * t;
      const d = (x - cx) * (x - cx) + (z - cz) * (z - cz);
      if (d < best) { best = d; C.x = cx; C.z = cz; }
    }
    return inside(x, z) ? Math.sqrt(best) : -Math.sqrt(best);
  }
  /** Keep a circle inside: moves p { x, z } the shortest way, true if it had to. Along the border it slides. */
  function keep(p, radius) {
    let moved = false;
    for (let k = 0; k < 6; k++) {
      const d = distance(p.x, p.z);
      if (d >= radius) return moved;
      moved = true;
      const len = Math.abs(d), out = radius + 1e-4;
      if (len > 1e-6) { const s = (d > 0 ? out : -out) / len; p.x = C.x + (p.x - C.x) * s; p.z = C.z + (p.z - C.z) * s; }
      else { // on the line itself: to whichever side is inside
        let i = 0; for (let b = Infinity, j = 0; j < n; j++) { const c = Math.abs((p.x - ax[j]) * ez[j] - (p.z - az[j]) * ex[j]) * Math.sqrt(inv[j]), t = ((p.x - ax[j]) * ex[j] + (p.z - az[j]) * ez[j]) * inv[j]; if (t > -1e-6 && t < 1 + 1e-6 && c < b) { b = c; i = j; } }
        const l = Math.sqrt(inv[i]), nx = -ez[i] * l, nz = ex[i] * l, s = inside(C.x + nx * 0.01, C.z + nz * 0.01) ? out : -out;
        p.x = C.x + nx * s; p.z = C.z + nz * s;
      }
    }
    return moved;
  }
  /**
   * The softness: takes from a velocity v (vx, vz in v[a], v[b]) the part that would run into the border, the more the nearer
   * it is, and leaves what goes along it. True where the player pushes against the border (for the hint).
   */
  function soften(x, z, v, a = 'x', b = 'z', radius = 0) {
    const fast = Math.hypot(v[a], v[b]);
    if (fast < 1e-3) return false;
    const reach = fast * GLIDE + 1.5 + radius;
    if (x > minX + reach && x < maxX - reach && z > minZ + reach && z < maxZ - reach && !near(x, z, reach)) return false;
    let held = false;
    for (let i = 0; i < n; i++) {
      const t = Math.min(1, Math.max(0, ((x - ax[i]) * ex[i] + (z - az[i]) * ez[i]) * inv[i])), dx = ax[i] + ex[i] * t - x, dz = az[i] + ez[i] * t - z, d = Math.hypot(dx, dz);
      if (d > reach || d < 1e-6) continue;
      const out = (v[a] * dx + v[b] * dz) / d, most = Math.max(0, d - radius) / GLIDE;
      if (out > most) { v[a] -= dx / d * (out - most); v[b] -= dz / d * (out - most); }
      if (d < radius + 1.5 && out > 0.3) held = true;
    }
    return held;
  }
  const near = (x, z, d) => { for (let i = 0; i < n; i++) { const t = Math.min(1, Math.max(0, ((x - ax[i]) * ex[i] + (z - az[i]) * ez[i]) * inv[i])), dx = ax[i] + ex[i] * t - x, dz = az[i] + ez[i] * t - z; if (dx * dx + dz * dz < d * d) return true; } return false; };
  return { inside, distance, keep, soften, box: { minX, maxX, minZ, maxZ }, poly };
}

/** The border of the game. */
export const edge = createEdge();

/** Metres from the border to a box on the map, 0 where it reaches in: how near the player can ever come. */
export function beyond(x0, z0, x1, z1) {
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  return Math.max(0, -edge.distance(cx, cz) - Math.hypot(x1 - x0, z1 - z0) / 2);
}
