// Somebody argues with a vending machine, and wins.
import { ahead, bare, bodyAt, show } from './tools.js';
export default {
  id: 'vending', title: 'The machine gives in', blurb: 'It was a good argument. The machine had no answer.', hours: [8, 24], at: { on: 'pave', room: 1.25, d: [22, 95] },
  begin(m) { const S = bodyAt(m.x, m.y, m.z, m.h), q = ahead(S, -0.55); m.a = { A: bodyAt(q.x, m.y, q.z, m.h), box: ahead(S, 0.62), cans: 0 }; m.go('argues'); },
  people: () => [{ as: 'arguer', look: bare({ top: { kind: 'shirt', color: 0x86a8cc } }) }],
  props(kit, m) {
    kit.put({ ...m.a.box, h: m.h + Math.PI, solid: { w: 0.9, d: 0.72 }, far: 120, key: 'machine' }, (p) => { p.box(0.9, 1.8, 0.7, 0, 0.02, 0, 0x2d6b70); p.box(0.58, 1.12, 0.012, -0.1, 0.58, -0.356, 0x16262a, { glow: 0.2 }); for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) p.box(0.07, 0.13, 0.012, -0.32 + c * 0.11, 0.68 + r * 0.26, -0.365, [0xd8433c, 0xe8c65a, 0x3f9a6a, 0x86a8cc, 0xe2762f][(r + c * 2) % 5], { glow: 0.7 }); p.box(0.14, 0.24, 0.012, 0.33, 0.98, -0.356, 0xd5d8d4); p.box(0.1, 0.04, 0.014, 0.33, 1.16, -0.36, 0x9fe0a0, { glow: 1 }); p.box(0.5, 0.16, 0.012, -0.1, 0.26, -0.356, 0x101415); });
    m.a.can = [0, 1, 2].map((i) => kit.put({ x: m.x, z: m.z, moves: true, far: 40, on: () => m.a.cans > i, key: `can${i}` }, (p) => { p.tube(0.033, 0.033, 0.12, 8, 0, 0, 0, [0xd8433c, 0xe8c65a, 0x3f9a6a][i]); p.tube(0.028, 0.028, 0.004, 8, 0, 0.12, 0, 0xc9cbcc); }));
  },
  act(m) { if (m.phase === 'argues') { m.go('pleads'); m.gesture('point', 2.5); m.sound('voice-angry'); return { who: 'Somebody', line: 'I gave you two dollars. You gave me a light. We both know that this is not a drink.', note: 'You nod at the machine, sternly.' }; } m.hint = ''; m.go('wins'); m.sound('machine-hum', m.a.box.x, m.y + 1, m.a.box.z); return { who: 'Somebody', line: 'And I have a witness now!' }; },
  step(m, out) {
    const a = m.a, A = a.A, d = m.near(A.x, A.z); m.turn(A, (m.phase === 'pleads' && m.pt < 2) || (m.over && d < 4 && m.t < 6) ? m.toPlayer(A.x, A.z) : m.h, 5);
    if (m.phase === 'argues' || m.phase === 'pleads') { m.talk(A.x, A.z, m.phase === 'argues' ? 'Take a side' : 'Nod at the machine once more', 2.4); if (m.phase === 'argues' && d < 9 && !m.n[1]) { m.n[1] = 1; m.sound('voice-angry', A.x, A.y + 1.5, A.z); } }
    if (m.phase === 'wins') { const k = Math.min(3, Math.floor((m.pt - 1) / 0.7) + 1); if (m.pt > 1 && k > a.cans) { a.cans = k; m.sound('can-drop', a.box.x, m.y + 0.3, a.box.z); } if (m.pt > 4 && !m.over) { m.say('Somebody', 'Three! That is an apology. One of them is for you.', 'You decline. It was a matter of principle.'); m.finish(); } }
    for (let i = 0; i < 3; i++) out.lift(a.can[i], a.box.x + Math.sin(m.h) * 0.52 + Math.cos(m.h) * (i - 1) * 0.12, m.y, a.box.z + Math.cos(m.h) * 0.52 - Math.sin(m.h) * (i - 1) * 0.12, 0);
    show(m, out, 0, A, m.over ? (m.t < 6 ? 'cheer' : 'stand') : m.phase === 'wins' ? 'point' : m.t % 7 < 4 ? 'talk' : 'arms');
  },
};
