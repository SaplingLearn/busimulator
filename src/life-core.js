// Traffic and people as one thing that is stepped: both simulations with their own list of moving bodies,
// at a fixed STEP. Pure: src/life-worker.js runs it away from the main thread, tools/test_life.mjs under
// node. The main side is src/life.js, how it all fits together docs/worker.md.
//
//   const core = createLifeCore({ net, signals, layout, decks, places, collision, seed, prepared, ... })
//   core.go(input, frame, send)   as many steps as reach input[IN.target]; send(frame()) after each of them
//   core.parked = { n, x, z, h, hl, hw, y }      the parked cars: people walk round them
//   core.share({ people, vehicles })          how many of them there are, 0..1, where the simulations can do that
//   core.struck([slot, serial, x, z, h, what])   the player has run into that vehicle: it stands where src/loose.js says, until it may go on
//
// `input` is a Float64Array (see IN), a frame a Float32Array (see readFrame()). Both travel back and forth and
// are used again.
//
// The simulations run a little AHEAD of the clock on the screen, so that the picture always lies between two
// steps that are there already. Trains and signals are known ahead (they follow the clock); the camera is
// not, so it is taken to see more than it does, by as much as it was turning and moving (seen()).
import { landY } from './land.js';
import { onHojo } from './hojo-grounds.js';
import { createObstacles, DRIVEN, KIND, STOREY } from './obstacles.js';
import { DEEP } from './streets/cutting.js';
import { createPeopleSim, PEOPLE } from './people-sim.js';
import { ARTIC, ARTIC_FRONT, BUS, TRAFFIC, createTrafficSim, trainBoxes } from './traffic-sim.js';
import { B_BRANCH_LINE, trainsAt } from './transit-schedule.js';

export const STEP = 1 / 30;       // s
const LATE = 0.7;                 // s: more than this behind, and the time between is left out (the page was hidden) ...
const SLOWEST = 0.1;              // ... but for these: what the main thread, too, makes of a picture that took very long
const PEOPLE_SEEN = 150;          // m: as in src/people.js, beyond this nobody is drawn
const MOVING = 260, PARKED = 80;  // m from the focus: vehicles, parked cars that are in other people's way

/** Has the focus (m) or the clock (s) jumped so far since the last frame that the streets are filled anew? */
export const carsJumped = (metres, seconds) => metres > 90 || seconds < -0.5 || seconds > 20;
export const peopleJumped = (metres, seconds) => metres > 60 || Math.abs(seconds) > 5;
/** ?busspacing=<m> puts the buses closer together. */
export const trafficTunables = (spacing) => (spacing > 0 ? { ...TRAFFIC, busSpacing: { main: spacing, shuttle: spacing } } : TRAFFIC);

/** What lies where in `input`. movers: how many, then x, z, vx, vz of each (setMovers in src/people-sim.js). cars, people: a new number asks for a warm start. view, projection: 16 each. car: is the player at the wheel, and then its heading, m/s, half its length and width (px, pz: its middle). */
export const IN = { cars: 0, people: 1, now: 2, target: 3, hours: 4, fx: 5, fz: 6, px: 7, pz: 8, occlusion: 9, near: 10, aspect: 11, eye: 12, view: 15, projection: 31, planes: 47, py: 71, movers: 72, car: 73 + PEOPLE.movers * 4, length: 79 + PEOPLE.movers * 4 };

// ---- a frame: HEAD numbers, then the records of the vehicles, the walkers and the cyclists -----------------
const HEAD = 12, CAR = 21, PERSON = 8, BIKE = 5, HOUR = 4096;
export const MOST = { cars: 640, people: PEOPLE.capacity, bikes: PEOPLE.bikeCapacity };
export const FRAME_LENGTH = HEAD + MOST.cars * CAR + MOST.people * PERSON + MOST.bikes * BIKE;
export const timeOf = (F) => F[0] * HOUR + F[1]; // in two parts: seconds since 1970 do not fit in 32 bits
/** The numbers at the head of a frame: the warm starts it belongs to, how many of each, ms a step takes there. */
export const AT = { cars: 2, people: 3, vehicles: 4, alive: 5, cyclists: 6, waiting: 7, carsMs: 8, peopleMs: 9, warmMs: 10 };

function writeFrame(F, T, epCars, epPeople, cars, people, ms) {
  let o = HEAD, nv = 0, np = 0, nb = 0;
  for (let q = 0; q < cars.count && nv < MOST.cars; q++, nv++, o += CAR) {
    const i = cars.act[q], k = i * cars.P;
    F[o] = i; F[o + 1] = cars.serial[i]; F[o + 2] = cars.x[i]; F[o + 3] = cars.z[i]; F[o + 4] = cars.heading[i]; F[o + 5] = cars.speed[i];
    F[o + 6] = cars.x2[i]; F[o + 7] = cars.z2[i]; F[o + 8] = cars.h2[i]; F[o + 9] = cars.type[i]; F[o + 10] = cars.color[i]; F[o + 11] = cars.band[i];
    F[o + 12] = cars.variant[i]; F[o + 13] = cars.brake[i]; F[o + 14] = cars.len[i]; F[o + 15] = cars.wid[i]; F[o + 16] = cars.lane[i]; F[o + 17] = cars.s[i];
    F[o + 18] = cars.reason[i]; F[o + 19] = cars.plen[i]; F[o + 20] = cars.plen[i] > 1 ? cars.path[k + 1] : -1;
  }
  const B = people.shown ?? people; // the bodies, not the places they go after
  for (let i = 0; i < people.N && np < MOST.people; i++) {
    if (!people.state[i]) continue;
    F[o] = i; F[o + 1] = people.look[i]; F[o + 2] = B.x[i]; F[o + 3] = B.y[i]; F[o + 4] = B.z[i]; F[o + 5] = B.hd[i]; F[o + 6] = B.speed[i]; F[o + 7] = B.pose[i];
    np++; o += PERSON;
  }
  for (let i = 0; i < people.NB && nb < MOST.bikes; i++) {
    if (!people.bAlive[i]) continue;
    F[o] = i; F[o + 1] = people.bx[i]; F[o + 2] = people.bz[i]; F[o + 3] = people.bh[i]; F[o + 4] = people.bv[i];
    nb++; o += BIKE;
  }
  F[0] = Math.floor(T / HOUR); F[1] = T - F[0] * HOUR; F[AT.cars] = epCars; F[AT.people] = epPeople;
  F[AT.vehicles] = nv; F[AT.alive] = np; F[AT.cyclists] = nb; F[AT.waiting] = people.waiting; F[AT.carsMs] = ms.cars; F[AT.peopleMs] = ms.people; F[AT.warmMs] = ms.warm;
  return F;
}
/** Calls car(F, o), person(F, o), bike(F, o) for each record: the fields in the order of writeFrame(). */
export function readFrame(F, car, person, bike) {
  let o = HEAD;
  for (let k = F[AT.vehicles]; k > 0; k--, o += CAR) car(F, o);
  for (let k = F[AT.alive]; k > 0; k--, o += PERSON) person(F, o);
  for (let k = F[AT.cyclists]; k > 0; k--, o += BIKE) bike(F, o);
}

/** The vehicles, trains and parked cars as bodies for others to keep clear of; on the main side and in the worker. */
export function createVehicleBodies({ net, decks = null }) {
  // Under a bridge deck (lane.under): the ground is flat and the deck is painted over the road
  // below, so a vehicle down there is neither drawn nor in anyone's way on the deck.
  function underDeck(sim, i) {
    const u = net.lanes[sim.lane[i]].under;
    if (!u) return false;
    const h = decks ? decks.over(sim.x[i], sim.z[i]) : Infinity; // (Infinity: nothing above)
    if (h > STOREY && h < Infinity) return false; // a deck that really stands above: one sees the road below it
    const s = sim.s[i];
    for (let k = 0; k < u.length; k += 2) if (s >= u[k] && s <= u[k + 1]) return true;
    return false;
  }
  function add(ob, sim, trains, park, fx, fz) {
    for (let q = 0; q < sim.count; q++) {
      const i = sim.act[q], x = sim.x[i], z = sim.z[i], h = sim.heading[i], v = sim.speed[i], dx = x - fx, dz = z - fz;
      if (dx * dx + dz * dz > MOVING * MOVING || net.lanes[sim.lane[i]].layer <= DEEP || underDeck(sim, i)) continue; // (down in the cutting: in nobody's way)
      const y = decks ? decks.laneY(x, z, net.lanes[sim.lane[i]].layer) : 0, open = sim.type[i] >= BUS && sim.dwell?.[i] > 0 ? 1 : 0; // (the picture's own list has no stops, nor does anybody need them there)
      if (sim.type[i] === ARTIC) {
        ob.addBox(x, z, h, ARTIC_FRONT / 2, sim.wid[i] / 2, -Math.sin(h) * v, -Math.cos(h) * v, KIND.bus, y, open, -(i + 1));
        const g = sim.h2[i];
        ob.addBox(sim.x2[i], sim.z2[i], g, (sim.len[i] - ARTIC_FRONT) / 2, sim.wid[i] / 2, -Math.sin(g) * v, -Math.cos(g) * v, KIND.bus, y, 0, -(i + 1));
      } else ob.addBox(x, z, h, sim.len[i] / 2, sim.wid[i] / 2, -Math.sin(h) * v, -Math.cos(h) * v, sim.type[i] >= BUS ? KIND.bus : KIND.car, y, open, -(i + 1));
    }
    for (let k = 0; k < trains.count; k++) {
      const b = trains[k];
      ob.addBox(b.x, b.z, b.heading, b.hl, b.hw, -Math.sin(b.heading) * b.v, -Math.cos(b.heading) * b.v, KIND.train);
    }
    for (let k = 0; k < park.n; k++) {
      const dx = park.x[k] - fx, dz = park.z[k] - fz;
      if (dx * dx + dz * dz > PARKED * PARKED || onHojo(park.x[k], park.z[k])) continue; // (two levels of cars: walls to the player, src/hojo-grounds.js)
      ob.addBox(park.x[k], park.z[k], park.h[k], park.hl[k], park.hw[k], 0, 0, KIND.car, park.y?.[k] ?? 0, 0, k + 1);
    }
  }
  return { underDeck, add };
}
/**
 * The cars that are, or were, the player's (src/driving.js) as src/traffic-sim.js meets them: the one he drives and those he has left
 * somewhere, or pushed aside; and of the traffic what he has run into, as long as it stands there (sim.held). fill(park, car, sim, y, x, z):
 * park.left lists the former, car is { on, x, z, h, v, hl, hw, y }. Are there more than `most`, then those nearest to (x, z).
 */
export function createOwnCars(most = 80) {
  const f = () => new Float32Array(most), o = { n: 0, x: f(), z: f(), h: f(), v: f(), hl: f(), hw: f(), y: f(), fill }, far = f(); let fx = 0, fz = 0;
  function put(x, z, h, v, hl, hw, y, d = (x - fx) ** 2 + (z - fz) ** 2) {
    let k = o.n; if (k < most) o.n++; else { k = 0; for (let i = 1; i < most; i++) if (far[i] > far[k]) k = i; if (!(d < far[k])) return; }
    far[k] = d; o.x[k] = x; o.z[k] = z; o.h[k] = h; o.v[k] = v; o.hl[k] = hl; o.hw[k] = hw; o.y[k] = y;
  }
  function fill(park, car, sim = null, y = null, x = 0, z = 0) {
    o.n = 0; fx = x; fz = z; if (car.on) put(car.x, car.z, car.h, car.v, car.hl, car.hw, car.y, -1);
    if (sim?.holds) for (let q = 0; q < sim.count; q++) { const i = sim.act[q]; if (sim.held[i]) put(sim.x[i], sim.z[i], sim.heading[i], 0, sim.len[i] / 2, sim.wid[i] / 2, y ? y(sim, i) : 0); }
    const l = park.left; if (l) for (let i = 0; i < l.length; i++) { const k = l[i]; put(park.x[k], park.z[k], park.h[k], 0, park.hl[k], park.hw[k], park.y[k]); }
    return o;
  }
  return o;
}
/** Parked car k has another place now (GONE: somebody drives it; home: its own again, as if nothing had been), in the list `park` of either side. */
export const GONE = 1e7;
export function moveParked(park, { k, x, z, h, y, home = false }) {
  park.left ??= []; park.moved ??= new Uint8Array(park.x.length); park.y ??= new Float32Array(park.x.length);
  const i = park.left.indexOf(k); if (x === GONE || home) { if (i >= 0) park.left.splice(i, 1); } else if (i < 0) park.left.push(k);
  park.x[k] = x; park.z[k] = z; park.h[k] = h; park.y[k] = y; park.moved[k] = home ? 0 : 1;
}
/** Room for trainBoxes(): one box per car of a train. */
export const createTrainBoxes = () => Object.assign(Array.from({ length: 16 }, () => ({ x: 0, z: 0, heading: 0, hl: 0, hw: 0, v: 0 })), { count: 0 });

export function createLifeCore({ net, signals, layout, decks = null, places, collision, seed = 1, busSpacing = 0, warmSeconds = TRAFFIC.warmSeconds, prepared, occluders = null, year = {} }) {
  const cars = createTrafficSim({ net, signals, seed, tunables: trafficTunables(busSpacing), prepared });
  const people = createPeopleSim({ net, signals, collision, layout, places, seed, options: year });
  const bodies = createObstacles(), vehicleBodies = createVehicleBodies({ net, decks }), trains = createTrainBoxes();
  const ms = { cars: 0, people: 0, warm: 0 };
  let T = 0, epCars = -1, epPeople = -1, steps = 0;

  // ---- what the camera sees ---------------------------------------------------------------------------------
  const plane = () => ({ normal: { x: 0, y: 0, z: 0 }, constant: 0 });
  const camera = { matrixWorldInverse: { elements: new Float64Array(16) }, projectionMatrix: { elements: new Float64Array(16) }, matrixWorld: { elements: new Float64Array(16) }, near: 0.1, aspect: 1 };
  const frustum = { planes: Array.from({ length: 6 }, plane) };
  const was = new Float64Array(7); // eye, the way it looked, when
  let slack = 0, shift = 0, hides = false; // sine of the angle and metres that the camera may have moved on by; do walls count?
  function look(I) {
    const V = camera.matrixWorldInverse.elements, M = camera.matrixWorld.elements;
    for (let k = 0; k < 16; k++) { V[k] = I[IN.view + k]; camera.projectionMatrix.elements[k] = I[IN.projection + k]; }
    for (let k = 0; k < 3; k++) M[12 + k] = I[IN.eye + k];
    camera.near = I[IN.near]; camera.aspect = I[IN.aspect];
    for (let k = 0; k < 6; k++) { const p = frustum.planes[k], o = IN.planes + k * 4; p.normal.x = I[o]; p.normal.y = I[o + 1]; p.normal.z = I[o + 2]; p.constant = I[o + 3]; }
    const now = I[IN.now], dt = now - was[6], on = 2 * (Math.max(0, I[IN.target] - now) + STEP) + dt; // twice: a picture may come late
    if (dt > 0) { // (the third row of the view matrix points back from where it looks)
      const turn = Math.acos(Math.max(-1, Math.min(1, V[2] * was[3] + V[6] * was[4] + V[10] * was[5]))), far = Math.hypot(M[12] - was[0], M[13] - was[1], M[14] - was[2]);
      slack = Math.sin(Math.min(Math.PI / 2, (turn / dt) * on)); shift = Math.min(3, (far / dt) * on);
    }
    was[0] = M[12]; was[1] = M[13]; was[2] = M[14]; was[3] = V[2]; was[4] = V[6]; was[5] = V[10]; was[6] = now;
    hides = !!occluders?.enabled && I[IN.occlusion] > 0;
    if (hides) occluders.update(camera, frustum);
  }
  /** As ctx.culling.sphereVisible (src/culling.js), and what may come into view before the step is shown. */
  function seen(x, y, z, r, most) {
    const M = camera.matrixWorld.elements, dx = x - M[12], dy = y - M[13], dz = z - M[14], d2 = dx * dx + dy * dy + dz * dz, R = r + shift;
    if (d2 > (most + R) * (most + R)) return false;
    const out = -(R + slack * Math.sqrt(d2));
    for (let k = 0; k < 6; k++) { const p = frustum.planes[k], n = p.normal; if (n.x * x + n.y * y + n.z * z + p.constant < out) return false; }
    return !(hides && occluders.sphereHidden(x, y, z, R));
  }
  const heightOf = (sim, i) => (decks ? decks.laneY(sim.x[i], sim.z[i], net.lanes[sim.lane[i]].layer) : 0);
  const own = createOwnCars(), mine = { on: false, x: 0, z: 0, h: 0, v: 0, hl: 0, hw: 0, y: 0 };
  const env = { people: bodies, trains, own, decks, visible: (x, z, r) => seen(x, 1.2 + landY(x, z), z, r, Infinity) };
  people.visible = (x, z, r = 1.2) => seen(x, 1 + landY(x, z), z, r, PEOPLE_SEEN);

  // ---- steps ------------------------------------------------------------------------------------------------
  let px = 0, py = 0, pz = 0, fx = 0, fz = 0, hours = 12, input = null;
  /** The order of src/main.js: who moves reads everybody's bodies of the step before and adds its own. */
  function begin() {
    bodies.swap();
    if (!input?.[IN.car]) { bodies.addCircle(px, pz, 0.35, 0, 0, KIND.player, py); mine.on = false; } else {
      const o = IN.car, h = input[o + 1], v = input[o + 2];
      mine.on = true; mine.x = px; mine.z = pz; mine.y = py; mine.h = h; mine.v = v; mine.hl = input[o + 3]; mine.hw = input[o + 4];
      bodies.addBox(px, pz, h, mine.hl, mine.hw, -Math.sin(h) * v, -Math.cos(h) * v, KIND.car, py, DRIVEN);
    }
    own.fill(core.parked, mine, cars, heightOf, fx, fz);
    if (input) for (let k = 0, o = IN.movers + 1; k < input[IN.movers]; k++, o += 4) { // whom an event moves (src/happenings/): cars stop for them as for the player; near him they are on his level
      const x = input[o], z = input[o + 1]; bodies.addCircle(x, z, 0.25, input[o + 2], input[o + 3], KIND.person, Math.abs(x - px) + Math.abs(z - pz) < 12 ? py : landY(x, z));
    }
    trainBoxes(trainsAt(T, B_BRANCH_LINE), layout, trains);
  }
  function step() {
    T += STEP; begin();
    const t0 = performance.now();
    cars.step(STEP, T, fx, fz, hours, env); vehicleBodies.add(bodies, cars, trains, core.parked, fx, fz);
    const t1 = performance.now();
    people.step(STEP, T, hours, fx, fz, bodies); people.writeObstacles(bodies, KIND.person, KIND.bike);
    ms.cars += (t1 - t0 - ms.cars) * 0.05; ms.people += (performance.now() - t1 - ms.people) * 0.05;
    steps++;
  }
  /** frame(): an empty Float32Array(FRAME_LENGTH) to write to. send(frame): it is full. */
  function go(I, frame, send) {
    input = I;
    const target = I[IN.target], newCars = I[IN.cars] !== epCars, newPeople = I[IN.people] !== epPeople;
    hours = I[IN.hours]; fx = I[IN.fx]; fz = I[IN.fz]; px = I[IN.px]; py = I[IN.py]; pz = I[IN.pz];
    if (!newCars && !newPeople && T >= target - 1e-5 && T < target + LATE) return; // it is that far already
    look(I); people.setMovers?.(I, IN.movers);
    if (newCars) T = target; else if (Math.abs(target - T) > LATE) T = target - SLOWEST;
    if (newCars || newPeople) {
      const t0 = performance.now();
      begin();
      if (newCars) { epCars = I[IN.cars]; cars.reset(T, fx, fz, hours, env, warmSeconds); }
      vehicleBodies.add(bodies, cars, trains, core.parked, fx, fz);
      if (newPeople) { epPeople = I[IN.people]; people.reset(T, hours, fx, fz, seed, bodies.added); }
      people.writeObstacles(bodies, KIND.person, KIND.bike);
      ms.warm = performance.now() - t0;
      send(writeFrame(frame(), T, epCars, epPeople, cars, people, ms));
    }
    while (T < target - 1e-5) { step(); send(writeFrame(frame(), T, epCars, epPeople, cars, people, ms)); }
  }

  const core = {
    go, seen, cars, people, bodies, parked: { n: 0 },
    posts(list) { people.setPosts?.(list); }, spots(list) { people.setSpots?.(list); }, electric(list) { people.setElectric?.(list); }, keep(list) { people.setKeep?.(list); }, classes(on) { people.setClasses?.(on); },
    /** Somebody has been knocked over (src/falls.js). */
    fell(f) { people.fell?.(f[0], f[1], f[2], f[3], f[4], f[5]); },
    /** The player has taken or left parked car k (moveParked). */
    moved(to) { moveParked(core.parked, to); },
    struck(a) { cars.struck(a[0], a[1], a[2], a[3], a[4], a[5]); },
    share({ people: p, vehicles: v }) { if (p >= 0) people.setShare?.(p); if (v >= 0) cars.setShare?.(v); },
    get steps() { return steps; }, get time() { return T; },
  };
  return core;
}
