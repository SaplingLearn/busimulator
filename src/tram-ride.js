// The player rides the trolley (docs/tram-ride.md): in through an open door, about the car, on a seat, out again at another stop.
//
//   const ride = createTramRide(ctx, { people })        after createPeople(); ctx.ride
//   ride.carry(dt)       before player.update(): where the train is NOW, and the player with it, his camera too
//   ride.update(dt)      after ctx.transit.update(): getting on and off, the room, the doors' leaves, those who ride
//   ride.on, ride.at { d, w, car, dir, n }              is he in a car, and where in it (src/tram-car.js)
//   ride.escort(F, dt)   for src/errands/: who goes along with him gets on too
//
// NOTHING TREMBLES because nothing is added up: the player is somewhere in the CAR, in its own metres, and at every picture put to
// where that is in the world at clock.seconds, by the same sum that places the car (frameAt()). While he is in it this file answers
// instead of the outdoors' collision, as the houses do (setIndoors() in src/player.js).
//
// NOBODY IS LEFT IN BETWEEN: whoever stands in a door that wants to shut keeps it open for a second, then it puts him in or
// out. A door without a platform before it, or past the border of his world, lets him through neither way.
//
// THE ENDS: west, the last stop inside the border is Packard's Corner: everybody out, and who does not go is put there. East, the
// train goes down into the tunnel, it gets dark, and he stands at the head of Kenmore's stairs. From there E takes him back: it is
// dark for a moment, in which the clock goes on to when the next train comes up.
import { CAR, CARS, DOORS, PLACES, SEAT, SECTIONS, chainage, createFrame, doorS, doorway, frameAt, fullness, headingOf, keepIn, openAt, railAt, served, toCar, toWorld } from './tram-car.js';
import { STOPS } from './transit-data.js';
import { createPlace, placeOf, whenAt } from './transit-schedule.js';
import { createTramRiders } from './tram-riders.js';
import { busyness } from './people-sim.js';
import { KIND } from './obstacles.js';

const ALONG = 1, INTO = 2, TURN = 3, SITS = 4, RISE = 5, OUTWARD = 6; // the way to a seat and from it (go; 0: none)
export const RIDE = {
  walk: 1.7, run: 2.6, boom: 2.6,   // m/s in the car; m of the camera behind him
  reach: 2.6,                       // m: a seat, or a door seen from the platform, that E takes
  beside: 9, gone: 14,              // m from the car: its room is drawn, with people in it; and no longer
  leaves: 60,                       // m: doors that move are seen to move
  dark: [38, -2],                   // m before the tunnel's front: it begins to get dark, and is
  start: -6,                        // where he is when he comes back out of it
  stairs: { x: 987.2, z: 122.6, yaw: 0.6, r: 5 }, // the head of the stair at Kenmore, seen from beside its canopy
  seat: { walk: 1.45, rise: 0.34, most: 2.5, turn: 7, view: 1.1, down: 0.95, high: 1.27, aside: 0.32, boom: 2.1 }, // to a seat: m/s, s until he can walk again, s a leg of the way takes at most, 1/s he turns round, rad the view may be off before it comes round by itself; the camera: s it takes, m over the floor and beside the middle what it looks at, m behind it
  hold: 1.1,                        // s that it stays dark after a leap
};
// Seen through the car's windows these need no shadow (as from a room, src/interiors.js): each costs a draw call. The train itself keeps its own: it shades the room.
const NO_SHADOW = new Set(['streets', 'transit-signs', 'signal-metal', 'signal-heads', 'signal-ped-heads', 'bicycles', 'crowd-distant', 'river-structures', 'people-furniture', 'props-art', 'happenings', 'transit-static', 'street-furniture', 'citylights-posts']);
const RADIUS = 0.35, OUT = 2.25; // m of the player on the street; m from the track's middle where he is set down
const wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const night = (h) => (h >= 21 || h < 6 ? 1 : h >= 18.5 ? (h - 18.5) / 2.5 : h < 7 ? 7 - h : 0);

export function createTramRide(ctx, { people = null } = {}) {
  const { transit, player } = ctx, L = transit?.layout; if (!L || !player?.carry) return null;
  const T = () => ctx.clock.seconds, stops = L.stops, last = stops.length - 1, inside = transit.inside ?? null, riders = people?.riders ? createTramRiders({ people }) : null;
  const params = ctx.params, frozen = !!params?.get?.('t'), still = !!(params?.has('view') || params?.has('bench'));
  const F = createFrame(), F2 = createFrame(), P = createPlace(), P2 = createPlace(), P3 = createPlace(), at = { x: 0, y: 0, z: 0, tx: 0, tz: 0 }, o = { x: 0, y: 0, z: 0, tx: 0, tz: 0 }, c2 = { d: 0, w: 0 }, rect = [0, 0, 0, 0], back = { x: 0, z: 0, hit: false }, wish = { on: false, x: 0, z: 0 };
  const names = stops.map((s) => STOPS.find((q) => q.id === s.id).sign), NEXT = names.map((s) => `Next stop: ${s}`), OPENS = names.map((s) => `The doors open at ${s}`), HERE = names.map((s) => `${s} · walk out, or stay`);
  const HINT_ON = 'E · get on', HINT_SIT = 'E · sit down', HINT_UP = 'E · stand up', LAST_STOP = 'Last stop: everybody gets off here', NO_FARTHER = 'This train leaves the campus · to Kenmore from the other side', OTHER_DOOR = 'Get off by the other door', TUNNEL = 'Next stop: Kenmore, the end of the ride', DOWN = 'E · down to the trains', HOLDS = 'The door waits for you', GONE_DOWN = 'Kenmore';

  // ---- the ride's own state -------------------------------------------------------------------------------------------------
  let on = false, car = 0, seat = -1, auto = -1, heading = 0, ph = 0, open = 0, holding = -1, note = '', noteT = 0, go = 0, last_ = -1, near = null, nearK = -1, shut = 0, word = null, rides = 0, from = -1;
  const me = { d: 0, w: 0 }, A = new Float64Array(12), CX = 0, CZ = 1, HELD = 2, COVER = 3, DARK_T = 4, FAR = 5, FACE = 6, LEG = 7, LOW = 8, AIM = 9, SIDE = 10; // (numbers of every picture in an array: no new objects)
  let after = null; // what to do once it is dark
  const border = ctx.collision.forPlayer?.border ?? ctx.collision.border ?? null, usable = new Map(); // `${dir}${stop}` -> bits of the doors one can get out at
  for (const dir of [1, -1]) stops.forEach((st, i) => {
    let bits = 0; frameAt(L, dir, st.s, F2);
    for (let k = 0; k < SECTIONS.length; k++) { toWorld(F2, SECTIONS[k].door, OUT, 0, o); if (served(st, dir, k) && !(border && border.distance(o.x, o.z) < 0.9)) bits |= 1 << k; }
    usable.set(dir * (i + 1), bits);
  });
  const doorsAt = (p) => (p.stop < 0 ? 0 : usable.get(p.dir * (p.stop + 1)));
  const leaves = (p) => p.dir > 0 && (p.stop === last || (p.stop < 0 && p.next < 0)); // out of the player's world

  /** m over the section's 0 of what one stands on at w: the car's floor, or the platform. */
  const platformH = (s) => { const st = stops[P.stop >= 0 ? P.stop : from]; return st ? L.platformY(st, s) - (rail(s)[1] + CAR.rail) : CAR.floor - 0.3; };
  const R3 = new Float64Array(3), rail = (s) => { railAt(L, 0, s, R3); return R3; };
  function floorAt(d, w) { if (w <= CAR.half) return CAR.floor; const p = platformH(chainage(F, d)); return w >= CAR.edge ? p : CAR.floor + (p - CAR.floor) * ((w - CAR.half) / (CAR.edge - CAR.half)); }
  const openOf = (p, k) => (p.stop < 0 || !served(stops[p.stop], p.dir, k) ? 0 : openAt(p.u));

  // ---- what src/player.js asks while he is in the car ----------------------------------------------------------------------------
  const way = {
    get walk() { return go ? 0 : RIDE.walk; }, get run() { return go ? 0 : RIDE.run; }, get boom() { return RIDE.boom + (RIDE.seat.boom - RIDE.boom) * ease(A[LOW]); },
    /** Which way he looks while he goes to a seat and sits: between the rows he steps aside, with his back to it. Through his own eyes the view says. */
    get face() { return go > ALONG && go !== SITS && !player.seesOut ? heading + A[FACE] : undefined; },
    /** What the camera looks at while he sits: him, seen from over the aisle, where no rail and no head is before the lens. */
    get aim() { return go || A[LOW] > 0 ? sees : null; },
    /** His own eyes while he goes down on to a seat and comes up: back first and then down, not through the head of who sits before him. How much of his own body, which bows under them, is left out: 0..1. */
    eyes(e) {
      if (go !== SITS && go !== RISE) return 0; const p = PLACES[last_]; toCar(F, e.x, e.z, c2);
      const over = (p.d - c2.d) * p.turn + 0.02 - 0.34 * smooth(1.3, 1.6, e.y - at.y); if (over > 0) { e.x -= at.tx * over * p.turn; e.z -= at.tz * over * p.turn; }
      return clamp(over * 9, 0, 1);
    }, get wish() { return wish.on ? wish : null; },
    get feet() { toWorld(F, me.d, me.w, floorAt(me.d, me.w), o); return o.y; },
    resolve(x, z, px, pz) {
      const dx = x - px, dz = z - pz; toWorld(F, me.d, me.w, 0, o);
      let d = me.d - (dx * o.tx + dz * o.tz), w = me.w - dx * o.tz + dz * o.tx; const wd = d, ww = w;
      if (auto < 0 && !go) {
        me.d = d; me.w = w; riders?.push(me); d = me.d; w = me.w;
        const k = me.w > 1.03 ? doorBeside(d) : -1; // in the doorway: aside first, then through
        if (k >= 0 && open & (1 << k)) {
          doorway(k, rect); const to = clamp(d, rect[0], rect[1]); if (Math.abs(to - d) > 0.02) { d += clamp(to - d, -0.05, 0.05); w = Math.max(w, ww > CAR.half ? CAR.half + 0.1 : w); } else d = to; me.d = d; me.w = Math.min(w, 2.4);
        } else {
          me.d = d; me.w = w; keepIn(car, me, open);
          const lost = Math.abs(d - me.d), side = Math.abs(me.w) - (CAR.aisle - CAR.body); if (lost > 1e-4 && side > 0 && me.w < 1.04) me.w -= Math.sign(me.w) * Math.min(side + 0.01, lost); // against a bench: aside, into the aisle
        }
      } else { me.d = d; me.w = w; }
      toWorld(F, me.d, me.w, 0, o); back.x = o.x; back.z = o.z; back.hit = Math.abs(me.d - wd) + Math.abs(me.w - ww) > 1e-4; A[CX] = o.x; A[CZ] = o.z;
      return back;
    },
    /** The camera stays in the car; out through the open door it may look in after him. */
    reach(p, dir, wanted) {
      const ex = p.x - A[CX], ez = p.z - A[CZ], T0 = o; toWorld(F, me.d, me.w, 0, T0);
      const d = me.d - (ex * T0.tx + ez * T0.tz), w = me.w - ex * T0.tz + ez * T0.tx, y = p.y - T0.y, vd = -(dir.x * T0.tx + dir.z * T0.tz), vw = -dir.x * T0.tz + dir.z * T0.tx, vy = dir.y;
      let t = Math.min(wanted, w > CAR.half ? 5 : RIDE.boom) + 0.14;
      if (vy > 1e-4) t = Math.min(t, (CAR.ceiling - 0.06 - y) / vy); else if (vy < -1e-4) t = Math.min(t, (y - (w > CAR.half ? platformH(chainage(F, me.d)) : CAR.floor) - 0.3) / -vy);
      if (w <= CAR.half) {
        const c = CARS[car]; if (vd > 1e-4) t = Math.min(t, (c.to - 0.05 - d) / vd); else if (vd < -1e-4) t = Math.min(t, (d - c.from - 0.05) / -vd);
        for (let k = c.a; k + 1 < c.b; k++) for (let e = 0; e < 2; e++) { // the walls at the bellows: only through the passage
          const b = e ? SECTIONS[k + 1].room[0] : SECTIONS[k].room[1], tb = (b - d) / (Math.abs(vd) > 1e-4 ? vd : 1e-4); if (tb > 0 && tb < t && (Math.abs(w + vw * tb) > CAR.gangway - 0.1 || y + vy * tb > 2.42)) t = tb + 0.08;
        }
        const room = CAR.wall - 0.2, tw = vw > 1e-4 ? (room - w) / vw : vw < -1e-4 ? (room + w) / -vw : Infinity;
        if (tw < t) { const k = vw > 0 ? doorBeside(d + vd * tw) : -1; if (!(k >= 0 && open & (1 << k) && Math.abs(d + vd * tw - SECTIONS[k].door) < SECTIONS[k].width / 2 - 0.15 && y + vy * tw < 2.35)) t = tw; else t = Math.min(t, tw + (CAR.edge + 0.2 - room) / Math.abs(vw)); } // (no further out than the platform's edge: at Packard's Corner a shelter stands close to it)
      }
      return Math.max(0, t - 0.14);
    },
    solidAt() { return false; },
  };
  const doorBeside = (d) => { for (let k = CARS[car].a; k < CARS[car].b; k++) if (Math.abs(d - SECTIONS[k].door) < SECTIONS[k].width / 2 + 0.2) return k; return -1; };

  function board(dir, n, d, w) {
    if (seat >= 0) { riders?.leave(seat); player.settled = false; player.setPose('auto'); }
    on = true; car = d < SECTIONS[3].d0 ? 0 : 1; me.d = d; me.w = w; seat = -1; go = 0; A[LOW] = 0; auto = -1; holding = -1; rides++; placeOf(dir, n, T(), P); frameAt(L, dir, P.s, F); from = P.stop;
    toWorld(F, d, w, floorAt(d, w), at); heading = headingOf(at); ph = at.y; A[CX] = player.position.x; A[CZ] = player.position.z; open = openBits();
    player.setIndoors(way); want(dir, n, car); shades(false);
  }
  function off() {
    on = false; auto = -1; wish.on = false; holding = -1; A[HELD] = 0; if (seat >= 0) unsit(); go = 0; A[LOW] = 0; player.setIndoors(null); from = -1; shades(true);
  }
  const bare = [];
  function shades(back_) {
    if (back_) { for (const o of bare) o.castShadow = true; bare.length = 0; return; }
    if (bare.length || still) return; ctx.scene?.traverse?.((o) => { if (o.isMesh && o.castShadow && NO_SHADOW.has(o.name)) { bare.push(o); o.castShadow = false; } });
  }
  function openBits() { let b = 0; if (P.stop >= 0) { const may = leaves(P) || true ? doorsAt(P) : 0; for (let k = CARS[car].a; k < CARS[car].b; k++) if (may & (1 << k) && Math.max(openOf(P, k), holding === k ? A[HELD] : 0) > 0.7) b |= 1 << k; } return b; }

  // ---- seats ------------------------------------------------------------------------------------------------------------------------
  const AHEAD = PLACES.map((p) => (p.stand ? -1 : PLACES.findIndex((q) => !q.stand && q.turn === p.turn && Math.abs(q.w - p.w) < 0.01 && (p.d - q.d) * p.turn > 0.5 && (p.d - q.d) * p.turn < 1))); // the seat before each
  function freeSeat() {
    let best = -1, bd = Infinity; if (me.w > 1.05) return -1; const crowd = riders && riders.car === car;
    for (let q = 0; q < PLACES.length; q++) {
      const p = PLACES[q]; if (p.stand || SECTIONS[p.k].car !== car || (crowd && (!riders.isFree(q) || (Math.abs(p.w) > 1 && !riders.isFree(q + 1))))) continue; // (nobody climbs over who sits at the aisle)
      let e = Math.abs(p.foot + p.turn * 0.3 - me.d) * 1.1 + Math.abs(p.w - me.w) * 0.6; if (e > 1.25) continue;
      if (Math.sign(p.w) !== Math.sign(Math.cos(player.cameraYaw - heading) > 0.5 ? me.w || 1 : -Math.sin(player.cameraYaw - heading))) e += 0.12;
      if (crowd && AHEAD[q] >= 0 && !riders.isFree(AHEAD[q])) e += 0.3; // rather one with nobody's head before it
      if (e < bd) { bd = e; best = q; }
    }
    return best;
  }
  // He walks there on his own feet: along the aisle, in between the rows with his back to the seat, and only then he sits down; his place stays
  // before the seat, the body goes back on to it (poseDown, poseSeated in src/character.js). Up again it is the same, backwards.
  const sees = { x: 0, y: 0, z: 0 }, out = { d: 0, w: 0 }, ease = (t) => t * t * (3 - 2 * t);
  function sit(q) { seat = last_ = q; riders?.take(q); go = ALONG; A[LEG] = 0; A[FACE] = wrap(player.yaw - heading); A[AIM] = 1; }
  function unsit() {
    riders?.leave(seat); seat = -1; A[LEG] = 0; if (go === SITS) A[FACE] = PLACES[last_].turn > 0 ? 0 : Math.PI;
    go = go === SITS ? RISE : go === ALONG ? 0 : OUTWARD; player.settled = false; if (player.character?.poseName !== 'auto') player.setPose('auto');
  }
  function lower(p) { player.character?.sitOn?.({ high: SEAT.high, feet: p.feet, out: 0, back: true }); player.setPose('cross'); player.settled = true; }
  /** The way to the seat and from it, step by step; where he wants to go: wish. */
  function guide(dt) {
    const p = PLACES[last_], R = RIDE.seat, side = Math.sign(p.w), ahead = p.turn > 0 ? 0 : Math.PI; let d = me.d, w = me.w, there = true; wish.on = true; wish.x = wish.z = 0; A[LEG] += dt;
    if (go === ALONG) { w = side * 0.12; if (Math.abs(me.w - w) < 0.2) d = p.foot; there = false; } else if (go === INTO) { d = p.foot; w = p.w; there = false; } else if (go === OUTWARD) { out.d = p.foot; out.w = side * 0.12; keepIn(car, out, open); d = out.d; w = out.w; there = false; } // (before the first row that is a hand's breadth on)
    if (!there) {
      const x = d - me.d, y = w - me.w, l = Math.hypot(x, y), v = Math.min(R.walk, 0.35 + l * 6, l / dt); there = l < 0.02 && (go !== ALONG || d === p.foot); if (A[LEG] > R.most) { me.d = go === ALONG ? p.foot : d; me.w = w; there = true; }
      if (!there && l > 1e-4) { const a = (x / l) * v, b = (y / l) * v; wish.x = -a * at.tx - b * at.tz; wish.z = -a * at.tz + b * at.tx; }
    }
    if (go > ALONG && go < SITS) { // round, and through his own eyes the view with him
      const k = 1 - Math.exp(-R.turn * dt), e = wrap(ahead - (player.seesOut ? wrap(player.cameraYaw - heading) : A[FACE])); if (player.seesOut) player.turn(e * k, 0, true); else A[FACE] += e * k;
      if (go === TURN) there = Math.abs(e) < 0.06 || A[LEG] > R.most;
    }
    if (go === SITS) {
      const k = Math.min(1, dt * 5); me.d += (p.foot - me.d) * k; me.w += (p.w - me.w) * k; // (the last two centimetres while he goes down)
      if (player.character && player.character.poseName !== 'cross') lower(p); // (somebody else by now: C)
      const e = wrap(heading + ahead - side * p.turn * 0.25 - player.cameraYaw); if (!player.seesOut && A[AIM] && player.lookIdle > A[LEG]) { if (Math.abs(e) < 0.05 || (A[LEG] < 0.1 && Math.abs(e) < R.view)) A[AIM] = 0; else player.turn(Math.sign(e) * Math.min(Math.abs(e) * 2.4, 1.9) * Math.min(1, A[LEG] * 2) * dt, 0, true); } else A[AIM] = 0;
    } else if (go === RISE) { if (A[LEG] > R.rise) { go = OUTWARD; A[LEG] = 0; } } else if (there) { A[LEG] = 0; if (go === OUTWARD) { go = 0; wish.on = false; } else if (++go === SITS) lower(p); }
  }
  // ---- before the player moves --------------------------------------------------------------------------------------------------------
  function carry(dt) {
    cover(dt);
    if (noteT > 0 && (noteT -= dt) <= 0) note = '';
    if (!on) { off_the_rails(); return; }
    const p = player.position;
    if (Math.abs(p.x - A[CX]) + Math.abs(p.z - A[CZ]) > 2.5 || player.flying || player.car) { off(); return; } // (put somewhere else)
    placeOf(P.dir, P.n, T(), P); if (!P.on) { off(); return; }
    if (P.stop >= 0) from = P.stop;
    frameAt(L, P.dir, P.s, F);
    toWorld(F, me.d, me.w, floorAt(me.d, me.w), at); const h = headingOf(at);
    player.carry(at.x, at.z, wrap(h - heading), at.y - ph); heading = h; ph = at.y; A[CX] = at.x; A[CZ] = at.z;
    if (go === SITS) player.yaw = wrap(heading + (PLACES[seat].turn > 0 ? 0 : Math.PI));
    A[LOW] = Math.max(0, Math.min(1, A[LOW] + (go === SITS ? dt : -dt * 1.6) / RIDE.seat.down));
    // what the camera looks at stays over the aisle, so that the way behind it is free, and comes down with him
    if (go || A[LOW] > 0) {
      const q = PLACES[last_], e = ease(A[LOW]), a = RIDE.seat.aside; A[SIDE] += clamp(clamp(me.w, -a, a) - A[SIDE], -dt * 1.6, dt * 1.6);
      toWorld(F, me.d + q.turn * (q.feet + 0.2) * e, A[SIDE], floorAt(me.d, me.w), sees); sees.y += 1.45 + (RIDE.seat.high - 1.45) * e;
    } else A[SIDE] = me.w;
    // the doors, and who stands in one
    const k = me.w > 0.98 && !go ? doorBeside(me.d) : -1;
    if (P.stop >= 0 && k >= 0 && P.u >= DOORS.close - 0.05 && P.u < DOORS.latest && openOf(P, k) > 0) holding = k;
    if (holding >= 0) A[HELD] = P.stop >= 0 && P.u < DOORS.latest && k === holding ? 1 : Math.max(0, A[HELD] - dt / 0.9);
    if (holding >= 0 && A[HELD] <= 0) holding = -1;
    open = openBits(); wish.on = false; if (go) guide(dt);
    if (auto === -1 && !go && k >= 0 && P.stop >= 0 && P.u >= DOORS.latest - 0.05 && me.w < 1.75) auto = me.w < 1.36 ? 10 + k : 20 + k; // in or out, whatever is nearer
    if (auto >= 0) {
      const q = auto % 10, D = SECTIONS[q].door, outward = auto >= 20; let ad = clamp(D - me.d, -1, 1), aw = outward ? 2 - me.w : 0.7 - me.w; if (!outward && me.w > 1.5 && Math.abs(ad) > 0.3) aw = Math.max(1.75 - me.w, -0.2);
      const l = Math.hypot(ad, aw), v = 1.9; if (l < 0.12 || (Math.abs(aw) < 0.08)) auto = -1; else { ad *= v / l; aw *= v / l; wish.on = true; wish.x = -ad * at.tx - aw * at.tz; wish.z = -ad * at.tz + aw * at.tx; }
    }
  }
  /** A train comes in while he stands between its rails and the platform: up onto it. */
  function off_the_rails() {
    if (player.flying || player.car || player.indoors || !player.groundAt) return; const p = player.position, list = transit.state.trains;
    for (let j = 0; j < list.length; j++) {
      const t = list[j]; placeOf(t.dir, t.n, T(), P2); const s = rail(P2.s); if (Math.abs(p.x - s[0]) + Math.abs(p.z - s[2]) > 60) continue;
      frameAt(L, t.dir, P2.s, F2); toCar(F2, p.x, p.z, c2); if (c2.d < -2.5 || c2.d > CAR.length + 0.3 || Math.abs(c2.w) > CAR.edge + 0.25) continue;
      const sp = chainage(F2, c2.d), st = stops.find((q) => sp > q.s0 && sp < q.s1); if (!st) continue; // (elsewhere the train pushes him aside: there is room)
      if (c2.w < -0.3 && c2.d > 0) continue; toWorld(F2, c2.d, 1.95, 0, o); const y = L.platformY(st, sp); if (p.y > y - 0.12) continue;
      player.carry(o.x, o.z, 0, y - p.y); player.velocity.set(0, 0); return;
    }
  }

  // ---- after the trains have been placed ------------------------------------------------------------------------------------------------
  let show = { dir: 0, n: 0, car: -1, slot: -1 };
  function want(dir, n, c) { if (show.car === c && show.dir === dir && show.n === n) return; show.dir = dir; show.n = n; show.car = c; placeOf(dir, n, T(), P3); riders?.seed(P3, c, busyness(ctx.clock.hours), night(ctx.clock.hours)); }
  function unwant() { show.car = -1; show.slot = -1; riders?.clear(); }
  const fills = new Float32Array(16);
  if (transit.hooks) {
    transit.hooks.fill = (tr, k, j) => {
      if (k === 0) { placeOf(tr.dir, tr.n, T(), P3); fills[j] = fullness(P3, busyness(ctx.clock.hours), night(ctx.clock.hours)); }
      return show.car >= 0 && tr.dir === show.dir && tr.n === show.n && SECTIONS[k].car === show.car ? 2 : fills[j];
    };
    const plain = transit.hooks.open; transit.hooks.open = (tr, k) => { const v = plain(tr, k); return on && holding === k && tr.dir === P.dir && tr.n === P.n ? Math.max(v, A[HELD]) : v; };
  }

  function update(dt) {
    const p = player.position, list = transit.state.trains, cam = ctx.camera?.position ?? p, ob = ctx.obstacles; near = null; nearK = -1; A[FAR] = Infinity;
    inside?.begin(); let slot = -1, close = Infinity, cs = -1, cj = null;
    for (let j = 0; j < list.length; j++) {
      const t = list[j], s = rail(t.s), dx = s[0] - cam.x, dz = s[2] - cam.z;
      if (show.car >= 0 && t.dir === show.dir && t.n === show.n) slot = j;
      if (dx * dx + dz * dz > 90 * 90) continue;
      if (inside && dx * dx + dz * dz < RIDE.leaves ** 2) for (let k = 0; k < SECTIONS.length; k++) { const v = transit.hooks.open(t, k); if (v > 0 && v < 1) inside.leaves(j, k, v); }
      if (on) continue;
      frameAt(L, t.dir, t.s, F2); toCar(F2, still ? cam.x : p.x, still ? cam.z : p.z, c2);
      if (c2.d < -12 || c2.d > CAR.length + 12) continue;
      const c = c2.d < 23 ? 0 : 1, e = Math.abs(c2.w) + Math.max(0, CARS[c].from - c2.d, c2.d - CARS[c].to); if (e < close && t.v < 6) { close = e; cs = c; cj = t; }
      if (t.stop && !still) doorsNear(t, p);
    }
    if (!on) {
      if (cj && close < RIDE.beside) { if (!(show.car >= 0 && show.dir === cj.dir && show.n === cj.n && Math.abs(close - distTo(show.car, list)) < 1.5)) want(cj.dir, cj.n, cs); }
      else if (show.car >= 0 && distTo(show.car, list) > RIDE.gone) unwant();
      slot = -1; if (show.car >= 0) for (let j = 0; j < list.length; j++) if (list[j].dir === show.dir && list[j].n === show.n) slot = j;
      if (slot < 0 && show.car >= 0) unwant();
    }
    // on, off
    if (on) {
      if (me.w > CAR.sill && (auto < 0 || auto >= 20) && P.stop >= 0) { const v = player.velocity, away = -v.x * at.tz + v.y * at.tx; if (away > -0.2 || me.w > 2.1) { if (P.stop !== boardedAt) ctx.passport?.add?.('gift', 'sticker/first-ride'); off(); } }
      else ends();
    } else if (nearK >= 0 && !player.indoors && player.rideState === 0 && !player.flying) {
      const v = player.velocity; toWorld(F2f(near), SECTIONS[nearK].door, 1.4, 0, o); toCar(F2, p.x, p.z, c2); const into = v.x * o.tz - v.y * o.tx;
      if (!leaves(P2) && into > 0.4 && c2.w < 1.95 && Math.abs(c2.d - SECTIONS[nearK].door) < SECTIONS[nearK].width / 2 + 0.1 && P2.u < DOORS.close - 0.1) { boardedAt = P2.stop; board(near.dir, near.n, c2.d, c2.w); slot = list.indexOf(near); }
    }
    show.slot = slot; shownT = slot >= 0 ? list[slot] : null; inside?.show(slot, show.car, doorOf); inside?.lens(on && !player.seesOut && !still); inside?.end();
    if (riders && slot >= 0) {
      if (on) riders.step(dt, F, P, me.d, me.w, busyness(ctx.clock.hours)); else { const t = list[slot]; placeOf(t.dir, t.n, T(), P2); frameAt(L, t.dir, P2.s, F2); toCar(F2, p.x, p.z, c2); riders.step(frozen ? 0 : dt, F2, P2, c2.w > 1.6 ? NaN : c2.d, c2.w, busyness(ctx.clock.hours)); }
    }
    void ob;
  }
  let boardedAt = -1, shownT = null; const doorOf = (k) => (shownT ? transit.hooks.open(shownT, k) : 0);
  const F2f = (t) => { placeOf(t.dir, t.n, T(), P2); return frameAt(L, t.dir, P2.s, F2); };
  /** m from the player (or a fixed camera) to car c of the train that is shown. */
  function distTo(c, list) { for (let j = 0; j < list.length; j++) { const t = list[j]; if (t.dir !== show.dir || t.n !== show.n) continue; const q = still ? ctx.camera.position : player.position; frameAt(L, t.dir, t.s, F2); toCar(F2, q.x, q.z, c2); return Math.abs(c2.w) + Math.max(0, CARS[c].from - c2.d, c2.d - CARS[c].to); } return Infinity; }
  /** The open door nearest to him on the platform (F2 is the train's frame, c2 where he is). */
  function doorsNear(t, p) {
    placeOf(t.dir, t.n, T(), P2); if (P2.stop < 0 || c2.w < 1.4 || c2.w > 4.5 || Math.abs(p.y - (L.platformY(stops[P2.stop], chainage(F2, c2.d)))) > 0.35) return;
    for (let k = 0; k < SECTIONS.length; k++) { if (!(doorsAt(P2) & (1 << k)) || openOf(P2, k) < 0.8) continue; const e = Math.hypot(SECTIONS[k].door - c2.d, c2.w - 1.6); if (e < A[FAR] && e < RIDE.reach + 0.6) { A[FAR] = e; near = t; nearK = k; } }
  }

  // ---- the ends of the ride, and the dark ---------------------------------------------------------------------------------------------------
  function ends() {
    if (after) return;
    if (leaves(P) && (P.stop < 0 || P.u > DOORS.close - 1.4)) { if (!frozen) darken(setDown); }
    else if (P.dir < 0 && P.next < 0 && P.stop < 0 && chainage(F, me.d) < RIDE.dark[1]) { A[COVER] = 1; darken(kenmore); }
  }
  function darken(fn) { after = fn; A[DARK_T] = 0; }
  function setDown() {
    if (!on) return; // (somebody has put him elsewhere in the half second it took to get dark)
    const st = last, bits = usable.get(P.dir * (st + 1)); let k = 0; while (!(bits & (1 << k)) && k < 4) k++;
    frameAt(L, P.dir, stops[st].s, F2); toWorld(F2, SECTIONS[k].door, OUT, 0, o); const x = o.x, z = o.z, h = headingOf(o); off(); if (boardedAt !== last) ctx.passport?.add?.('gift', 'sticker/first-ride'); player.teleport(x, z, h - Math.PI / 2); ctx.passport?.add?.('secret', 'last'); say(LAST_STOP, 4);
  }
  function kenmore() { if (!on) return; off(); const S = RIDE.stairs; player.teleport(S.x, S.z, S.yaw); if (boardedAt >= 0) ctx.passport?.add?.('gift', 'sticker/first-ride'); say(GONE_DOWN, 4); }
  function down() {
    const d = SECTIONS[2].door, w = -0.1, w0 = whenAt(1, RIDE.start - (CAR.length / 2 - d), T()), skip = w0.t - T();
    ctx.clock.seconds = w0.t; if (ctx.clock.rate) ctx.clock.addHours?.(ctx.clock.rate * skip);
    boardedAt = -1; placeOf(1, w0.n, w0.t, P); frameAt(L, 1, P.s, F); toWorld(F, d, w, CAR.floor, o); player.place(o.x, o.y, o.z, headingOf(o)); A[CX] = o.x; A[CZ] = o.z; board(1, w0.n, d, w);
  }
  const byStairs = () => !on && !after && !frozen && !player.indoors && player.rideState === 0 && !player.flying && Math.hypot(player.position.x - RIDE.stairs.x, player.position.z - RIDE.stairs.z) < RIDE.stairs.r;
  const doc = typeof document === 'undefined' ? null : document; let sheet = null, shown = -1;
  if (doc?.body?.appendChild && !still) { sheet = doc.createElement('div'); sheet.id = 'tram-dark'; sheet.style.cssText = 'position:fixed;inset:0;background:#060707;pointer-events:none;opacity:0;visibility:hidden'; doc.body.insertBefore(sheet, doc.getElementById('hint') ?? null); }
  function cover(dt) {
    let to = 0; if (on && !still) { const s = chainage(F, me.d); if (s < RIDE.dark[0]) to = 1 - smooth(RIDE.dark[1], RIDE.dark[0], s); }
    if (after) { A[COVER] = Math.min(1, A[COVER] + dt / 0.55); if (A[COVER] >= 1) { A[DARK_T] += dt; if (after !== done) { const f = after; after = done; f(); A[DARK_T] = 0; } else if (A[DARK_T] > RIDE.hold && !ctx.life?.empty) after = null; } }
    else if (to > A[COVER]) A[COVER] = Math.min(to, A[COVER] + dt * 3); else A[COVER] = Math.max(to, A[COVER] - dt / 0.8);
    const v = Math.round(A[COVER] * 200) / 200; if (sheet && v !== shown) { shown = v; sheet.style.opacity = v; sheet.style.visibility = v > 0 ? 'visible' : 'hidden'; }
  }
  const done = () => {};

  // ---- the line on the screen, and E ----------------------------------------------------------------------------------------------------------
  function say(text, s = 2.6) { note = text; noteT = s; }
  const offer = {
    get distance() { return on ? -1 : A[FAR] < Infinity ? A[FAR] : 0.5; },
    get hint() {
      if (still) return ''; if (note) return note;
      if (!on) return nearK >= 0 && player.rideState === 0 && !player.indoors ? (P2f().stop < 0 ? '' : leaves(P2) ? NO_FARTHER : P2.u < DOORS.close - 1 ? HINT_ON : '') : byStairs() ? DOWN : '';
      if (after) return '';
      if (holding >= 0 && A[HELD] >= 1) return HOLDS;
      if (leaves(P)) return P.stop >= 0 && P.u > DOORS.from && me.w > 0.4 && !(open & (1 << doorBeside(me.d))) && doorBeside(me.d) >= 0 ? OTHER_DOOR : LAST_STOP;
      if (P.stop >= 0 && P.u > DOORS.from && P.u < DOORS.close && P.stop !== boardedAt) return HERE[P.stop];
      if (!go && P.stop < 0 && freeSeat() >= 0 && player.speed < 0.3 && since() > 7) return HINT_SIT;
      if (P.next >= 0) return seat >= 0 && since() > 12 && P.v > 5 ? HINT_UP : NEXT[P.next];
      return P.dir < 0 ? TUNNEL : LAST_STOP;
    },
    act() {
      if (on) {
        if (after || auto >= 0) return true;
        if (go) { if (seat >= 0) unsit(); return true; }
        const q = freeSeat(); if (q >= 0) { sit(q); return true; }
        if (P.stop < 0) say(P.next >= 0 ? OPENS[P.next] : TUNNEL); return true;
      }
      if (still) return false;
      if (nearK >= 0 && !player.indoors && player.rideState === 0) {
        if (P2f().stop < 0) return false; if (leaves(P2)) { say(NO_FARTHER); return true; } if (P2.u > DOORS.close - 1) return false;
        toCar(F2, player.position.x, player.position.z, c2); const k = nearK; boardedAt = P2.stop; board(near.dir, near.n, c2.d, c2.w); auto = 10 + k; return true;
      }
      if (byStairs()) { darken(down); return true; }
      return false;
    },
  };
  const P2f = () => { F2f(near); return P2; };
  /** Seconds since the last stop, roughly: from the speed and the way. */
  const since = () => { const i = P.dir > 0 ? P.next - 1 : P.next + 1; return P.next < 0 || i < 0 || i > last ? 99 : Math.abs(P.s - stops[i].s) / 5; };
  player.setInteract?.(offer);

  // ---- who goes along (src/errands/) ----------------------------------------------------------------------------------------------------------------
  const mate = { state: 0, d: 0, w: 0, h: 0, k: 0, spot: -1 }; // state 0: not with us, 1: getting on, 2: in the car, 3: getting out
  function toward(d, w, v, dt) { const x = d - mate.d, y = w - mate.w, l = Math.sqrt(x * x + y * y), s = Math.min(l, v * dt); if (l > 1e-3) { mate.d += (x / l) * s; mate.w += (y / l) * s; mate.h = Math.atan2(-y, -x) + Math.PI; mate.h = Math.abs(x) > Math.abs(y) ? (x < 0 ? 0 : Math.PI) : y > 0 ? -Math.PI / 2 : Math.PI / 2; } return l - s < 0.05; }
  /** F: the one who goes along (createFollower()). true: he is looked after here. Says so: word(). */
  function escort(F0, dt) {
    if (on && !mate.state && !tried) {
      tried = true; toCar(F, F0.x, F0.z, c2); const k = doorBeside(me.d) >= 0 ? doorBeside(me.d) : CARS[car].a; F0.dist = Math.hypot(F0.x - player.position.x, F0.z - player.position.z);
      if (P.stop >= 0 ? F0.dist < 7 && P.u < DOORS.close - 2.5 : F0.dist < 7) { mate.state = P.stop >= 0 ? 1 : 2; mate.d = c2.d; mate.w = c2.w; mate.k = k; mate.spot = PLACES.findIndex((p, i) => p.stand && p.k === k && (!riders || riders.car !== car || riders.isFree(i))); if (mate.spot >= 0) riders?.take(mate.spot); word = 'on'; } else word = 'stays';
    }
    if (!on) tried = false;
    if (!mate.state) { if (on) F0.dist = Math.hypot(F0.x - player.position.x, F0.z - player.position.z); return false; }
    const S = SECTIONS[mate.k], q = mate.spot >= 0 ? PLACES[mate.spot] : null, d1 = q ? q.d : S.door + 0.4, w1 = q ? q.w : -0.6, d0 = mate.d, w0 = mate.w, late = P.stop >= 0 && P.u > DOORS.close - 3 ? 2 : 1;
    if (!on && mate.state !== 3) { mate.state = 3; mate.k = nearestDoor(); }
    if (mate.state === 1) { if (P.stop < 0) { mate.d = d1; mate.w = w1; } if (mate.w > 1.2 ? (Math.abs(mate.d - S.door) > 0.12 ? (toward(S.door, Math.max(1.85, Math.min(mate.w, 2.6)), 2.6 * late, dt), false) : (toward(S.door, 1.1, 1.5 * late, dt), false)) : toward(d1, w1, 1.3, dt)) mate.state = 2; }
    else if (mate.state === 2) { mate.d = d1; mate.w = w1; mate.h = q && q.turn < 0 ? Math.PI : 0; }
    else { const D = SECTIONS[mate.k].door; if (mate.w < 1.2 && Math.abs(mate.d - D) > 0.15) { if (Math.abs(mate.w) > 0.2 && Math.abs(mate.d - D) > 1.4) toward(mate.d, 0, 2, dt); else toward(D, mate.w, 2.4, dt); } else toward(D, 1.95, 1.8, dt); }
    placeOf(P.dir, P.n, T(), P); frameAt(L, P.dir, P.s, F);
    if (mate.state === 3 && (mate.w > 1.9 || P.stop < 0 || P.u > DOORS.close)) { const near_ = P.stop >= 0; if (near_) toWorld(F, SECTIONS[mate.k].door, 1.95, floorAt(SECTIONS[mate.k].door, 1.95), o); release(); if (near_ && Math.hypot(o.x - player.position.x, o.z - player.position.z) < 12) F0.start(o.x, o.y, o.z, headingOf(o) - Math.PI / 2); else F0.join(player.position, player.yaw); return false; }
    toWorld(F, mate.d, mate.w, floorAt(mate.d, mate.w), o); F0.x = o.x; F0.y = o.y; F0.z = o.z; F0.h = headingOf(o) + mate.h; F0.vx = F0.vz = 0; F0.v = dt > 0 ? Math.hypot(mate.d - d0, mate.w - w0) / dt : 0; F0.dist = Math.hypot(o.x - player.position.x, o.z - player.position.z); F0.waiting = F0.behind = false;
    return true;
  }
  let tried = false;
  function release() { if (mate.spot >= 0) riders?.leave(mate.spot); mate.state = 0; mate.spot = -1; }
  function nearestDoor() { let b = CARS[car].a; for (let k = b; k < CARS[car].b; k++) if (Math.abs(SECTIONS[k].door - mate.d) < Math.abs(SECTIONS[b].door - mate.d)) b = k; return b; }

  return {
    carry, update, escort, stats: () => (on ? `on the trolley ${P.dir > 0 ? 'west' : 'east'}, ${(P.v * 3.6).toFixed(0)} km/h, car ${car + 1} at ${me.d.toFixed(1)}, ${me.w.toFixed(1)}, ${riders?.count ?? 0} riders` : `rode ${rides} times`),
    /** Has somebody just got on with him ('on') or stayed behind ('stays')? Once. */
    word() { const v = word; word = null; return v; },
    get on() { return on; }, get at() { return { d: me.d, w: me.w, car, dir: P.dir, n: P.n, stop: P.stop, next: P.next, u: P.u, v: P.v }; }, get seated() { return seat >= 0; }, /** Does he sit by now, and not only go there? */ get sits() { return go === SITS; }, /** On the way to a seat, on it or on the way from it. */ get byself() { return go > 0; }, get dark() { return A[COVER]; }, get frame() { return F; }, get place() { return P; }, get mate() { return mate.state; }, get holding() { return holding; }, get openDoors() { return open; }, get going() { return !!after; }, riders, inside, usable, offer, show, RADIUS, KIND, doorS,
    /** For tests and the console: into the train of direction dir that stands or drives where he is, or trip n. */
    enter(dir, n, d = 17.4, w = 0) { boardedAt = -1; placeOf(dir, n, T(), P); if (!P.on) return false; frameAt(L, dir, P.s, F); toWorld(F, d, w, CAR.floor, o); player.place(o.x, o.y, o.z, headingOf(o)); board(dir, n, d, w); return true; },
  };
}
