// Asleep on their feet at the stop. The train they want has just been.
import { KIND } from '../obstacles.js';
import { bare, bodyAt, show } from './tools.js';
export default {
  id: 'sleeper', title: 'One second too late', blurb: 'The next one is theirs. Or the one after that.', hours: [6, 24], weight: 1.3,
  spot(m, how, out) { // a place where people wait for the trolley (src/people-places.js: kind 2)
    const S = m.people.spots; let n = 0; for (let i = 0; i + 6 < S.length; i += 7) { if (S[i + 4] !== 2) continue; const x = S[i], z = S[i + 1], d = m.near(x, z); if (d < 12 || d > 95 || m.spots.free.border?.distance?.(x, z) < 1.5 || !m.spots.free.isFree(x, z, 0.3, S[i + 2] + 0.28, S[i + 2] + 1.6) || (d < 70 && m.seen(x, S[i + 2], z)) || m.random() * ++n > 1) continue; Object.assign(out, { x, z, y: S[i + 2], h: S[i + 3] }); } return n > 0;
  },
  begin(m) { m.a = { A: bodyAt(m.x, m.y, m.z, m.h) }; m.go('sleeps'); }, people: () => [{ as: 'sleeper', soft: true, look: bare({ top: { kind: 'hoodie', color: 0x5b6e4a } }) }],
  act(m) { m.go('awake'); m.sound('yawn'); m.finish(); return { who: 'A student, asleep', line: 'What? Yes! Forty-two! Oh. Thank you. I was in an exam. I was winning.' }; },
  step(m, out) {
    const A = m.a.A, ob = m.ctx.obstacles; let by = false, goes = false; if (m.phase === 'sleeps') for (let i = 0; i < ob.count; i++) if (ob.kind[i] === KIND.train && Math.hypot(ob.x[i] - A.x, ob.z[i] - A.z) < ob.hl[i] + 6) { const v = Math.hypot(ob.vx[i], ob.vz[i]); if (v < 0.1) by = true; else if (v > 1.2) goes = true; }
    if (by) m.n[0] = 1; if (m.phase === 'sleeps') { m.talk(A.x, A.z, 'Wake them gently', 2.2); if (m.near(A.x, A.z) < 7 && m.t > m.n[1]) { m.n[1] = m.t + 5; m.sound('snore-small', A.x, A.y + 1.5, A.z); } if (m.n[0] && goes && !by) { m.go('late'); m.sound('gasp', A.x, A.y + 1.5, A.z); if (m.near(A.x, A.z) < 20) { m.say('A student, awake now', 'That was mine! That is always mine.', '', 24); m.finish(); } else m.drop(); } }
    if (m.phase !== 'sleeps') m.turn(A, m.phase === 'late' ? m.h + 0.5 * Math.sin(m.pt * 2) : m.toPlayer(A.x, A.z), 4); show(m, out, 0, A, m.phase === 'sleeps' ? 'arms' : m.phase === 'late' ? (m.pt < 4 ? 'wave' : 'phone') : m.pt < 5 ? 'talk' : 'wait');
  },
};
