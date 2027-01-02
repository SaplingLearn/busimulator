// The river side of the campus: raised ways (decks.js, bridges.js), the water and its banks (river.js),
// the parkway, the river path and the railways' edges (parkway.js, tramline.js). One batch of structures (and its
// shadow pass) and one sheet of water: three draw calls. The water's opening is drawn with the railway cut's.
//
//   markDecks(groundData)                       before the ground is built: what is drawn here instead
//   const R = createRiverBridges({ scene, data, river, collision })
//     R.decks    ctx.decks: groundY, laneY, over (decks.js), lamps(placed) for src/citylights.js
//     R.bindSky(skyUniforms); R.attach(ctx) once culling and the player exist; R.update(dt, ctx); R.stats()

import { BufferAttribute, BufferGeometry, Mesh, Sphere, Vector3 } from 'three';
import { atOnce, baked, hasBaked } from '../baked.js';
import { ChunkedBatch } from '../chunks.js';
import { KERB, deckSteps, markDecks, markSteps } from './decks.js';
import { big, faceSteps, pickSteps } from '../camera-faces.js';
import { edge } from '../world-edge.js';
import { deckLampSteps } from './deck-lamps.js';
import { splitPaint } from './deck-paint.js';
import { Kit, MuteKit, batchLook, netsLook, netsMaterial, structureMaterial } from './mesh-kit.js';
import { buildBridges } from './bridges.js';
import { onBank } from './bank.js';
import { buildParkway } from './parkway.js';
import { WATER_PART, bankUniforms } from './water-light.js';
import { cuttingMask, drawCutting } from './cutting-draw.js';
import { drawLand } from './land-draw.js';
import { createSkyline } from './skyline.js';
import { createWaterLife } from './water-life.js';
import { lookUniforms } from '../look.js';
import { LIGHTS, MASK_ORDER, WATER_Y, boat, createRiver, bindWaterSky, rowingBoat, waterMaterial } from './river.js';
import { snowy } from '../snow.js';
import { ROW, createRegatta } from '../regatta.js';

export { markDecks, markSteps };

/** Everything without a browser: also used by tools/test_river.mjs. */
export const planRiverBridges = (o) => atOnce(planSteps(o));
/**
 * What all of this draws, its walls and its lamps are a baked value (src/baked.js) where `keep` is set: three seconds of the start.
 * With the value there, only what has to answer questions later is built (decks, water); so whatever draws into K must leave
 * `decks` as it was, or tools/test_world.mjs finds the difference.
 */
const DRAWN = 'river-structures';
function* planSteps({ data, river, surface = null, collision = null, net = null, keep = false }) {
  const decks = yield* deckSteps(data), have = keep && hasBaked(DRAWN), K = have ? new MuteKit() : new Kit();
  if (!decks.legs.length) return null;
  const paint = net ? yield* splitPaint(net, decks) : null; // what the network paints on a deck is drawn here
  yield; // a frame may pass here (src/baked.js inSteps)
  if (have) {
    const water = yield* createRiver({ data, river, decks, K });
    onBank(decks);
    decks.paintLow = paint?.low ?? null;
    return { decks, K, water, paint, ...baked(DRAWN) };
  }
  buildBridges(decks, K, paint?.high ?? null);
  yield;
  const water = yield* createRiver({ data, river, decks, K });
  yield;
  const road = buildParkway({ data, decks, K, surface, wet: water.wet, buildings: collision });
  yield;
  onBank(decks); // the noise bank is ground too
  drawCutting(decks.cut, K, data, decks);
  drawLand(K, decks); // the steps and walls where the ground lies lower than the avenue (src/land.js)
  yield;
  const walls = [...decks.walls(), ...decks.cut.walls(), ...water.walls, ...road.walls];
  decks.paintLow = paint?.low ?? null; // and the rest by src/markings.js
  const plan = { decks, K, water, walls, paint, lamps: road.lamps };
  return keep ? Object.assign(plan, baked(DRAWN, () => ({ walls, lamps: road.lamps, counts: K.stats(), drawn: K.batch().freeze(), woven: K.nets()?.freeze() ?? null }))) : plan;
}

export const createRiverBridges = (o) => atOnce(riverSteps(o));
/** The same, for inSteps() (src/baked.js). */
export function* riverSteps({ scene, data, river, collision, surface, net = null, cutMask = null }) {
  const plan = yield* planSteps({ data, river, surface, collision, net, keep: true });
  if (!plan) return { decks: null, bindSky() {}, attach() {}, update() {}, stats: () => 'river: the map data moved, nothing raised' };
  const { decks, water, counts } = plan;
  const batch = batchLook(yield* ChunkedBatch.thawSteps(plan.drawn, snowy(structureMaterial(), 'bridges'))), nets = plan.woven && netsLook(yield* ChunkedBatch.thawSteps(plan.woven, netsMaterial()));
  const picked = yield* facesOf(plan.drawn);
  const faces = yield* faceSteps(picked.broad), beams = yield* faceSteps(picked.slim); beams.slim = true; yield; // what the camera must not go through
  plan.drawn = plan.woven = null; // the plan stays, these 54 MB need not
  // the river's openings go into the railway cut's mask (src/transit.js), which so comes before the low ground
  // (src/ground.js has the order): one draw call for both, always drawn (a few hundred triangles and no colour)
  const shared = cutMask ? joinMasks(water.maskMesh, cutMask) : false;
  if (shared) cutMask.renderOrder = MASK_ORDER; else scene.add(water.maskMesh);
  scene.add(water.water, batch); if (nets) scene.add(nets);
  const hole = cuttingMask(decks.cut); scene.add(hole); // the turnpike's cutting: the street level opens over it
  // a rowing boat goes up and down the basin, through the arch, with a long pause at each end
  const rk = new Kit(); rowingBoat(rk);
  const rower = new Mesh(rk.geometry(), structureMaterial()); rower.name = 'river-rowing-boat'; rower.castShadow = false; scene.add(rower);
  const rowAt = [0];
  for (let i = 1; i < ROW.length; i++) rowAt.push(rowAt[i - 1] + Math.hypot(ROW[i][0] - ROW[i - 1][0], ROW[i][1] - ROW[i - 1][1]));
  function row(t) {
    const L = rowAt[ROW.length - 1], v = 3.4, go = L / v, pause = 150, u = t % (2 * (go + pause)), back = u > go + pause, w = u - (back ? go + pause : 0);
    rower.visible = rower.userData.rowing = w < go; if (!rower.visible) { ctx.boat?.meet(0, false, 0, 0, 0, 0, 0); return; }
    let s = v * w + 0.35 * Math.sin(w * 3); s = Math.max(0, Math.min(L, back ? L - s : s));
    let i = 0; while (i + 2 < ROW.length && s > rowAt[i + 1]) i++;
    const k = (s - rowAt[i]) / (rowAt[i + 1] - rowAt[i]), a = ROW[i], b = ROW[i + 1], x = a[0] + (b[0] - a[0]) * k, z = a[1] + (b[1] - a[1]) * k;
    rower.position.set(x, 0, z); rower.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]) + (back ? Math.PI : 0); rower.rotation.x = 0.012 * Math.sin(w * 1.5);
    ctx.boat?.meet(0, true, x, z, -rower.rotation.y, 4.8, 5.4); rower.visible = ctx.culling ? ctx.culling.sphereVisible(x, 0, z, 6, 420) : true;
  }
  const race = createRegatta(scene, boat); // eight more on a race day; that one stays in then
  yield;
  collision.addWalls(plan.walls, 'river');
  yield;

  decks.lamps = (placed) => deckLampSteps(decks, placed, { data, extra: plan.lamps });

  const skyline = createSkyline(), life = createWaterLife(water); // what the river mirrors from beyond the picture; fish, rings, the boat's wake
  const ball = new Sphere(new Vector3(), water.reach + 6);
  let ctx = null, lampT = 0, heads = null, plate = null;
  const U = () => water.water.material.uniforms;
  return {
    decks, batch, nets, plan,
    bindSky(sky) { bindWaterSky(sky); water.water.material.dispose(); water.water.material = waterMaterial(); },
    attach(c) {
      ctx = c;
      if (faces) c.player?.cameraWay?.faces.push(faces, beams); // the camera stays out of banks, piers and walls, and on the player's side of a deck
      c.player?.setRiver?.((x, z) => (z < WATER_PART && water.wet(x, z) && !water.covered(x, z) ? WATER_Y + 0.05 : NaN));
    },
    update(dt, c) {
      if (!batch.chunks.managed) c.culling?.manage(batch); if (nets && !nets.chunks.managed) c.culling?.manage(nets);
      // (who stands on the low ground looks up at the street's level: from there the cutting's openings would cut into the slopes before them, and the river's and the railway's would cover the sky)
      const above = c.camera.position.y > 0; if (shared) cutMask.visible = above;
      // (between the street's level and the carriageways' 0.15 m below it, where the camera is behind a rowing boat, those would close what the openings no longer open: a black bar along the horizon)
      if ((plate ??= c.scene.getObjectByName('road-depth') ?? false)) plate.visible = above;
      hole.visible = false; if (above) for (const s of decks.cut.sections) for (const o of s.openings) { const b = o.ball ??= ballOf(o.ring), d = Math.hypot(b.center.x - c.camera.position.x, b.center.z - c.camera.position.z) - b.radius; if (d < 640 && c.frustum.intersectsSphere(b)) hole.visible = true; }
      // no water in sight: neither mask nor sheet is drawn
      let see = !c.scene.fog || c.camera.position.y > 14; const P = water.spots, cam = c.camera.position;
      for (let i = 0; i < P.length && !see; i += 2) {
        const dx = P[i] - cam.x, dz = P[i + 1] - cam.z; const d2 = dx * dx + dz * dz, far = P[i + 1] < -110 ? 520 : 240; // the basin; the Muddy River and the pond
        if (d2 > far * far) continue;
        const y = water.levelAt(P[i + 1]); ball.center.set(P[i], y, P[i + 1]);
        see = d2 < 6400 ? c.frustum.intersectsSphere(ball) : c.frustum.containsPoint(ball.center) && !c.culling?.occluded(P[i], y, P[i + 1], 2);
      }
      water.water.visible = see; if (!shared) water.maskMesh.visible = see && above;
      if (!race.update(dt, c)) row(c.clock.seconds); else if (rower.visible || rower.userData.rowing) { rower.visible = rower.userData.rowing = false; ctx.boat?.meet(0, false, 0, 0, 0, 0, 0); }
      const u = U(), night = c.clock.night;
      u.uT.value = bankUniforms.uWaterT.value = c.clock.seconds % 3600; u.uNight.value = night;
      batch.material.userData.uniforms.uNight.value = night;
      if (see && lookUniforms.lookState.value.y > 0.5) { c.waterBank ??= water.nearBank; skyline.update(c, true); if (c.boat) c.boat.drops ??= life.wake.drop; life.update(dt, c, c.boat?.on ? c.boat : race.wake.on ? race.wake : rower); } // not at low
      else if (lookUniforms.lookState.value.y <= 0.5 && c.surveyed) { c.waterBank ??= water.nearBank; skyline.prepare(c); }
      if (!heads && (heads = c.cityLights?.headPoints ?? null)) findWet();
      if (heads && night > 0.02 && (lampT -= dt) <= 0) { lampT = 0.4; nearestLamps(c.camera, u.uLamps.value); }
    },
    stats() { return `river: ${counts.main} main, ${counts.mid} mid, ${counts.close} close tris, ${plan.walls.length} walls; ${skyline.stats()}, ${life.places} places for fish`; }, skyline, life, race,
    survey(c, pause) { c.waterBank ??= water.nearBank; return skyline.survey(c, pause); },
  };

  // the lamps that would be mirrored: near the water, nearest to the eye first
  /** Which lamps stand by the water. Asked once, in the first picture behind the loading screen: every lamp against every bank. */
  function findWet() {
    const banks = water.edges.filter((e) => e.p.big), { x, y, z } = heads;
    heads.wet = [];
    for (let i = 0; i < heads.n; i++) {
      let near = y[i] > 11;
      for (let k = 0; k < banks.length && !near; k++) { const e = banks[k], dx = e.bx - e.ax, dz = e.bz - e.az, t = Math.max(0, Math.min(1, ((x[i] - e.ax) * dx + (z[i] - e.az) * dz) / (e.L * e.L))), ox = e.ax + dx * t - x[i], oz = e.az + dz * t - z[i]; near = ox * ox + oz * oz < 3600; }
      if (near) heads.wet.push(i);
    }
    heads.d = new Float32Array(heads.wet.length); heads.used = new Uint8Array(heads.wet.length);
  }
  function nearestLamps(camera, out) {
    const eye = camera.position, m = camera.matrixWorld.elements;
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
const BROAD = { long: 0.6, wide: 0.6 }; // m: narrower is a beam: of the bridge's arches he walks through between the posts
/** The large faces of the structures (not the rails and beams of its finer tiers) in and round the player's world. */
function* facesOf({ attributes, index, chunks, indices, verts }) {
  const pos = attributes.position.array, list = [], keep = (t) => edge.distance((t[0] + t[3] + t[6]) / 3, (t[2] + t[5] + t[8]) / 3) > -25;
  for (let i = 0, from = 0; i < chunks.count; i++) { const count = index ? indices[i] : verts[i]; if (chunks.kind[i] === 'river-main') list.push({ pos, idx: index, from, count }); from += count; }
  const wide = (t) => big(t, BROAD);
  return { broad: yield* pickSteps(list, (t) => wide(t) && keep(t)), slim: yield* pickSteps(list, (t) => !wide(t) && keep(t)) };
}
const ballOf = (ring) => { let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const [x, z] of ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } return new Sphere(new Vector3((x0 + x1) / 2, 0, (z0 + z1) / 2), Math.hypot(x1 - x0, z1 - z0) / 2); };
/** Both masks as one mesh, the river's triangles first: `cut` takes the river's shader (aOpen 1: to the far plane). */
function joinMasks(river, cut) {
  const a = river.geometry, b = cut.geometry.index ? cut.geometry.toNonIndexed() : cut.geometry, na = a.attributes.position.count, nb = b.attributes.position.count;
  const pos = new Float32Array((na + nb) * 3), open = new Float32Array(na + nb).fill(1);
  pos.set(a.attributes.position.array); pos.set(b.attributes.position.array, na * 3); open.set(a.attributes.aOpen.array);
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('aOpen', new BufferAttribute(open, 1));
  cut.geometry.dispose(); cut.material.dispose(); cut.geometry = g; cut.material = river.material;
  return true;
}
export { KERB };
