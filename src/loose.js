// What the player's car has run into moves (docs/driving.md, "Hits"): the parked cars he shoves aside and the vehicles of the traffic he has hit
// are bodies of src/impact.js for as long as they slide; he himself is body ME. src/driving.js asks for all of it, and nothing here costs
// anything while nobody has hit anything.
//
//   const L = createLoose(ctx, { D, mine, col, ground, places, homes })      D: `driven` of src/traffic.js
//   L.begin(dt); for each small step { ...his own...; L.sub(t) } L.end(dt)   once a picture
//   L.deep(i, x, z, h, C)      how deep body i would stand there in the other loose ones, m; C: where, and in which (C.j)
//   L.take(o) -> body          of what obstacle o of the last picture is made; -1: nothing moves that (a bus that drives, a train, a wall)
//   L.skip(o)                  that one is a loose body by now: its place in ctx.obstacles is a picture old
//
// A body only ever goes where it stands no deeper in a wall, a car or a tree than before, nor nearer to the rails or beyond the border of his world;
// what is in the way takes its share of the blow and is awake from then on. So nobody is ever pushed into a house, and a row of parked cars
// passes it on.
//   A parked car      slides on locked wheels, stands, and is a parked car again, where it is. Driven home far away and out of sight (tidy() in
//                     src/driving.js).
//   One of the traffic  stands with its hazard lights on for a few seconds and drives on from there, back into its lane (struck() in
//                     src/traffic-sim.js). Turned round too far for that, it first backs and turns (turnRound); walled in, it waits. It is out of the
//                     way after a minute at most, whether he stays and looks or not (LOOSE.hide, LOOSE.glide).
import { DRIVEN, KIND, STOREY } from './obstacles.js';
import { footing } from './land.js';
import { cue } from './sound-cue.js';
import { carPace } from './car-pace.js';
import { BODIES } from './vehicles.js';
import { REASON, STRUCK, laneFit } from './traffic-sim.js';
import { AIR } from './flying-car.js';
import { IMPACT, WEIGHT, contact, createBodies, meet, meetRound, stepsFor } from './impact.js';

export const LOOSE = {
  most: 40,                 // bodies at once; who is hit beyond that stands like a wall
  over: 0.002,              // m of overlap that do not count
  tell: 0.1,                // s between two messages to the simulation while it slides
  settle: 0.5,              // s a parked car stands until it is an ordinary one again
  hazard: 3,                // s a vehicle of the traffic stands with its hazard lights on
  rails: 0.9,               // times half its width: no nearer to the rails
  ledge: 0.26, kerb: 0.06,  // m: what no wheel goes up or down; what costs it speed
  slow: 1.2, along: 1.9, across: 3.6, // m/s: whoever leans on a parked car slower than that shoves it aside, as held as this, m/s^2 (else IMPACT.locked: he would stand before it with the engine roaring)
  turn: 1.7, lock: 0.6, // turning back into the lane: m/s, rad
  hide: 15, near: 12,       // s since he hit it, and m from him: if it still stands there then and he looks elsewhere, it is taken away
  glide: 18, give: 0.15,    // s since he hit it: if it still stands there then, it goes straight back into its lane, past posts and bumpers if it must: so many m deeper with each s. Only he and people stop it
  walk: 1.5, swing: 0.5,    // ... that fast: m/s, rad/s
};
const ME = 0, CAR = 1, RIDE = 2, SLIDES = 0, ASKS = 1, TURNS = 2, WAITS = 3;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
/** kg of a body of src/vehicle-bodies.js. */
export const weightOf = (body) => WEIGHT[carPace(BODIES[body].name).name];

export function createLoose(ctx, { D, mine, col, ground, places = null, homes, over = () => false }) { // over(k): does he fly over obstacle k, or under it?
  const B = createBodies(LOOSE.most + 1), { park } = D, O = () => ctx.obstacles, N = B.most, f = () => new Float64Array(N);
  const what = new Uint8Array(N), ref = new Int32Array(N), who = new Int32Array(N), y = f(), slope = f(), phase = new Uint8Array(N), t = f(), told = f(), since = f(), dir = new Int8Array(N), went = f(), turns = new Uint8Array(N), moved = new Uint8Array(N), fast = f(), age = f(), high = f(); // (high: m to its roof)
  const liveP = new Uint8Array(park.x.length), liveT = new Uint8Array(1024); // place in the list, and one, of parked car k and of the vehicle in slot i
  const knocked = new Uint8Array(park.x.length); // ... was pushed at some time and is not home yet
  B.on[ME] = 1; B.n = 1; const near = new Int32Array(1024), seen = new Uint8Array(4096); let n = 0, nn = 0, active = false; // n: loose ones
  const C = contact(), Q = contact(), E = contact(), fit = {}, ids = [0, 0]; for (const c of [C, Q, E]) Object.assign(c, { j: -1, o: -1, ux: 0, uz: 0 });
  const copy = (a, b) => { a.nx = b.nx; a.nz = b.nz; a.n = b.n; a.px = b.px; a.pz = b.pz; a.qx = b.qx; a.qz = b.qz; };

  // ---- who is one ------------------------------------------------------------------------------------------------------------
  const skip = (o) => { const id = O().id[o]; return id > 0 ? liveP[id - 1] > 0 : id < 0 && liveT[-id - 1] > 0; };
  function take(o) {
    const ob = O(), id = ob.id[o]; if (!id) return -1;
    if (id > 0) {
      const k = id - 1; if (liveP[k]) return liveP[k] - 1; if (D.fixed(k) || Math.abs(park.x[k] - ob.x[o]) + Math.abs(park.z[k] - ob.z[o]) > 0.5) return -1;
      const i = B.put(park.x[k], park.z[k], park.h[k], park.hl[k], park.hw[k], weightOf(park.body[k])); if (i < 0) return -1;
      if (!homes.has(k)) homes.set(k, { x: park.x[k], z: park.z[k], h: park.h[k], y: park.y[k], slope: park.py[k], steer: park.steer[k] });
      liveP[k] = i + 1; what[i] = CAR; ref[i] = k; y[i] = park.y[k]; slope[i] = park.py[k]; high[i] = BODIES[park.body[k]].hei; fresh(i); return i;
    }
    const s = -id - 1, S = D.sim; if (liveT[s]) return liveT[s] - 1; if (ob.kind[o] !== KIND.car) return -1;
    const i = B.put(S.x[s], S.z[s], S.heading[s], S.len[s] / 2, S.wid[s] / 2, weightOf(D.bodyOf(s)), IMPACT.braked); if (i < 0) return -1;
    const v = S.speed[s], h = S.heading[s]; B.vx[i] = -Math.sin(h) * v; B.vz[i] = -Math.cos(h) * v; B.w[i] = 0; // (how it turned just now does not matter to it any more)
    liveT[s] = i + 1; what[i] = RIDE; ref[i] = s; who[i] = S.serial[s]; y[i] = ob.y[o]; high[i] = BODIES[D.bodyOf(s)].hei; fresh(i); D.struck(s, who[i], B.x[i], B.z[i], h, STRUCK.stands); return i;
  }
  function fresh(i) { n++; phase[i] = SLIDES; t[i] = told[i] = since[i] = went[i] = age[i] = 0; dir[i] = 1; turns[i] = 0; moved[i] = 1; fast[i] = 0; round(i); }
  /** What stands or drives round it goes into `near`. */
  function round(i) {
    const o = O(), r0 = reachOf(i) + 2.5 + (Math.abs(B.vx[i]) + Math.abs(B.vz[i])) * 0.1; for (let k = 0; k < o.count; k++) {
      if (seen[k] || o.kind[k] < KIND.car || o.open[k] === DRIVEN) continue; const dx = o.x[k] - B.x[i], dz = o.z[k] - B.z[i], r = r0 + o.r[k]; if (dx * dx + dz * dz > r * r || nn >= near.length) continue; seen[k] = 1; near[nn++] = k;
    }
  }
  function drop(i) { if (what[i] === CAR) liveP[ref[i]] = 0; else if (what[i] === RIDE) liveT[ref[i]] = 0; what[i] = 0; B.free(i); if (B.n < 1) B.n = 1; n--; }

  // ---- what is in the way of one -------------------------------------------------------------------------------------------------
  /** Do loose ones i and j (or he) pass over each other? He flies: as soon as he is over its roof, or under it. */
  function passes(i, j) { if (i !== ME && j !== ME) return Math.abs(y[i] - y[j]) > STOREY; const k = i === ME ? j : i; return mine.wings ? mine.y > y[k] + high[k] - AIR.onto || mine.y + AIR.high < y[k] : Math.abs(mine.y - y[k]) > STOREY; }
  /** In the other loose ones, and in him. */
  function deep(i, x, z, h, out, worst = 0) {
    for (let j = 0; j < B.n; j++) {
      if (j === i || !B.on[j] || (j === ME && !active) || passes(i, j)) continue;
      const d = meet(x, z, h, B.hl[i], B.hw[i], B.x[j], B.z[j], B.h[j], B.hl[j], B.hw[j], E); if (d > worst) { worst = d; copy(out, E); out.j = j; out.o = -1; out.ux = out.uz = 0; }
    }
    return worst;
  }
  /** In anything: walls, trees, the water, the cars round it (`near`), the other loose ones. */
  function all(i, x, z, h, out) {
    const g = footing(x, y[i], z), o = O(); let worst = col.boxDepth(x, z, h, B.hl[i], B.hw[i], g + 0.2, g + 1.5); out.fixed = worst;
    if (worst > 0) { const w = col.boxOut; out.nx = w.nx; out.nz = w.nz; out.n = 1; out.px = w.px; out.pz = w.pz; out.j = out.o = -1; out.ux = out.uz = 0; }
    for (let q = 0; q < nn; q++) {
      const k = near[q]; if (skip(k) || Math.abs(o.y[k] - y[i]) > STOREY) continue; const d = o.box[k] ? meet(x, z, h, B.hl[i], B.hw[i], o.x[k], o.z[k], o.heading[k], o.hl[k], o.hw[k], E) : meetRound(x, z, h, B.hl[i], B.hw[i], o.x[k], o.z[k], o.r[k], E);
      if (d > worst) { worst = d; copy(out, E); out.j = -1; out.o = k; out.ux = o.vx[k]; out.uz = o.vz[k]; }
    }
    return deep(i, x, z, h, out, worst);
  }
  const slack = (x, z, h, l) => { const s = Math.sin(h) * l, c = Math.cos(h) * l; return Math.min(places.railSlack(x, z, true), places.railSlack(x - s, z - c, true), places.railSlack(x + s, z + c, true)); };
  let climb = 0;
  /** The ground there: no ledge, not onto the rails, not out of his world. climb: m that a wheel goes up. */
  function may(i, x, z, h) {
    const x0 = B.x[i], z0 = B.z[i], h0 = B.h[i], l = B.hl[i], w = B.hw[i], s = Math.sin(h), c = Math.cos(h), s0 = Math.sin(h0), c0 = Math.cos(h0); climb = 0;
    if (places?.railSlack) { const a = slack(x, z, h, l); if (a < w * LOOSE.rails && a < slack(x0, z0, h0, l) - 1e-5) return false; }
    if (col.border) { const a = col.border.distance(x, z); if (a < l + w && a < l + 0.1 && a < col.border.distance(x0, z0) - 1e-6) return false; }
    for (let q = 0; q < 4; q++) {
      const u = (q & 1 ? 0.6 : -0.6) * l, e = (q & 2 ? 1 : -1) * (w - 0.15), g = ground(x - s * u + c * e, z - c * u - s * e, y[i]), g0 = ground(x0 - s0 * u + c0 * e, z0 - c0 * u - s0 * e, y[i]), d = g - g0;
      if (Math.abs(d) > LOOSE.ledge && Math.abs(g - y[i]) > Math.abs(g0 - y[i])) return false; if (d > climb) climb = d;
    }
    return true;
  }

  // ---- one small step -----------------------------------------------------------------------------------------------------------------
  /** Body i has run into what `c` says: both take what is theirs. The speed they met at, m/s. */
  function strike(i, c) {
    let j = c.j; if (j < 0 && c.o >= 0) j = take(c.o);
    if (j < 0 && c.o < 0) { const m = ctx.light?.give(B, i, c, col.boxOut.name, i === ME ? mine.y : y[i]) ?? 0; if (m > 0) { woke(i, m); return m; } } // (a bin: src/light-things.js)
    const met = B.hit(i, j, c, c.ux, c.uz), hard = B.last;
    if (met > 0) { if (i === ME || j === ME) api.met = Math.max(api.met, met); woke(i, met); if (j >= 0) woke(j, met); const J = hard * Math.max(B.im[i], j >= 0 ? B.im[j] : 0); if (i !== ME && j !== ME && J > loud) { loud = J; lx = c.px; lz = c.pz; } }
    return met;
  }
  let loud = 0, lx = 0, lz = 0, heard = 9, last = 0;
  function woke(i, met) { if (i === ME) { api.hit = true; return; } moved[i] = 1; B.still[i] = 0; if (what[i] === CAR) { const soft = met < LOOSE.slow; B.along[i] = soft ? LOOSE.along : IMPACT.locked; B.across[i] = soft ? LOOSE.across : IMPACT.aside; } if (phase[i] !== SLIDES && met > 0.3) { phase[i] = SLIDES; if (what[i] === RIDE) D.struck(ref[i], who[i], B.x[i], B.z[i], B.h[i], STRUCK.stands); } t[i] = 0; }
  function go(i, x, z, h) { B.x[i] = x; B.z[i] = z; B.h[i] = h; moved[i] = 1; }
  function creep(i, T) {
    if (!B.vx[i] && !B.vz[i] && !B.w[i]) return; if (!B.hold(i, T)) return;
    const x = B.x[i], z = B.z[i], h = B.h[i], vx = B.vx[i], vz = B.vz[i], w = B.w[i];
    for (let q = 0; q < 2; q++) { // all of the way; where that is shut, half of it after the blow
      const k = q ? T / 2 : T, x1 = x + vx * k, z1 = z + vz * k, h1 = h + w * k, d = all(i, x1, z1, h1, C), fixed = C.fixed;
      let free = d <= LOOSE.over; if (!free) { const d0 = all(i, x, z, h, Q); free = d < d0 - 1e-6 && (fixed <= LOOSE.over || fixed < Q.fixed - 1e-6); }
      if (free) {
        if (may(i, x1, z1, h1)) {
          if (climb > LOOSE.kerb) { const v2 = vx * vx + vz * vz, left = 1 - (9.8 * climb) / Math.max(v2, 1e-6); if (left <= 0.02) { B.vx[i] = B.vz[i] = B.w[i] = 0; return; } const m = Math.sqrt(left); B.vx[i] *= m; B.vz[i] *= m; B.w[i] *= m; } // (half of it goes up with that wheel)
          go(i, x1, z1, h1);
        } else if (!q) { B.vx[i] = B.vz[i] = B.w[i] = 0; } return;
      }
      if (!q && !strike(i, C)) { // they part already, only a corner of it turns in: without the turning, or it stands
        const e = all(i, x1, z1, h, C); if (e <= LOOSE.over && may(i, x1, z1, h)) { go(i, x1, z1, h); B.w[i] *= 0.5; } else { B.vx[i] *= 0.6; B.vz[i] *= 0.6; B.w[i] *= 0.4; } return;
      }
    }
  }
  function sub(T) { if (n) for (let i = 1; i < B.n; i++) if (B.on[i]) creep(i, T); }

  // ---- once a picture --------------------------------------------------------------------------------------------------------------------
  /** His own car as a body: where it is, how fast. kg Infinity: nothing moves it (somebody gets in). null: he is not in it. */
  function me(kg) { active = kg !== null; if (!active) return; B.hl[ME] = mine.hl; B.hw[ME] = mine.hw; B.weigh(ME, kg); B.x[ME] = mine.x; B.z[ME] = mine.z; B.h[ME] = mine.h; }
  const reachOf = (i) => { const l = B.hl[i], w = B.hw[i]; return Math.sqrt(l * l + w * w); };
  /** The traffic that has driven into a loose one, or into him. */
  function begin(dt) {
    api.hit = false; api.met = loud = 0; if (nn) { nn = 0; seen.fill(0); } if (!n && !active) return; const o = O(); for (let i = 1; i < B.n; i++) if (B.on[i]) round(i);
    for (let k = 0; k < o.count; k++) {
      const kind = o.kind[k], v = Math.abs(o.vx[k]) + Math.abs(o.vz[k]); if (kind < KIND.car || kind > KIND.train || v < 0.4 || o.open[k] === DRIVEN || skip(k)) continue;
      for (let i = 0; i < B.n; i++) {
        if (!B.on[i] || (i === ME && !active)) continue; const dx = o.x[k] - B.x[i], dz = o.z[k] - B.z[i], r = reachOf(i) + o.r[k] + v * dt; if (dx * dx + dz * dz > r * r || (i === ME && mine.wings ? over(k) : Math.abs(o.y[k] - (i === ME ? mine.y : y[i])) > STOREY)) continue;
        if (kind !== KIND.train || i !== ME) runsInto(k, i, dt); // (him a tram shoves off its rails: offTrack() in src/driving.js)
        if (skip(k)) break;
      }
    }
  }
  /** Obstacle k drives: is it in body i by now? */
  function runsInto(k, i, dt) {
    const o = O(), x = o.x[k] + o.vx[k] * dt, z = o.z[k] + o.vz[k] * dt, d = meet(B.x[i], B.z[i], B.h[i], B.hl[i], B.hw[i], x, z, o.heading[k], o.hl[k], o.hw[k], Q); if (d < 0.01) return;
    const j = take(k); Q.j = j; Q.o = -1; Q.ux = o.vx[k]; Q.uz = o.vz[k]; strike(i, Q);
    if (j >= 0) { aside(j, -Q.nx, -Q.nz, d); return; } if (i === ME) return; // (out of a bus he goes slowly: shoved())
    if (!aside(i, Q.nx, Q.nz, Math.min(d + 0.01, 7.5 * dt))) { const s = Math.sin(o.heading[k]), c = Math.cos(o.heading[k]), e = ((B.x[i] - x) * c - (B.z[i] - z) * s) < 0 ? -1 : 1, m = Math.min(1, 4 * dt); aside(i, c * e, -s * e, m) || aside(i, -c * e, s * e, m); }
  }
  /** Out of the way along (nx, nz), if it can be. */
  function aside(i, nx, nz, d) { const x = B.x[i] + nx * d, z = B.z[i] + nz * d, g = footing(x, y[i], z); if (col.boxDepth(x, z, B.h[i], B.hl[i], B.hw[i], g + 0.2, g + 1.5) > LOOSE.over || !may(i, x, z, B.h[i])) return false; go(i, x, z, B.h[i]); return true; }

  function end(dt) {
    if (!n) return;
    for (let i = 1; i < B.n; i++) {
      if (!B.on[i]) continue; const still = !B.vx[i] && !B.vz[i] && !B.w[i]; since[i] += dt; fast[i] = Math.sqrt(B.vx[i] ** 2 + B.vz[i] ** 2);
      if (moved[i]) stand(i); if (fast[i] > 1) ctx.falls?.swept?.(B.x[i], y[i], B.z[i], B.h[i], B.hl[i], B.hw[i], B.vx[i], B.vz[i], dt);
      if (what[i] === CAR) {
        const rest = still && (t[i] += dt) >= LOOSE.settle, k = ref[i]; if (!still) t[i] = 0;
        if (moved[i]) { const tell = rest || since[i] - told[i] >= LOOSE.tell || !told[i]; if (tell) told[i] = since[i]; D.slide(k, B.x[i], B.z[i], B.h[i], y[i], slope[i], tell); knocked[k] = 1; if (!tell) continue; moved[i] = 0; }
        if (rest) drop(i);
      } else { if (moved[i] && phase[i] !== ASKS && since[i] - told[i] >= LOOSE.tell) { told[i] = since[i]; moved[i] = 0; D.struck(ref[i], who[i], B.x[i], B.z[i], B.h[i], STRUCK.stands); } recover(i, dt, still); }
    }
    heard += dt; if (loud > 0.5 && (heard > 0.25 || loud > last * 1.4)) { cue('bump', lx, lz, loud, 'other'); heard = 0; last = loud; }
  }
  function stand(i) {
    const l = B.hl[i] * 0.6, s = Math.sin(B.h[i]), c = Math.cos(B.h[i]), a = ground(B.x[i] - s * l, B.z[i] - c * l, y[i]), b = ground(B.x[i] + s * l, B.z[i] + c * l, y[i]); y[i] = (a + b) / 2; slope[i] = (a - b) / (2 * l);
  }

  // ---- one of the traffic, afterwards ------------------------------------------------------------------------------------------------------
  function lanesOf(i) { const S = D.sim, s = ref[i], o = s * S.P; ids[0] = S.lane[s]; ids[1] = S.plen[s] > 1 ? S.path[o + 1] : -1; return ids[1] >= 0 ? 2 : 1; }
  const fits = (i) => laneFit(ctx.roadnet, ids, 0, lanesOf(i), B.x[i], B.z[i], B.h[i], B.hl[i] * 2, fit);
  function recover(i, dt, still) {
    age[i] += dt; if (!still) { t[i] = 0; return; } t[i] += dt; if (phase[i] === SLIDES && t[i] < LOOSE.hazard) return;
    if (phase[i] === ASKS) { if (t[i] > 1.5) { phase[i] = TURNS; t[i] = 0; } return; } // (over() sees it drive off)
    if (fits(i)) { phase[i] = ASKS; t[i] = 0; went[i] = 0; D.struck(ref[i], who[i], B.x[i], B.z[i], B.h[i], STRUCK.goes); return; }
    if (age[i] > LOOSE.hide && unseen(i)) { D.struck(ref[i], who[i], B.x[i], B.z[i], B.h[i], STRUCK.leaves); drop(i); return; }
    if (age[i] > LOOSE.glide) { phase[i] = TURNS; glide(i, dt); return; }
    if (phase[i] === SLIDES) { phase[i] = TURNS; t[i] = 0; dir[i] = 1; went[i] = 0; turns[i] = 0; }
    if (phase[i] === TURNS && turns[i] < 15) turnRound(i, dt); else phase[i] = WAITS;
  }
  const unseen = (i) => { const p = ctx.player.position, far = (B.x[i] - p.x) ** 2 + (B.z[i] - p.z) ** 2; return far > LOOSE.near ** 2 && (far > 300 * 300 || !(ctx.culling?.sphereVisible?.(B.x[i], y[i] + 1, B.z[i], B.hl[i] + 1) ?? true)); };
  /** Straight to its place in the lane, turning as it goes; where he or somebody else stands in the way of that, first along the lane, past him. */
  function glide(i, dt) {
    const T = Math.min(dt, 0.1), l = B.hl[i], a = fit.heading, s = Math.sin(a), c = Math.cos(a), h0 = B.h[i], far = Math.sqrt(fit.off ** 2 + fit.gap ** 2), m = Math.min(1, (LOOSE.walk * T) / Math.max(far, 1e-6)), h = h0 + clamp(wrap(a - h0), -LOOSE.swing * T, LOOSE.swing * T);
    const X = B.x[i] - Math.sin(h0) * l - m * (fit.off * c - fit.gap * s), Z = B.z[i] - Math.cos(h0) * l + m * (fit.off * s + fit.gap * c); // (fit: of its front)
    if (slides(i, X + Math.sin(h) * l, Z + Math.cos(h) * l, h, T)) return; const q = dir[i] * LOOSE.walk * T; if (!slides(i, B.x[i] - s * q, B.z[i] - c * q, h0, T)) dir[i] = -dir[i];
  }
  function slides(i, x, z, h, T) {
    const x0 = B.x[i], z0 = B.z[i], h0 = B.h[i], l = B.hl[i], w = B.hw[i]; if (folkIn(i, x, z, h)) return false;
    if (active) { const d = meet(x, z, h, l, w, mine.x, mine.z, mine.h, mine.hl, mine.hw, E); if (d > 0 && d > meet(x0, z0, h0, l, w, mine.x, mine.z, mine.h, mine.hl, mine.hw, E)) return false; }
    const e = all(i, x, z, h, C); if (e > 0.02 + (age[i] - LOOSE.glide) * LOOSE.give && e > all(i, x0, z0, h0, Q) + 1e-6) return false;
    fast[i] = (-(x - x0) * Math.sin(h) - (z - z0) * Math.cos(h)) / T; go(i, x, z, h); return true;
  }
  /** Forwards and back with the wheels turned, as one turns in a narrow street, until it stands in its lane well enough. */
  function turnRound(i, dt) {
    const want = clamp(fit.off * 0.4, -0.8, 0.8), err = wrap(fit.heading + want - B.h[i]), T = Math.min(dt, 0.1), base = B.hl[i] * 1.2, d = dir[i], steer = clamp(err * 2, -LOOSE.lock, LOOSE.lock) * d;
    went[i] += T; if (went[i] < 0) return; const v = LOOSE.turn * Math.min(1, went[i] / 0.5 + 0.1), ds = d * v * T, h = B.h[i] + (ds * Math.tan(steer)) / base, r = -B.hl[i] * 0.6;
    const x = B.x[i] - Math.sin(B.h[i]) * r - Math.sin(B.h[i]) * ds + Math.sin(h) * r, z = B.z[i] - Math.cos(B.h[i]) * r - Math.cos(B.h[i]) * ds + Math.cos(h) * r;
    if (folkBefore(i, d)) { went[i] = -0.5; return; }
    const e = all(i, x, z, h, C); if ((e > 0.02 && e >= all(i, B.x[i], B.z[i], B.h[i], Q) - 1e-6) || !may(i, x, z, h) || went[i] > 4.5) { dir[i] = -d; went[i] = -0.4; turns[i]++; return; }
    go(i, x, z, h); fast[i] = d * v;
  }
  /** Somebody on foot or on a bike right before its front, or behind it? */
  function folkBefore(i, d) {
    const o = O(), s = Math.sin(B.h[i]), c = Math.cos(B.h[i]); for (let k = 0; k < o.count; k++) { const kind = o.kind[k]; if (kind >= KIND.car && kind !== KIND.other) continue; const dx = o.x[k] - B.x[i], dz = o.z[k] - B.z[i]; if (dx * dx + dz * dz > 36 || Math.abs(o.y[k] - y[i]) > STOREY) continue; const a = (-dx * s - dz * c) * d; if (a > 0 && a < B.hl[i] + 1.2 && Math.abs(dx * c - dz * s) < B.hw[i] + 0.5) return true; }
    return false;
  }
  /** ... or would it go nearer to somebody than a hand's breadth, at (x, z), turned by h? */
  function folkIn(i, x, z, h) {
    const o = O(); for (let k = 0; k < o.count; k++) {
      if (o.kind[k] >= KIND.car && o.kind[k] !== KIND.other) continue; const dx = o.x[k] - x, dz = o.z[k] - z, r = o.r[k] + 0.2; if (dx * dx + dz * dz > 64 || Math.abs(o.y[k] - y[i]) > STOREY) continue;
      const d = meetRound(x, z, h, B.hl[i], B.hw[i], o.x[k], o.z[k], r, E); if (d > 0 && d > meetRound(B.x[i], B.z[i], B.h[i], B.hl[i], B.hw[i], o.x[k], o.z[k], r, E)) return true;
    }
    return false;
  }
  /** src/traffic.js, after the simulation: these it draws where they are here. */
  D.over = (S) => {
    if (!n) return;
    for (let i = 1; i < B.n; i++) {
      if (!B.on[i] || what[i] !== RIDE) continue; const s = ref[i]; let there = false; for (let q = 0; q < S.count && !there; q++) there = S.act[q] === s; if (!there || S.serial[s] !== who[i]) { drop(i); continue; }
      if (phase[i] === ASKS && S.reason[s] !== REASON.struck) { drop(i); continue; }
      S.x[s] = B.x[i]; S.z[s] = B.z[i]; S.heading[s] = B.h[i]; S.speed[s] = phase[i] === TURNS ? fast[i] : -B.vx[i] * Math.sin(B.h[i]) - B.vz[i] * Math.cos(B.h[i]); S.brake[s] = 2; S.reason[s] = REASON.struck;
    }
  };

  /** Does one of the traffic that he has hit stand in this box? (the parked ones are in park.left) */
  function rideIn(x, z, h, hl, hw) { if (n) for (let i = 1; i < B.n; i++) if (B.on[i] && what[i] === RIDE && meet(x, z, h, hl, hw, B.x[i], B.z[i], B.h[i], B.hl[i], B.hw[i], E) > 0.05) return true; return false; }

  const api = {
    B, ME, C, hit: false, /** How fast he and another have met in this picture, m/s. */ met: 0, rideIn, get n() { return n; }, take, skip, deep, all, me, begin, sub, end, strike, knocked,
    has: (k) => liveP[k] > 0, rides: (s) => liveT[s] > 0,
    /** Car k is home again, or somebody has taken it. */ home(k) { knocked[k] = 0; if (liveP[k]) drop(liveP[k] - 1); },
    /** The fastest of them, m/s. */ get speed() { let v = 0; if (n) for (let i = 1; i < B.n; i++) if (B.on[i]) v = Math.max(v, Math.sqrt(B.vx[i] ** 2 + B.vz[i] ** 2) + Math.abs(B.w[i]) * B.hl[i]); return v; },
    /** A whole picture, when he does not drive himself. */ frame(dt) { api.met = 0; if (!n && !active) return; begin(dt); if (n) { const m = stepsFor(dt, api.speed), T = dt / m; for (let q = 0; q < m; q++) sub(T); end(dt); } },
    /** For tests: how it is getting on. */ state: (i) => ({ what: what[i], ref: ref[i], phase: phase[i], t: t[i], turns: turns[i], y: y[i], fit }),
    stats: () => `${n} loose`,
  };
  return api;
}
