// "Show the way": a quiet dashed line on the ground from the player to a place, along the walks and over the crossings.
//   findWay(net, places, ax, az, bx, bz) -> [[x, z], ...] or null     pure; asked once when the way is shown
//   const W = createWayLine(ctx, places)      W.show(points, name), W.clear(), W.update(height of the camera), W.on
// One mesh, one draw call, only while a way is shown. The dashes are WIDE metres on foot and grow with the height of the eye, so
// that they are seen from above too: the shader does that.
import * as THREE from 'three';

const DASH = 1.1, GAP = 0.9, WIDE = 0.16, GROWS = 0.011; // m; m of width for each m of height
const HIGH = 60;         // m: from higher up the line is drawn over trees and roofs too, as on a map
const LIFT = 0.05;       // m over the ground
const HERE = 7;          // m from the end: there
const hyp = (x, z) => Math.sqrt(x * x + z * z);

export function findWay(net, places, ax, az, bx, bz) {
  const W = net.walk, N = W.nodeX.length, X = W.nodeX, Z = W.nodeZ;
  if (hyp(bx - ax, bz - az) < 90 && places.straightClear(ax, az, bx, bz)) return [[ax, az], [bx, bz]]; // over a square
  const at = (x, z) => { const l = places.clearNodes(x, z, 60); if (l.length) return l; const n = net.nearestWalkNode(x, z, 120); return n >= 0 ? [n] : l; };
  const from = at(ax, az), to = new Map(at(bx, bz).map((n) => [n, hyp(bx - X[n], bz - Z[n])])); if (!from.length || !to.size) return null;
  const cost = new Float64Array(N).fill(Infinity), came = new Int32Array(N).fill(-1), done = new Uint8Array(N), heap = [];
  const put = (c, n) => { let i = heap.push([c, n]) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const take = () => { const top = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; for (let i = 0; ;) { let m = i; for (let c = 2 * i + 1; c < 2 * i + 3 && c < heap.length; c++) if (heap[c][0] < heap[m][0]) m = c; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top[1]; };
  const left = (n) => hyp(bx - X[n], bz - Z[n]); let b = -1, least = Infinity;
  for (const n of from) { cost[n] = hyp(X[n] - ax, Z[n] - az); put(cost[n] + left(n), n); }
  while (heap.length) {
    const n = take(); if (done[n]) continue; done[n] = 1; if (cost[n] + left(n) >= least) break;
    if (to.has(n) && cost[n] + to.get(n) < least) { least = cost[n] + to.get(n); b = n; }
    for (let k = W.adjStart[n]; k < W.adjStart[n + 1]; k++) {
      const e = W.edges[W.adjEdge[k]]; if (places.banned?.[e.id]) continue;
      const m = e.a === n ? e.b : e.a, c = cost[n] + e.length; if (c < cost[m]) { cost[m] = c; came[m] = n; put(c + left(m), m); }
    }
  }
  if (b < 0) return null;
  const l = [[bx, bz]]; for (let n = b; n >= 0; n = came[n]) l.push([X[n], Z[n]]); l.push([ax, az]); l.reverse();
  return l;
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
  let mesh = null, end = null, name = '', wide = null;
  function make() {
    wide = { value: WIDE };
    const m = new THREE.MeshBasicMaterial({ color: 0xffc22e, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
    m.onBeforeCompile = (sh) => { sh.uniforms.uWide = wide; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 side; uniform float uWide;').replace('#include <begin_vertex>', 'vec3 transformed = position; transformed.xz += side * uWide * 0.5; transformed.y += max(0.0, uWide - 0.5) * 0.4;'); };
    mesh = new THREE.Mesh(new THREE.BufferGeometry(), m); mesh.name = 'overview-way'; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = 5; mesh.userData.shadowSeen = true;
    ctx.scene.add(mesh);
  }
  return {
    get on() { return !!end; }, get name() { return end ? name : ''; }, get mesh() { return mesh; },
    show(points, called = '') {
      if (!mesh) make();
      const d = dashes(points, (x, z, y) => places.groundY(x, z, y), ctx.player.position.y), g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(d.pos), 3)); g.setAttribute('side', new THREE.BufferAttribute(Float32Array.from(d.side), 2)); g.setIndex(d.index);
      mesh.geometry.dispose(); mesh.geometry = g; mesh.visible = true; end = points[points.length - 1]; name = called;
    },
    clear() { if (!end) return; end = null; mesh.visible = false; },
    /** height: of the eye over the ground. True in the picture in which he has come there. */
    update(height) {
      if (!end) return false;
      wide.value = Math.max(WIDE, height * GROWS); mesh.material.depthTest = height < HIGH;
      const p = ctx.player.position; if (ctx.player.indoors || hyp(p.x - end[0], p.z - end[1]) > HERE) return false;
      this.clear(); return true;
    },
  };
}
