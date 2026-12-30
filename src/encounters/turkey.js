// A turkey crosses the avenue. The avenue waits. (There are wild turkeys in Boston, and they know it.)
import { KINDS, move, newMood, put } from './animals.js';
import { bodyAt, carComes, goTo } from './tools.js';

const V = 0.95, HURRY = 2.8; // m/s
export default {
  id: 'turkey', title: 'The turkey has the right of way', blurb: 'Nobody honked. Nobody dared.', hours: [6.5, 20], at: { on: 'crossing', d: [20, 85], seen: true },
  begin(m) { const s = m.spot, S = bodyAt(m.x, m.y, m.z, Math.atan2(m.x - s.bx, m.z - s.bz)); m.a = { S, M: newMood(), bx: s.bx, bz: s.bz, long: Math.hypot(s.bx - m.x, s.bz - m.z) }; m.go('waits'); },
  props(kit, m) { m.a.beast = put(kit, KINDS.turkey, m.x, m.z, null, 120); },
  act(m) {
    if (m.phase === 'waits') { m.gesture('wave', 2); m.go('goes'); m.sound('turkey-gobble'); return { who: 'The turkey', line: 'Gobble.', note: 'It takes your word for it that the road is free.' }; }
    m.gesture('wave', 2); m.sound('turkey-gobble'); m.finish(); return { who: 'The turkey', line: 'It walks on without turning round. It has people for that.' };
  },
  step(m, out) {
    const a = m.a, S = a.S, M = a.M, ob = m.ctx.obstacles, d = m.near(S.x, S.z), vx = -Math.sin(S.h) * V, vz = -Math.cos(S.h) * V; m.x = S.x; m.z = S.z; m.y = S.y;
    if (m.phase === 'waits') { S.v = 0; M.look = 0.9 * Math.sin(m.t * 0.9); M.nod = 0.15 * Math.sin(m.t * 2.2); m.talk(S.x, S.z, 'Wave it across', 4); if (m.pt > 14 && d < 40) { m.go('goes'); m.sound('turkey-gobble'); } }
    else if (m.phase === 'goes') { // it does not walk into anything; what has not got there yet has to stop
      // (on the sidewalk it looks farther ahead; in the lane it walks, stands or hurries, whichever keeps it clear)
      const kerb = Math.hypot(S.x - m.spot.x, S.z - m.spot.z) < 0.6, clear = !carComes(ob, S, vx, vz, kerb ? 4 : 1.6), hurry = !clear && !kerb && carComes(ob, S, 0, 0, 1.6) && !carComes(ob, S, vx * (HURRY / V), vz * (HURRY / V), 1.6), stop = !clear && !hurry; M.look = stop ? 0.8 * Math.sin(m.t * 3) : 0.2 * Math.sin(m.t * 1.1); M.nod = 0;
      if (stop) S.v = 0; else if (goTo(S, a.bx, a.bz, hurry ? HURRY : V, m.dt, m.height, 5)) { m.go('there'); m.sound('turkey-gobble'); } if (!m.n[0] && Math.hypot(S.x - a.bx, S.z - a.bz) < a.long * 0.6) { m.n[0] = 1; if (d < 30) m.say('', 'The avenue waits for a turkey. The turkey does not wait for the avenue.', '', 34); }
      const e = 1.6; m.body(S.x, S.z, S.y, S.v ? vx : 0, S.v ? vz : 0, 0.3); out.mover(S.x, S.z, S.v ? vx : 0, S.v ? vz : 0); out.mover(S.x - Math.sin(S.h) * e, S.z - Math.cos(S.h) * e, 0, 0); // (its way is taken a step before it)
      if (m.pt > 90 && m.spots.dry(S.x, S.z, 0, S.y)) m.go('there'); // (never in the middle of the road)
    } else { S.v = 0; M.look = 0.7 * Math.sin(m.pt * 0.8); M.nod = 0.7 * Math.max(0, Math.sin(m.pt * 0.7)); if (!m.over) { m.talk(S.x, S.z, 'Say well done', 4); if (m.pt > 25) { if (m.n[0] && m.met) m.finish(); else m.drop(); } } }
    if (m.phase !== 'goes') m.body(S.x, S.z, S.y, 0, 0, 0.3);
    move(out, a.beast, S, M, m.dt);
  },
};
