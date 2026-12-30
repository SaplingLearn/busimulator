// What passers-by say of their own accord: words only, out of the mouth of whoever happens to be near (nobody is put there for it).
//   const asides = createAsides(random); asides.update(m, how, dt) -> true when somebody has said something
import { KIND } from '../obstacles.js';
export const ASIDES = [
  { id: 'bump', r: 2.2, sound: 'oof', when: (c) => c.bumps >= 2, lines: ['We have met. Just now. Twice.', 'I am not a door. People get that wrong.', 'Do you collect these?', 'That is my good shoulder. The other one you did before.'] },
  { id: 'backwards', r: 7, sound: 'hm', when: (c) => c.back > 5, lines: ['There is a front to you as well, you know.', 'If you want to see where you have been, there are photographs.', 'Mind the future. It is right behind you.'] },
  { id: 'running', r: 5, sound: 'giggle', when: (c) => c.run > 25, lines: ['It has started already. You can slow down.', 'Whatever it is, it is behind you by now.', 'Late? The clock is wrong. It is always wrong.'] },
  { id: 'landed', r: 9, sound: 'gasp', when: (c) => c.flown > 0.5 && c.flown < 5, lines: ['Is there a stop up there?', 'You have a leaf on you. And a gull was asking for you.', 'Most people take the stairs.'] },
];
export function createAsides(random) {
  const next = {}, at = {}; let quiet = 0;
  return { next, update(m, how, dt) {
    if ((quiet -= dt) > 0 || m.away || how.mode !== 'foot') return null; const ob = m.ctx.obstacles;
    for (const A of ASIDES) { if ((next[A.id] ?? 0) > m.ctx.clock.seconds || !A.when(how)) continue;
      for (let i = 0; i < ob.count; i++) if (ob.kind[i] === KIND.person && Math.hypot(ob.x[i] - m.p.x, ob.z[i] - m.p.z) < A.r && Math.abs(ob.y[i] - m.p.y) < 1.5) { const k = at[A.id] ??= Math.floor(random() * A.lines.length); at[A.id]++; next[A.id] = m.ctx.clock.seconds + 240; quiet = 45; m.sound(A.sound, ob.x[i], m.p.y + 1.5, ob.z[i]); return { who: 'A passer-by', line: A.lines[k % A.lines.length] }; } }
    return null;
  } };
}
