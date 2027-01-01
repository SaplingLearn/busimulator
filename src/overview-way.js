// "Show the way": a quiet dashed line on the ground from the player to a place, along the walks and over the crossings.
//   findWay(net, places, ax, az, bx, bz, on) -> [[x, z], ...] or null     pure; asked once when a card or the way is shown
//     on: { ay, by, feet } the heights of both ends and createFeet(): then nobody is led through a fence or down from a bridge
//   wayTo(net, places, from, it, g) -> { way, long } or null            the same for a card, kept with it; cardLines(card, walk): its lines
//   bindHops(places, wayHops(ctx, places))     once, after everything stands: the squares, at which the map's walks end (src/world-start.js)
//   const W = createWayLine(ctx, places)      W.show(points, name, stays), W.clear(), W.update(height of the camera), W.on
//     stays: it does not go when he is there; whoever has shown it takes it away (src/walks/index.js)
// One mesh, one draw call, only while a way is shown. The dashes are WIDE metres on foot and grow with the height of the eye, so
// that they are seen from above too: the shader does that.
import * as THREE from 'three';
import { footing } from './land.js';
import { edge } from './world-edge.js';
import { metres, onFoot } from './walk-times.js';

const DASH = 1.1, GAP = 0.9, WIDE = 0.16, GROWS = 0.011; // m; m of width for each m of height
const HIGH = 60;         // m: from higher up the line is drawn over trees and roofs too, as on a map
const LIFT = 0.05;       // m over the ground
const HERE = 7;          // m from the end: there
const RAISED = 1.5;      // m: a lane on a bridge that is so near to his feet is the road he stands on
const STRAY = 6;         // m: so far beside a walk of the map he may stand and still step onto it
const LEVEL = 1;         // m: a point of the map's walks that is farther up or down than this is another storey
const hyp = (x, z) => Math.sqrt(x * x + z * z);

/** (x, z, y) -> is that a lane of a road on a bridge (the river's, the avenue's over the turnpike)? places.roadClear() knows the streets on the ground only. */
export function raisedRoad(net, places) {
  if (places.raisedRoad) return places.raisedRoad;
  const C = 8, cells = new Map(), key = (x, z) => Math.floor(x / C) * 100003 + Math.floor(z / C);
  for (const l of net.lanes) {
    if (!(l.layer > 0)) continue;
    for (let k = 0, p = l.pts, h = l.width / 2; k + 3 < p.length; k += 2) {
      const s = [p[k], p[k + 1], p[k + 2] - p[k], p[k + 3] - p[k + 1], h], n = Math.max(1, Math.ceil(hyp(s[2], s[3]) / C)), into = new Set();
      for (let i = 0; i <= n; i++) for (const a of [-h, 0, h]) for (const b of [-h, 0, h]) into.add(key(s[0] + (s[2] * i) / n + a, s[1] + (s[3] * i) / n + b));
      for (const c of into) { if (!cells.has(c)) cells.set(c, []); cells.get(c).push(s); }
    }
  }
  return (places.raisedRoad = (x, z, y) => {
    for (const [ax, az, ux, uz, h] of cells.get(key(x, z)) ?? []) { const t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1))); if (hyp(ax + ux * t - x, az + uz * t - z) < h) return Math.abs(places.groundY(x, z, 20) - y) < RAISED; }
    return false;
  });
}
/** (x, y, z, a, b, r) -> he goes straight there on his own feet, past walls, fences, hedges and raised roads: the height he arrives at, or NaN. r: m of room beside him. */
export function createFeet(ctx, places) {
  const free = ctx.collision.forPlayer ?? ctx.collision, raised = raisedRoad(ctx.roadnet, places);
  return (x, y, z, a, b, r = 0.3) => {
    const n = Math.ceil(hyp(a - x, b - z) / 0.25);
    for (let i = 1; i <= n; i++) { const px = x + ((a - x) * i) / n, pz = z + ((b - z) * i) / n, g = places.groundY(px, pz, y), f = footing(px, g, pz); if (Math.abs(g - y) > HOP.step || raised(px, pz, g) || !free.isFree(px, pz, r, f, f + 1.75)) return NaN; y = g; }
    return y;
  };
}
/** How high each point of the map's walks lies: where a bridge and a path cross, the walk itself says on which of the two it is. */
function walkHeights(net, places) {
  if (places.walkY) return places.walkY;
  const W = net.walk, X = W.nodeX, Z = W.nodeZ, Y = new Float64Array(X.length), todo = [];
  for (let n = 0; n < X.length; n++) { const up = places.groundY(X[n], Z[n], 20), low = places.groundY(X[n], Z[n], -9); Y[n] = up - low < 0.5 ? up : NaN; if (Y[n] === Y[n]) todo.push(n); }
  for (let i = 0; i < todo.length; i++) for (let n = todo[i], k = W.adjStart[n]; k < W.adjStart[n + 1]; k++) {
    const e = W.edges[W.adjEdge[k]], m = e.a === n ? e.b : e.a; if (Y[m] === Y[m]) continue; let y = Y[n];
    for (let s = 1, l = Math.ceil(e.length); s <= l; s++) y = places.groundY(X[n] + ((X[m] - X[n]) * s) / l, Z[n] + ((Z[m] - Z[n]) * s) / l, y); Y[m] = y; todo.push(m);
  }
  for (let n = 0; n < X.length; n++) if (Y[n] !== Y[n]) Y[n] = places.groundY(X[n], Z[n]);
  return (places.walkY = Y);
}

/**
 * The map's walks end at the edge of a square and go on at its other side; without this the way to the chapel led round the block.
 * From every end of a walk (off the road, inside the border) straight over to whatever other point is far round by the map: pairs of
 * nodes. free(x, z, y): may the player stand there? Baked ('way-hops'), 0.3 s.
 */
const HOP = { far: 60, saves: 1.3, step: 0.25, stand: 0.5 }; // m; so many times as long is the way round; m: the highest step, how close he looks
export function hopsOf(net, places, free, inside = () => true) {
  const W = net.walk, X = W.nodeX, Z = W.nodeZ, N = X.length, deg = new Uint8Array(N), out = [], more = new Map(), raised = raisedRoad(net, places);
  for (const e of W.edges) if (!places.banned?.[e.id]) { deg[e.a]++; deg[e.b]++; }
  const walks = (a, b) => { const l = hyp(X[b] - X[a], Z[b] - Z[a]), n = Math.ceil(l / HOP.stand); let y = places.groundY(X[a], Z[a]); for (let i = 1; i <= n; i++) { const x = X[a] + ((X[b] - X[a]) * i) / n, z = Z[a] + ((Z[b] - Z[a]) * i) / n, g = places.groundY(x, z, y); if (Math.abs(g - y) > HOP.step || raised(x, z, g) || !free(x, z, g)) return false; y = g; } return true; };
  const round = new Float64Array(N).fill(Infinity);
  for (let n = 0; n < N; n++) {
    if (deg[n] !== 1 || places.roadClear(X[n], Z[n]) < 0.5 || !inside(X[n], Z[n])) continue;
    const todo = [n], seen = [n]; round[n] = 0; // how far everything near is by the map (few points: no heap)
    while (todo.length) {
      let i = 0; for (let k = 1; k < todo.length; k++) if (round[todo[k]] < round[todo[i]]) i = k;
      const [m] = todo.splice(i, 1), go = (q, c) => { if (c < round[q] - 1e-9 && c < HOP.far * HOP.saves) { if (round[q] === Infinity) seen.push(q); round[q] = c; if (!todo.includes(q)) todo.push(q); } };
      for (let k = W.adjStart[m]; k < W.adjStart[m + 1]; k++) { const e = W.edges[W.adjEdge[k]]; if (!places.banned?.[e.id]) go(e.a === m ? e.b : e.a, round[m] + e.length); }
      for (const q of more.get(m) ?? []) go(q, round[m] + hyp(X[q] - X[m], Z[q] - Z[m]));
    }
    for (const m of places.clearNodes(X[n], Z[n], HOP.far, Infinity)) {
      if (m === n || round[m] < hyp(X[m] - X[n], Z[m] - Z[n]) * HOP.saves || !walks(n, m)) continue;
      out.push(n, m); for (const [a, b] of [[n, m], [m, n]]) { if (!more.has(a)) more.set(a, []); more.get(a).push(b); }
      round[m] = hyp(X[m] - X[n], Z[m] - Z[n]); seen.push(m); // (what lies just beyond it is reached that way)
    }
    for (const m of seen) round[m] = Infinity;
  }
  return Int32Array.from(out);
}
/** The same with the walls, posts, fences and hedges that the player has. */
export function wayHops(ctx, places) { const c = ctx.collision.forPlayer ?? ctx.collision; return hopsOf(ctx.roadnet, places, (x, z, y) => { const f = footing(x, y, z); return c.isFree(x, z, 0.3, f, f + 1.75); }, (x, z) => edge.inside(x, z)); }
/** Hands findWay() what was found. */
export function bindHops(places, list) { const over = places.hops = new Map(); for (let i = 0; i < list.length; i += 2) for (const [a, b] of [[list[i], list[i + 1]], [list[i + 1], list[i]]]) { if (!over.has(a)) over.set(a, []); over.get(a).push(b); } }

const SAME = 3; // m: who has walked less than this since the way was found needs no new one
/** The way from `from` to g, where the card `it` leads to, and its length: looked for once as long as he stands there. Null: none. feet: createFeet(). */
export function wayTo(net, places, from, it, g, feet = null) {
  if (!g) return null;
  const f = it.found; if (f && f.gx === g.x && f.gz === g.z && hyp(f.x - from.x, f.z - from.z) < SAME) return f.way && f;
  const way = findWay(net, places, from.x, from.z, g.x, g.z, feet && { ay: from.y, by: g.y, feet }); it.found = { x: from.x, z: from.z, gx: g.x, gz: g.z, way, long: way ? metres(way) : 0 };
  return way && it.found;
}
/** What a card says under the name: first how long the walk is, where there is a way. */
export const cardLines = (card, walk) => (walk ? [onFoot(walk.long), ...card.lines] : card.lines);

/** The nearest of the map's walks that he can step onto from where he is, on his own storey: { e, x, z } or null. For whoever stands on stairs or on a bridge, from where no point of the map is in reach straight on. */
function onto(net, places, x, z, y, Y, feet) {
  const { nodeX: X, nodeZ: Z, edges } = net.walk, near = [];
  for (const e of edges) {
    if (e.kind === 'crossing' || places.banned?.[e.id]) continue; const ux = X[e.b] - X[e.a], uz = Z[e.b] - Z[e.a], t = Math.max(0, Math.min(1, ((x - X[e.a]) * ux + (z - Z[e.a]) * uz) / (ux * ux + uz * uz || 1))), px = X[e.a] + ux * t, pz = Z[e.a] + uz * t, d = hyp(px - x, pz - z);
    if (d < STRAY) near.push({ e, x: px, z: pz, d, y: Y[e.a] + (Y[e.b] - Y[e.a]) * t });
  }
  for (const q of near.sort((a, b) => a.d - b.d)) if (Math.abs(places.groundY(q.x, q.z, q.y) - y) < LEVEL && (q.d < 0.3 || Number.isFinite(feet(x, y, z, q.x, q.z, 0.2)))) return q;
  return null;
}

export function findWay(net, places, ax, az, bx, bz, on = null) {
  const W = net.walk, N = W.nodeX.length, X = W.nodeX, Z = W.nodeZ, { ay, by, feet } = on ?? {}, Y = feet ? walkHeights(net, places) : null;
  if (hyp(bx - ax, bz - az) < 90 && places.straightClear(ax, az, bx, bz) && (!feet || Math.abs(feet(ax, ay, az, bx, bz) - by) < LEVEL)) return [[ax, az], [bx, bz]]; // over a square
  const via = [new Map(), new Map()]; // at the start and at the end: point of the map -> where on its walk he steps onto it
  const at = (x, z, y, k) => {
    if (feet) {
      const l = []; for (const n of places.clearNodes(x, z, 60, Infinity)) if (Math.abs(feet(x, y, z, X[n], Z[n]) - Y[n]) < LEVEL && l.push(n) === 8) break;
      const q = onto(net, places, x, z, y, Y, feet); if (q) for (const n of [q.e.a, q.e.b]) if (!l.includes(n)) { l.push(n); via[k].set(n, [q.x, q.z]); } if (l.length) return l;
    }
    const l = places.clearNodes(x, z, 60); if (l.length) return l; const n = net.nearestWalkNode(x, z, 120); return n >= 0 ? [n] : l;
  };
  const off = (x, z, n, k) => { const q = via[k].get(n); return q ? hyp(q[0] - x, q[1] - z) + hyp(X[n] - q[0], Z[n] - q[1]) : hyp(X[n] - x, Z[n] - z); };
  const from = at(ax, az, ay, 0), to = new Map(at(bx, bz, by, 1).map((n) => [n, off(bx, bz, n, 1)])); if (!from.length || !to.size) return null;
  const cost = new Float64Array(N).fill(Infinity), came = new Int32Array(N).fill(-1), done = new Uint8Array(N), heap = [];
  const put = (c, n) => { let i = heap.push([c, n]) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const take = () => { const top = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; for (let i = 0; ;) { let m = i; for (let c = 2 * i + 1; c < 2 * i + 3 && c < heap.length; c++) if (heap[c][0] < heap[m][0]) m = c; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top[1]; };
  const left = (n) => hyp(bx - X[n], bz - Z[n]); let b = -1, least = Infinity;
  for (const n of from) { cost[n] = off(ax, az, n, 0); put(cost[n] + left(n), n); }
  while (heap.length) {
    const n = take(); if (done[n]) continue; done[n] = 1; if (cost[n] + left(n) >= least) break;
    if (to.has(n) && cost[n] + to.get(n) < least) { least = cost[n] + to.get(n); b = n; }
    for (let k = W.adjStart[n]; k < W.adjStart[n + 1]; k++) {
      const e = W.edges[W.adjEdge[k]]; if (places.banned?.[e.id]) continue;
      const m = e.a === n ? e.b : e.a, c = cost[n] + e.length; if (c < cost[m]) { cost[m] = c; came[m] = n; put(c + left(m), m); }
    }
    for (const m of places.hops?.get(n) ?? []) { const c = cost[n] + hyp(X[m] - X[n], Z[m] - Z[n]); if (c < cost[m]) { cost[m] = c; came[m] = n; put(c + left(m), m); } }
  }
  if (b < 0) return null;
  const l = [[bx, bz]]; if (via[1].has(b)) l.push(via[1].get(b)); let a = b; for (let n = b; n >= 0; n = came[n]) { l.push([X[n], Z[n]]); a = n; } if (via[0].has(a)) l.push(via[0].get(a)); l.push([ax, az]); l.reverse();
  return feet ? unbend(l, places, feet, ay) : l;
}
/** Where two walks of the map run side by side and are joined at their far ends only, the way goes to and fro: he steps across, if he can do so off the road. */
function unbend(l, places, feet, y0) {
  const at = []; let y = y0; // a point each metre: x, z, height, way so far, the corner before it
  for (let i = 1, s = 0; i < l.length; i++) { const [ax, az] = l[i - 1], [bx, bz] = l[i], d = hyp(bx - ax, bz - az), n = Math.max(1, Math.ceil(d)); for (let k = i > 1 ? 1 : 0; k <= n; k++) { const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n; y = places.groundY(x, z, y); at.push([x, z, y, s + (d * k) / n, i - 1]); } s += d; }
  const off = (a, b) => { const n = Math.ceil(hyp(b[0] - a[0], b[1] - a[1]) / 0.5); for (let i = 0; i <= n; i++) if (places.roadClear(a[0] + ((b[0] - a[0]) * i) / (n || 1), a[1] + ((b[1] - a[1]) * i) / (n || 1)) < 0) return false; return true; };
  const out = []; let from = 0; // from: the corner of l that comes next
  for (let i = 0; i < at.length; i++) {
    const a = at[i]; let best = 0; for (let j = Math.min(at.length - 1, i + 200); j > i + STRAY; j--) { const b = at[j], d = hyp(b[0] - a[0], b[1] - a[1]); if (d < STRAY && b[3] - a[3] > d * 1.5 + STRAY && Math.abs(b[2] - a[2]) < LEVEL && off(a, b) && Math.abs(feet(a[0], a[2], a[1], b[0], b[1]) - b[2]) < HOP.step) { best = j; break; } }
    if (!best) continue; while (from <= a[4]) out.push(l[from++]); const b = at[best]; out.push([a[0], a[1]], [b[0], b[1]]); from = b[4] + 1; i = best;
  }
  while (from < l.length) out.push(l[from++]); return out.filter((q, i) => !i || hyp(q[0] - out[i - 1][0], q[1] - out[i - 1][1]) > 0.05);
}

/** The dashes: for each four corners on the middle of the line, and which way to spread them. */
export function dashes(points, groundY, y0) {
  const pos = [], side = [], index = []; let y = y0, into = 0;
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1], [bx, bz] = points[i], l = hyp(bx - ax, bz - az); if (l < 0.01) continue;
    const ux = (bx - ax) / l, uz = (bz - az) / l;
    let s = 0;
    while (s < l) { // `into`: how far into a dash and its gap
      const on = into < DASH - 1e-6, most = on ? DASH - into : DASH + GAP - into, e = Math.min(l, s + most);
      if (on && e - s > 0.05) {
        const n = pos.length / 3, xa = ax + ux * s, za = az + uz * s, xb = ax + ux * e, zb = az + uz * e, ya = groundY(xa, za, y), yb = groundY(xb, zb, ya); y = yb;
        for (const [x, h, z, v] of [[xa, ya, za, 1], [xa, ya, za, -1], [xb, yb, zb, 1], [xb, yb, zb, -1]]) { pos.push(x, h + LIFT, z); side.push(-uz * v, ux * v); }
        index.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
      }
      into += e - s; if (into >= DASH + GAP - 1e-6) into = 0; else if (Math.abs(into - DASH) < 1e-6) into = DASH; s = e;
    }
  }
  return { pos, side, index };
}

export function createWayLine(ctx, places) {
  let mesh = null, end = null, name = '', wide = null, kept = false;
  function make() {
    wide = { value: WIDE };
    const m = new THREE.MeshBasicMaterial({ color: 0xffc22e, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
    m.onBeforeCompile = (sh) => { sh.uniforms.uWide = wide; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 side; uniform float uWide;').replace('#include <begin_vertex>', 'vec3 transformed = position; transformed.xz += side * uWide * 0.5; transformed.y += max(0.0, uWide - 0.5) * 0.4;'); };
    mesh = new THREE.Mesh(new THREE.BufferGeometry(), m); mesh.name = 'overview-way'; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = 5; mesh.userData.shadowSeen = true;
    ctx.scene.add(mesh);
  }
  return {
    get on() { return !!end; }, get name() { return end ? name : ''; }, get mesh() { return mesh; },
    show(points, called = '', stays = false) {
      if (!mesh) make();
      const d = dashes(points, (x, z, y) => places.groundY(x, z, y), ctx.player.position.y), g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(d.pos), 3)); g.setAttribute('side', new THREE.BufferAttribute(Float32Array.from(d.side), 2)); g.setIndex(d.index);
      mesh.geometry.dispose(); mesh.geometry = g; mesh.visible = true; end = points[points.length - 1]; name = called; kept = stays;
    },
    clear() { if (!end) return; end = null; mesh.visible = false; },
    /** height: of the eye over the ground. True in the picture in which he has come there. */
    update(height) {
      if (!end) return false;
      wide.value = Math.max(WIDE, height * GROWS); mesh.material.depthTest = height < HIGH;
      const p = ctx.player.position; if (kept || ctx.player.indoors || hyp(p.x - end[0], p.z - end[1]) > HERE) return false;
      this.clear(); return true;
    },
  };
}
