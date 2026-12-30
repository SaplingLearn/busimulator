// Where an encounter may take place: free, level ground off the roads, the rails, the walks and the doors, inside the player's
// world, away from what else goes on, and not where somebody would see it appear.
//   const spots = createSpots(ctx, places)
//   spots.find(rule, p, heading, random, out) -> true and out { x, y, z, h }     a few tries a call: ask again later
//     rule: { on: 'pave' | 'grass' | 'path' | 'crossing', zones: [[x, z, r], ...], d: [from, to] m from the player, room: m, off: m more from a walk (up to 2), tree: true, seen: true }
//   spots.ok(x, z, y, room), spots.line(ax, az, bx, bz, r)  -> free and level all the way, over no road?
const hyp = (x, z) => Math.sqrt(x * x + z * z);
const CELL = 24, FAR_ENOUGH = 70; // m: from there on nobody notices that somebody was not there before
export const SPOT = { tries: 16, offWalk: 0.75, kerb: 0.7, rails: 1.2, level: 0.28, border: 2.5, door: 2.6 };

export function createSpots(ctx, places) {
  const W = ctx.roadnet.walk, free = ctx.collision.forPlayer ?? ctx.collision, border = free.border ?? ctx.collision.border ?? null;
  let keep = [], doors = [];
  const grid = new Map(), key = (i, j) => i * 4096 + j; // the walks, by squares
  for (const e of W.edges) {
    if (places.banned[e.id]) continue; const ax = W.nodeX[e.a], az = W.nodeZ[e.a], bx = W.nodeX[e.b], bz = W.nodeZ[e.b];
    for (let i = Math.floor((Math.min(ax, bx) - 3) / CELL); i <= Math.floor((Math.max(ax, bx) + 3) / CELL); i++) for (let j = Math.floor((Math.min(az, bz) - 3) / CELL); j <= Math.floor((Math.max(az, bz) + 3) / CELL); j++) { const k = key(i, j); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(e); }
  }
  // the lanes places.roadClear leaves out, because a street crosses them on another level: the parkway, the turnpike, bridges
  const fast = new Map(); for (const l of ctx.roadnet.lanes ?? []) { const way = /^motorway/.test(l.cls); if (!way && l.layer === 0) continue; const p = l.pts, w = l.width / 2 + (way ? 2.5 : 0.4); // (with the shoulder)
    for (let k = 0; k + 3 < p.length; k += 2) { const q = [p[k], p[k + 1], p[k + 2], p[k + 3], w, l.layer]; for (let i = Math.floor((Math.min(q[0], q[2]) - 6) / CELL); i <= Math.floor((Math.max(q[0], q[2]) + 6) / CELL); i++) for (let j = Math.floor((Math.min(q[1], q[3]) - 6) / CELL); j <= Math.floor((Math.max(q[1], q[3]) + 6) / CELL); j++) { const c = key(i, j); if (!fast.has(c)) fast.set(c, []); fast.get(c).push(q); } } }
  /** Is x, z, on the level of y, on one of those? */
  function onFast(x, z, y) {
    for (const [ax, az, bx, bz, w, layer] of fast.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) {
      const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); if (hyp(ax + dx * t - x, az + dz * t - z) < w && Math.abs((ctx.decks?.laneY(x, z, layer) ?? y) - y) < 2) return true;
    } return false;
  }
  const ringsOf = (...lists) => lists.flatMap((l) => l ?? []).map((a) => { const r = Array.isArray(a[0]) ? a[0] : a; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); z0 = Math.min(z0, r[i + 1]); z1 = Math.max(z1, r[i + 1]); } return { r, x0, x1, z0, z1 }; });
  const data = ctx.ground?.data, lawns = ringsOf(data?.areas?.grass, data?.areas?.yard, data?.areas?.wood, data?.cover?.areas?.lawn, data?.cover?.areas?.wood), lots = ringsOf(data?.areas?.parking, data?.cover?.areas?.lot);
  const within = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
  const inside = (rings, x, z) => { for (const g of rings) if (x > g.x0 && x < g.x1 && z > g.z0 && z < g.z1 && within(g.r, x, z)) return true; return false; };
  const grass = (x, z) => inside(lawns, x, z), lot = (x, z) => inside(lots, x, z); // (nobody gives a speech between parked cars)
  function offWalk(x, z) {
    let d = 9; for (const e of grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) {
      const ax = W.nodeX[e.a], az = W.nodeZ[e.a], dx = W.nodeX[e.b] - ax, dz = W.nodeZ[e.b] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, hyp(ax + dx * t - x, az + dz * t - z));
    } return d;
  }
  /** Can one get there from a walk within 8 m, straight on? Not so on the strip in the middle of the parkway, or behind a fence. */
  function joined(x, z, y, reach = 8) {
    let d0 = reach, qx = 0, qz = 0, any = false; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const e of grid.get(key(Math.floor((x + i * reach) / CELL), Math.floor((z + j * reach) / CELL))) ?? []) {
      if (e.kind === 'crossing') continue; const ax = W.nodeX[e.a], az = W.nodeZ[e.a], dx = W.nodeX[e.b] - ax, dz = W.nodeZ[e.b] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), px = ax + dx * t, pz = az + dz * t, d = hyp(px - x, pz - z);
      if (d < d0) { d0 = d; qx = px; qz = pz; any = true; }
    } return any && line(x, z, qx, qz, 0.3, y);
  }
  const height = (x, z, from) => places.groundY(x, z, from);
  const dry = (x, z, r, y) => !onFast(x, z, y) && Math.min(places.kerbClear(x, z), places.roadClear(x, z)) > r && (places.railSlack?.(x, z) ?? 99) > SPOT.rails;
  /** May somebody stand there, on the level of y? */
  function ok(x, z, y, room = 0.5) {
    const g = height(x, z, y); if (Math.abs(g - y) > SPOT.level || !dry(x, z, SPOT.kerb + room * 0.5, g) || !free.isFree(x, z, room, g + 0.28, g + 1.7)) return false;
    for (let k = 0; k < 4; k++) if (Math.abs(height(x + (k < 2 ? room * (k * 2 - 1) : 0), z + (k > 1 ? room * (k * 2 - 5) : 0), g) - g) > SPOT.level) return false;
    return !border || (border.distance ? border.distance(x, z) > SPOT.border : true);
  }
  /** Is the straight way free and level, over no road? Slow enough to be asked only now and then. */
  function line(ax, az, bx, bz, r = 0.25, y = height(ax, az), road = false) {
    const n = Math.max(1, Math.ceil(hyp(bx - ax, bz - az) / 0.4));
    for (let k = 1; k <= n; k++) { const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n, g = height(x, z, y); if (Math.abs(g - y) > SPOT.level || (!road && !dry(x, z, 0.1, g)) || !free.isFree(x, z, r, g + 0.28, g + 1.5)) return false; y = g; }
    return true;
  }
  const seen = (x, y, z) => !!ctx.culling?.sphereVisible?.(x, y + 0.9, z, 1.4, 150);
  const kept = (x, z, room) => { for (const k of keep) if (hyp(k[0] - x, k[1] - z) < k[2] + room) return true; for (const d of doors) if (hyp(d[0] - x, d[1] - z) < SPOT.door + room) return true; return false; };
  /** The nearest tree with a trunk one can run up, between a and b metres off, with a free way to it; or null. */
  function treeBy(x, z, a = 2.5, b = 15) {
    let best = null, d0 = b; for (const t of ctx.ground?.treePlan?.trees ?? []) { if (t.kind === 'shrub' || t.h < 5 || Math.abs(t.x - x) > b || Math.abs(t.z - z) > b) continue; const d = hyp(t.x - x, t.z - z); if (d < a || d > d0) continue; const k = (d - 0.75) / d; if (line(x, z, x + (t.x - x) * k, z + (t.z - z) * k, 0.12)) { best = t; d0 = d; } }
    return best;
  }
  function find(rule, p, heading, random, out) {
    const [d0, d1] = rule.d ?? [22, 100], room = rule.room ?? 0.6;
    for (let t = 0; t < SPOT.tries; t++) {
      let x, z, h = random() * 6.28, y = p.y;
      if (rule.zones) { // one of those within reach
        const l = rule.zones.filter((q) => hyp(q[0] - p.x, q[1] - p.z) < d1 + q[2]); if (!l.length) return false;
        const q = l[Math.floor(random() * l.length)], a = random() * 6.28, r = q[2] * Math.sqrt(random()); x = q[0] + Math.cos(a) * r; z = q[1] + Math.sin(a) * r; y = height(x, z);
        if (q[3] !== undefined) y = height(x, z, q[3]);
      } else { const a = heading + (random() - 0.5) * (t < 6 ? 1.6 : 6.28), r = d0 + (d1 - d0) * random(); x = p.x - Math.sin(a) * r; z = p.z - Math.cos(a) * r; }
      if (rule.on === 'path' || rule.on === 'crossing') {
        const l = grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))); if (!l) continue; const e = l[Math.floor(random() * l.length)], cross = e.kind === 'crossing'; if (cross !== (rule.on === 'crossing') || e.kind === 'steps' || e.length < (cross ? 8 : 5)) continue;
        const back = random() < 0.5, a = back ? e.b : e.a, b = back ? e.a : e.b; h = Math.atan2(W.nodeX[a] - W.nodeX[b], W.nodeZ[a] - W.nodeZ[b]);
        if (cross) { x = W.nodeX[a]; z = W.nodeZ[a]; out.bx = W.nodeX[b]; out.bz = W.nodeZ[b]; if (places.roadClear(x, z) < 0 || places.roadClear(out.bx, out.bz) < 0) continue; } else { x = (W.nodeX[a] + W.nodeX[b]) / 2; z = (W.nodeZ[a] + W.nodeZ[b]) / 2; }
      }
      const d = hyp(x - p.x, z - p.z); if (d < d0 || d > d1) continue;
      if (!rule.zones) y = height(x, z, p.y); if (!rule.zones && Math.abs(y - p.y) > 2) continue;
      if (rule.on === 'crossing') { if (onFast(x, z, y) || onFast(out.bx, out.bz, height(out.bx, out.bz, y)) || !free.isFree(x, z, 0.3, y + 0.28, y + 1.5) || (border && border.distance && Math.min(border.distance(x, z), border.distance(out.bx, out.bz)) < SPOT.border)) continue; }
      else { if (!ok(x, z, y, room) || kept(x, z, room)) continue; if (rule.on === 'grass' ? !grass(x, z) : rule.on === 'pave' && (grass(x, z) || lot(x, z))) continue; if (rule.on !== 'path' && offWalk(x, z) < SPOT.offWalk + (rule.off ?? room * 0.5)) continue; if (rule.on === 'pave' && !joined(x, z, y)) continue; }
      if (d < FAR_ENOUGH && !rule.seen && seen(x, y, z)) continue;
      if (rule.tree && !(out.tree = treeBy(x, z))) continue;
      out.x = x; out.y = y; out.z = z; out.h = h; return true;
    }
    return false;
  }
  return { find, ok, line, dry, onFast, treeBy, grass, offWalk, joined, seen, height, free, setKeep(l) { keep = l; }, setDoors(l) { doors = l; } };
}
