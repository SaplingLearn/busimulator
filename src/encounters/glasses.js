// A professor is looking for the glasses. You can see them.
import { ahead, bare, bodyAt, show } from './tools.js';
export default {
  id: 'glasses', title: 'The glasses', blurb: 'They were on the very top of the list.', hours: [8, 20], at: { on: 'pave', room: 0.7 },
  begin(m) { m.a = { A: bodyAt(m.x, m.y, m.z, m.h) }; m.go('looks'); }, people: () => [{ as: 'professor', look: bare({ top: { kind: 'blazer', color: 0x6b5a48 }, hair: { style: 'short', color: 0xb9b5ae }, headwear: null, glasses: null }) }],
  props(kit, m) { m.a.pair = kit.put({ x: m.x, z: m.z, moves: true, far: 30, key: 'glasses' }, (p) => { for (const e of [-1, 1]) { const n = 8, r = 0.026; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, b = ((i + 1) / n) * 6.283; p.pole([e * 0.034 + Math.cos(a) * r, Math.sin(a) * r, 0], [e * 0.034 + Math.cos(b) * r, Math.sin(b) * r, 0], 0.0035, 0x22201e); } p.pole([e * 0.06, 0.008, 0], [e * 0.076, 0.004, 0.12], 0.003, 0x22201e); } p.pole([-0.01, 0.006, 0], [0.01, 0.006, 0], 0.003, 0x22201e); }); },
  act(m) { if (m.phase === 'looks') { m.go('asks'); m.sound('hm'); return { who: 'A professor', line: 'You have not seen a pair of glasses? I would describe them, but I would need them for that.' }; } m.gesture('point', 3); m.sound('oh'); m.sound('giggle'); m.go('found'); m.finish(); return { who: 'A professor', line: 'On my... Ah. Excellent. A result. We shall say that we found them together.' }; },
  step(m, out) {
    const A = m.a.A, d = m.near(A.x, A.z), q = ahead(A, 0.9), look = m.phase === 'looks'; m.turn(A, look && d > 3 ? m.h + 1.7 * Math.sin(m.t * 0.6) : m.toPlayer(A.x, A.z), 3); if (!m.over) m.talk(q.x, q.z, look ? 'Can I help?' : 'Point at their head', 2.5); show(m, out, 0, A, m.over ? 'cheer' : look ? 'wait' : 'talk');
    const up = m.over && m.t > 1.2 ? 1.62 : 1.775, f = m.over && m.t > 1.2 ? 0.125 : 0.03; out.lift(m.a.pair, A.x - Math.sin(A.h) * f, A.y + up, A.z - Math.cos(A.h) * f, A.h, up > 1.7 ? 0.35 : 0);
  },
};
