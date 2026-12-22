// The river side of the campus: raised ways (decks.js, bridges.js), the water and its banks (river.js),
// the parkway, the river path and the railways' edges (parkway.js, tramline.js). One batch of structures,
// one mask, one sheet of water: three draw calls.
//
//   markDecks(groundData)                       before the ground is built: what is drawn here instead
//   const R = createRiverBridges({ scene, data, river, collision })
//     R.decks    ctx.decks: groundY, laneY, over (decks.js), lamps(placed) for src/citylights.js
//     R.bindSky(skyUniforms); R.attach(ctx) once culling and the player exist; R.update(dt, ctx); R.stats()

import { Mesh, Sphere, Vector3 } from 'three';
import { KERB, createDecks, markDecks } from './decks.js';
import { Kit, structureMaterial } from './mesh-kit.js';
import { buildBridges } from './bridges.js';
import { bankY, buildParkway } from './parkway.js';
import { LIGHTS, WATER_Y, createRiver, bindWaterSky, rowingBoat, waterMaterial } from './river.js';

export { markDecks };

/** MAP: ten pairs behind the kerb wall, none along the arches (docs/streets/river.md 7). */
const BRIDGE_LAMPS = [[-289.5, -107.4], [-287.4, -129.3], [-282.2, -145], [-275.6, -177.1], [-273.1, -203], [-270.3, -229.7], [-262.5, -308.6], [-260, -334.1], [-257.5, -359.5], [-254.9, -380],
  [-269.9, -103], [-267, -128.1], [-265.3, -147.5], [-262.4, -175.7], [-260.2, -203.7], [-257, -228.5], [-250.1, -307.9], [-246.6, -333], [-244.1, -358.2], [-241.8, -380]];

/** Everything without a browser: also used by tools/test_river.mjs. */
export function planRiverBridges({ data, river, surface = null, collision = null }) {
  const decks = createDecks(data), K = new Kit();
  if (!decks.legs.length) return null;
  buildBridges(decks, K);
  const water = createRiver({ data, river, decks, K });
  const road = buildParkway({ data, decks, K, surface, wet: water.wet, buildings: collision });
  // the noise bank is ground too
  const { groundY } = decks;
  decks.groundY = (x, z, y, low = 0) => groundY(x, z, y, low + bankY(x, z));
  const walls = [...decks.walls(), ...water.walls, ...road.walls];
  return { decks, K, water, walls, lamps: road.lamps };
}

export function createRiverBridges({ scene, data, river, collision, surface }) {
  const plan = planRiverBridges({ data, river, surface, collision });
  if (!plan) return { decks: null, bindSky() {}, attach() {}, update() {}, stats: () => 'river: the map data moved, nothing raised' };
  const { decks, K, water } = plan, counts = K.stats();
  const batch = K.batch();
  scene.add(water.maskMesh, water.water, batch);
  // a rowing boat goes up and down the basin, through the arch, with a long pause at each end
  const rk = new Kit(); rowingBoat(rk);
  const rower = new Mesh(rk.geometry(), structureMaterial()); rower.name = 'river-rowing-boat'; rower.castShadow = false; scene.add(rower);
  const ROW = [[640, -262], [300, -238], [40, -262], [-150, -290], [-262, -291], [-380, -318], [-520, -400]], rowAt = [0];
  for (let i = 1; i < ROW.length; i++) rowAt.push(rowAt[i - 1] + Math.hypot(ROW[i][0] - ROW[i - 1][0], ROW[i][1] - ROW[i - 1][1]));
  function row(t) {
    const L = rowAt[ROW.length - 1], v = 3.4, go = L / v, pause = 150, u = t % (2 * (go + pause)), back = u > go + pause, w = u - (back ? go + pause : 0);
    rower.visible = w < go; if (!rower.visible) return;
    let s = v * w + 0.35 * Math.sin(w * 3); s = Math.max(0, Math.min(L, back ? L - s : s));
    let i = 0; while (i + 2 < ROW.length && s > rowAt[i + 1]) i++;
    const k = (s - rowAt[i]) / (rowAt[i + 1] - rowAt[i]), a = ROW[i], b = ROW[i + 1], x = a[0] + (b[0] - a[0]) * k, z = a[1] + (b[1] - a[1]) * k;
    rower.position.set(x, 0, z); rower.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]) + (back ? Math.PI : 0); rower.rotation.x = 0.012 * Math.sin(w * 1.5);
    rower.visible = ctx.culling ? ctx.culling.sphereVisible(x, 0, z, 6, 420) : true;
  }
  collision.addWalls(plan.walls, 'river');

  // ---- lamps: those the plan put where a deck now is go; the decks get their own -------------------
  decks.lamps = (placed) => {
    const q = {};
    for (let i = placed.length - 1; i >= 0; i--) {
      const L = placed[i], tall = L.kind === 1 ? 4.5 : 9.5;
      let hit = decks.over(L.x, L.z) < tall;
      for (const l of decks.legs) if (!hit) { decks.on(l, L.x, L.z, 0.7, q); if (q.hit) hit = true; }
      if (hit) placed.splice(i, 1);
    }
    const put = (l, s, side, inset, kind = 0) => { const p = decks.station(l, s), u = (side < 0 ? -p.l : p.r) - side * inset; if (decks.joined(l, p.x + p.nx * (u + side * 0.6), p.z + p.nz * (u + side * 0.6), p.y)) return; placed.push({ x: p.x + p.nx * u, z: p.z + p.nz * u, kind, cls: 'trunk', dx: -p.nx * side, dz: -p.nz * side, ax: p.tx, az: p.tz, layer: 0, y: p.y }); };
    placed.push(...plan.lamps.filter((L) => !placed.some((o) => Math.hypot(o.x - L.x, o.z - L.z) < 14)));
    for (const l of decks.legs) {
      if (l.kind === 'bridge') { for (const [x, z] of BRIDGE_LAMPS) { const s = l.project(x, z), p = decks.station(l, s), u = (x - p.x) * p.nx + (z - p.z) * p.nz, e = u < 0 ? -1 : 1, o = (e < 0 ? -p.rl : p.rr) + e * 0.75; placed.push({ x: p.x + p.nx * o, z: p.z + p.nz * o, kind: 0, cls: 'trunk', dx: -p.nx * e, dz: -p.nz * e, ax: p.tx, az: p.tz, layer: 0, y: p.y }); } }
      else if (l.kind === 'flyover' && l.id !== 'cg-ne') for (let s = l.id === 'cg-main' ? 12 : 58, k = 0; s < l.length - 12; s += 36, k++) put(l, s, l.id === 'cg-main' && k % 2 ? 1 : -1, 0.15);
      else if (l.id === 'chapel-foot' || l.id === 'silber-foot') put(l, l.length / 2, -1, 0.12, 1);
    }
  };

  const ball = new Sphere(new Vector3(), water.reach + 6);
  let ctx = null, lampT = 0, heads = null;
  const U = () => water.water.material.uniforms;
  return {
    decks, batch, plan,
    bindSky(sky) { bindWaterSky(sky); water.water.material.dispose(); water.water.material = waterMaterial(); },
    attach(c) {
      ctx = c;
      // the camera stays on the player's side of a deck
      const q = {};
      c.player?.setRoof?.((focus, dir, want, feet) => {
        let lim = want;
        for (let s = 0.4; s <= want; s += 0.4) {
          const x = focus.x + dir.x * s, y = focus.y + dir.y * s, z = focus.z + dir.z * s;
          for (const l of decks.legs) {
            decks.on(l, x, z, 0.3, q); if (!q.hit) continue;
            const over = feet > q.top - 1.2; // standing on it, or on one like it
            if (over ? y < q.top + 0.35 : y > q.top - l.thick - 0.35 && y < q.top + 1.2) return Math.max(0, s - 0.5);
          }
        }
        return lim;
      });
    },
    update(dt, c) {
      if (!batch.chunks.managed) c.culling?.manage(batch);
      // no water in sight: neither mask nor sheet is drawn
      let see = !c.scene.fog || c.camera.position.y > 14; const P = water.spots, cam = c.camera.position;
      for (let i = 0; i < P.length && !see; i += 2) {
        const dx = P[i] - cam.x, dz = P[i + 1] - cam.z; const d2 = dx * dx + dz * dz, far = P[i + 1] < -110 ? 520 : 240; // the basin; the Muddy River and the pond
        if (d2 > far * far) continue;
        ball.center.set(P[i], WATER_Y, P[i + 1]);
        see = d2 < 6400 ? c.frustum.intersectsSphere(ball) : c.frustum.containsPoint(ball.center) && !c.culling?.occluded(P[i], WATER_Y, P[i + 1], 2);
      }
      water.maskMesh.visible = water.water.visible = see;
      row(c.clock.seconds);
      const u = U(), night = c.clock.night;
      u.uT.value = c.clock.seconds % 3600; u.uNight.value = night;
      batch.material.userData.uniforms.uNight.value = night;
      heads ??= c.cityLights?.headPoints ?? null;
      if (heads && night > 0.02 && (lampT -= dt) <= 0) { lampT = 0.4; nearestLamps(c.camera, u.uLamps.value); }
    },
    stats() { return `river: ${counts.main} main, ${counts.mid} mid, ${counts.close} close tris, ${plan.walls.length} walls`; },
  };

  // the lamps that would be mirrored: near the water, nearest to the eye first
  function nearestLamps(camera, out) {
    const eye = camera.position, m = camera.matrixWorld.elements;
    if (!heads.wet) {
      heads.wet = [];
      for (let i = 0; i < heads.n; i++) { let d = Infinity; for (const e of water.edges) if (e.p.big) { const t = Math.max(0, Math.min(1, ((heads.x[i] - e.ax) * (e.bx - e.ax) + (heads.z[i] - e.az) * (e.bz - e.az)) / (e.L * e.L))); d = Math.min(d, Math.hypot(e.ax + (e.bx - e.ax) * t - heads.x[i], e.az + (e.bz - e.az) * t - heads.z[i])); } if (d < 60 || heads.y[i] > 11) heads.wet.push(i); }
      heads.d = new Float32Array(heads.wet.length); heads.used = new Uint8Array(heads.wet.length);
    }
    const W = heads.wet, D = heads.d; heads.used.fill(0);
    for (let k = 0; k < W.length; k++) { const i = W[k], dx = heads.x[i] - eye.x, dz = heads.z[i] - eye.z; D[k] = dx * dx + dz * dz;
      // in front of the eye, and with water where its mirror image would stand
      const t = (eye.y - WATER_Y) / (eye.y + heads.y[i] - 2 * WATER_Y);
      if (-(dx * m[8] + dz * m[10]) < 0.35 * Math.sqrt(D[k]) || D[k] > 360000 || !water.wet(eye.x + dx * t, eye.z + dz * t)) D[k] = Infinity; }
    for (let n = 0; n < LIGHTS; n++) {
      let b = -1; for (let k = 0; k < W.length; k++) if (!heads.used[k] && D[k] < Infinity && (b < 0 || D[k] < D[b])) b = k;
      if (b < 0) { out[n].w = 0; continue; }
      heads.used[b] = 1; const i = W[b]; out[n].set(heads.x[i], heads.y[i], heads.z[i], 1);
    }
  }
}
export { KERB };
