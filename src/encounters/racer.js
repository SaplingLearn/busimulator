// Reactions: he rides along slowly. Somebody who runs comes up from behind, and has seen that this is a race.
import { bare, bodyAt, goTo } from './tools.js';
export default {
  id: 'racer', title: 'The race that you did not enter', blurb: 'You came second.', hours: [6, 22], react: true, mode: 'bike', anyMode: true, when: (c) => c.speed > 1.8 && c.speed < 7.5,
  spot(m, how, out) { const v = m.ctx.player.velocity, h = Math.atan2(-v.x, -v.y), rx = Math.cos(h), rz = -Math.sin(h); for (const s of [1.6, -1.6, 2.4, -2.4]) { const x = m.p.x + Math.sin(h) * 10 + rx * s, z = m.p.z + Math.cos(h) * 10 + rz * s, X = x - Math.sin(h) * 36, Z = z - Math.cos(h) * 36; if (!m.seen(x, m.p.y, z) && m.spots.ok(x, z, m.p.y, 0.35) && m.spots.line(x, z, X, Z, 0.3)) { Object.assign(out, { x, y: m.height(x, z, m.p.y), z, h, bx: X, bz: Z }); return true; } } return false; },
  begin(m) { m.a = { A: bodyAt(m.x, m.y, m.z, m.h), bx: m.spot.bx, bz: m.spot.bz }; m.go('runs'); }, people: () => [{ as: 'racer', soft: true, look: bare({ top: { kind: 'tank', color: 0xd8433c }, headwear: null }) }],
  act(m) { m.finish(); m.sound('pant'); return { who: 'A runner', line: 'You were... very good... too. Is that... a motor... in there? Then it... counts double.' }; },
  step(m, out) {
    const A = m.a.A; m.x = A.x; m.z = A.z; m.y = A.y;
    if (m.phase === 'runs') { const side = (A.x - m.p.x) * -Math.sin(m.h) + (A.z - m.p.z) * -Math.cos(m.h), v = Math.max(3.4, Math.min(9, m.p.v + (side < 2 ? 2.4 : 0.3))); if (side > -1.2 && !m.n[0]) { m.n[0] = 1; m.sound('pant', A.x, A.y + 1.5, A.z); m.say('A runner', 'On your left. And on your left again.', '', 14); } if (goTo(A, m.a.bx, m.a.bz, v, m.dt, m.height)) { m.go('won'); m.sound('cheer', A.x, A.y + 1.5, A.z); if (m.met) m.finish(); else m.drop(); } } else { A.v = 0; m.turn(A, m.toPlayer(A.x, A.z), 4); }
    out.person(0, A.x, A.z, A.h, A.v > 0.1 ? 'run' : m.pt < 8 ? 'cheer' : 'wait', A.v, A.y);
  },
};
