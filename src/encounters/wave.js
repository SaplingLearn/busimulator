// Somebody waves at you like an old friend. The old friend stands behind you.
import { bare, bodyAt, show } from './tools.js';
export default {
  id: 'wave', title: 'Somebody you do not know', blurb: 'You waved back. It is done now.', hours: [7, 22], at: { on: 'pave', room: 0.6, d: [24, 100] },
  begin(m) { m.a = { A: bodyAt(m.x, m.y, m.z, m.h), B: null }; m.go('looks'); },
  people: (m) => [{ as: 'waver', look: bare({ top: { kind: 'tee', color: 0xc8573a } }) }, { as: 'waved-at', look: bare({ top: { kind: 'tee', color: 0x3f6fae } }), on: () => !!m.a.B, soft: true }],
  act(m) {
    m.gesture('wave', 2.4); m.hint = ''; const A = m.a.A, dx = m.p.x - A.x, dz = m.p.z - A.z, d = Math.hypot(dx, dz) || 1; m.go('oh'); m.sound('oh');
    for (const r of [6, 4.5, 3, 8]) for (const s of [1.1, -1.1, 0, 2, -2]) { const x = m.p.x + (dx / d) * r - (dz / d) * s, z = m.p.z + (dz / d) * r + (dx / d) * s; if (!m.a.B && m.spots.ok(x, z, m.p.y, 0.35)) m.a.B = bodyAt(x, m.height(x, z, m.p.y), z, m.toPlayer(x, z)); }
    return { who: 'Somebody', line: m.a.B ? 'Hi! Hello! Oh. No. The person behind you.' : 'Hi! Hello! Oh. You are not Priya. You wave like Priya.' };
  },
  step(m, out) {
    const { A, B } = m.a, d = m.near(A.x, A.z); m.turn(A, d < 26 ? m.toPlayer(A.x, A.z) : m.h, 4);
    if (m.phase === 'looks') { show(m, out, 0, A, d < 24 ? 'wave' : 'stand'); if (d < 22 && !m.n[0]) { m.n[0] = 1; m.sound('hey', A.x, A.y + 1.5, A.z); } if (d < 13) m.talk(A.x, A.z, 'Wave back', 13); else m.hint = ''; }
    else { show(m, out, 0, A, m.pt < 2 ? 'stand' : m.pt < 9 ? 'wave' : 'talk'); if (B) { if (m.pt > 2.5) { m.turn(B, Math.atan2(B.x - A.x, B.z - A.z), 3); } show(m, out, 1, B, m.pt > 1 && m.pt < 8 ? 'wave' : 'stand'); } if (m.pt > 4.5 && !m.over) { m.say(B ? 'The person behind you' : 'Somebody', B ? 'Nice wave, by the way.' : 'Keep it up, though. It is a good wave.'); m.sound('giggle'); m.finish(); } }
  },
};
