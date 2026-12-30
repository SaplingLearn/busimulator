// A balloon has got away. It is just out of reach, and it knows.
import { ahead, bare, bodyAt, show } from './tools.js';
export default {
  id: 'balloon', title: 'The balloon', blurb: 'It came down for you. It was tired of the view.', hours: [8, 21], at: { on: 'pave', room: 0.9, d: [24, 100] }, anyMode: true,
  begin(m) { m.a = { A: bodyAt(m.x, m.y, m.z, m.h), b: { x: m.x + 0.6, y: m.y + 5.6, z: m.z + 0.5 } }; m.go('up'); },
  people: () => [{ as: 'balloon-owner', look: bare({ top: { kind: 'tee', color: 0x3f9a6a } }) }],
  props(kit, m) { m.a.ball = kit.put({ x: m.x, z: m.z, moves: true, far: 150, key: 'balloon' }, (p) => { p.ball(0.24, 0, 1.3, 0, 0xd8433c, { sy: 1.2, n: 10 }); p.tube(0.035, 0.012, 0.05, 6, 0, 0.97, 0, 0xb8322c); p.pole([0, 0, 0], [0.02, 0.5, 0.01], 0.006, 0xf2efe6); p.pole([0.02, 0.5, 0.01], [0, 0.98, 0], 0.006, 0xf2efe6); }); },
  act(m) {
    if (m.phase === 'up') { if (m.away || m.a.b.y - m.p.y < 2.1) return grab(m); m.go('wanted'); return { who: 'Somebody with an empty hand', line: 'My balloon! It is not even angry with me. It just left. Can you reach it?', note: m.ctx.player?.canFly ? 'You could fly. Or wait: it is sinking.' : 'It is sinking a little. Wait under the string.' }; }
    if (m.phase === 'wanted') return grab(m);
    m.holding = null; m.gesture('give', 2); m.sound('giggle'); m.finish(); m.go('back'); return { who: 'Somebody with a balloon', line: 'You are back! Both of you. I shall hold on more, and worry less.' };
  },
  step(m, out) {
    const { A, b } = m.a, d = m.near(A.x, A.z), q = ahead(A, 0.9), sway = 0.25 * Math.sin(m.t * 0.8);
    if (m.phase === 'back') { b.x = A.x + Math.cos(A.h) * 0.25 - Math.sin(A.h) * 0.3; b.z = A.z - Math.sin(A.h) * 0.25 - Math.cos(A.h) * 0.3; b.y = A.y + 1.05; }
    else if (m.phase === 'has') { const h = m.hand(); if (h) { b.x = h.x; b.y = h.y; b.z = h.z; } else { b.x = m.p.x; b.y = m.p.y + 1; b.z = m.p.z; } }
    else if (m.phase === 'wanted' && !m.away) b.y = Math.max(m.y + 1.35, b.y - m.dt * (m.near(b.x, b.z) < 6 ? 0.42 : 0.15));
    const close = m.near(b.x, b.z), dy = b.y - m.p.y, reach = m.flying ? Math.abs(dy + 0.3) < 1.7 && close < 1.6 : dy < 2.1 && close < 2;
    if (m.phase === 'has') { m.talk(m.away ? 1e9 : q.x, q.z, 'Give the balloon back'); if (m.d > 90) { m.holding = null; m.drop(); m.go('up'); } } else if (m.over) m.hint = ''; else if (reach) m.talk(b.x, b.z, 'Take the string', 2.4); else if (m.phase === 'up') m.talk(q.x, q.z, 'Look up'); else m.hint = '';
    m.turn(A, m.phase === 'up' && d > 7 ? m.h : m.toPlayer(A.x, A.z), 4); show(m, out, 0, A, m.phase === 'back' ? (m.pt < 4 ? 'cheer' : 'give') : m.phase === 'has' ? 'wave' : d < 5 ? 'talk' : 'point');
    out.lift(m.a.ball, b.x + (m.phase === 'has' || m.phase === 'back' ? 0 : sway), b.y + 0.06 * Math.sin(m.t * 1.7), b.z, m.t * 0.3, 0.1 * Math.sin(m.t * 1.1), 0.08 * Math.sin(m.t * 0.9));
  },
};
function grab(m) { m.holding = 'cup'; m.sound('balloon-squeak', m.a.b.x, m.a.b.y, m.a.b.z); m.go('has'); return { who: 'The balloon', line: m.flying ? 'You met it halfway. It bobs. That is a yes.' : 'It lets itself be taken by the string, as if that had been its own idea.', note: 'Take it back to its person.' }; }
