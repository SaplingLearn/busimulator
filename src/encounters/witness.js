// Right after you have flown somebody has to tell it to somebody. That is you.
import { ahead, bare, bodyAt, show } from './tools.js';
export default {
  id: 'witness', title: 'The witness', blurb: 'They saw a person fly. You said nothing. You landed badly.', when: (c) => c.flown < 90, weight: 12, at: { on: 'pave', room: 0.6, d: [12, 70] },
  begin(m) { m.a = { A: bodyAt(m.x, m.y, m.z, m.h) }; m.go('stares'); },
  people: () => [{ as: 'witness', look: bare({ top: { kind: 'tee', color: 0x7d5ba6 } }) }],
  act(m) {
    m.sound('gasp', m.x, m.y + 1.5, m.z);
    if (m.phase === 'stares') { m.go('tells'); return { who: 'A witness', line: 'A person! Up there! Flying! With arms! Did you see it?', note: 'You look up as well. There is nobody there now.' }; }
    m.gesture('point', 3); m.finish(); return { who: 'A witness', line: 'About your height. Your jacket, too. You should be careful, you could be mistaken for them.' };
  },
  step(m, out) { const A = m.a.A, d = m.near(A.x, A.z), q = ahead(A, 0.9); m.turn(A, d < 9 ? m.toPlayer(A.x, A.z) : m.h, 4); if (!m.over) m.talk(q.x, q.z, m.phase === 'stares' ? 'Ask what is up' : 'Point somewhere else'); show(m, out, 0, A, m.over ? 'phone' : m.phase === 'tells' && m.pt < 5 ? 'talk' : 'point'); },
};
