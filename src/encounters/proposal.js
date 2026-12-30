// On the bridge somebody has a small box, a big question, and no idea when to begin.
import { bare, bodyAt, goTo, show } from './tools.js';
export default {
  id: 'proposal', title: 'The question on the bridge', blurb: 'You nodded. That was all it took.', hours: [16.5, 22], weight: 1.6,
  at: { on: 'path', room: 0.35, d: [16, 110], zones: [[-262, -190, 40, 6], [-262, -270, 60, 6], [-262, -240, 60, 6], [706, -147, 14], [77, -39, 14]] },
  begin(m) { const c = Math.cos(m.h) * 0.45, s = -Math.sin(m.h) * 0.45; m.a = { A: bodyAt(m.x + c, m.y, m.z + s, m.h), B: null }; const A = m.a.A; for (const r of [6, 4.5, 3.5]) if (!m.a.B) { const x = A.x - Math.sin(m.h) * r, z = A.z - Math.cos(m.h) * r; if (m.spots.line(A.x, A.z, x, z, 0.25)) m.a.B = bodyAt(x, m.height(x, z, m.y), z, m.h); } m.go('dares'); return !!m.a.B && m.spots.free.isFree(A.x, A.z, 0.25, A.y + 0.28, A.y + 1.7); },
  people: () => [{ as: 'asks', soft: true, look: bare({ top: { kind: 'shirt', color: 0xf0ede4 } }) }, { as: 'is-asked', soft: true, look: bare({ top: { kind: 'coat', color: 0xb8402f } }) }],
  props(kit, m) { m.a.box = kit.put({ x: m.x, z: m.z, moves: true, far: 40, key: 'ring' }, (p) => { p.box(0.07, 0.05, 0.07, 0, 1.14, -0.42, 0x7a2230, { under: true }); p.box(0.07, 0.05, 0.012, 0, 1.19, -0.39, 0x7a2230, { rx: 0.3 }); p.box(0.02, 0.02, 0.02, 0, 1.19, -0.42, 0xf6f2e2, { glow: 0.6 }); }); },
  act(m) { m.gesture('wave', 1.5); m.go('walks'); m.hint = ''; m.sound('breath'); return { who: 'Somebody with a small box', line: 'Now? Is it now? You nodded. That was a nod. All right. Now.' }; },
  step(m, out) {
    const { A, B } = m.a, d = m.near(A.x, A.z); let pa = 'give', pb = 'stand';
    if (m.phase === 'dares') { m.turn(A, d < 5 ? m.toPlayer(A.x, A.z) : m.h, 4); pa = d < 5 ? 'talk' : 'wait'; m.talk(A.x, A.z, 'Nod', 2.4); if (d < 4 && !m.n[0]) { m.n[0] = 1; m.say('Somebody with a small box', 'Psst. When would you do it? Before the bus, or after the bus?'); } }
    else if (m.phase === 'walks') { const dx = A.x - B.x, dz = A.z - B.z, l = Math.hypot(dx, dz) || 1; if (goTo(A, B.x + (dx / l) * 1.05, B.z + (dz / l) * 1.05, 1.1, m.dt, m.height) || m.pt > 12) { A.v = 0; m.go('asks'); m.say('Somebody with a small box', 'I had a speech. It was good. It is gone. Will you?', '', 25); } }
    else if (m.phase === 'asks') { m.turn(B, Math.atan2(B.x - A.x, B.z - A.z), 5); if (m.pt > 4.5) { m.sound('cheer', B.x, B.y + 1.5, B.z); m.go('yes'); m.say('The other one', 'Yes! Yes. I saw the box on Tuesday. Yes!', 'You were a witness. You nodded.', 25); m.finish(); m.gesture('cheer', 3); } }
    else { pa = m.pt % 12 < 7 ? 'cheer' : 'talk'; pb = m.pt % 12 < 8 ? 'cheer' : 'clap'; }
    show(m, out, 0, A, pa); show(m, out, 1, B, pb); if (m.phase !== 'yes') out.lift(m.a.box, A.x, A.y - (pa === 'give' ? 0 : 0.12), A.z, A.h); else out.lift(m.a.box, B.x, B.y - 0.1, B.z, B.h);
  },
};
