// A tourist would like a photo. With you behind the camera, and not so close.
import { ahead, bare, bodyAt, show } from './tools.js';
export default {
  id: 'photo', title: 'The photograph', blurb: 'Forty-one pictures. One of them has a head on it.', hours: [8, 19], at: { on: 'pave', room: 0.8, d: [22, 95] },
  begin(m) { m.a = { A: bodyAt(m.x, m.y, m.z, m.h) }; m.go('asks'); },
  people: () => [{ as: 'tourist', look: bare({ top: { kind: 'tee', color: 0xe8c65a }, headwear: { kind: 'cap', color: 0x3f6b57 } }) }],
  props(kit, m) { m.a.cam = kit.put({ x: m.x, z: m.z, moves: true, far: 30, key: 'camera-small', on: () => m.phase !== 'asks' && !m.over && !!m.hand() }, (p) => { p.box(0.13, 0.085, 0.05, 0, -0.03, 0, 0x33363b, { under: true }); p.tube(0.03, 0.034, 0.045, 8, 0, 0.012, -0.025, 0x1f2124, { rx: -Math.PI / 2 }); p.box(0.13, 0.018, 0.052, 0, 0.05, 0, 0xb9bcc0); }); },
  act(m) {
    const d = m.near(m.x, m.z); m.sound('camera-click');
    if (m.phase === 'asks') { m.holding = 'box'; m.go('shoots'); return { who: 'A tourist', line: 'Would you? With all of the avenue on it. And me. And the sky, if there is room.', note: 'Take a few steps back.' }; }
    if (d < 3.6) return { who: 'A tourist', line: m.n[1]++ ? 'That one is my nose. I like it, but there are three metres more of me.' : 'Farther back, please. I am taller than you think.' };
    m.holding = null; m.gesture('give', 2); m.finish(); m.go('done'); return { who: 'A tourist', line: 'Perfect! Nobody will ever know which city this is.', note: 'You give the camera back before you are asked for another one.' };
  },
  step(m, out) {
    const A = m.a.A, d = m.near(A.x, A.z); m.turn(A, d < 14 ? m.toPlayer(A.x, A.z) : m.h, 4);
    if (m.phase === 'asks') { const q = ahead(A, 0.8); m.talk(q.x, q.z, 'Take a photo'); show(m, out, 0, A, d < 6 ? 'give' : 'wait'); }
    else if (m.phase === 'shoots') { m.talk(A.x, A.z, 'Press the button', 11); show(m, out, 0, A, m.pt % 9 < 5 ? 'wave' : 'cheer'); const h = m.hand(); if (h) out.lift(m.a.cam, h.x, h.y + 0.06, h.z, m.p.h); if (d > 20 || m.away) { m.holding = null; m.say('A tourist', 'The camera! Thank you! Not that far!', 'You put it down where it can be seen.', 60); m.drop(); m.go('done'); } }
    else show(m, out, 0, A, m.pt < 6 ? 'cheer' : 'phone');
  },
};
