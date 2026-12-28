// How fast a bike goes: the balance of forces on the player's bike, by kind. Pure: no picture, no three.js, and nothing is
// allocated once a ride has begun. src/player.js (THE BICYCLE) steers and asks this for the speed; sources: refs/survey/bike-pace.md.
//
//   const r = createRide()                    one rider: { v m/s, tired 0..1, turn: crank turns a metre, push 0..1: how hard he starts, pedals }
//   r.on(paceOf('road'))                      gets on that bike, standing still (keeps how tired he is)
//   r.step(dt, pedal, hard, brake, limit, grade) -> v
//        pedal: a direction key is held; hard: with Shift; brake: 0 or m/s^2; limit: no faster than this into a turn, m/s;
//        grade: rise of the ground per metre ridden, + uphill
//
//   m dv/dt = legs + motor - m g (Crr + grade) - rho/2 CdA v^2
//
// legs = power / speed, but never more than a foot can push at a crawl. A rider starts with two to three times the power he
// goes on with, so the start is brisk and the gain ever smaller. The motor of an e-bike does the same up to its legal
// limit and fades out just below it; past it there are only the legs.

const G = 9.81, RHO = 1.2, RIDER = 75; // m/s^2; kg/m^3; kg with clothes and bag

export const PACE = {
  easy: 110, hard: 262,        // W at the pedals: an unhurried ride; as hard as goes for half a minute or so
  startEasy: 2, startHard: 1, // times that on top when standing still, none left at the speed the power holds
  pushEasy: 185, pushHard: 270, // N at the tyre, the most a foot gives in the lowest gear
  climb: 9, climbMost: 1.3,    // up a slope he pushes harder: + 9 % for each per cent, at most this much more
  tireTime: 30, restTime: 25, tireShare: 0.24, // s, s, share of the hard power that is gone when tired
  touch: 1, touchTime: 2.6, touchSlow: 1.5, // m/s^2 of brake when no key is held, after so many s, and below 2 m/s
  slow: 3.4, brake: 4.6,         // m/s^2: before a turn; to stop
  top: 11.5,                   // m/s: downhill the rider brakes from here on, whatever the bike; at an easy pace already where he could get by himself
  over: 2.5,                   // m/s over the speed his power holds he pedals no more (downhill, or after a sprint)
  fade: 0.9,                   // m/s below its limit where the motor begins to fade out
  motorEasy: 0.45,             // share of the motor's power at an easy pace
  cadenceLow: 58, cadenceHigh: 88, cadenceHard: 98, // a minute: where he changes gear
};
/** 20 mph: class 1 and 2, the only classes in Massachusetts law. 18 mph: where the shared e-bikes of Boston stop helping. */
export const LEGAL_LIMIT = 20 * 0.44704, SHARE_LIMIT = 18 * 0.44704;

const CITY_GEARS = [2.3, 3, 3.9, 5, 6.4], WIDE = [2, 2.6, 3.4, 4.4, 5.7, 7.4], HUB = [2.7, 3.7, 5.1];
// mass kg of the bike and its load; cda m^2 rider and bike; crr rolling; eff of the drive; gears: metres a crank turn;
// motor: { limit m/s, power W, push N }; fixed: the cranks turn as long as the wheels do
const KINDS = {
  city: { mass: 16, cda: 0.55, crr: 0.006, eff: 0.95, gears: CITY_GEARS },
  stepthrough: { mass: 17, cda: 0.58, crr: 0.0065, eff: 0.94, gears: CITY_GEARS },
  road: { mass: 9, cda: 0.36, crr: 0.0042, eff: 0.97, gears: [2.7, 3.5, 4.5, 5.7, 7.2] },
  fixed: { mass: 9.5, cda: 0.40, crr: 0.0045, eff: 0.98, gears: [6], fixed: true },
  mountain: { mass: 14, cda: 0.60, crr: 0.010, eff: 0.95, gears: WIDE },
  hybrid: { mass: 13, cda: 0.49, crr: 0.0055, eff: 0.96, gears: WIDE },
  folding: { mass: 12, cda: 0.57, crr: 0.0085, eff: 0.94, gears: HUB },
  electric: { mass: 25, cda: 0.55, crr: 0.007, eff: 0.95, gears: WIDE, motor: { limit: LEGAL_LIMIT, power: 420, push: 95 } },
  delivery: { mass: 45, cda: 0.72, crr: 0.009, eff: 0.95, gears: WIDE, motor: { limit: LEGAL_LIMIT, power: 420, push: 95 } },
  share: { mass: 20, cda: 0.60, crr: 0.008, eff: 0.91, gears: HUB },
  shareElectric: { mass: 34, cda: 0.60, crr: 0.008, eff: 0.92, gears: WIDE, motor: { limit: SHARE_LIMIT, power: 420, push: 95 } },
  cruiser: { mass: 18, cda: 0.68, crr: 0.010, eff: 0.94, gears: [3.4, 4.7] },
  bmx: { mass: 11, cda: 0.55, crr: 0.009, eff: 0.96, gears: [4.2] },
  scooter: { mass: 18, cda: 0.62, crr: 0.012, eff: 1, gears: [5], motor: { limit: LEGAL_LIMIT, power: 350, push: 110 } }, // (nobody can ride it yet)
};

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const motorPush = (K, v, hard) => {
  const m = K.motor; if (!m || v >= m.limit) return 0;
  return Math.min(m.push, m.power * (hard ? 1 : PACE.motorEasy) / Math.max(v, 0.5)) * Math.min(1, (m.limit - v) / PACE.fade);
};
const drag = (K, v) => K.all * G * K.crr + 0.5 * RHO * K.cda * v * v;
/** The speed a power holds on the level. */
function holds(K, power, hard, motor = true) {
  let lo = 0.5, hi = 20;
  for (let i = 0; i < 50; i++) { const v = (lo + hi) / 2; if (power * K.eff / v + (motor ? motorPush(K, v, hard) : 0) > drag(K, v)) lo = v; else hi = v; }
  return lo;
}
for (const [name, K] of Object.entries(KINDS)) {
  K.name = name; K.all = RIDER + K.mass; K.electric = !!K.motor;
  K.cruise = holds(K, PACE.easy, false); K.sprint = holds(K, PACE.hard, true); // m/s: an easy ride; with Shift, fresh
  K.tiredSprint = holds(K, PACE.hard * (1 - PACE.tireShare), true);
  Object.freeze(K);
}
export const BIKE_PACES = Object.freeze(KINDS);
/** The numbers of a kind by its name in BIKE_KIND; one that is not known yet rides like the city or the electric bike. */
export const paceOf = (name) => KINDS[name] ?? (/electric|ebike/i.test(name ?? '') ? KINDS.electric : KINDS.city);
const TURN_FREE = 0.25; // rad: so far a bend needs no slowing down
/** No faster than this into a turn of `diff` rad, on that bike. */
export const turnLimit = (K, diff) => { const d = Math.abs(diff) - TURN_FREE; return d <= 0 ? Infinity : K.sprint * (0.3 + 0.7 * Math.max(0, Math.cos(d))); };
/** The slope of the ground from what the rider's height did over the last metres: `rise` and `way` of one picture. A kerb is hardly felt. */
export const feelGrade = (grade, rise, way) => (way > 1e-4 ? grade + (clamp(rise / way, -0.2, 0.2) - grade) * (1 - Math.exp(-way / 3)) : grade);

export function createRide() {
  let K = KINDS.city, gear = 0, free = 0;
  const r = {
    v: 0, tired: 0, turn: 1 / CITY_GEARS[0], push: 0, pedals: false,
    get pace() { return K; },
    get cadence() { return r.v * r.turn * 60; },
    on(pace) { K = pace; r.stop(); },
    stop() { r.v = 0; r.push = 0; r.pedals = false; gear = 0; free = 0; r.turn = 1 / K.gears[0]; },
    step(dt, pedal, hard, brake, limit, grade) {
      const P = PACE; let v = r.v;
      hard = hard && pedal;
      const works = pedal && !brake && v <= limit;
      r.tired += ((hard && works ? 1 : 0) - r.tired) * (1 - Math.exp(-dt / (hard && works ? P.tireTime : P.restTime)));
      let force = -drag(K, v) - K.all * G * grade;
      if (v < 0.05 && force < 0 && !works) force = 0; // stands: a foot is down
      r.push = 0;
      if (works) {
        const u = Math.min(1, v / (hard ? K.sprint : K.cruise)), share = 1 - u * u * u, up = 1 + clamp(grade * P.climb, 0, P.climbMost);
        const power = (hard ? P.hard * (1 - P.tireShare * r.tired) : P.easy) * (1 + (hard ? P.startHard : P.startEasy) * share) * up * Math.max(0, 1 - Math.max(0, v - (hard ? K.sprint : K.cruise)) / P.over);
        const most = hard ? P.pushHard : P.pushEasy;
        force += Math.min(most, power * K.eff / Math.max(v, 0.3)) + motorPush(K, v, hard);
        r.push = hard ? Math.max(share, up > 1 ? (up - 1) / P.climbMost : 0) : 0;
      }
      free = pedal || brake ? 0 : free + dt;
      v = Math.max(0, v + force / K.all * dt);
      if (brake) v = Math.max(0, v - brake * dt);
      else if (!pedal) v = Math.max(0, v - (r.v < 2 ? P.touchSlow : P.touch * Math.min(1, free / P.touchTime)) * dt); // he lets it roll, then a finger on the brake
      else if (v > limit) v = Math.max(Math.min(limit, r.v), v - P.slow * dt);
      const top = hard ? P.top : Math.max(K.sprint, Math.min(P.top, r.v)); // (from a sprint he lets it run down)
      if (v > top) v = Math.max(top, v - P.slow * dt);
      r.v = v; r.pedals = works;
      // gears: up when the legs go too fast, down when too slow; the cadence follows a change within a few tenths of a second
      const g = K.gears, a = v / g[gear] * 60;
      if (gear < g.length - 1 && a > (hard ? P.cadenceHard : P.cadenceHigh)) gear++;
      else if (gear > 0 && a < P.cadenceLow) gear--;
      r.turn += (1 / g[gear] - r.turn) * (1 - Math.exp(-dt * 6));
      return v;
    },
  };
  return r;
}
