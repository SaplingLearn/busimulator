// Half of a telephone call. The other half must have been something.
import { bare, bodyAt, show } from './tools.js';
const HALF = ['No. No, the OTHER goat.', 'Because it cannot sign for a parcel. We have been through this.', 'And how many of them are in the bath now?', 'Well, then ask the cellist to come down first.', 'Fine. Tell the goat that I am proud of it.'];
export default {
  id: 'phonecall', title: 'Half a telephone call', blurb: 'You will never know about the goat.', hours: [8, 23], at: { on: 'pave', room: 0.6 },
  begin(m) { m.a = { A: bodyAt(m.x, m.y, m.z, m.h) }; m.go('calls'); }, people: () => [{ as: 'caller', look: bare({ top: { kind: 'coat', color: 0x6d4c5e } }) }],
  act(m) { m.gesture('phone', 2.5); return next(m); },
  step(m, out) { const A = m.a.A, d = m.near(A.x, A.z); m.turn(A, m.h + 1.2 * Math.sin(m.t * 0.25), 2); if (!m.over) { m.talk(A.x, A.z, m.n[0] ? 'Tie your shoe again' : 'Tie your shoe, slowly', 3.4); if (d < 5.5 && !m.n[1]) { m.n[1] = 1; m.sound('voice-phone', A.x, A.y + 1.5, A.z); m.say('Somebody on the phone', 'Slowly. From the beginning. Who let it into the lift?'); } } show(m, out, 0, A, m.over ? 'phone' : 'call'); },
};
function next(m) { const k = m.n[0]++; m.sound('voice-phone'); if (k >= HALF.length - 1) m.finish(); return { who: 'Somebody on the phone', line: HALF[Math.min(k, HALF.length - 1)], note: k >= HALF.length - 1 ? 'They hang up. So that is that.' : '' }; }
