// Tomorrow there is a speech to give. Tonight there are you and a lamp post.
import { ahead, bare, bodyAt, paper, show } from './tools.js';
const SAYS = ['Ladies and gentlemen. No. Friends. No. Ladies, gentlemen and friends. Good?', 'There are three things that matter. The first is time. The second I had this morning.', 'And that is why I say to you, thank you, bus. Sorry. There was a bus. Thank you ALL.'];
export default {
  id: 'speech', title: 'The speech', blurb: 'You were the audience, all of it.', hours: [9, 22], at: { on: 'pave', room: 0.8 },
  begin(m) { m.a = { A: bodyAt(m.x, m.y, m.z, m.h) }; m.go('mumbles'); },
  people: () => [{ as: 'speaker', look: bare({ top: { kind: 'shirt', color: 0xf0ede4 } }) }],
  props(kit, m) { m.a.sheet = kit.put({ x: m.x, z: m.z, moves: true, far: 40, key: 'speech' }, paper); },
  act(m) {
    if (m.phase === 'claps') { m.gesture('cheer', 3); m.sound('applause-one'); m.sound('giggle'); m.finish(); return { who: 'A student with a speech', line: 'A standing ovation! Well, you were standing anyway. I will take it.' }; }
    const k = m.n[0]++; m.sound('voice-speech'); m.go(k >= 2 ? 'claps' : 'speaks'); return { who: 'A student with a speech', line: SAYS[k] };
  },
  step(m, out) {
    const A = m.a.A, d = m.near(A.x, A.z), q = ahead(A, 1); m.turn(A, d < 6 ? m.toPlayer(A.x, A.z) : m.h + 0.6 * Math.sin(m.t * 0.5), 3);
    if (!m.over) m.talk(q.x, q.z, m.phase === 'mumbles' ? 'Listen' : m.phase === 'claps' ? 'Applaud' : 'Go on listening', 2.8);
    show(m, out, 0, A, m.over ? (m.t < 5 ? 'cheer' : 'hold') : m.phase === 'speaks' && m.pt < 5 ? 'talk' : 'hold'); out.lift(m.a.sheet, A.x, A.y, A.z, A.h);
  },
};
