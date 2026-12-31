// Who waves back. When the player waves, claps or cheers (src/gestures.js), a few people who stand about near by and in front of
// them turn round and do the same a moment later: the nearest first, four at most, and nobody again within 20 s.
//
//   const back = createWaveBack(ctx, { people, happenings, random })
//     back.ask(id, x, y, z, h) -> how many will answer      looks round once; h: which way the player faces; .first: the nearest of them
//     back.busy                                             does anybody answer just now?
//     back.onAnswer = (who) => {}                           the first of them has turned round and raises a hand: { x, y, z }
//
// Nobody who walks, sits or stands on a road answers, nor who has a cup or a suitcase in the hand, nor who is behind a wall. Who sets out while
// waving takes the arm down at once. Those of the clubs' tables (src/happenings/) wave like everybody else.
// Between two answers nothing runs: people.setLate() has nobody to call. Tests: node --expose-gc tools/test_gestures.mjs
import { footing } from './land.js';
import { POSE } from './poses.js';

export const BACK = {
  near: 10, high: 1.4,        // m: so near, and no more than that above or below
  side: 1.22,                 // rad to either side of where the player looks (70 degrees)
  sees: 1.9,                  // rad to either side of where somebody looks: a wave farther round is not seen (a cheer is heard)
  most: 4, wait: [0.4, 1.2],  // so many answer; s until the first and at the latest the last begins to turn
  lasts: 2,                   // s
  again: 20,                  // s before the same one answers again
  turn: 3.4, leave: 8,        // rad/s: how fast they turn (as people do who stand: src/people-sim.js); who walks off faces his way again
  still: 0.12, road: 0.3,     // m/s: slower than this he stands; m from the nearest lane, at least
};
/** What an answer looks like, and whether one has to see it to give it. */
const ANSWER = { wave: [POSE.wave, true], clap: [POSE.clap, false], cheer: [POSE.cheer, false] };
const STANDS = new Uint8Array(64); for (const p of ['stand', 'wait', 'phone', 'talk', 'arms']) STANDS[POSE[p]] = 1;
const HERE = 1; // (of src/happenings/index.js: in his place)
const wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI, clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function createWaveBack(ctx, { people, happenings = null, random = Math.random }) {
  const { crowd, places } = people, me = { x: 0, y: 0, z: 0 }, lately = new Map(); // place in the crowd -> { look, T }: has answered, until when that counts
  // folk: somebody of a happening, else a walker of the simulation; off: how far he has turned
  const list = Array.from({ length: BACK.most }, () => ({ on: false, slot: 0, folk: null, look: 0, x: 0, y: 0, z: 0, from: 0, until: 0, off: 0, pose: 0, up: false, first: false }));
  const back = { ask, busy: false, first: list[0], onAnswer: null, list };
  let last = NaN;

  /** Is there a clear line between the player and somebody? */
  const sight = (x, z) => { const f = footing(me.x, me.y, me.z); return !ctx.collision.between?.(me.x, me.z, x, z, f + 1.3, f + 1.6); };

  function ask(id, x, y, z, h, side = BACK.side) {
    const how = ANSWER[id]; if (!how || back.busy) return 0;
    const S = people.sim, B = S.shown ?? S, T = ctx.clock.seconds, found = [];
    me.x = x; me.y = y; me.z = z;
    const look = (slot, folk, who, px, py, pz, ph, v, pose) => {
      if (!STANDS[pose] || Math.abs(v) >= BACK.still || Math.abs(py - y) > BACK.high) return;
      const dx = px - x, dz = pz - z, d = Math.hypot(dx, dz); if (d > BACK.near || d < 0.5) return;
      if (Math.abs(wrap(Math.atan2(-dx, -dz) - h)) > side) return;
      if (how[1] && Math.abs(wrap(Math.atan2(dx, dz) - ph)) > BACK.sees) return;
      const was = lately.get(slot); if (was && was.look === who && T < was.T) return;
      if (crowd.carries(slot) || places.roadClear(px, pz) < BACK.road) return;
      found.push({ slot, folk, who, d, x: px, y: py, z: pz });
    };
    for (let i = 0; i < S.used; i++) if (S.state[i] && !people.felled?.[i]) look(i, null, S.look[i], B.x[i], B.y[i], B.z[i], B.hd[i], B.speed[i], B.pose[i]);
    for (const e of happenings?.()?.active ?? []) if (!e.ev.encounter) for (const f of e.folk) if (f.is === HERE && f.shown && !f.p.moves) look(f.slot, f, e, f.x, f.y ?? f.gy, f.z, f.turned, f.speed, f.pose);
    found.sort((a, b) => a.d - b.d);
    let n = 0; for (const q of found) if (n < BACK.most && sight(q.x, q.z)) {
      const a = list[n], from = T + clamp(BACK.wait[0] + n * 0.2 + random() * 0.2, ...BACK.wait);
      Object.assign(a, { on: true, slot: q.slot, folk: q.folk, look: q.who, x: q.x, y: q.y, z: q.z, from, until: from + BACK.lasts + random() * 0.5, off: 0, pose: how[0], up: false, first: n === 0 }); n++;
      lately.set(q.slot, { look: q.who, T: T + BACK.again });
    }
    if (n) { back.busy = true; last = T; people.setLate(play); }
    return n;
  }

  /** In every picture while somebody answers, after all are in their places: B is where the walkers are. */
  function play(T, B) {
    const S = people.sim, dt = clamp(T - last, 0, 0.1); last = T;
    let any = false; me.x = ctx.player.position.x; me.z = ctx.player.position.z;
    for (let k = 0; k < list.length; k++) {
      const a = list[k], i = a.slot, f = a.folk; if (!a.on) continue;
      if (f ? f.is !== HERE || !f.shown : S.state[i] === 0 || S.look[i] !== a.look) { a.on = false; continue; } // (gone, or somebody else by now)
      const h = f ? f.turned : B.hd[i], off = (f ? f.speed : B.speed[i]) >= BACK.still || !STANDS[f ? f.pose : B.pose[i]];
      if (off) a.until = Math.min(a.until, T);
      a.x = f ? f.x : B.x[i]; a.z = f ? f.z : B.z[i];
      const now = T >= a.from && T < a.until, to = now ? a.off + wrap(Math.atan2(a.x - me.x, a.z - me.z) - h - a.off) : 0, step = (off ? BACK.leave : BACK.turn) * dt;
      a.off += clamp(to - a.off, -step, step); // (on the way he has begun: right behind him left and right are as far, and he would never get round)
      if (now && !a.up && Math.abs(to - a.off) < 0.7) { a.up = true; if (a.first) back.onAnswer?.(a); }
      if (a.off) crowd.setHeading(i, h + a.off);
      if (now && a.up) crowd.setPose(i, a.pose);
      if (T >= a.until && a.off === 0) a.on = false; else any = true;
    }
    if (!any) { back.busy = false; people.setLate(null); }
  }
  return back;
}
