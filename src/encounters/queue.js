// Six people stand in line. For what? The one in front will know.
import { bare, bodyAt, show } from './tools.js';
const N = 6, GAP = 0.95, TELLS = ['I think it is for bagels. I do not even like bagels.', 'It was shorter when I came. That is a good sign. Or a bad one.', 'I saw a line, and I thought: finally, a plan.', 'My roommate is keeping a place for me in another one.', 'Shh. It moved.'];
export default {
  id: 'queue', title: 'The line', blurb: 'It was the best organised thing you saw all day.', hours: [8, 21], at: { on: 'pave', room: 0.7, d: [22, 100] },
  begin(m) { let h = null; for (let k = 0; k < 16 && h === null; k++) { const a = (k / 16) * 6.283, L = GAP * (N - 1); let ok = true; for (let i = 1; i < N && ok; i++) { const x = m.x + Math.sin(a) * GAP * i, z = m.z + Math.cos(a) * GAP * i; ok = m.spots.ok(x, z, m.y, 0.35) && m.spots.offWalk(x, z) > 0.9; } if (ok && L) h = a; } if (h === null) return false; m.a = { l: Array.from({ length: N }, (_, i) => bodyAt(m.x + Math.sin(h) * GAP * i, m.y, m.z + Math.cos(h) * GAP * i, h)), h }; m.go('stands'); return true; },
  people: () => Array.from({ length: N }, (_, i) => ({ as: `line-${i}` })),
  act(m) {
    if (m.phase === 'asked' && m.a.front) { m.go('knows'); m.sound('oh'); m.finish(); return { who: 'The first in line', line: 'I stopped to tie my shoe. When I got up, they were all here. I did not want to disappoint them.' }; }
    m.go('asked'); m.sound('voice-whisper'); const k = m.n[0]++ % TELLS.length; return { who: 'Somebody in the line', line: TELLS[k], note: k ? '' : 'Perhaps the one in front knows.' };
  },
  step(m, out) {
    const l = m.a.l, F = l[0]; let near = l[N - 1], d0 = 99; for (const S of l) { const d = m.near(S.x, S.z); if (d < d0) { d0 = d; near = S; } }
    m.a.front = near === F; if (!m.over) m.talk(near.x, near.z, near === F ? 'Ask what is at the front' : 'Ask what the line is for', 1.7);
    l.forEach((S, i) => { m.turn(S, S === near && d0 < 2.2 ? m.toPlayer(S.x, S.z) : m.a.h + (i % 3 === 1 ? 0.15 * Math.sin(m.t * 0.3 + i) : 0), 4); show(m, out, i, S, S === near && d0 < 2 ? 'talk' : m.over && m.t < 6 ? (i % 2 ? 'clap' : 'cheer') : i % 3 === 2 ? 'phone' : 'wait'); });
  },
};
