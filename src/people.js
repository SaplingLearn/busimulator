// Pedestrians and cyclists: what src/people-sim.js decides, drawn with the crowd
// renderer (src/crowd.js), cyclists and bikes (src/bicycle.js), plus the street furniture they
// use (benches at the student union plaza, the dock row outside the dorm towers, bike racks; the bikes
// parked there: src/parked-bikes.js).
//
// Where there is a worker the simulation runs there and `sim` is ctx.life.people (src/life.js), which carries
// the fields that are drawn; without one it is stepped here (docs/worker.md).
//
// Contract (docs/plan-life-and-light.md): createPeople(ctx) -> { update(dt, ctx), stats() }.
//
//   - Simulated within PEOPLE.radius of ctx.focus; warm-started (streets full, queues at red
//     lights formed) on the first frame and after any jump of the focus or the clock.
//   - ?t= freezes ctx.clock.seconds: the street is warm-started at that moment and then held
//     still (no animation either), so screenshots come out the same. ?seed= varies the crowd.
//   - Every walker (KIND.person, circle) and cyclist (KIND.bike, box) is added to ctx.obstacles
//     every frame; cars, buses, trains and the player are read from it (last frame).
//   - Real shadows when the sun's shadow map is on, with a faint blob right under the feet (the map loses
//     thin legs); larger blobs when it is off (checked twice a second: the O key flips it).
//
// Draw calls: crowd near / middle / distant / blob shadows (4; the cyclists' riders are people of
// the same crowd, so they add none), cyclists' bikes 1, racks 1, benches,
// planters, dock rows and the repair station 1: at most 7.
//
// Looks: a pool of LOOK_POOL random looks (src/character.js randomLook) shared by slot; around
// Kenmore Square, where both hotels are, some people pull a wheeled suitcase (withSuitcase). Ridden
// bikes light their lamps at night. Which bikes there are: src/bicycle.js bikeSpec.
//
// It also hands the ground-height lookup (src/people-places.js groundY: platforms with each
// stop's own height and ramps, the chapel steps) to the player: ctx.player.setGround(fn).

import { landY } from './land.js';
import { breathe, inSteps } from './baked.js';
import * as THREE from 'three';
import { createCrowd, animationSteps } from './crowd.js';
import { createCyclists, BIKE_KINDS } from './bicycle.js';
import { bikeSteps } from './bicycle-models.js';
import { paceOf } from './bike-pace.js';
import { personGeometry, randomLook, compileLook, withSuitcase } from './character.js';
import { toWorld } from './frame.js';
import { KIND } from './obstacles.js';
import { SPOT, placesSteps } from './people-places.js';
import { seated, SPOT_FIELDS } from './poses.js';
import { peopleJumped } from './life-core.js';
import { createPeopleSim, PEOPLE } from './people-sim.js';
import { isClassDay } from './class-times.js';
import { nowInYear } from './season-choice.js';
import { snowy } from './snow.js';
import { placesFor } from './together/where.js';

// ---- tunables -----------------------------------------------------------------------------
const LOD_DISTANCE = 5.5;         // m: nearer people get the detailed body (about 7,000 triangles of what they wear; the middle one 900 to 1,300)
const FAR_DISTANCE = 23;          // m: people beyond this get the distant body (284 triangles)
const MAX_DISTANCE = 140;         // m: people beyond this are not drawn
const BIKE_MAX = 150;              // m: ridden bikes (levels of detail: src/bicycle.js LOD_AT)
const LOOK_POOL = 320;            // distinct compiled looks, shared by slot
// Travellers: within this circle (Kenmore Square, the two hotels on it) about this share of the
// people pull a wheeled suitcase. ESTIMATES.
const SUITCASE_AT = [-71.0953, 42.3488], SUITCASE_RADIUS = 170, SUITCASE_SHARE = 0.16;
const GLASS = [9, 75];             // m: from inside a room people farther than the first are drawn as the distant ones, beyond the second not at all
const GUESTS = 128;                // places in the crowd for those who take part in something (src/happenings/), beyond the simulation's
const RIDERS = 34;                 // and for those who ride in the trolley beside the player (src/tram-riders.js)
const NIGHT_LAMPS = 0.5;          // clock.night above which ridden bikes light their lamps

export async function createPeople(ctx) {
  const t0 = performance.now();
  const { scene, roadnet: net, signals, collision, params } = ctx;
  const layout = ctx.transit?.layout ?? null;
  const seed = Number(params?.get('seed')) || 1;
  const places = await inSteps(placesSteps({ surface: ctx.surface, decks: ctx.decks ?? null, net, collision, layout, ground: ctx.ground?.data ?? null }));
  await breathe();
  // ---- what the camera can see (people appear and vanish only where it cannot) ----------
  const camPos = new THREE.Vector3(), sphere = new THREE.Sphere(new THREE.Vector3(), 1.2);
  function simulation() {
    const s = createPeopleSim({ net, signals, collision, layout, places, seed, options: nowInYear() });
    s.visible = (x, z, r = 1.2) => {
      const cv = ctx.culling?.sphereVisible;
      const y = 1 + landY(x, z);
      if (cv) return cv(x, y, z, r, MAX_DISTANCE + 10);
      const dx = x - camPos.x, dz = z - camPos.z;
      if (dx * dx + dz * dz > (MAX_DISTANCE + 10) ** 2) return false;
      sphere.center.set(x, y, z);
      return ctx.frustum.intersectsSphere(sphere);
    };
    return s;
  }
  let life = ctx.life ?? null, sim = life ? life.people : simulation(); // the worker, if there is one
  const N = sim.N, NB = sim.NB, OTHERS = placesFor(params); // (friends who walk along, src/together/: each a cyclist's place beyond the simulation's; 0 where there is no server for it)
  // is it a day with classes? Not in a picture or a measurement: they stay as they are
  const still = ['t', 'view', 'seed', 'bench'].some((k) => params?.has(k)); let day = NaN;
  const today = (d) => { if (still || d === day) return; day = d; sim.setClasses?.(isClassDay(d)); };
  today(ctx.clock?.day);

  const group = new THREE.Group();
  group.name = 'people';
  scene.add(group);

  // ---- the crowd -------------------------------------------------------------------------
  let shadowsOn = !!ctx.renderer?.shadowMap?.enabled;
  // walkers are people 0 .. N-1 of the crowd, the cyclists' riders N .. N+NB-1, then come the guests
  await inSteps(animationSteps());
  for (const lod of [0, 1, 2, 3]) { personGeometry(lod); await breathe(); }
  const crowd = createCrowd({ capacity: N + NB + OTHERS + GUESTS + RIDERS, lodDistance: LOD_DISTANCE, farDistance: FAR_DISTANCE, maxDistance: Math.max(MAX_DISTANCE, BIKE_MAX) + 5, castShadow: shadowsOn, blobShadows: true, groundY: (x, z) => places.groundY(x, z) });
  crowd.setCount(N + NB + OTHERS + GUESTS + RIDERS);
  for (let i = N + NB; i < N + NB + OTHERS + GUESTS + RIDERS; i++) crowd.setVisible(i, false);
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
  const worn = new Int32Array(N).fill(-1), wornFor = new Int32Array(N).fill(-1); // dress()
  const shownLook = new Int32Array(N).fill(-1), shown = new Uint8Array(N);
  for (let i = 0; i < N; i++) crowd.setVisible(i, false);

  await breathe();
  await inSteps(bikeSteps());
  const cyclists = createCyclists({ capacity: NB + OTHERS, castShadow: shadowsOn, crowd, offset: N });
  cyclists.setCount(NB + OTHERS);
  const electric = Uint8Array.from({ length: NB }, (_, i) => (paceOf(BIKE_KINDS[cyclists.bikes.getKind(i)]).electric ? 1 : 0)); // they ride a little faster
  sim.setElectric?.(electric);
  let lampsOn = false;
  group.add(cyclists.object);
  const bShown = new Uint8Array(NB), bikeY = new Float32Array(NB), bikeX = new Float32Array(NB).fill(1e9), bikeZ = new Float32Array(NB);
  for (let i = 0; i < NB + OTHERS; i++) cyclists.setVisible(i, false);

  await breathe();
  // ---- planters and the repair station (racks, benches, docks: src/furniture; parked bikes: src/parked-bikes.js)
  const furniture = buildFurniture(places);
  // the player walks on the same raised ground (platforms, the chapel steps)
  ctx.player?.setGround?.((x, z, from) => { const y = ctx.decks?.sunkY(x, z, from); return y === y && y !== undefined ? y : places.groundY(x, z, from); }); // (he can fly down into the turnpike's cutting)
  furniture.castShadow = shadowsOn; furniture.receiveShadow = true;
  group.add(furniture);

  // ---- state ------------------------------------------------------------------------------
  let posts = null, standing = null, keep = null, movers = null; // what people walk round: posts of the street (src/street-solids.js), standing those of src/happenings/
  const allPosts = () => { const a = posts ?? new Float32Array(0), b = standing ?? new Float32Array(0), all = new Float32Array(a.length + b.length); all.set(a); all.set(b, a.length); return all; };
  /** Without the seats and places inside the discs of setKeep(); whoever waits for a train or a bus stays. */
  const kept = (list) => { if (!keep) return list; const out = []; for (let o = 0; o < list.length; o += SPOT_FIELDS) { let free = true; if (list[o + 4] !== SPOT.platform && list[o + 4] !== SPOT.bus) for (let k = 0; k < keep.length && free; k += 3) free = Math.abs(keep[k] - list[o]) > keep[k + 2] || Math.hypot(keep[k] - list[o], keep[k + 1] - list[o + 1]) > keep[k + 2]; if (free) for (let f = 0; f < SPOT_FIELDS; f++) out.push(list[o + f]); } return Float32Array.from(out); };
  let spots = null; // where they sit, stand and lie (src/seats.js)
  let started = false, lastT = 0, lastFx = 0, lastFz = 0, shadowCheck = 0, fills = 0;
  let nUsed = 0, nUsedB = 0; // slots looked at in the last frame: those since given up are hidden once, then left out
  let ms = 0, msAcc = 0, msN = 0, nDrawn = 0, nCalls = 0, nTris = 0, late = null;

  function applyShadows(on) {
    shadowsOn = on; crowd.setSunShadows(on);
    for (const obj of [crowd.object, cyclists.object]) obj.traverse((o) => {
      if (!o.isMesh) return;
      if (o.name.endsWith('shadows')) return;
      o.castShadow = on;
    });
    furniture.castShadow = on;
  }

  const seats = new Float64Array(1 + 2 * OTHERS), under = (x, z) => { for (let k = seats[0] * 2 - 1; k > 0; k -= 2) if ((seats[k] - x) ** 2 + (seats[k + 1] - z) ** 2 < 0.16) return true; return false; }; // where friends sit (how many, then x, z of each): who sits there in this world is not drawn
  const felled = new Uint8Array(N + NB); // who tumbles, and so is drawn wherever he is (src/falls.js)
  function update(dt, c = ctx) {
    const tStart = performance.now();
    c.camera.getWorldPosition(camPos);
    const T = c.clock.seconds, hours = c.clock.hours, fx = c.focus.x, fz = c.focus.z;
    const jumped = peopleJumped(Math.hypot(fx - lastFx, fz - lastFz), T - lastT);
    let animDt = 0;
    if (life?.failed) day = NaN; // (said again to the one that goes on)
    if (life?.failed) { const k = sim.share; life = null; started = false; sim = simulation(); if (k >= 0) sim.setShare?.(k); sim.setPosts(allPosts()); if (keep) sim.setKeep(keep); if (movers) sim.setMovers(movers); if (spots) sim.setSpots(spots); sim.setElectric(electric); } // go on here
    today(c.clock.day);
    if (life) { // src/traffic.js has asked for this frame's people already
      if (started) animDt = Math.min(0.1, Math.max(0, T - lastT));
      if (life.fills !== fills) { fills = life.fills; shownLook.fill(-1); } // other people
      started = true;
    } else if (!started || jumped) {
      sim.reset(T, hours, fx, fz, seed, c.obstacles.added); // (src/traffic.js has set its vehicles down already)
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
    const st = sim.state, B = sim.shown ?? sim; // (the worker sends the shown bodies)
    nDrawn = 0;
    const last = Math.max(nUsed, sim.used), lastB = Math.max(nUsedB, sim.usedB);
    nUsed = sim.used; nUsedB = sim.usedB;
    crowd.setGap(nUsed, N);
    for (let i = 0; i < last; i++) {
      const on = st[i] !== 0 && !(seats[0] && seated(B.pose[i]) && under(B.x[i], B.z[i])) && (felled[i] || !cv || cv(B.x[i], B.y[i] + 0.9, B.z[i], 1.0, MAX_DISTANCE));
      if (!on) { if (shown[i]) { crowd.setVisible(i, false); shown[i] = 0; } continue; }
      if (wornFor[i] !== sim.look[i]) wornFor[i] = -1;
      const lk = (wornFor[i] >= 0 ? worn[i] : sim.look[i]) % LOOK_POOL;
      if (shownLook[i] !== sim.look[i]) { crowd.setLook(i, traveller(i) ? travellers[lk] : looks[lk]); shownLook[i] = sim.look[i]; if (shown[i]) crowd.setVisible(i, true); }
      if (!shown[i]) { crowd.setVisible(i, true); shown[i] = 1; }
      crowd.setTransform(i, B.x[i], B.y[i], B.z[i], B.hd[i]);
      crowd.setSpeed(i, B.speed[i]);
      crowd.setPose(i, B.pose[i]);
      nDrawn++;
    }

    // ---- cyclists (culled by hand: the bikes have no distance limit of their own) ----
    for (let i = 0; i < lastB; i++) {
      const on = sim.bAlive[i] === 1;
      let vis = on;
      if (on) {
        // followed every frame, seen or not: a bridge and the path below it are told apart by where it came from
        const far = Math.abs(sim.bx[i] - bikeX[i]) + Math.abs(sim.bz[i] - bikeZ[i]) > 6;
        // and eased, like everybody's height: a kerb takes a bike a moment
        const g = places.groundY(sim.bx[i], sim.bz[i], far ? undefined : bikeY[i]);
        bikeY[i] = far || !(dt > 0) ? g : bikeY[i] + (g - bikeY[i]) * Math.min(1, dt * 10); bikeX[i] = sim.bx[i]; bikeZ[i] = sim.bz[i];
        if (felled[N + i]) vis = true; else if (cv) vis = cv(sim.bx[i], bikeY[i] + 0.9, sim.bz[i], 1.3, BIKE_MAX);
        else { const dx = sim.bx[i] - camPos.x, dz = sim.bz[i] - camPos.z; vis = dx * dx + dz * dz < BIKE_MAX * BIKE_MAX; }
      }
      if (vis !== !!bShown[i]) { cyclists.setVisible(i, vis); bShown[i] = vis ? 1 : 0; }
      if (!vis) continue;
      cyclists.setTransform(i, sim.bx[i], bikeY[i], sim.bz[i], sim.bh[i]);
      cyclists.setSpeed(i, sim.bv[i]);
    }
    const lamps = (c.clock.night ?? 0) > NIGHT_LAMPS;
    if (lamps !== lampsOn) { cyclists.setLights(lamps); lampsOn = lamps; }
    late?.(T, B);                 // who does something else for a moment (src/wave-back.js)
    api.overlay?.(animDt);        // who has been knocked over is drawn as he tumbles
    crowd.update(animDt, c);      // walkers and riders
    cyclists.update(animDt, c);   // the bikes, cranks in step with their riders

    // ---- shadows: the sun's when the shadow map is on, and a faint blob under the feet; larger blobs when it is off ----
    if ((shadowCheck -= dt) <= 0) {
      shadowCheck = 0.5;
      const on = !!c.renderer?.shadowMap?.enabled && !c.renderer.shadowMap.unseen;
      if (on !== shadowsOn) applyShadows(on);
    }

    // ---- stats ----
    const ci = crowd.info, bi = cyclists.bikes.info;
    nTris = ci.near * ci.trianglesNear + ci.far * ci.trianglesFar + ci.distant * ci.trianglesDistant
      + bi.triangles;
    nCalls = (ci.near ? 1 : 0) + (ci.far ? 1 : 0) + (ci.distant ? 1 : 0) + (ci.shadows ? 1 : 0)
      + bi.calls + 1;
    msAcc += performance.now() - tStart;
    if (++msN >= 30) { ms = msAcc / msN; msAcc = 0; msN = 0; }
  }

  console.info(`[people] ready in ${(performance.now() - t0).toFixed(0)} ms: ${places.spots.n} spots, ${places.benches.length} benches, ${places.racks.length} racks`);

  const api = {
    update, felled, overlay: null, /** Walker i (from N on cyclist i - N) lies, or will stand, at (x, z) facing h; back to what he was doing in `s` seconds. */ fell(i, x, z, h, s) { sim.fell?.(i, i < N ? sim.look[i] : 0, x, z, h, s); }, bikeY,
    setCloseUp: (k) => crowd.setCloseUp(k), setGlass: (on) => crowd.setGlass(on, GLASS[0], GLASS[1]), setShare: (k) => sim.setShare?.(k), setPosts(list) { posts = list; sim.setPosts?.(allPosts()); }, setSpots(list) { spots = kept(list); sim.setSpots?.(spots); },
    // for src/happenings/: slots of the crowd from guests.first; what of theirs people walk round (setPosts of the simulation); who of
    // them moves; where nobody stands about or sits (before setSpots)
    others: { first: N + NB, bike: NB, most: OTHERS, seats }, guests: { first: N + NB + OTHERS, most: GUESTS }, riders: { first: N + NB + OTHERS + GUESTS, most: RIDERS }, get movers() { return movers; },
    /** Walker i, who has just come out of a train, goes on looking as he did in it: look number `look`. lookNo: what one with that number wears. */
    dress(i, look) { worn[i] = look; wornFor[i] = sim.look[i]; shownLook[i] = -1; }, lookNo: (look) => looks[look % LOOK_POOL], wearing: (i) => (wornFor[i] >= 0 && wornFor[i] === sim.look[i] ? worn[i] : sim.look[i]),
    setStanding(list) { standing = list; sim.setPosts?.(allPosts()); }, setMovers(list) { movers = list; sim.setMovers?.(list); }, setKeep(list) { keep = list; sim.setKeep?.(list); }, get spots() { return spots; },
    /** fn(T, bodies): asked in every picture before the crowd is drawn; null: nobody. */
    setLate(fn) { late = fn; },
    get sim() { return sim; }, places, crowd, cyclists, object: group,
    stats() {
      return `people ${sim.alive} (${nDrawn} drawn) cyclists ${sim.cyclists} waiting ${sim.waiting}: ${nCalls} calls, ${(nTris / 1000).toFixed(0)}k tris, ${ms.toFixed(2)} ms (sim ${sim.ms.toFixed(2)})`;
    },
    get info() { return { walkers: sim.alive, cyclists: sim.cyclists, waiting: sim.waiting, calls: nCalls, triangles: nTris, ms, simMs: sim.ms }; },
  };
  return api;
}

/** The planters and the repair station as one merged, flat-coloured mesh (they never move). */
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
  const mesh = new THREE.Mesh(geo, snowy(new THREE.MeshLambertMaterial({ vertexColors: true }), 'roofs'));
  mesh.name = 'people-furniture';
  return mesh;
}
