// The river side of the campus: raised ways (decks.js, bridges.js), the water and its banks (river.js),
// the parkway, the river path and the railways' edges (parkway.js, tramline.js). One batch of structures,
// one mask, one sheet of water: three draw calls.
//
//   markDecks(groundData)                       before the ground is built: what is drawn here instead
//   const R = createRiverBridges({ scene, data, river, collision })
//     R.decks    ctx.decks: groundY, laneY, over (decks.js), lamps(placed) for src/citylights.js
//     R.bindSky(skyUniforms); R.attach(ctx) once culling and the player exist; R.update(dt, ctx); R.stats()

import { KERB, createDecks, markDecks } from './decks.js';
import { Kit } from './mesh-kit.js';
import { buildBridges } from './bridges.js';
import { bankY, buildParkway } from './parkway.js';
import { LIGHTS, WATER_Y, createRiver, bindWaterSky, waterMaterial } from './river.js';

export { markDecks };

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
    const put = (l, s, side, inset, kind = 0) => { const p = decks.station(l, s), u = (side < 0 ? -p.l : p.r) - side * inset; placed.push({ x: p.x + p.nx * u, z: p.z + p.nz * u, kind, cls: 'trunk', dx: -p.nx * side, dz: -p.nz * side, ax: p.tx, az: p.tz, layer: 0, y: p.y }); };
    placed.push(...plan.lamps.filter((L) => !placed.some((o) => Math.hypot(o.x - L.x, o.z - L.z) < 14)));
    for (const l of decks.legs) {
      if (l.kind === 'bridge') { for (let s = 16, k = 0; s < l.length - 8; s += 26, k++) { const p = decks.station(l, s); if (p.z < -243 && p.z > -310) continue; put(l, s, k % 2 ? 1 : -1, 0.5); } } // LOOK: none along the arch
      else if (l.kind === 'flyover' && l.id !== 'cg-ne') for (let s = l.id === 'cg-main' ? 12 : 58, k = 0; s < l.length - 12; s += 36, k++) put(l, s, l.id === 'cg-main' && k % 2 ? 1 : -1, 0.15);
      else if (l.id === 'chapel-foot' || l.id === 'silber-foot') put(l, l.length / 2, -1, 0.12, 1);
    }
  };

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
