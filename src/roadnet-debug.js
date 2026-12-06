// The ?debug=roadnet overlay: lanes coloured by direction with arrowheads, stop lines, walk
// edges, crossings, bikeways, and the signal heads coloured by their current state. Loaded only
// with ?debug=roadnet (src/roadnet.js and src/signals.js add it to the scene). Two draw calls for
// the static network, three for the signals.

const Y = 0.32; // above the ground ribbons

export function buildRoadnetDebug(THREE, net) {
  const pos = [], col = [];
  const c = new THREE.Color();
  const seg = (ax, az, bx, bz, color, y = Y) => { pos.push(ax, y, az, bx, y, bz); col.push(color.r, color.g, color.b, color.r, color.g, color.b); };
  const poly = (p, color, y = Y) => { for (let i = 0; i + 3 < p.length; i += 2) seg(p[i], p[i + 1], p[i + 2], p[i + 3], color, y); };
  const STOP = { signal: 0xff2020, stop: 0x101010, yield: 0xffa000, priority: 0x20c020, rail: 0x9020ff };
  const o = { x: 0, z: 0, heading: 0 };
  for (const l of net.lanes) {
    const p = l.pts, n = p.length;
    if (l.kind === 'connector') { c.setHex(0x8a8a8a); poly(p, c, Y - 0.02); continue; }
    const h = Math.atan2(p[n - 1] - p[1], p[n - 2] - p[0]);
    c.setHSL(((h / (2 * Math.PI)) + 1) % 1, 0.9, 0.45);
    poly(p, c);
    // arrowhead at the end
    const ex = p[n - 2], ez = p[n - 1];
    net.sampleLane(l, l.length - 0.1, o);
    const dx = -Math.sin(o.heading), dz = -Math.cos(o.heading);
    for (const s of [1, -1]) seg(ex, ez, ex - dx * 2 + dz * s * 0.9, ez - dz * 2 - dx * s * 0.9, c);
    if (l.stop) {
      net.sampleLane(l, l.stop.s, o);
      const rx = Math.cos(o.heading), rz = -Math.sin(o.heading); // across the lane
      const w = l.width / 2;
      c.setHex(STOP[l.stop.control] ?? 0xffffff);
      seg(o.x - rx * w, o.z - rz * w, o.x + rx * w, o.z + rz * w, c, Y + 0.02);
    }
  }
  const W = net.walk;
  for (const e of W.edges) {
    c.setHex(e.kind === 'crossing' ? 0xff20c0 : e.kind === 'sidewalk' ? 0x60a0ff : e.kind === 'plaza' ? 0xa0a0ff : e.kind === 'steps' ? 0xff8000 : 0x2050e0);
    seg(W.nodeX[e.a], W.nodeZ[e.a], W.nodeX[e.b], W.nodeZ[e.b], c, Y + 0.04);
  }
  for (const x of net.crossings) if (x.road) { c.setHex(0x9020ff); seg(x.a[0], x.a[1], x.b[0], x.b[1], c, Y + 0.05); }
  for (const b of net.bikeways) { c.setHex(b.surface === 'brick' ? 0xc04030 : b.kind === 'track' ? 0x00b000 : b.kind === 'lane' ? 0x60e060 : b.kind === 'path' ? 0x00c890 : 0xa0e0a0); poly(b.pts, c, Y + 0.03); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, fog: false, toneMapped: false }));
  lines.name = 'roadnet-debug';
  lines.frustumCulled = false;
  lines.renderOrder = 10;
  return lines;
}

/** Signal heads as coloured boxes, updated from the signal state every frame. */
export function buildSignalDebug(THREE, net, signals) {
  const group = new THREE.Group();
  group.name = 'signals-debug';
  const heads = signals.heads, ped = signals.pedHeads, rails = net.crossings.filter((x) => x.rail);
  const mat = new THREE.MeshBasicMaterial({ fog: false, toneMapped: false });
  const mk = (n, sx, sy, sz) => { const m = new THREE.InstancedMesh(new THREE.BoxGeometry(sx, sy, sz), mat, Math.max(1, n)); m.count = n; m.frustumCulled = false; group.add(m); return m; };
  const hm = mk(heads.length, 0.5, 1.2, 0.5), pm = mk(ped.length, 0.35, 0.5, 0.35), rm = mk(rails.length, 0.8, 0.8, 0.8);
  const M = new THREE.Matrix4();
  heads.forEach((h, i) => { hm.setMatrixAt(i, M.makeTranslation(h.x, 5.6, h.z)); });
  ped.forEach((h, i) => { pm.setMatrixAt(i, M.makeTranslation(h.x, 2.6, h.z)); });
  rails.forEach((x, i) => { rm.setMatrixAt(i, M.makeTranslation((x.a[0] + x.b[0]) / 2, 1.2, (x.a[1] + x.b[1]) / 2)); });
  // mast arms and poles
  const pos = [];
  for (const h of heads) pos.push(h.poleX, 0, h.poleZ, h.poleX, 6.2, h.poleZ, h.poleX, 6.2, h.poleZ, h.x, 6.2, h.z, h.x, 6.2, h.z, h.x, 5.6, h.z);
  for (const h of ped) pos.push(h.x, 0, h.z, h.x, 2.6, h.z);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const poles = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x202020, fog: false }));
  poles.frustumCulled = false;
  group.add(poles);
  const C = { g: new THREE.Color(0x10e040), y: new THREE.Color(0xffc000), r: new THREE.Color(0xff1010), n: new THREE.Color(0x808080), walk: new THREE.Color(0xf0f0ff), flash: new THREE.Color(0xff8000), stop: new THREE.Color(0xff1010), hold: new THREE.Color(0xc020ff) };
  return {
    object: group,
    update(api) {
      for (let i = 0; i < heads.length; i++) hm.setColorAt(i, C[api.lane(heads[i].lane) ?? 'n']);
      for (let i = 0; i < ped.length; i++) pm.setColorAt(i, C[api.crossing(ped[i].crossing) ?? 'n']);
      for (let i = 0; i < rails.length; i++) rm.setColorAt(i, api.trainHold(rails[i].id) ? C.hold : C.n);
      for (const m of [hm, pm, rm]) if (m.instanceColor) m.instanceColor.needsUpdate = true;
    },
  };
}
