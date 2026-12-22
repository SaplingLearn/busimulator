// Pedestrians, cyclists and parked bikes: what src/people-sim.js decides, drawn with the crowd
// renderer (src/crowd.js), cyclists and bikes (src/bicycle.js), plus the street furniture they
// use (benches at the student union plaza, the dock row outside the dorm towers, bike racks).
//
// Contract (docs/plan-life-and-light.md): createPeople(ctx) -> { update(dt, ctx), stats() }.
//
//   - Simulated within PEOPLE.radius of ctx.focus; warm-started (streets full, queues at red
//     lights formed) on the first frame and after any jump of the focus or the clock.
//   - ?t= freezes ctx.clock.seconds: the street is warm-started at that moment and then held
//     still (no animation either), so screenshots come out the same. ?seed= varies the crowd.
//   - Every walker (KIND.person, circle) and cyclist (KIND.bike, box) is added to ctx.obstacles
//     every frame; cars, buses, trains and the player are read from it (last frame).
//   - Real shadows when the sun's shadow map is on, blob shadows when it is off (checked twice a
//     second: the O key flips it).
//
// Draw calls: crowd near / middle / distant / blob shadows (4; the cyclists' riders are people of
// the same crowd, so they add none), cyclists' bikes 1, parked bikes 1, racks 1, benches,
// planters, dock rows and the repair station 1: at most 8.
//
// Looks: a pool of LOOK_POOL random looks (src/character.js randomLook) shared by slot; around
// Kenmore Square, where both hotels are, some people pull a wheeled suitcase (withSuitcase). Ridden
// bikes light their lamps at night. Which bikes there are: src/bicycle.js bikeSpec.
//
// It also hands the ground-height lookup (src/people-places.js groundY: platforms with each
// stop's own height and ramps, the chapel steps) to the player: ctx.player.setGround(fn).

import * as THREE from 'three';
import { createCrowd } from './crowd.js';
import { createCyclists, createBicycleCrowd, createBikeRacks, bikeSpec, RACK_LEAN } from './bicycle.js';
import { randomLook, compileLook, withSuitcase } from './character.js';
import { toWorld } from './frame.js';
import { KIND } from './obstacles.js';
import { buildPlaces } from './people-places.js';
import { createPeopleSim, PEOPLE } from './people-sim.js';

// ---- tunables -----------------------------------------------------------------------------
const LOD_DISTANCE = 11;          // m: nearer people get the detailed body (5,200 triangles, middle 640)
const FAR_DISTANCE = 40;          // m: people beyond this get the distant body (284 triangles)
const MAX_DISTANCE = 140;         // m: people beyond this are not drawn
const BIKE_MAX = 150;              // m: ridden bikes (levels of detail: src/bicycle.js LOD_AT)
const PARKED_MAX = 110;           // m: parked bikes, as far as their racks
const RACK_MAX = 110;             // m: racks beyond this are not drawn
const JUMP = 60;                  // m: a focus jump this big warm-starts the street again
const LOOK_POOL = 320;            // distinct compiled looks, shared by slot
// Travellers: within this circle (Kenmore Square, the two hotels on it) about this share of the
// people pull a wheeled suitcase. ESTIMATES.
const SUITCASE_AT = [-71.0953, 42.3488], SUITCASE_RADIUS = 170, SUITCASE_SHARE = 0.16;
const NIGHT_LAMPS = 0.5;          // clock.night above which ridden bikes light their lamps

export async function createPeople(ctx) {
  const t0 = performance.now();
  const { scene, roadnet: net, signals, collision, params } = ctx;
  const layout = ctx.transit?.layout ?? null;
  const seed = Number(params?.get('seed')) || 1;
  const places = buildPlaces({ surface: ctx.surface, net, collision, layout, ground: ctx.ground?.data ?? null });
  const sim = createPeopleSim({ net, signals, collision, layout, places, seed });
  const N = sim.N, NB = sim.NB, bikeY = new Float32Array(NB).fill(9);

  const group = new THREE.Group();
  group.name = 'people';
  scene.add(group);

  // ---- the crowd -------------------------------------------------------------------------
  let shadowsOn = !!ctx.renderer?.shadowMap?.enabled;
  // walkers are people 0 .. N-1 of the crowd, the cyclists' riders N .. N+NB-1
  const crowd = createCrowd({ capacity: N + NB, lodDistance: LOD_DISTANCE, farDistance: FAR_DISTANCE, maxDistance: Math.max(MAX_DISTANCE, BIKE_MAX) + 5, castShadow: shadowsOn, blobShadows: true });
  crowd.setCount(N + NB);
  group.add(crowd.object);
  const looks = [], travellers = [];
  for (let k = 0; k < LOOK_POOL; k++) {
    const l = randomLook(seed * 7919 + k * 104729 + 11);
    looks.push(compileLook(l));
    travellers.push(compileLook(withSuitcase(l, seed * 31 + k)));
  }
  const [sux, suz] = toWorld(SUITCASE_AT[0], SUITCASE_AT[1]);
  const traveller = (i) => {
    const dx = sim.x[i] - sux, dz = sim.z[i] - suz;
    if (dx * dx + dz * dz > SUITCASE_RADIUS * SUITCASE_RADIUS) return false;
    let h = Math.imul(sim.look[i] ^ 0x5bd1e995, 0x27d4eb2d); h ^= h >>> 15;
    return ((h >>> 0) % 1000) < SUITCASE_SHARE * 1000;
  };
  const shownLook = new Int32Array(N).fill(-1), shown = new Uint8Array(N);
  for (let i = 0; i < N; i++) crowd.setVisible(i, false);

  const cyclists = createCyclists({ capacity: NB, castShadow: shadowsOn, crowd, offset: N });
  cyclists.setCount(NB);
  let lampsOn = false;
  group.add(cyclists.object);
  const bShown = new Uint8Array(NB);
  for (let i = 0; i < NB; i++) cyclists.setVisible(i, false);

  // ---- parked bikes, racks, benches, docks ----------------------------------------------
  // the ones the player can take come first; those with a wheel or the saddle gone, children's bikes
  // and kick scooters after them
  const parkedAll = places.parked.map((b, i) => ({ b, spec: bikeSpec(i + 7001, b.dock ? 'dock' : 'rack', { rackSide: b.side }) }));
  parkedAll.sort((p, q) => Number(q.spec.ride) - Number(p.spec.ride));
  const parkedList = parkedAll.map((p) => p.b), nRide = parkedAll.filter((p) => p.spec.ride).length;
  const parked = createBicycleCrowd({ capacity: Math.max(1, parkedList.length), maxDistance: PARKED_MAX, castShadow: shadowsOn });
  parkedAll.forEach(({ b, spec }, i) => {
    parked.setScale(i, b.dock || !spec.ride ? 1 : 0.95 + ((i * 37) % 11) / 100);
    parked.setSpec(i, spec);
    parked.park(i, b.x, places.groundY(b.x, b.z), b.z, b.h, spec.color, b.dock ? 0 : ((i * 13) % 7 - 3) / 9, -b.side * RACK_LEAN * (0.8 + ((i * 29) % 5) / 20));
    // the pedal beside the rack stands up and forward, clear of the hoop's legs
    parked.setCrank(i, b.side < 0 ? 2.1 : b.side > 0 ? -1.05 : (i * 2.4) % 6.28);
  });
  parked.setCount(parkedList.length);
  group.add(parked.object);
  // the player can take any of the rideable ones (E): it is this instance that is ridden, and left
  // where the player gets off (src/player.js)
  ctx.player?.setBikes?.({ crowd: parked, list: parkedList.slice(0, nRide) });

  const racks = createBikeRacks({ capacity: Math.max(1, places.racks.length) });
  racks.object.castShadow = shadowsOn; racks.object.receiveShadow = true;
  racks.object.frustumCulled = false;
  group.add(racks.object);
  const rackM = new THREE.Matrix4(), rackQ = new THREE.Quaternion(), rackP = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);

  const furniture = buildFurniture(places);
  // the player walks on the same raised ground (platforms, the chapel steps)
  ctx.player?.setGround?.(places.groundY);
  furniture.castShadow = shadowsOn; furniture.receiveShadow = true;
  group.add(furniture);

  // ---- what the camera can see (people appear and vanish only where it cannot) ----------
  const camPos = new THREE.Vector3(), sphere = new THREE.Sphere(new THREE.Vector3(), 1.2);
  sim.visible = (x, z) => {
    const cv = ctx.culling?.sphereVisible;
    if (cv) return cv(x, 1, z, 1.2, MAX_DISTANCE + 10);
    const dx = x - camPos.x, dz = z - camPos.z;
    if (dx * dx + dz * dz > (MAX_DISTANCE + 10) ** 2) return false;
    sphere.center.set(x, 1, z);
    return ctx.frustum.intersectsSphere(sphere);
  };

  // ---- state ------------------------------------------------------------------------------
  let started = false, lastT = 0, lastFx = 0, lastFz = 0, shadowCheck = 0, rackCheck = 1e9, rackX = 1e9, rackZ = 1e9;
  let ms = 0, msAcc = 0, msN = 0, nDrawn = 0, nCalls = 0, nTris = 0, nRacks = 0;

  function applyShadows(on) {
    shadowsOn = on;
    for (const obj of [crowd.object, cyclists.object, parked.object]) obj.traverse((o) => {
      if (!o.isMesh) return;
      if (o.name.endsWith('shadows')) return;
      o.castShadow = on;
    });
    racks.object.castShadow = on; furniture.castShadow = on;
  }
  function hideBlobs(obj) { obj.traverse((o) => { if (o.isInstancedMesh && o.name.endsWith('shadows') && shadowsOn) o.visible = false; }); }

  function updateRacks() {
    let n = 0;
    for (const r of places.racks) {
      const dx = r.x - camPos.x, dz = r.z - camPos.z;
      if (dx * dx + dz * dz > RACK_MAX * RACK_MAX) continue;
      racks.object.setMatrixAt(n++, rackM.compose(rackP.set(r.x, places.groundY(r.x, r.z), r.z), rackQ.setFromAxisAngle(UP, r.h), ONE));
    }
    racks.object.count = n; racks.object.visible = n > 0;
    racks.object.instanceMatrix.needsUpdate = true;
    nRacks = n; rackX = camPos.x; rackZ = camPos.z;
  }

  function update(dt, c = ctx) {
    const tStart = performance.now();
    c.camera.getWorldPosition(camPos);
    const T = c.clock.seconds, hours = c.clock.hours, fx = c.focus.x, fz = c.focus.z;
    const jumped = Math.hypot(fx - lastFx, fz - lastFz) > JUMP || Math.abs(T - lastT) > 5;
    let animDt = 0;
    if (!started || jumped) {
      sim.reset(T, hours, fx, fz, seed);
      started = true;
      for (let i = 0; i < N; i++) shownLook[i] = -1;
    } else if (T !== lastT) {
      const step = Math.min(0.1, Math.max(0, T - lastT));
      sim.step(step, T, hours, fx, fz, c.obstacles);
      animDt = step;
    }
    lastT = T; lastFx = fx; lastFz = fz;
    sim.writeObstacles(c.obstacles, KIND.person, KIND.bike);

    // ---- walkers to the crowd ----
    // ctx.culling (src/culling.js, when present): also hide people behind buildings
    const cv = c.culling?.sphereVisible ?? null;
    const st = sim.state;
    nDrawn = 0;
    for (let i = 0; i < N; i++) {
      const on = st[i] !== 0 && (!cv || cv(sim.x[i], sim.y[i] + 0.9, sim.z[i], 1.0, MAX_DISTANCE));
      if (!on) { if (shown[i]) { crowd.setVisible(i, false); shown[i] = 0; } continue; }
      const lk = sim.look[i] % LOOK_POOL;
      if (shownLook[i] !== sim.look[i]) { crowd.setLook(i, traveller(i) ? travellers[lk] : looks[lk]); shownLook[i] = sim.look[i]; if (shown[i]) crowd.setVisible(i, true); }
      if (!shown[i]) { crowd.setVisible(i, true); shown[i] = 1; }
      crowd.setTransform(i, sim.x[i], sim.y[i], sim.z[i], sim.hd[i]);
      crowd.setSpeed(i, sim.speed[i]);
      crowd.setPose(i, sim.pose[i]);
      nDrawn++;
    }

    // ---- cyclists (culled by hand: the bikes have no distance limit of their own) ----
    for (let i = 0; i < NB; i++) {
      const on = sim.bAlive[i] === 1;
      let vis = on;
      if (on) {
        if (cv) vis = cv(sim.bx[i], 0.9, sim.bz[i], 1.3, BIKE_MAX);
        else { const dx = sim.bx[i] - camPos.x, dz = sim.bz[i] - camPos.z; vis = dx * dx + dz * dz < BIKE_MAX * BIKE_MAX; }
      }
      if (vis !== !!bShown[i]) { cyclists.setVisible(i, vis); bShown[i] = vis ? 1 : 0; }
      if (!vis) continue;
      { // eased, like everybody's height: a kerb takes a bike a moment
        const g = places.groundY(sim.bx[i], sim.bz[i]), d = g - bikeY[i];
        bikeY[i] = Math.abs(d) > 0.5 || !(dt > 0) ? g : bikeY[i] + d * Math.min(1, dt * 10);
      }
      cyclists.setTransform(i, sim.bx[i], bikeY[i], sim.bz[i], sim.bh[i]);
      cyclists.setSpeed(i, sim.bv[i]);
    }
    const lamps = (c.clock.night ?? 0) > NIGHT_LAMPS;
    if (lamps !== lampsOn) { cyclists.setLights(lamps); lampsOn = lamps; }
    crowd.update(animDt, c);      // walkers and riders
    cyclists.update(animDt, c);   // the bikes, cranks in step with their riders
    parked.update(0, c);
    if (Math.hypot(camPos.x - rackX, camPos.z - rackZ) > 8) updateRacks();

    // ---- shadows: the sun's when the shadow map is on, blobs when it is off ----
    if ((shadowCheck -= dt) <= 0) {
      shadowCheck = 0.5;
      const on = !!c.renderer?.shadowMap?.enabled;
      if (on !== shadowsOn) applyShadows(on);
    }
    if (shadowsOn) { hideBlobs(crowd.object); hideBlobs(cyclists.object); }

    // ---- stats ----
    const ci = crowd.info, bi = cyclists.bikes.info, pi = parked.info;
    nTris = ci.near * ci.trianglesNear + ci.far * ci.trianglesFar + ci.distant * ci.trianglesDistant
      + bi.triangles + pi.triangles
      + (nRacks ? nRacks * racks.object.geometry.index.count / 3 : 0);
    nCalls = (ci.near ? 1 : 0) + (ci.far ? 1 : 0) + (ci.distant ? 1 : 0) + (ci.shadows && !shadowsOn ? 1 : 0)
      + bi.calls + pi.calls + (nRacks ? 1 : 0) + 1;
    msAcc += performance.now() - tStart;
    if (++msN >= 30) { ms = msAcc / msN; msAcc = 0; msN = 0; }
  }

  console.info(`[people] ready in ${(performance.now() - t0).toFixed(0)} ms: ${places.spots.n} spots, ${places.benches.length} benches, ${places.racks.length} racks, ${places.docks.length} docks, ${parkedList.length} parked bikes`);

  return {
    update,
    sim, places, crowd, cyclists, parked, racks, object: group,
    stats() {
      return `people ${sim.alive} (${nDrawn} drawn) cyclists ${sim.cyclists} waiting ${sim.waiting}: ${nCalls} calls, ${(nTris / 1000).toFixed(0)}k tris, ${ms.toFixed(2)} ms (sim ${sim.ms.toFixed(2)})`;
    },
    get info() { return { walkers: sim.alive, cyclists: sim.cyclists, waiting: sim.waiting, calls: nCalls, triangles: nTris, ms, simMs: sim.ms }; },
  };
}

/** Benches and the dock row as one merged, flat-coloured mesh (they never move). */
function buildFurniture(places) {
  const pos = [], nor = [], col = [];
  const c = new THREE.Color();
  const box = (cx, cy, cz, sx, sy, sz, h, hex, tilt = 0) => {
    const g = new THREE.BoxGeometry(sx, sy, sz).toNonIndexed();
    if (tilt) g.rotateX(tilt);
    g.rotateY(h).translate(cx, cy, cz);
    const p = g.getAttribute('position'), n = g.getAttribute('normal');
    c.setHex(hex);
    for (let k = 0; k < p.count; k++) { pos.push(p.getX(k), p.getY(k), p.getZ(k)); nor.push(n.getX(k), n.getY(k), n.getZ(k)); col.push(c.r, c.g, c.b); }
    g.dispose();
  };
  // a point `along` (right) and `out` (forward) of (x, z) facing h: forward = (-sin h, -cos h)
  const at = (x, z, h, along, out) => [x + Math.cos(h) * along - Math.sin(h) * out, z - Math.sin(h) * along - Math.cos(h) * out];
  const METAL = 0x2c3034, WOOD = 0x6b5040, LEG = 0x26292c;
  for (const b of places.benches) {
    const y0 = places.groundY(b.x, b.z);
    // seat (slats as one slab), back rest, two end frames
    let [x, z] = at(b.x, b.z, b.h, 0, 0);
    box(x, y0 + 0.425, z, 1.8, 0.05, 0.44, b.h, WOOD);
    [x, z] = at(b.x, b.z, b.h, 0, -0.24);
    box(x, y0 + 0.72, z, 1.8, 0.32, 0.04, b.h, WOOD, -0.15);
    for (const s of [-0.8, 0.8]) {
      [x, z] = at(b.x, b.z, b.h, s, 0);
      box(x, y0 + 0.2, z, 0.06, 0.4, 0.42, b.h, LEG);
      [x, z] = at(b.x, b.z, b.h, s, -0.24);
      box(x, y0 + 0.55, z, 0.05, 0.4, 0.05, b.h, METAL, -0.15);
    }
  }
  // bike-share dock rows: base rail, a post per dock, a pay pillar and a plain sign panel at one end
  for (const row of places.dockRows ?? []) {
    const d0 = row[0], d1 = row[row.length - 1];
    const mx = (d0.x + d1.x) / 2, mz = (d0.z + d1.z) / 2, len = Math.hypot(d1.x - d0.x, d1.z - d0.z) + 1.2;
    const rowH = d0.h; // a box's x axis turned by h runs along right(h): along the street
    const y0 = places.groundY(mx, mz);
    box(mx, y0 + 0.04, mz, len, 0.08, 0.32, rowH, 0x2c3035);
    for (const d of row) box(d.x, y0 + 0.42, d.z, 0.16, 0.76, 0.2, rowH, 0x30353b);
    let [kx, kz] = at(d1.x, d1.z, rowH, 1.1, 0);
    box(kx, y0 + 1.0, kz, 0.45, 2.0, 0.3, rowH, 0x2a2f35);          // pay pillar
    [kx, kz] = at(d1.x, d1.z, rowH, 1.9, 0);
    box(kx, y0 + 1.25, kz, 0.9, 1.3, 0.06, rowH, 0x3a4048);          // sign panel (blank)
    box(kx, y0 + 0.3, kz, 0.08, 0.6, 0.08, rowH, 0x2a2f35);
  }
  // low planters with a sittable rim (the student union's west flank)
  for (const p of places.planters ?? []) {
    const y0 = places.groundY(p.x, p.z);
    box(p.x, y0 + p.top / 2, p.z, p.w, p.top, p.l, 0, 0x8a5a48);       // brick
    box(p.x, y0 + p.top - 0.02, p.z, p.w - 0.3, 0.05, p.l - 0.3, 0, 0x4f6b3a); // shrubs' soil and green
    box(p.x, y0 + p.top + 0.25, p.z, p.w - 0.5, 0.5, p.l - 0.6, 0, 0x5a7a44);
  }
  // bike repair station: a slim dark post with a hanging arm
  for (const st of places.stations ?? []) {
    const y0 = places.groundY(st.x, st.z);
    box(st.x, y0 + 0.68, st.z, 0.12, 1.36, 0.12, st.h, 0x23272b);
    const [ax, az] = at(st.x, st.z, st.h, 0, 0.25);
    box(ax, y0 + 1.3, az, 0.06, 0.06, 0.5, st.h, 0x23272b);
    const [hx, hz] = at(st.x, st.z, st.h, 0, 0.48);
    box(hx, y0 + 1.15, hz, 0.05, 0.3, 0.05, st.h, 0x23272b);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.name = 'people-furniture';
  return mesh;
}
