// What one sees of the turnpike's cutting (cutting.js): its floor and walls, the parapets round it, the decks'
// faces and piers, the dark under them, the barrier and the lines on the roadway, and the hole itself.
//
//   drawCutting(cut, K, data, decks)  into the structures' batch (mesh-kit.js)
//   cuttingMask(cut)        a mesh without colour: it takes the flat ground's depth out of the openings, so that
//                           what lies below shows through. Drawn after the water (-8.45) and before the kerbs (-8.4).
//   K.shade                 while it is drawn: how dark a point is, from the distance to the open sky

import * as THREE from 'three';
import { FIN } from './mesh-kit.js';
import { DECK, DIVIDE } from './cutting.js';
import { PIKE } from './viaduct.js';
import { C } from './bridges.js';

const hyp = Math.hypot;
export const ASPHALT = 0x5d5f61, WALL = 0xa19d93;
/** A concrete barrier's outline: [aside, up]. */
export const BARRIER = [[0.3, 0], [0.3, 0.08], [0.17, 0.33], [0.09, 1.05], [-0.09, 1.05], [-0.17, 0.33], [-0.3, 0.08], [-0.3, 0]];
const GRAVEL = 0x7b756b, OLD = 0x8f897c, CAP = 0xb9b5aa;

export function drawCutting(cut, K, data, decks = null) {
  const set = (tier, fin, col) => { K.tier = tier; K.fin = fin; K.col = col; };
  const P = (q, u, y) => [q.x + q.nx * u, y, q.z + q.nz * u];
  const water = data.areas.water.map((p) => p[0]).filter((r) => { for (let i = 0; i < r.length; i += 2) if (r[i] > 1240 && r[i] < 1320 && r[i + 1] > 180 && r[i + 1] < 320) return true; return false; });
  const wet = (x, z) => water.some((r) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; });

  K.deep = true;
  for (const sec of cut.sections) {
    if (sec.pit) { railPit(sec); continue; }
    const edges = sec.openings.flatMap((o) => o.ring.map((p, i) => [p, o.ring[(i + 1) % o.ring.length]]));
    const inside = (x, z) => sec.openings.some(({ ring }) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if ((ring[i][1] > z) !== (ring[j][1] > z) && x < ((ring[j][0] - ring[i][0]) * (z - ring[i][1])) / (ring[j][1] - ring[i][1]) + ring[i][0]) c = !c; return c; });
    /** Metres under cover: 0 below the open sky. */
    const covered = (x, z) => { if (inside(x, z)) return 0; let d = 1e9; for (const [a, b] of edges) { const ex = b[0] - a[0], ez = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez || 1))); d = Math.min(d, hyp(a[0] + ex * t - x, a[1] + ez * t - z)); } return d; };
    const seen = (x, z) => covered(x, z) < 16;
    const gloom = (p) => { const d = covered(p[0], p[2]); return d <= 0 ? 1 : 1 - 0.93 * Math.min(1, d / 15) ** 0.7; };
    const st = sec.st, lit = st.map((q) => [q.l, 0, q.r].some((u) => { const [x, , z] = P(q, u, 0); return seen(x, z); }));
    K.shade = gloom;
    // How high a wall may come: up to the street under the open sky, into the thickness of the deck where one lies over it (the
    // carriageways up there are a kerb lower than the sidewalks: what came up to 0 stood in the road as a black ledge)
    const head = (q, u) => (covered(...P(q, u, 0).filter((_, k) => k !== 1)) > 0.05 ? -DECK + 0.1 : 0);
    const mix = (a, b, t) => { const o = {}; for (const k of ['x', 'z', 'nx', 'nz', 'y']) o[k] = a[k] + (b[k] - a[k]) * t; return o; };
    /** A wall from station a to b, `ua` and `ub` metres to the right, its foot at ya and yb; `back`: it faces the other way. */
    const wall = (a, b, ua, ub, ya, yb, back = false) => {
      const ha = head(a, ua), hb = head(b, ub), n = ha === hb ? 1 : 16;
      const at = (k) => { const t = k / n, q = k === n ? b : k ? mix(a, b, t) : a, u = ua + (ub - ua) * t; return [q, u, ya + (yb - ya) * t, head(q, u)]; };
      for (let k = 1, [p, up, yp, hp] = at(0), next = at(1); k <= n; k++) {
        const [q, uq, yq, hq] = next, h = Math.min(hp, hq); if (k < n) next = at(k + 1);
        if (k < n && k % 4 && hp === hq && next[3] === hq) continue; // (short only where the height changes)
        if (yp < h - 0.02 || yq < h - 0.02) { const A = P(p, up, Math.min(yp, h)), B = P(q, uq, Math.min(yq, h)), C = P(q, uq, h), D = P(p, up, h); if (back) K.quad(B, A, D, C); else K.quad(A, B, C, D); }
        p = q; up = uq; yp = yq; hp = hq;
      }
    };

    for (let i = 0; i + 1 < st.length; i++) {
      const a = st[i], b = st[i + 1]; if ((!lit[i] && !lit[i + 1]) || b.s - a.s < 0.01) continue;
      const shelf = a.slip && (b.slip || b.head); // the slip road on its own way down
      const from = (q) => (shelf ? (q.slip ?? a.slip).u + (q.slip ?? a.slip).h + 0.3 : q.l), edge = (q) => q.down.u + q.down.h + DIVIDE;
      // short pieces across, so that the dark under a deck has something to be painted on
      const bands = sec.lanes ? [[from, (q) => q.up.u], [(q) => q.up.u, (q) => q.r]] : [[from, (q) => q.up.u + q.up.h], [(q) => q.up.u + q.up.h, (q) => q.down.u - q.down.h], [(q) => q.down.u - q.down.h, edge]];
      set('main', FIN.asphalt, ASPHALT); for (const [f, t] of bands) K.quad(P(a, f(a), a.y), P(a, t(a), a.y), P(b, t(b), b.y), P(b, f(b), b.y));
      if (!sec.lanes) set('main', FIN.crushed, GRAVEL); if (!sec.lanes) K.quad(P(a, edge(a), a.bed), P(a, a.r, a.bed), P(b, b.r, b.bed), P(b, edge(b), b.bed));
      if (a.y - a.bed > 0.02 || b.y - b.bed > 0.02) { set('main', FIN.concrete, WALL); K.quad(P(a, edge(a), a.bed), P(b, edge(b), b.bed), P(b, edge(b), b.y), P(a, edge(a), a.y)); } // the road climbs, the tracks stay down
      const ya = shelf ? a.slip.y : a.y, yb = shelf ? (b.slip ?? { y: 0 }).y : b.y, sb = b.slip ?? a.slip;
      if (shelf) {
        const y1 = b.slip ? b.slip.y : 0, lb = b.head ? sb.u - sb.h - 0.3 : b.l;
        set('main', FIN.asphalt, ASPHALT); K.quad(P(a, a.l, ya), P(a, from(a), ya), P(b, from(b), y1), P(b, lb, y1));
        set('main', FIN.concrete, WALL); const top = 0.8; // its wall towards the carriageway, with a barrier on top
        
        K.quad(P(a, from(a), a.y), P(b, from(b), b.y), P(b, from(b), y1 + top), P(a, from(a), ya + top));
        K.quad(P(b, from(b) - 0.24, y1), P(a, from(a) - 0.24, ya), P(a, from(a) - 0.24, ya + top), P(b, from(b) - 0.24, y1 + top));
        K.quad(P(a, from(a) - 0.24, ya + top), P(a, from(a), ya + top), P(b, from(b), y1 + top), P(b, from(b) - 0.24, y1 + top));
        if (b.head) { K.quad(P(b, from(b), b.y), P(b, b.l, b.y), P(b, b.l, 0), P(b, from(b), 0)); }
      }
      // the walls: concrete towards the town, the railway's old stone on the other side
      set('main', FIN.concrete, WALL); { const lb = shelf && b.head ? sb.u - sb.h - 0.3 : b.l, y1 = shelf && b.head ? 0 : yb; wall(a, b, a.l, lb, ya, y1); }
      if (!sec.lanes) set('main', FIN.stone, OLD); wall(a, b, a.r, b.r, a.bed, b.bed, true);
      // ribs in the concrete, every 8 m
      if (ya < -1.2 && !a.head) { set('mid', FIN.concrete, CAP); const y1 = head(a, a.l + 0.1); K.box(P(a, a.l + 0.1, (ya + y1) / 2), [0.28, (y1 - ya) / 2, 0.12], [a.tx, a.tz], 'tbl'); } // (under a deck no higher than the deck's lower side)
    }
    // the far end, in the dark; and where a deck is so wide that what lies under its middle is not built, the dark itself
    set('main', FIN.plain, 0x101010);
    for (let i = 0; i + 1 < st.length; i++) if (lit[i] !== lit[i + 1]) { const q = lit[i] ? st[i + 1] : st[i]; const h = -DECK + 0.1; if (lit[i]) K.quad(P(q, q.l, q.y), P(q, q.r, q.y), P(q, q.r, h), P(q, q.l, h)); else K.quad(P(q, q.r, q.y), P(q, q.l, q.y), P(q, q.l, h), P(q, q.r, h)); }
    { const q = st[st.length - 1]; if (sec.closed && lit[st.length - 1]) { set('main', FIN.plain, 0x111111); const h = -DECK + 0.1; K.quad(P(q, q.l, q.y), P(q, q.r, q.y), P(q, q.r, h), P(q, q.l, h)); } }

    // ---- the barrier between the carriageways, the lines on them
    const line = (u, w, col, dash = 0) => {
      set('mid', FIN.plain, col); let run = 0;
      for (let i = 0; i + 1 < st.length; i++) {
        const a = st[i], b = st[i + 1], L = b.s - a.s; if (L < 0.01 || (!lit[i] && !lit[i + 1])) continue;
        const at = (t, d) => { const m = (k) => a[k] + (b[k] - a[k]) * t, v = u(a) + (u(b) - u(a)) * t + d; return [m('x') + m('nx') * v, m('y') + 0.018, m('z') + m('nz') * v]; };
        const piece = (t0, t1) => K.quad(at(t0, -w / 2), at(t0, w / 2), at(t1, w / 2), at(t1, -w / 2));
        if (!dash) piece(0, 1); else if (run++ % 2 === 0) piece(0.2, 0.2 + dash / L);
      }
    };
    if (sec.lanes) {
      const w = (2 * st[0].up.h - 1) / sec.lanes; line((q) => q.up.u - q.up.h + 0.32, 0.13, sec.flow > 0 ? C.yellow : C.white); line((q) => q.up.u + q.up.h - 0.32, 0.13, sec.flow > 0 ? C.white : C.yellow);
      for (let k = 1; k < sec.lanes; k++) line((q) => q.up.u + (k - sec.lanes / 2) * w, 0.12, C.white, 3.2);
    } else for (const k of ['up', 'down']) {
      line((q) => q[k].u - q[k].h + 0.32, 0.13, k === 'up' ? C.white : C.yellow); line((q) => q[k].u + q[k].h - 0.32, 0.13, k === 'up' ? C.yellow : C.white);
      for (const d of [-3.4, 0, 3.4]) line((q) => q[k].u + d, 0.12, C.white, 3.2);
    }
    const prof = BARRIER;
    const barrier = (mid) => { for (let i = 0; i + 1 < st.length; i++) { const a = st[i], b = st[i + 1]; if (b.s - a.s < 0.01 || (!lit[i] && !lit[i + 1])) continue; set('main', FIN.concrete, C.concrete); for (let k = 0; k + 1 < prof.length; k++) K.quad(P(b, mid(b) + prof[k][0], b.y + prof[k][1]), P(b, mid(b) + prof[k + 1][0], b.y + prof[k + 1][1]), P(a, mid(a) + prof[k + 1][0], a.y + prof[k + 1][1]), P(a, mid(a) + prof[k][0], a.y + prof[k][1])); } };
    K.deep = false; // (the barriers are too thin to be missed from far off)
    if (!sec.lanes) { barrier((q) => (q.up.u + q.up.h + q.down.u - q.down.h) / 2); barrier((q) => q.down.u + q.down.h + 1.0); }

    // ---- under the decks: their lower side (it throws the shadow), piers in the two gaps
    for (const c of sec.covers) {
      const v = c.ring.map((p) => new THREE.Vector2(p[0], p[1])); set('main', FIN.concrete, 0x55534e);
      for (const f of THREE.ShapeUtils.triangulateShape(v, [])) { const [a, b, d] = f.map((k) => [v[k].x, -DECK, v[k].y]); const up = (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]); if (up > 0) K.tri(a, d, b); else K.tri(a, b, d); }
    }
    if (!sec.lanes) for (let i = 1; i + 1 < st.length; i++) {
      const q = st[i]; if (q.head || q.y > -4) continue;
      for (const u of [(q.up.u + q.up.h + q.down.u - q.down.h) / 2, (q.down.u + q.down.h + 1.0 + q.t1 - 1.9) / 2]) {
        const [x, , z] = P(q, u, 0), d = covered(x, z); if (d <= 0.9 || d > 15) continue;
        set('main', FIN.concrete, C.concrete); K.box([x, (q.y - DECK) / 2, z], [0.7, (-DECK - q.y) / 2, 0.36], [q.tx, q.tz], 'tb');
      }
    }
    K.shade = null; K.deep = true;
  }
  K.deep = false;

  /** The tracks' pit under the viaduct: bed, the old wall towards the town, a new one that carries the road's bank. */
  function railPit(sec) {
    const st = sec.st, pike = decks?.legs.find((l) => l.pike), o = {}, end = st[st.length - 1].s;
    const slab = (q) => { const [x, , z] = P(q, q.l, 0); if (!pike) return 0; decks.on(pike, x, z, 0.3, o); return o.hit ? o.top - 0.32 : 0; }; // the road's slab above
    for (let i = 0; i + 1 < st.length; i++) {
      const a = st[i], b = st[i + 1];
      set('main', FIN.crushed, GRAVEL); K.quad(P(a, a.l, a.y), P(a, a.r, a.y), P(b, b.r, b.y), P(b, b.l, b.y));
      set('main', FIN.stone, OLD); K.quad(P(b, b.r, b.y), P(a, a.r, a.y), P(a, a.r, 0), P(b, b.r, 0));
      set('main', FIN.concrete, WALL); const bank = end - b.s < PIKE.shut - 4; K.quad(P(a, a.l, a.y), P(b, b.l, b.y), P(b, b.l, bank ? slab(b) : 0), P(a, a.l, bank ? slab(a) : 0));
    }
    // where the tracks come up: a wire gate across them
    const g = st[0], A = P(g, g.l, 0), B = P(g, g.r, 0), top = (p, h) => [p[0], h, p[2]];
    set('mid', FIN.mesh, 0x9da3a1); K.sheet(A, B, top(B, 2.1), top(A, 2.1)); set('mid', FIN.steel, 0x8f9695); K.beam(top(A, 2.1), top(B, 2.1), 0.06, 0.06);
    const n = Math.ceil((g.r - g.l) / 3); for (let k = 0; k <= n; k++) { const p = P(g, g.l + ((g.r - g.l) * k) / n, 0); K.beam(p, top(p, 2.15), 0.06, 0.06); }
  }

  // ---- round every opening: a parapet, and wire above it; a deck shows its face below ------------------------------
  const rims = cut.rims();
  /** Unit normal away from the opening of a rim's piece i, i + 1. */
  const away = ({ pts, side }, i) => { const [p, q] = [pts[i], pts[i + 1]], L = hyp(q[0] - p[0], q[1] - p[1]) || 1; return [((q[1] - p[1]) / L) * side, (-(q[0] - p[0]) / L) * side]; };
  /** At a corner of the opening, where another rim goes on: the mitre of both, so that parapet, mesh and pipe meet in one post. */
  const corner = (r, i) => {
    const p = r.pts[i], a = away(r, i ? i - 1 : 0);
    for (const o of rims) if (o !== r) for (const k of [0, o.pts.length - 1]) if (hyp(o.pts[k][0] - p[0], o.pts[k][1] - p[1]) < 0.05) { const b = away(o, k ? k - 1 : 0), d = Math.max(0.35, 1 + a[0] * b[0] + a[1] * b[1]); return [(a[0] + b[0]) / d, (a[1] + b[1]) / d]; }
    return null;
  };
  for (const rim of rims) {
    const { pts, side, kind, sec } = rim;
    const n = []; // unit normals away from the opening, mitred
    for (let i = 0; i < pts.length; i++) {
      let nx = 0, nz = 0; for (const [p, q] of [[pts[i - 1], pts[i]], [pts[i], pts[i + 1]]]) if (p && q) { const L = hyp(q[0] - p[0], q[1] - p[1]); if (L < 1e-4) continue; nx += ((q[1] - p[1]) / L) * side; nz += (-(q[0] - p[0]) / L) * side; }
      const L = hyp(nx, nz) || 1, end = i === 0 || i === pts.length - 1; n.push((end && corner(rim, i)) || [nx / L, nz / L]);
    }
    const at = (i, d, y) => [pts[i][0] + n[i][0] * d, y, pts[i][1] + n[i][1] * d];
    const wallTop = 0.82, high = kind === 'deck' ? 2.3 : 1.75;
    for (let i = 0; i + 1 < pts.length; i++) {
      const L = hyp(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); if (L < 0.05) continue;
      const mx = (pts[i][0] + pts[i + 1][0]) / 2, mz = (pts[i][1] + pts[i + 1][1]) / 2;
      const head = sec.st.some((q) => q.head && hyp(q.x + q.nx * (q.l - 6) - mx, q.z + q.nz * (q.l - 6) - mz) < 5 && Math.abs((pts[i + 1][0] - pts[i][0]) / L) < 0.4); if (head) continue; // the slip road's way in
      const q = (a, b, c, d) => (side > 0 ? K.quad(a, b, c, d) : K.quad(d, c, b, a));
      const foot = wet(mx + n[i][0] * 1.2, mz + n[i][1] * 1.2) ? -1.9 : -0.2;
      set('main', FIN.concrete, kind === 'deck' ? CAP : C.concrete);
      // over a wall of the cutting it laps 14 cm down in front of it: edge to edge, the sky shone through the joint in dashes
      const deck = kind === 'deck', low = deck ? -DECK : -0.14, lip = deck ? 0 : -0.03;
      q(at(i, lip, low), at(i + 1, lip, low), at(i + 1, lip, wallTop), at(i, lip, wallTop));               // towards the opening
      if (!deck) q(at(i, 0.05, low), at(i + 1, 0.05, low), at(i + 1, lip, low), at(i, lip, low));
      q(at(i, lip, wallTop), at(i + 1, lip, wallTop), at(i + 1, 0.28, wallTop), at(i, 0.28, wallTop));
      q(at(i, 0.28, wallTop), at(i + 1, 0.28, wallTop), at(i + 1, 0.28, foot), at(i, 0.28, foot));
      set('mid', FIN.mesh, 0x9da3a1); K.sheet(at(i, 0.14, wallTop), at(i + 1, 0.14, wallTop), at(i + 1, 0.14, wallTop + high), at(i, 0.14, wallTop + high));
      set('mid', FIN.steel, 0x8f9695); K.beam(at(i, 0.14, wallTop + high), at(i + 1, 0.14, wallTop + high), 0.05, 0.05);
      K.tier = 'mid'; const m = Math.max(1, Math.round(L / 2.9)); for (let k = 0; k < (i + 2 === pts.length ? m + 1 : m); k++) { const t = k / m, x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t + (n[i][0] + (n[i + 1][0] - n[i][0]) * t) * 0.14, z = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t + (n[i][1] + (n[i + 1][1] - n[i][1]) * t) * 0.14; K.beam([x, wallTop, z], [x, wallTop + high, z], 0.05, 0.05); }
    }
  }
}

const MASK_FLAT = 200; // times the eye's height: an opening in the street farther off than that is thinner than a pixel or two

export function cuttingMask(cut) {
  const pos = [], balls = [];
  for (const s of cut.sections) for (const o of s.openings) { balls.push(new THREE.Box2().setFromPoints(o.ring.map((p) => new THREE.Vector2(p[0], p[1])))); const v = o.ring.map((p) => new THREE.Vector2(p[0], p[1])); for (const f of THREE.ShapeUtils.triangulateShape(v, [])) for (const i of f) pos.push(v[i].x, 0, v[i].y); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.9999; }',
    fragmentShader: 'void main(){ gl_FragColor = vec4(0.0); }',
    colorWrite: false, depthWrite: true, depthTest: true, depthFunc: THREE.AlwaysDepth, side: THREE.DoubleSide, fog: false,
  }));
  // none of the openings in sight: nothing is drawn, not even an empty call
  const seen = balls.map((b) => new THREE.Sphere(new THREE.Vector3((b.min.x + b.max.x) / 2, 0, (b.min.y + b.max.y) / 2), b.getSize(new THREE.Vector2()).length() / 2 + 0.5));
  const view = new THREE.Frustum(), M = new THREE.Matrix4();
  m.onBeforeRender = (renderer, scene, camera) => {
    const e = camera.matrixWorld.elements, far = MASK_FLAT * Math.max(1, e[13]); let any = false;
    view.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (let i = 0; i < seen.length && !any; i++) { const c = seen[i]; any = Math.hypot(c.center.x - e[12], c.center.z - e[14]) - c.radius < far && view.intersectsSphere(c); }
    g.setDrawRange(0, any ? Infinity : 0);
  };
  m.name = 'cutting-mask'; m.renderOrder = -8.42; m.matrixAutoUpdate = false; m.frustumCulled = false; m.userData.noShadow = true;
  return m;
}
