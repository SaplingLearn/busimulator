// The wood of a crown, grown by space colonization (Runions, Lane and Prusinkiewicz, 2007). Points of
// air are strewn through the crown; every one of them draws the nearest wood toward itself, the wood grows
// a step in the middle of what draws it, and a point that has been reached is gone. So limbs fork where the
// room parts, bend round one another toward the light and fill the outline, and no two trees are alike.
//
// How thick: the pipe model. Every step of wood carries its own few leaves on a pipe of its own, and a limb is as
// thick as all the pipes above it together. Counted from the tips down, so a fork is always as thick as its stem.
//
// Pure arithmetic, the same for the same numbers.

/**
 * @param o.air    [x, y, z, ...] the points that draw
 * @param o.limbs  first steps of each limb, the kind's own: [[from (on the trunk), [x, y, z], ...], ...]
 * @param o.step   metres of one step; reach: how far a point draws; kill: this near it is reached
 * @param o.stiff  how far a branch keeps its direction; light: how strongly a limb bends upward, droop: the same for its branches (under 0: they hang)
 * @param o.push   how strongly all of it grows away from the crown's heart [x, y, z]
 * @param o.most   steps at most
 * @returns { n, X, Y, Z, parent, main, pipes }   main: the child that goes on, or -1; parent of a first step: -1 - its limb
 */
export function colonize({ air, limbs, step, reach, kill, stiff = 0.6, light = 0.1, droop = 0, push = 0.3, heart, wild = 0.12, most = 1500, R }) {
  const X = new Float32Array(most), Y = new Float32Array(most), Z = new Float32Array(most), dx = new Float32Array(most), dy = new Float32Array(most), dz = new Float32Array(most);
  const parent = new Int32Array(most), order = new Uint8Array(most), kids = new Uint8Array(most), still = new Uint8Array(most), first = new Int32Array(most).fill(-1), next = new Int32Array(most).fill(-1);
  const sx = new Float32Array(most), sy = new Float32Array(most), sz = new Float32Array(most), hits = new Uint16Array(most), best = new Float32Array(most), bestAt = new Int32Array(most);
  let n = 0;
  const grow = (x, y, z, p, ax, ay, az) => {
    const L = Math.sqrt((x - ax) ** 2 + (y - ay) ** 2 + (z - az) ** 2) || 1;
    X[n] = x; Y[n] = y; Z[n] = z; dx[n] = (x - ax) / L; dy[n] = (y - ay) / L; dz[n] = (z - az) / L; parent[n] = p;
    if (p >= 0) { order[n] = Math.min(9, order[p] + (kids[p] ? 1 : 0)); kids[p]++; next[n] = first[p]; first[p] = n; }
    return n++;
  };
  limbs.forEach((l, li) => { let p = -1 - li, a = l[0]; for (let i = 1; i < l.length && n < most; i++) { const b = l[i]; p = grow(b[0], b[1], b[2], p, a[0], a[1], a[2]); if (i < (l.length - 1) * 0.5) still[p] = 1; a = b; } });
  // points of air still to be reached, with the nearest wood of each
  let left = air.length / 3;
  const A = Float32Array.from(air), who = new Int32Array(left), far = new Float32Array(left).fill(1e9), kill2 = kill * kill;
  let seen = 0; const fresh = new Float32Array(most * 3), name = new Int32Array(most);
  const look = () => { // measure to the wood that is new
    let m = 0; for (let j = seen; j < n; j++) if (!still[j]) { fresh[m * 3] = X[j]; fresh[m * 3 + 1] = Y[j]; fresh[m * 3 + 2] = Z[j]; name[m++] = j; }
    const e3 = m * 3;
    for (let i = 0; i < left;) {
      const o = i * 3, x = A[o], y = A[o + 1], z = A[o + 2]; let d = far[i], w = who[i];
      for (let j = 0; j < e3; j += 3) { const ex = fresh[j] - x, ey = fresh[j + 1] - y, ez = fresh[j + 2] - z, e = ex * ex + ey * ey + ez * ez; if (e < d) { d = e; w = name[j / 3]; } }
      if (d < kill2) { left--; const q = left * 3; A[o] = A[q]; A[o + 1] = A[q + 1]; A[o + 2] = A[q + 2]; who[i] = who[left]; far[i] = far[left]; continue; }
      far[i] = d; who[i] = w; i++;
    }
    seen = n;
  };
  look();
  for (let round = 0, r = reach; round < 90 && left && n < most; round++) {
    const r2 = r * r, was = n;
    for (let i = 0; i < left; i++) {
      const d = far[i]; if (d > r2) continue;
      const j = who[i], o = i * 3, k = 1 / Math.sqrt(d);
      if (!kids[j] && ((A[o] - X[j]) * dx[j] + (A[o + 1] - Y[j]) * dy[j] + (A[o + 2] - Z[j]) * dz[j]) * k < 0.1) continue; // a tip does not turn back
      if (!hits[j]) { sx[j] = sy[j] = sz[j] = 0; best[j] = 1e9; }
      hits[j]++; sx[j] += (A[o] - X[j]) * k; sy[j] += (A[o + 1] - Y[j]) * k; sz[j] += (A[o + 2] - Z[j]) * k;
      if (d < best[j]) { best[j] = d; bestAt[j] = o; }
    }
    for (let j = 0; j < was && n < most; j++) {
      const h = hits[j]; if (!h) continue; hits[j] = 0;
      if (kids[j] > 2) continue;
      let x = sx[j], y = sy[j], z = sz[j], l = Math.sqrt(x * x + y * y + z * z);
      if (l < h * 0.3) { const o = bestAt[j]; x = A[o] - X[j]; y = A[o + 1] - Y[j]; z = A[o + 2] - Z[j]; l = Math.sqrt(x * x + y * y + z * z); } // drawn both ways: to the nearer
      const side = kids[j] > 0, s = side ? stiff * 0.4 : stiff, up = order[j] || side ? droop : light;
      const ox = X[j] - heart[0], oy = Y[j] - heart[1], oz = Z[j] - heart[2], ol = push / (Math.sqrt(ox * ox + oy * oy + oz * oz) || 1); // away from the heart of the crown
      x = x / l + dx[j] * s + ox * ol + (R() - 0.5) * wild; y = y / l + dy[j] * s + oy * ol + up + (R() - 0.5) * wild; z = z / l + dz[j] * s + oz * ol + (R() - 0.5) * wild; l = step / Math.sqrt(x * x + y * y + z * z);
      x = X[j] + x * l; y = Y[j] + y * l; z = Z[j] + z * l;
      let twice = false; for (let c = first[j]; c >= 0; c = next[c]) if ((X[c] - x) ** 2 + (Y[c] - y) ** 2 + (Z[c] - z) ** 2 < step * step * 0.36) twice = true;
      if (!twice) grow(x, y, z, j, X[j], Y[j], Z[j]);
    }
    if (n === was) { if (r > reach * 6) break; r *= 1.6; } else look();
  }
  // ---- pipes, from the tips down (a child always has the higher number) ----
  const pipes = new Float32Array(n).fill(1), main = new Int32Array(n).fill(-1);
  for (let j = n - 1; j >= 0; j--) { const p = parent[j]; if (p < 0) continue; pipes[p] += pipes[j]; if (main[p] < 0 || pipes[j] > pipes[main[p]]) main[p] = j; }
  // ---- steps make corners: round them off
  for (let k = 0; k < 3; k++) for (let j = 0; j < n; j++) {
    const p = parent[j], m = main[j]; if (p < 0 || m < 0) continue;
    X[j] = X[j] * 0.5 + (X[p] + X[m]) * 0.25; Y[j] = Y[j] * 0.5 + (Y[p] + Y[m]) * 0.25; Z[j] = Z[j] * 0.5 + (Z[p] + Z[m]) * 0.25;
  }
  return { n, X, Y, Z, parent, main, pipes };
}

/** The wood as branches, thickest first: { nodes: [number, ...], from: node or -1 - limb }. A branch goes on along its thickest child. */
export function branchesOf({ n, parent, main, pipes }) {
  const out = [];
  for (let j = 0; j < n; j++) { const p = parent[j]; if (p >= 0 && main[p] === j) continue; const nodes = []; for (let k = j; k >= 0; k = main[k]) nodes.push(k); out.push({ nodes, from: p, pipes: pipes[j] }); }
  return out.sort((a, b) => b.pipes - a.pipes || a.nodes[0] - b.nodes[0]);
}

/** Which `k` of the points of a line keep its shape best: always the ends, then again and again the one farthest from what is there. */
export function keep(pts, k) {
  const n = pts.length; if (k >= n) return pts.map((_, i) => i);
  const on = [0, n - 1];
  while (on.length < k) {
    let bi = -1, bd = -1, at = 0;
    for (let s = 0; s + 1 < on.length; s++) {
      const a = pts[on[s]], b = pts[on[s + 1]], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], L = ux * ux + uy * uy + uz * uz || 1;
      for (let i = on[s] + 1; i < on[s + 1]; i++) {
        const p = pts[i], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * ux + (p[1] - a[1]) * uy + (p[2] - a[2]) * uz) / L));
        const d = (p[0] - a[0] - ux * t) ** 2 + (p[1] - a[1] - uy * t) ** 2 + (p[2] - a[2] - uz * t) ** 2 + L * 1e-4 * Math.min(i - on[s], on[s + 1] - i);
        if (d > bd) { bd = d; bi = i; at = s + 1; }
      }
    }
    if (bi < 0) break;
    on.splice(at, 0, bi);
  }
  return on;
}
