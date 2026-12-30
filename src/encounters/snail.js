// After the rain a snail sets out for the other side of the sidewalk. It will be there on Thursday.
import { ahead } from './tools.js';
export default {
  id: 'snail', title: 'The snail with an appointment', blurb: 'You saved it two days.', when: (c) => c.wet > 0.3, at: { on: 'pave', room: 0.6, d: [10, 60], seen: true },
  begin(m) { m.a = { S: { x: m.x, y: m.y, z: m.z, h: m.h }, to: null }; for (let k = 0; k < 12 && !m.a.to; k++) { const h = m.random() * 6.28, x = m.x - Math.sin(h) * 2.6, z = m.z - Math.cos(h) * 2.6; if (m.spots.line(m.x, m.z, x, z, 0.2)) { m.a.to = { x, z }; m.a.S.h = h; } } m.go('creeps'); return !!m.a.to; },
  props(kit, m) {
    m.a.snail = kit.put({ x: m.x, z: m.z, moves: true, far: 26, key: 'snail' }, (p) => { const B = 0xb7a184; p.box(0.035, 0.018, 0.15, 0, 0, 0, B); p.box(0.03, 0.045, 0.03, 0, 0.01, -0.07, B); for (const e of [-1, 1]) { p.pole([e * 0.008, 0.05, -0.08], [e * 0.018, 0.095, -0.095], 0.003, B); p.box(0.009, 0.009, 0.009, e * 0.018, 0.092, -0.095, 0x2a2220); } p.tube(0.05, 0.05, 0.045, 10, -0.0225, 0.062, 0.012, 0x9a5b34, { rz: -Math.PI / 2 }); p.tube(0.032, 0.032, 0.056, 9, -0.028, 0.064, 0.012, 0xd29a5c, { rz: -Math.PI / 2 }); p.tube(0.014, 0.014, 0.064, 7, -0.032, 0.066, 0.012, 0x7a4526, { rz: -Math.PI / 2 }); });
    m.a.sign = kit.put({ x: m.x, z: m.z, moves: true, faces: true, far: 30, on: () => m.phase === 'creeps', key: 'here' }, (p) => { p.sheet([[0.05, 0.05, 0], [0, 0, 0], [-0.05, 0.05, 0], [0, 0.03, 0]], 0xffffff, { glow: 0.7 }); });
  },
  act(m) { if (m.phase === 'creeps') { m.holding = 'cup'; m.sound('snail-pop'); m.go('carried'); return { who: 'The snail', line: 'It goes in. After a while one eye comes out, and then the other, to see what is keeping the first.', note: 'Carry it over. It was heading that way.' }; } m.holding = null; const S = m.a.S; S.x = m.a.to.x; S.z = m.a.to.z; S.y = m.height(S.x, S.z, m.y); m.go('there'); m.sound('snail-pop'); m.finish(); return { who: 'The snail', line: 'It looks about. It is early. It has not been early before.' }; },
  step(m, out) {
    const { S, to, snail, sign } = m.a;
    if (m.phase === 'creeps') { S.x -= Math.sin(S.h) * 0.004 * m.dt; S.z -= Math.cos(S.h) * 0.004 * m.dt; m.talk(S.x, S.z, 'Pick up the snail', 1.5); }
    else if (m.phase === 'carried') { const h = m.hand(), q = h ?? ahead({ x: m.p.x, z: m.p.z, h: m.p.h }, 0.3); S.x = q.x; S.z = q.z; S.y = (h ? h.y : m.p.y + 1) - 0.01; S.h = m.p.h; m.talk(to.x, to.z, 'Set it down here', 1.7); if (m.d > 40 || m.away) { m.holding = null; S.x = to.x; S.z = to.z; S.y = m.height(to.x, to.z, m.y); m.go('there'); m.drop(); } }
    else S.h += m.dt * 0.03;
    out.lift(snail, S.x, S.y, S.z, S.h, 0, 0, 1 + 0.08 * Math.sin(m.t * 1.6)); out.prop(sign, S.x, 0.26 + 0.03 * Math.sin(m.t * 3), S.z);
  },
};
