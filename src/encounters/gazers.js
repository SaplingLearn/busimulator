// Reactions: he flies low, and people look up. One drops a sandwich. One has seen nothing.
import { bare, bodyAt, show } from './tools.js';
const N = 4;
export default {
  id: 'gazers', title: 'Do not look up', blurb: 'One sandwich was lost.', hours: [7, 23], react: true, mode: 'air', anyMode: true, when: (c) => c.low > 2.5,
  spot(m, how, out) { const y = m.height(m.p.x, m.p.z), v = m.ctx.player.velocity, h = m.p.v > 1 ? Math.atan2(-v.x, -v.y) : m.p.h; return m.spots.find({ on: 'pave', room: 0.7, d: [14, 60], seen: true }, { x: m.p.x, y, z: m.p.z }, h, m.random, out); },
  begin(m) { m.a = { l: [], y: 1.2, fell: 0 }; for (let k = 0; k < 24 && m.a.l.length < N; k++) { const a = k * 2.4, r = 0.4 * k * 0.6, x = m.x + Math.cos(a) * r, z = m.z + Math.sin(a) * r; if (m.a.l.every((S) => Math.hypot(S.x - x, S.z - z) > 1.1) && m.spots.ok(x, z, m.y, 0.35) && m.spots.offWalk(x, z) > 0.95) m.a.l.push(bodyAt(x, m.height(x, z, m.y), z, a)); } m.go('look'); return m.a.l.length === N; },
  people: () => [{ as: 'g-points', look: bare() }, { as: 'g-sandwich', look: bare() }, { as: 'g-films', look: bare() }, { as: 'g-nothing', look: bare({ top: { kind: 'coat', color: 0x4a4f57 } }) }],
  props(kit, m) { m.a.food = kit.put({ x: m.x, z: m.z, moves: true, far: 60, key: 'sandwich' }, (p) => { p.box(0.15, 0.022, 0.12, 0, 0, 0, 0xe0b878, { under: true }); p.box(0.16, 0.012, 0.13, 0, 0.022, 0, 0x6fae4a); p.box(0.15, 0.014, 0.12, 0.004, 0.034, 0, 0xd8433c); p.box(0.15, 0.024, 0.12, 0, 0.048, 0, 0xe8c48a); }); },
  act(m) { m.finish(); m.sound('hm'); return { who: 'Somebody who has seen nothing', line: 'A person? In the air? No. There was a large bird. In sneakers. I do not wish to discuss it.' }; },
  step(m, out) {
    const { l } = m.a, [A, B, C, D] = l, t = m.t; if (!m.n[0] && t > 0.6) { m.n[0] = 1; m.sound('gasp', A.x, A.y + 1.6, A.z); } if (t > 1.1 && !m.over) { if (!m.n[1]) { m.n[1] = 1; m.sound('splat', B.x, B.y, B.z); } }
    for (const S of l) m.turn(S, S === D ? m.toPlayer(S.x, S.z) + Math.PI : m.flying || S !== B ? m.toPlayer(S.x, S.z) : S.h, 4);
    show(m, out, 0, A, m.flying ? 'point' : 'talk'); show(m, out, 1, B, t < 1.1 ? 'give' : m.flying ? 'arms' : 'wait'); show(m, out, 2, C, 'phone'); show(m, out, 3, D, 'wait');
    m.a.fell = t > 1.1 ? Math.min(1.1, m.a.fell + m.dt * (1.5 + m.a.fell * 5)) : 0; const f = 0.42; out.lift(m.a.food, B.x - Math.sin(B.h) * f * (m.a.fell ? 0 : 1) - (m.a.fell ? Math.sin(m.n[2]) * f : 0), B.y + 1.12 - m.a.fell, B.z - Math.cos(B.h) * f * (m.a.fell ? 0 : 1) - (m.a.fell ? Math.cos(m.n[2]) * f : 0), m.n[2], m.a.fell > 0 && m.a.fell < 1.1 ? m.a.fell * 4 : 0); if (!m.a.fell) m.n[2] = B.h;
    if (!m.over && !m.flying) m.talk(D.x, D.z, 'Ask what they saw', 2.4); else m.hint = '';
  },
};
