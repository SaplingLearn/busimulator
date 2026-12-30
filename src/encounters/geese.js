// The river path belongs to five geese. They may be bowed to.
import { KINDS, move, newMood, put } from './animals.js';
import { bodyAt, createTrail, goTo } from './tools.js';

const N = 5, q = { x: 0, y: 0, z: 0 };
export default {
  id: 'geese', title: 'The geese of the river path', blurb: 'You asked nicely. That made it worse.', hours: [6, 20],
  at: { on: 'path', d: [24, 110], room: 0.6, zones: [[420, -160, 60], [325, -150, 60], [690, -145, 60], [980, -125, 60], [-100, -216, 60], [-280, -228, 50], [560, -150, 60], [820, -135, 60]] },
  begin(m) { m.a = { flock: Array.from({ length: N }, (_, k) => ({ S: bodyAt(m.x, m.y, m.z, m.h), M: newMood(), beast: null, k })), trail: createTrail(), far: 0 }; m.go('stand'); return m.y < 3; },
  props(kit, m) { for (const g of m.a.flock) g.beast = put(kit, KINDS.goose, m.x, m.z, null, 90); },
  act(m) {
    if (m.phase === 'stand') { m.gesture('wait', 1.5); m.sound('goose-honk'); m.a.trail.reset(m.x, m.y, m.z); m.a.far = 0; m.go('follow'); m.hint = ''; return { who: 'The geese', line: 'They put their heads together. You may pass. They have decided to come too.' }; }
    return null;
  },
  step(m, out) {
    const a = m.a, d = m.near(m.x, m.z), c = Math.cos(m.h), s = Math.sin(m.h);
    if (m.phase === 'stand') {
      m.talk(m.x, m.z, 'Bow politely', 4.2); if (d < 7 && !m.n[0]) { m.n[0] = 1; m.sound('goose-hiss'); m.say('Five geese', 'Hsssss.', 'They stand across the path as if they had paid for it.'); }
    } else if (m.phase === 'follow') {
      a.trail.push(m.p.x, m.p.y, m.p.z); a.far += m.p.v * m.dt; m.x = a.flock[0].S.x; m.z = a.flock[0].S.z; m.y = a.flock[0].S.y;
      if (m.away) { m.go('rest'); m.finish(); } else if (a.far > 70 || m.pt > 75) { m.go('rest'); m.finish(); m.sound('goose-honk'); m.say('The geese', 'This is as far as they go with somebody they have only just met.', 'One of them nods.'); }
    }
    for (const g of a.flock) {
      const S = g.S, M = g.M, off = (g.k - 2) * 0.62, close = m.near(S.x, S.z);
      if (m.phase === 'stand') { const x = m.x + c * off, z = m.z - s * off; if (goTo(S, x, z, 0.8, m.dt, m.height)) { S.v = 0; m.turn(S, d < 12 ? m.toPlayer(S.x, S.z) : m.h + Math.sin(m.t * 0.2 + g.k) * 0.8, 3); } M.nod = d < 7 ? 0.5 + 0.12 * Math.sin(m.t * 6 + g.k * 2) : 0.15 * Math.sin(m.t * 0.7 + g.k); M.wing = d < 5.5 && g.k % 2 === 0 ? Math.min(1, M.wing + m.dt * 3) : Math.max(0, M.wing - m.dt * 3); M.beat = Math.sin(m.t * 5 + g.k) * 0.5; }
      else if (m.phase === 'follow') { M.nod *= 0.9; M.wing = Math.max(0, M.wing - m.dt * 3); a.trail.at(4 + g.k * 2, q); const gap = Math.hypot(q.x - S.x, q.z - S.z); if (gap > 0.25 && close > 0.8) goTo(S, q.x, q.z, Math.min(4.2, 0.5 + gap * 1.1), m.dt, m.height, 6); else { S.v = 0; m.turn(S, m.toPlayer(S.x, S.z), 2); } }
      else { S.v = 0; const sits = g.k % 2 === 1 && m.pt > 3 + g.k; M.sit += ((sits ? 1 : 0) - M.sit) * Math.min(1, m.dt * 2.5); M.nod = (sits ? 0.25 : 0.9) * Math.max(0, Math.sin(m.pt * 0.6 + g.k * 1.7)); }
      M.wag = Math.sin(m.t * 9 + g.k) * (S.v > 0.1 ? 0.18 : 0.04); M.look = Math.sin(m.t * 0.9 + g.k * 2.1) * 0.25; move(out, g.beast, S, M, m.dt); if (S.v > 0.1) out.mover(S.x, S.z, 0, 0);
    }
  },
};
