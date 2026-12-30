// A very serious pigeon gives a lecture. Everybody takes notes.
import { KINDS, move, newMood, put } from './animals.js';
import { ahead, bare, bodyAt, show } from './tools.js';
export default {
  id: 'lecture', title: 'Introduction to crumbs', blurb: 'You asked a question. It was considered.', hours: [8.5, 19], at: { on: 'pave', room: 1.7, off: 1.6 /* its listeners stand 1.7 m off */, d: [24, 100] },
  begin(m) { const S = bodyAt(m.x, m.y, m.z, m.h); m.a = { P: bodyAt(m.x, m.y + 0.62, m.z, m.h), M: newMood(), l: [-0.8, 0, 0.8].map((r) => { const q = ahead(S, 1.45, r); return bodyAt(q.x, m.y, q.z, m.h + Math.PI + r * 0.4); }) }; m.go('talks'); },
  people: () => [0, 1, 2].map((i) => ({ as: `student-${i}`, look: bare() })),
  props(kit, m) { kit.put({ x: m.x, z: m.z, h: m.h, solid: { r: 0.24 }, key: 'crate', far: 90 }, (p) => { p.box(0.4, 0.62, 0.34, 0, 0, 0, 0xb08a5c); for (const y of [0.14, 0.34, 0.54]) p.box(0.42, 0.025, 0.36, 0, y - 0.05, 0, 0x8a6a42); }); m.a.beast = put(kit, KINDS.pigeon, m.x, m.z, null, 60); m.a.pads = m.a.l.map(() => kit.put({ x: m.x, z: m.z, moves: true, far: 40, key: 'pad' }, (p) => p.box(0.16, 0.012, 0.22, 0, 1.12, -0.35, 0xf4f1e8, { rx: 0.5, under: true }))); },
  act(m) { m.sound('pigeon-coo'); if (m.phase === 'talks') { m.gesture('wave', 2.5); m.go('thinks'); m.hint = ''; return { who: 'The pigeon', line: '...', note: 'It has seen your hand. It is thinking about it.' }; } m.gesture('give', 2); m.finish(); return { who: 'Somebody with a notebook', line: '“Coo.” Did you get that? Will it be in the exam?' }; },
  step(m, out) {
    const { P, M, l, beast, pads } = m.a, ask = m.phase === 'thinks'; m.turn(P, ask ? m.toPlayer(P.x, P.z) : m.h + 0.7 * Math.sin(m.t * 0.4), 4); M.nod = ask && m.pt < 4 ? 0 : 0.35 * Math.max(0, Math.sin(m.t * 3)); M.look = ask ? 0.5 * Math.sin(m.pt * 1.4) : 0.4 * Math.sin(m.t * 0.9); M.wing = m.over && m.t < 1.5 ? 1 : Math.max(0, M.wing - m.dt * 3); M.beat = m.t * 9;
    if (!m.over && (!ask || m.pt > 4)) { if (ask && !m.n[0]) { m.n[0] = 1; m.sound('pigeon-coo', P.x, P.y, P.z); m.say('The pigeon', 'Coo.', 'Three people write that down.'); } m.talk(P.x, P.z, ask ? 'Write it down too' : 'Raise your hand', 3.6); }
    move(out, beast, P, M, m.dt); l.forEach((S, i) => { m.turn(S, m.h + Math.PI + (i - 1) * 0.32, 4); show(m, out, i, S, 'hold'); out.lift(pads[i], S.x, S.y + 0.004 * Math.sin(m.t * 17 + i * 2), S.z, S.h); });
  },
};
