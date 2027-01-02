// The bus stops at the kerb: where each one stands, and its far shape (post, shelter, seat). What a player sees from
// close by (clamps, feet, joints of the glass) is in tools/streets/parts/bus_shelters.mjs and bus_stops.mjs, from the same places.
//
//   busStopPlaces({ net, ground, surface, layout }) -> [{ x, z, h, shelter: { x, z, h, L, D, flip } | null, far, served, bench }]
//   drawBusStops(out, places) -> { stops, shelters, triangles }         into the batches of src/transit.js: no draw call
//
// Pure (no three.js): the game and the bake of the close tier get the same list. h turns an item's +x along the kerb and
// its +z away from the road. The stops the buses serve come from the road network (net.places 'bus-stop', made from
// busRoutes), so the post stands where the bus stops and people wait; the public list (records.busStops) says which have a
// shelter, and gives the stops of the side streets that no bus of ours serves. No names, no lettering but BUS.

import { atOnce } from './baked.js';

/** The standard shelter (docs/streets/furniture.md 1.3): width READ, the rest ESTIMATE. The post, blank. */
export const BUS_SHELTER = {
  L: 4.0, D: 1.45, H: 2.6, post: 0.045, roof: 0.2, over: 0.25, glass: [0.18, 2.12], // glass from .. to above the paving
  caseW: 1.3, caseT: 0.2, caseH: [0.3, 2.3], seat: { w: 1.5, d: 0.36, y: 0.46 },
};
export const BUS_POST = { r: 0.03, height: 2.9, plate: { w: 0.32, h: 0.46, y: 2.45 }, disc: 0.17 };
const MATCH = 70;        // m: a recorded stop this near to a served one, on the same side, is that stop
const SHARE = 14;        // m: two lines that stop one behind the other wait at one post, under one shelter
const KERB_TO_POST = 0.62;

function segD(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz;
  let t = L ? ((px - ax) * dx + (pz - az) * dz) / L : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(ax + dx * t - px, az + dz * t - pz);
}

export const busStopPlaces = (o) => atOnce(busStopSteps(o));
/** The same, for inSteps() (src/baked.js). */
export function* busStopSteps({ net, ground, surface, collision = null }) {
  const R = ground.records ?? null, out = [], recorded = R?.busStops ?? [], used = new Set();
  const inside = (x, z) => !ground.bounds || (x > ground.bounds.minX + 6 && x < ground.bounds.maxX - 6 && z > ground.bounds.minZ + 6 && z < ground.bounds.maxZ - 6);
  /** The kerb beside (x, z): its place and the direction n away from the road. want: the side the road must lie on. */
  const kerbAt = (x, z, want = null) => {
    const k = surface.nearestKerb(x, z, 9, {});
    if (!k || (want && k.nx * want[0] + k.nz * want[1] < 0.6)) return null;
    return { x: k.x, z: k.z, nx: k.nx, nz: k.nz, busway: (k.kerb?.cls ?? surface.kerbs[k.kerb]?.cls) === 'busway' };
  };
  const tracks = net.bikeways.filter((b) => b.kind === 'track');
  const add = (k, o) => {
    if (k.busway) return; // the bus station has its own (tools/streets/parts/busway.mjs)
    const h = Math.atan2(k.nx, k.nz), x = k.x + k.nx * KERB_TO_POST, z = k.z + k.nz * KERB_TO_POST;
    const d = tracks.some((b) => { for (let i = 0; i + 3 < b.pts.length; i += 2) if (segD(x, z, b.pts[i], b.pts[i + 1], b.pts[i + 2], b.pts[i + 3]) < 0.95) return true; return false; }) ? 0.3 : KERB_TO_POST; // beside a cycle track: close to the kerb
    out.push({ x: k.x + k.nx * d, z: k.z + k.nz * d, h, nx: k.nx, nz: k.nz, kx: k.x, kz: k.z, shelter: null, ...o });
  };
  for (const p of net.places) {
    if (p.kind !== 'bus-stop' || !inside(p.x, p.z)) continue;
    yield;
    const right = [Math.cos(p.heading), -Math.sin(p.heading)], fwd = [-Math.sin(p.heading), -Math.cos(p.heading)];
    if (out.some((o) => Math.hypot(o.px - p.x, o.pz - p.z) < 3)) continue;
    let flags = null, best = MATCH;
    recorded.forEach((r, i) => {
      const dx = r.x - p.x, dz = r.z - p.z, d = Math.hypot(dx, dz), side = dx * right[0] + dz * right[1];
      if (side < -4.5 || side > 9 || d > MATCH) return;
      used.add(i); if (d < best || r.shelter) { best = d; flags = { shelter: r.shelter || !!flags?.shelter, bench: r.bench || !!flags?.bench }; }
    });
    // the post at the front door: the network's place is the middle of the bus
    const q = [p.x + fwd[0] * 4.5, p.z + fwd[1] * 4.5], k = kerbAt(q[0], q[1], right) ?? kerbAt(p.x, p.z, right);
    if (!k) continue;
    const same = out.find((o) => o.served && Math.hypot(o.kx - k.x, o.kz - k.z) < SHARE && o.nx * k.nx + o.nz * k.nz > 0.8); // another line's stop just before or behind: one post for both
    if (same) { same.far ||= !!p.far; same.wantShelter ||= !!flags?.shelter || !!p.far; same.bench ||= !!flags?.bench; continue; }
    add(k, { px: p.x, pz: p.z, far: !!p.far, served: true, wantShelter: !!flags?.shelter || !!p.far, bench: !!flags?.bench });
  }
  recorded.forEach((r, i) => {
    if (used.has(i) || !inside(r.x, r.z) || out.some((o) => Math.hypot(o.x - r.x, o.z - r.z) < 12)) return;
    const k = kerbAt(r.x, r.z);
    if (k) add(k, { px: r.x, pz: r.z, far: false, served: false, wantShelter: r.shelter, bench: r.bench });
  });
  // ---- the shelters: beside the post, clear of the cycle tracks, of where people walk, and of what stands there
  const things = [];
  for (const [list, d] of [[R?.trees, 0.75], [R?.lamps, 0.45], [R?.signs, 0.3], [R?.hydrants, 1.2], [R?.pay, 0.6], [R?.benches, 1.2], [R?.postboxes, 0.7], [R?.docks, 1.5], [R?.racks, 0.8]]) for (const t of list ?? []) things.push([t.x, t.z, d]);
  const B = BUS_SHELTER, W = net.walk;
  for (const o of out) {
    if (!o.wantShelter || out.some((p) => p.shelter && Math.hypot(p.x - o.x, p.z - o.z) < SHARE && p.nx * o.nx + p.nz * o.nz > 0.8)) continue;
    const tx = Math.cos(o.h), tz = -Math.sin(o.h); // +x of the place: the bus runs towards -x (traffic keeps right)
    const near = (x, z, r) => Math.hypot(x - o.x, z - o.z) < r;
    const obstacles = things.filter((t) => near(t[0], t[1], 26));
    const bikes = [], walks = [];
    for (const b of tracks) for (let i = 0; i + 3 < b.pts.length; i += 2) if (segD(o.x, o.z, b.pts[i], b.pts[i + 1], b.pts[i + 2], b.pts[i + 3]) < 26) bikes.push(b.pts.slice(i, i + 4));
    for (const e of W.edges) { const a = W.nodes[e.a], b = W.nodes[e.b]; if (segD(o.x, o.z, a.x, a.z, b.x, b.z) < 26) walks.push([a.x, a.z, b.x, b.z]); }
    let best = null;
    for (let a = -1; a <= 18; a += 0.5, yield) for (const z0 of [1.5, 1.2, 1.0, 0.8, 0.6, 0.45, 1.8, 2.2, 2.6, 3, 3.5, 4, 4.5, 5]) {
      const cx = o.kx + tx * (a + B.L / 2 + 0.6) + o.nx * (z0 + B.D / 2), cz = o.kz + tz * (a + B.L / 2 + 0.6) + o.nz * (z0 + B.D / 2);
      let ok = true, walk = 9;
      for (const u of [-1, -0.5, 0, 0.5, 1]) for (const v of [-1, 0, 1]) {
        if (!ok) break;
        const x = cx + tx * u * (B.L / 2 + 0.15) + o.nx * v * (B.D / 2 + 0.1), z = cz + tz * u * (B.L / 2 + 0.15) + o.nz * v * (B.D / 2 + 0.1);
        if (Math.abs(surface.surfaceY(x, z)) > 0.004 || (collision && !collision.isFree(x, z, 0.25))) { ok = false; break; }
        for (const b of bikes) if (segD(x, z, b[0], b[1], b[2], b[3]) < 1.0) { ok = false; break; }
        for (const w of walks) walk = Math.min(walk, segD(x, z, w[0], w[1], w[2], w[3]));
      }
      for (const t of obstacles) if (Math.abs((t[0] - cx) * tx + (t[1] - cz) * tz) < B.L / 2 + t[2] && Math.abs((t[0] - cx) * o.nx + (t[1] - cz) * o.nz) < B.D / 2 + t[2]) { ok = false; break; } // (no lamp up through its roof)
      if (!ok || walk < 0.45) continue;
      const cost = Math.abs(a - 2) * 0.12 + Math.abs(z0 - (o.far ? 1.1 : 1.5)) * 0.5 + Math.max(0, 0.9 - walk) * 3;
      if (!best || cost < best.cost) best = { cost, x: cx, z: cz, h: o.h, L: B.L, D: B.D };
    }
    o.shelter = best;
  }
  return out;
}

/** What stops the player: thin walls { ax, az, bx, bz, top, pad, name } for src/street-solids.js. */
export function busStopWalls(places) {
  const out = [];
  for (const p of places ?? []) {
    out.push({ ax: p.x - 0.01, az: p.z, bx: p.x + 0.01, bz: p.z, top: 3, pad: 0.05, name: 'bus stop post' });
    const s = p.shelter; if (!s) continue;
    const c = Math.cos(s.h), n = Math.sin(s.h), a = BUS_SHELTER.L / 2, d = BUS_SHELTER.D / 2, B = BUS_SHELTER;
    const wall = (x0, z0, x1, z1, top, pad) => out.push({ ax: s.x + x0 * c + z0 * n, az: s.z - x0 * n + z0 * c, bx: s.x + x1 * c + z1 * n, bz: s.z - x1 * n + z1 * c, top, pad, name: 'bus shelter' });
    wall(-a, d - 0.05, a, d - 0.05, 2.3, 0.05);                                             // the panes at the back
    wall(-a + 0.05, -d + 0.05, -a + 0.05, d - 0.05, 2.3, 0.05);                               // the end the bus comes from
    wall(a - B.caseT / 2, -B.caseW / 2, a - B.caseT / 2, B.caseW / 2, 2.3, B.caseT / 2);      // the poster case
    wall(-B.seat.w / 2 - 0.1, d - 0.35, B.seat.w / 2 - 0.3, d - 0.35, B.seat.y, 0.17);        // the seat
  }
  return out;
}

/** Their roofs, for who comes from above (src/flying-car.js): fn(x, z, half along h, half across, lowest, top, h). */
export function busShelterRoofs(places, fn) { const B = BUS_SHELTER; for (const p of places ?? []) if (p.shelter) fn(p.shelter.x, p.shelter.z, B.D / 2 + B.over, B.L / 2 + B.over, B.H - B.roof, B.H, p.shelter.h); }

const LIT_FACE = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; // where on the panel, for the shader (src/transit.js litFace)
const COLOR = { silver: 0xb9bbbb, black: 0x15171a, case: 0x1b1d20, face: 0xdadcd6, lit: 0xc9cdc4, seat: 0x8e3a3e, plate: 0xe9ebe8, disc: 0xe8b32c, post: 0x9aa0a2 };

/** The far shapes. out: { solid, detail, glass (builders of src/transit.js), rgb, glassAlpha }. */
export function drawBusStops(out, places) {
  const { solid: S, detail: D, glass: G, rgb } = out, C = Object.fromEntries(Object.entries(COLOR).map(([k, v]) => [k, rgb(v)])), pane = rgb(0xa9c6c0, out.glassAlpha * 0.8);
  const before = S.triangles + D.triangles + G.triangles; let shelters = 0;
  const frame = (p, y0 = 0) => { const c = Math.cos(p.h), s = Math.sin(p.h); return (x, y, z) => [p.x + x * c + z * s, y0 + y, p.z - x * s + z * c]; };
  const box = (B, f, x0, x1, y0, y1, z0, z1, c, bottom = false) => {
    const q = (...p) => B.quad(...p.map((v) => f(...v)), c);
    q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
    q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]); q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
    q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]); if (bottom) q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
  };
  for (const p of places) {
    const f = frame(p), P = BUS_POST;
    const [x, y, z] = f(0, 0, 0); D.post(x, y, z, P.height, P.r, 6, C.post);
    for (const e of [-1, 1]) { // a plate seen by those who come along the walk, both ways, and a yellow disc above it
      const zz = P.plate.y, t = P.r + 0.012;
      D.quad(f(e * t, zz - P.plate.h / 2, -P.plate.w / 2), f(e * t, zz - P.plate.h / 2, P.plate.w / 2), f(e * t, zz + P.plate.h / 2, P.plate.w / 2), f(e * t, zz + P.plate.h / 2, -P.plate.w / 2), C.plate);
      const c = [], n = 10; for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; c.push(f(e * t, P.height + 0.12 + Math.sin(a) * P.disc, Math.cos(a) * P.disc)); }
      for (let k = 1; k + 1 < n; k++) D.tri(c[0], c[k], c[k + 1], C.disc);
    }
    if (!p.shelter) continue;
    shelters++;
    const B = BUS_SHELTER, g = frame(p.shelter), a = B.L / 2, d = B.D / 2, r = B.post;
    for (const px of [-a, a]) for (const pz of [-d, d]) { if (px > 0) continue; const w = g(px + r, 0, pz * 0.94); S.post(w[0], w[1], w[2], B.H - B.roof, r, 6, C.silver); }
    box(S, g, -a - B.over, a + B.over, B.H - B.roof, B.H, -d - B.over, d + B.over * 0.4, C.black, true);
    box(S, g, a - B.caseT, a, B.caseH[0], B.caseH[1], -B.caseW / 2, B.caseW / 2, C.case, true);            // the poster case closes one end
    for (const pz of [-B.caseW / 2 + 0.06, B.caseW / 2 - 0.06]) { const w = g(a - B.caseT / 2, 0, pz); S.post(w[0], w[1], w[2], B.H - B.roof, r, 6, C.silver); }
    const lamp = out.lamp?.();
    for (const [Q, e, c] of [[S, 0.004, C.face], ...(lamp ? [[lamp, 0.01, C.lit]] : [])]) for (const px of [a + e, a - B.caseT - e]) { Q.uvq = Q === lamp ? LIT_FACE : null; Q.quad(g(px, B.caseH[0] + 0.12, -B.caseW / 2 + 0.08), g(px, B.caseH[0] + 0.12, B.caseW / 2 - 0.08), g(px, B.caseH[1] - 0.12, B.caseW / 2 - 0.08), g(px, B.caseH[1] - 0.12, -B.caseW / 2 + 0.08), c); }
    const gz = d - 0.05, pay = (A, Bp) => G.quad(g(A[0], B.glass[0], A[1]), g(Bp[0], B.glass[0], Bp[1]), g(Bp[0], B.glass[1], Bp[1]), g(A[0], B.glass[1], A[1]), pane);
    const pitch = (B.L - 0.2) / 3; for (let k = 0; k < 3; k++) pay([-a + 0.1 + k * pitch + 0.02, gz], [-a + 0.1 + (k + 1) * pitch - 0.02, gz]); // the back, three panes
    pay([-a + 0.05, -d + 0.35], [-a + 0.05, gz - 0.04]);                                                   // the end the bus comes from
    for (let k = 1; k < 3; k++) { const w = g(-a + 0.1 + k * pitch, 0, d * 0.94); D.post(w[0], w[1], w[2], B.H - B.roof, r * 0.8, 6, C.silver); }
    const st = B.seat; box(S, g, -st.w / 2 - 0.2, st.w / 2 - 0.2, st.y - 0.05, st.y, gz - 0.12 - st.d, gz - 0.12, C.seat, true);
    for (const px of [-st.w / 2 + 0.05, st.w / 2 - 0.45]) box(D, g, px - 0.02, px + 0.02, 0, st.y - 0.05, gz - 0.42, gz - 0.2, C.black);
  }
  return { stops: places.length, shelters, triangles: S.triangles + D.triangles + G.triangles - before };
}
