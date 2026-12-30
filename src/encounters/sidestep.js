// You step left. They step left. You step right. It is a dance, and nobody has asked for it.
import { bare, bodyAt, goTo, show } from './tools.js';
export default {
  id: 'sidestep', title: 'After you. No, after you', blurb: 'Four steps to the side, none forward.', hours: [7, 23], at: { on: 'path', room: 0.7, d: [18, 60] },
  begin(m) { m.a = { A: bodyAt(m.x, m.y, m.z, m.h), side: 1, off: 0, ax: 0, az: 0 }; m.go('comes'); },
  people: () => [{ as: 'sidestepper', soft: true, look: bare({ top: { kind: 'tee', color: 0xe2762f } }) }],
  act(m) { m.gesture('stand', 2); m.go('passes'); m.sound('giggle'); m.finish(); return { who: 'Somebody', line: 'Thank you for the dance. Same time tomorrow?' }; },
  step(m, out) {
    const a = m.a, A = a.A, d = m.near(A.x, A.z), P = m.p; m.x = A.x; m.z = A.z; m.y = A.y;
    if (m.phase === 'comes') { if (d < 24 && d > 2.2) { const dx = (P.x - A.x) / d, dz = (P.z - A.z) / d, x = A.x + dx * 0.5, z = A.z + dz * 0.5; if (m.spots.line(A.x, A.z, x, z, 0.25, A.y)) goTo(A, x, z, 1.35, m.dt, m.height); else A.v = 0; } else A.v = 0; if (d <= 2.25) { m.go('dances'); a.ax = A.x; a.az = A.z; m.n[0] = 0; m.sound('oh'); m.say('Somebody', 'Sorry. After you. Oh. Sorry.'); } if (m.pt > 60) m.drop(); }
    else if (m.phase === 'dances') { // to one side and back, whatever you do
      const h = m.toPlayer(A.x, A.z), beat = Math.floor(m.pt / 0.9); if (beat !== m.n[0]) { m.n[0] = beat; a.side = -a.side; if (beat % 2) m.sound('hm', A.x, A.y + 1.5, A.z); } const x = a.ax + Math.cos(h) * 0.42 * a.side, z = a.az - Math.sin(h) * 0.42 * a.side; if (m.spots.free.isFree(x, z, 0.25, A.y + 0.28, A.y + 1.6)) goTo(A, x, z, 1.2, m.dt, m.height, 0); m.turn(A, h, 8); m.talk(A.x, A.z, 'Stand still', 3.2); if (d > 5) { m.go('passes'); m.finish(); }
    } else { A.v = 0; m.turn(A, m.pt < 3 ? m.toPlayer(A.x, A.z) : A.h, 4); }
    show(m, out, 0, A, m.phase === 'passes' && m.pt < 3 ? 'wave' : 'stand');
  },
};
