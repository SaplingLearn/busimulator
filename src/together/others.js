// Friends in the picture: people of the crowd and bikes of the cyclists (src/people.js, `others`), so no draw call is added. Where each one is comes from ./smooth.js.
//
//   createOthers(ctx, { people, most }) -> { begin(), look(i, look, bike), show(i, s, dt) -> is he drawn?, hide(i), head(i, out) }
//     begin(): once a picture, before the first show()
//     show(): once a picture for each who is there, before people.update(). s: what sample() of ./smooth.js gave
//
// He is no body for anybody here: what he walks into on his own screen stands elsewhere on this one. Walkers and cars make way for him (`movers`), and while a car, a bus or a train of this
// world stands where he is, he is not drawn. Nor is he in a building, a car, a trolley or the air. A bike he has got off stands there until nobody looks.
// Where he sits the seat is his: who of this world's people sits on it is not drawn (`others.seats`, src/people.js), and nobody else can sit down there (a body, as anybody who sits).
import { BIKE_KIND, bikeSpec } from '../bicycle.js';
import { compileLook } from '../character.js';
import { KIND } from '../obstacles.js';
import { PEOPLE } from '../people-sim.js';
import { ease, FEET, POSE, SIT_TIME, seated } from '../poses.js';
import { MODES, POSES } from './wire.js';

export const OTHERS = {
  far: 140,                    // m: farther he is not drawn, as everybody
  height: 0.7,                 // m: as he says himself, where the ground here is farther off than that (stairs, something only he stands on)
  eases: 10,                   // 1/s: how soon he is up on a kerb
  covered: 0.5,                // s he stays away after a car has gone through him
  rises: 0.72, hurries: 2.4,   // s he takes to get up when he walks off at once; m/s he catches up with
  walks: 0.25,                 // m/s: from here on he walks, whatever his hands do
  bike: [0.12, 0.3],           // rad: how a bike leans that is left, and its front wheel turns (src/player.js)
  leaves: 45, forgets: 90,     // m he has gone from his bike, s: then it goes, when nobody looks
};
const FOOT = MODES.indexOf('foot'), BIKE = MODES.indexOf('bike'), TAU = 2 * Math.PI, wrap = (a) => a - Math.round(a / TAU) * TAU;
/** Their number of a pose -> ours. One we do not have: he stands. */
const ours = (n) => POSE[POSES[n]] ?? POSE.stand;
const UP = 0, DOWN = 1, SITS = 2, RISES = 3;

export function createOthers(ctx, { people, most = people.others.most }) {
  const { crowd, cyclists, places, others } = people, bikes = cyclists.bikes, O = OTHERS, own = new Float64Array(1 + PEOPLE.movers * 4);
  const list = Array.from({ length: most }, (_, i) => ({ slot: others.first + i, k: others.bike + i, shown: false, rides: false, at: UP, t: 0, seat: 0, x: 0, y: 0, z: 0, h: 0, fx: 0, fy: 0, fz: 0, off: 0, ox: 0, oz: 0, gx: NaN, gz: NaN, gy: 0, gf: NaN, covered: 0, left: false, leftT: 0, lx: 0, ly: 0, lz: 0, known: false }));
  const ground = (x, z, y) => ctx.player?.groundAt?.(x, z, y) ?? places.groundY(x, z, y), seen = (x, y, z, r, far) => ctx.culling?.sphereVisible?.(x, y, z, r, far) ?? true;
  const covered = (x, y, z) => { const o = ctx.obstacles; if (!o?.forNear) return false; over = false; cx = x; cy = y; cz = z; o.forNear(x, z, 0.3, hits); return over; };
  let over = false, cx = 0, cy = 0, cz = 0;
  /** A car, a bus or a train here where he is? (by its box, a hand's breadth in from the edge) */
  function hits(i) { const o = ctx.obstacles, k = o.kind[i]; if (over || k < KIND.car || k > KIND.train || Math.abs(o.y[i] - cy) > 2.5) return; const dx = cx - o.x[i], dz = cz - o.z[i], s = Math.sin(o.heading[i]), c = Math.cos(o.heading[i]); if (Math.abs(dx * s + dz * c) < o.hl[i] + 0.1 && Math.abs(dx * c - dz * s) < o.hw[i] + 0.1) over = true; }

  function visible(f, on) { if (on === f.shown) return; f.shown = on; crowd.setVisible(f.slot, on); if (f.rides || !on) bikes.setVisible(f.k, on && f.rides); if (!on && f.left) bikes.setVisible(f.k, true); }
  /** The bike he has got off: on its stand. */
  function leave(f, x, y, z, h) { f.left = true; f.leftT = 0; f.lx = x; f.ly = y; f.lz = z; bikes.setAuto(f.k, 0); bikes.setTransform(f.k, x, y, z, h); bikes.setSpeed(f.k, 0); bikes.setLean(f.k, O.bike[0], 0); bikes.setSteer(f.k, O.bike[1]); bikes.setVisible(f.k, true); }
  function gone(f) { f.left = false; bikes.setVisible(f.k, false); bikes.setAuto(f.k, 1); }

  /** Nobody has moved or sat yet in this picture. */
  function begin() { own[0] = 0; others.seats[0] = 0; }

  function hide(i) { const f = list[i]; visible(f, false); if (f.left) gone(f); f.rides = false; f.at = UP; f.known = false; f.covered = 0; f.ox = f.oz = 0; }

  function show(i, s, dt) {
    const f = list[i], T = Math.min(dt, 0.1), on = s.mode === FOOT || s.mode === BIKE;
    if (f.left && (((f.leftT += dt) > O.forgets || (s.x - f.lx) ** 2 + (s.z - f.lz) ** 2 > O.leaves ** 2) && !seen(f.lx, f.ly + 0.5, f.lz, 1.2, O.far))) gone(f);
    if (!on) { if (f.known) { if (f.rides && f.shown) gone(f); visible(f, false); f.known = false; f.rides = false; f.at = UP; f.ox = f.oz = 0; } f.x = s.x; f.y = s.y; f.z = s.z; return false; }
    const first = !f.known || (s.fresh && (s.x - f.x) ** 2 + (s.z - f.z) ** 2 > 2.2); f.known = true;
    let pose = ours(s.pose), x = s.x, z = s.z, h = s.h, v = s.v, y;
    // ---- his bike ----
    const rides = s.mode === BIKE;
    if (rides !== f.rides) { if (!rides && f.shown && !first) leave(f, f.x, f.y, f.z, f.h); else if (rides) { if (f.left) gone(f); bikes.setAuto(f.k, 1); bikes.setLean(f.k, 0, 0); if (f.shown) bikes.setVisible(f.k, true); } f.rides = rides; f.at = UP; f.ox = f.oz = 0; }
    // ---- sitting down, sitting, getting up: what his numbers say is the place on the seat; his feet are FEET before it ----
    const sits = !rides && seated(pose);
    if (first) { f.at = sits ? SITS : UP; f.seat = pose; f.ox = f.oz = 0; f.t = 0; } else if (sits && (f.at === UP || f.at === RISES)) { f.at = DOWN; f.t = 0; f.seat = pose; f.fx = f.x; f.fy = f.y; f.fz = f.z; } else if (!sits && (f.at === DOWN || f.at === SITS)) { f.t = f.at === DOWN ? 1 - f.t : 0; f.at = RISES; f.fx = f.x; f.fy = f.y; f.fz = f.z; f.off = f.h; }
    if (f.at === DOWN || f.at === SITS) {
      f.seat = pose; y = s.y; v = 0;
      if (f.at === DOWN) { f.t += T / SIT_TIME; const e = ease(f.t), m = FEET[pose] * (1 - e), ax = x - Math.sin(h) * m, az = z - Math.cos(h) * m, r = 1 - e; x = ax + (f.fx - s.x + Math.sin(h) * FEET[pose]) * r; z = az + (f.fz - s.z + Math.cos(h) * FEET[pose]) * r; y += (f.fy - s.y) * r; if (f.t >= 1) f.at = SITS; }
    } else {
      y = height(f, s, first, T);
      if (f.at === RISES) { // from the seat to where he stands now; who has walked off already gets up quicker and then hurries
        f.t += T / SIT_TIME; const walks = (s.x - f.fx) ** 2 + (s.z - f.fz) ** 2 > 0.5; h = f.off + wrap(s.h - f.off) * Math.min(1, f.t * 2);
        const e = ease(Math.min(1, f.t)), ax = f.fx - Math.sin(f.off) * FEET[f.seat] * e, az = f.fz - Math.cos(f.off) * FEET[f.seat] * e; pose = POSE.stand; v = 0; y = f.fy + (y - f.fy) * e;
        if (walks) { x = ax; z = az; if (f.t * SIT_TIME > O.rises) { f.at = UP; f.ox = ax - s.x; f.oz = az - s.z; crowd.setPose(f.slot, POSE.walk, true); } } else { x = ax + (s.x - ax) * e; z = az + (s.z - az) * e; if (f.t >= 1) f.at = UP; }
      }
      if (f.ox || f.oz) { const d = Math.hypot(f.ox, f.oz), less = Math.max(0, d - O.hurries * T) / d; x += f.ox *= less; z += f.oz *= less; v += Math.sign(v || 1) * (less > 0 ? O.hurries : 0); }
    }
    // ---- to the crowd ----
    f.covered = covered(x, y + 0.3, z) ? O.covered : Math.max(0, f.covered - T);
    const moved = f.x !== x || f.z !== z; f.x = x; f.y = y; f.z = z; f.h = h;
    const vis = f.covered <= 0 && seen(x, y + 0.9, z, 1, O.far);
    visible(f, vis);
    if (vis) {
      if (rides) { cyclists.setTransform(f.k, x, y, z, h); cyclists.setSpeed(f.k, Math.max(0, v)); crowd.setPose(f.slot, POSE.ride, first); } else {
        crowd.setTransform(f.slot, x, y, z, h); crowd.setSpeed(f.slot, v); const walks = Math.abs(v) > O.walks || (moved && pose === POSE.stand);
        crowd.setPose(f.slot, !sits && walks ? POSE.walk : pose === POSE.stand ? POSE.walk : pose, first);
      }
    }
    if (f.covered <= 0 && s.y > -1) { let m = people.movers; if (!m) people.setMovers(m = own); if (m[0] < PEOPLE.movers) { const o = 1 + m[0]++ * 4; m[o] = x; m[o + 1] = z; m[o + 2] = -Math.sin(h) * v; m[o + 3] = -Math.cos(h) * v; } }
    if (sits) { const S = others.seats, o = 1 + S[0]++ * 2; S[o] = s.x; S[o + 1] = s.z; ctx.obstacles?.addCircle?.(s.x, s.z, 0.3, 0, 0, KIND.person, s.y); }
    return vis;
  }
  /** As high as the ground is here, if that is about where he says he is. Asked for again only when he has moved: the question is dear. */
  function height(f, s, first, T) {
    if (!((s.x - f.gx) ** 2 + (s.z - f.gz) ** 2 < 0.01) || Math.abs(s.y - f.gf) > 0.3) { f.gx = s.x; f.gz = s.z; f.gf = s.y; const g = ground(s.x, s.z, s.y); f.gy = Math.abs(g - s.y) < O.height ? g : s.y; }
    return first || s.fresh ? f.gy : f.y + (f.gy - f.y) * Math.min(1, T * O.eases);
  }

  return {
    begin, hide, show, list,
    look(i, look, bike) {
      const f = list[i]; crowd.setLook(f.slot, compileLook(look)); const kind = bike?.[0] ?? BIKE_KIND.city, shared = kind === BIKE_KIND.share || kind === BIKE_KIND.shareElectric;
      const spec = bikeSpec(kind * 7 + 1, shared ? 'dock' : 'ride', { kind }); bikes.setSpec(f.k, spec); if (bike) bikes.setColor(f.k, bike[1]); bikes.setScale(f.k, crowd.height(f.slot) / 1.76);
    },
    /** Over his head, for the name. */
    head(i, out) { const f = list[i], sits = f.at === DOWN || f.at === SITS; out.x = f.x; out.z = f.z; out.y = f.y + crowd.height(f.slot) * (sits ? (f.seat === POSE.cross ? 0.55 : 0.78) : 1) + (f.rides ? 0.12 : 0) + 0.16; return out; },
  };
}
