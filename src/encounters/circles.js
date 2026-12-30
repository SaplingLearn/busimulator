// Reactions: whoever runs in circles gets a following.
import { bare, bodyAt, createTrail, goTo, show } from './tools.js';
const q = { x: 0, y: 0, z: 0 };
export default {
  id: 'circles', title: 'The tour goes round again', blurb: 'They have paid for the whole round.', hours: [7, 23], react: true, when: (c) => c.turns > 3.2,
  spot(m, how, out) { for (let k = 0; k < 12; k++) { const a = m.random() * 6.28, r = 6 + m.random() * 7, x = m.p.x + Math.cos(a) * r, z = m.p.z + Math.sin(a) * r; if (m.spots.ok(x, z, m.p.y, 0.35) && !m.seen(x, m.p.y, z) && m.spots.line(x, z, m.p.x, m.p.z, 0.28)) { Object.assign(out, { x, y: m.height(x, z, m.p.y), z, h: a }); return true; } } return false; },
  begin(m) { m.a = { A: bodyAt(m.x, m.y, m.z, m.toPlayer(m.x, m.z)), trail: createTrail(200) }; m.a.trail.reset(m.p.x, m.p.y, m.p.z); m.go('joins'); },
  people: () => [{ as: 'tourer', soft: true, look: bare({ top: { kind: 'puffer', color: 0xe8c65a } }) }],
  act(m) { m.finish(); m.gesture('point', 2.5); m.sound('giggle'); return { who: 'Somebody out of breath', line: 'So this is the famous circle. I had pictured it larger. Will there be a gift shop?' }; },
  step(m, out) {
    const A = m.a.A; m.a.trail.push(m.p.x, m.p.y, m.p.z); m.x = A.x; m.z = A.z; m.y = A.y; m.a.trail.at(Math.min(m.p.v < 0.5 ? 1 : 5, m.a.trail.length - 1), q); const g = Math.hypot(q.x - A.x, q.z - A.z);
    if (!m.over && g > 0.4 && m.near(A.x, A.z) > 1.2) { goTo(A, q.x, q.z, Math.min(5.4, 1 + g), m.dt, m.height); if (Math.floor(m.t / 2) !== m.n[1]) { m.n[1] = Math.floor(m.t / 2); m.sound('pant', A.x, A.y + 1.5, A.z); } } else { A.v = 0; m.turn(A, m.toPlayer(A.x, A.z), 5); }
    if (!m.over) { m.talk(A.x, A.z, 'Say that you are the guide', 3); if (!m.n[0] && m.t > 3) { m.n[0] = 1; m.say('Somebody out of breath', 'Is this the tour? Wait for me! Which way is round?'); } if (m.t > 40 || m.d > 30) { if (m.t > 12) m.finish(); else m.drop(); } } out.person(0, A.x, A.z, A.h, A.v > 2.6 ? 'run' : A.v > 0.1 ? 'walk' : m.over && m.t < 4 ? 'cheer' : 'stand', A.v, A.y);
  },
};
