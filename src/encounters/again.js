// Somebody with a suitcase stands there. A hundred metres on they stand there again. And again.
import { ahead, bare, bodyAt, show } from './tools.js';
export default {
  id: 'again', title: 'Three times the same suitcase', blurb: 'One of you was following the other. It was never settled.', hours: [7, 22], at: { on: 'pave', room: 0.7, d: [22, 80] },
  begin(m) { m.a = { A: bodyAt(m.x, m.y, m.z, m.h), n: 1, tries: 0 }; m.go('stands'); }, people: () => [{ as: 'suitcase', look: bare({ top: { kind: 'coat', color: 0x3f7a78 }, headwear: { kind: 'bucket', color: 0xe8c65a } }) }],
  props(kit, m) { m.a.bag = kit.put({ x: m.x, z: m.z, moves: true, far: 80, key: 'suitcase' }, (p) => { p.box(0.42, 0.58, 0.24, 0, 0.05, 0, 0xc8573a); for (const x of [-0.12, 0.12]) p.box(0.03, 0.585, 0.25, x, 0.05, 0, 0x8f3b28); for (const e of [-1, 1]) { p.box(0.04, 0.05, 0.2, e * 0.16, 0, 0, 0x26272b); p.pole([e * 0.09, 0.62, 0.08], [e * 0.09, 0.95, 0.08], 0.009, 0x9ea3a6); } p.box(0.22, 0.03, 0.03, 0, 0.94, 0.08, 0x26272b); }); },
  act(m) { const n = m.a.n; m.sound(n > 2 ? 'gasp' : 'hm'); if (n > 2) { m.gesture('wave', 2); m.finish(); } m.a.spoke = n; return { who: 'Somebody with a suitcase', line: n === 1 ? 'Is this the way to the station? No, do not tell me. I want to find it myself.' : n === 2 ? 'Oh. You again. I have been walking away from here for ten minutes.' : 'Are you following me? Because then I have been following you. Whose idea was this?' }; },
  step(m, out) {
    const a = m.a, A = a.A, d = m.near(A.x, A.z), q = ahead(A, 0.9); if (d < 9) a.near = true;
    if (a.near && !m.over && a.n < 3 && d > 24 && !m.away && m.t > (a.next ?? 0) && (!m.seen(A.x, A.y, A.z) || d > 60)) { a.next = m.t + 0.7; const P = m.ctx.player, v = P.velocity, h = m.p.v > 0.4 ? Math.atan2(-v.x, -v.y) : m.p.h, s = a.spot ??= {}; if (m.spots.find({ on: 'pave', room: 0.7, d: [24, 90] }, m.p, h, m.random, s)) { Object.assign(A, { x: s.x, y: s.y, z: s.z, h: s.h }); m.x = s.x; m.y = s.y; m.z = s.z; m.t = 0; a.next = 0; a.n++; a.near = false; } }
    m.turn(A, d < 7 ? m.toPlayer(A.x, A.z) : m.h, 4); if (!m.over && a.spoke !== a.n) m.talk(q.x, q.z, a.n === 1 ? 'Can I help?' : a.n === 2 ? 'Hello again' : 'Say something', 2.4); else m.hint = ''; show(m, out, 0, A, a.n > 2 && d < 8 ? 'talk' : 'wait'); out.lift(a.bag, A.x + Math.cos(A.h) * 0.5, A.y, A.z - Math.sin(A.h) * 0.5, A.h);
  },
};
