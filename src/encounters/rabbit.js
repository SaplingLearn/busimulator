// At dawn and at dusk there is a rabbit on the lawn. It comes to those who stand still.
import { KINDS, move, newMood, put } from './animals.js';
import { bodyAt, goTo } from './tools.js';

export default {
  id: 'rabbit', title: 'The rabbit on the lawn', blurb: 'You stood still for once.', hours: [4.5, 8.5], at: { on: 'grass', d: [18, 90], room: 0.9 }, weight: 1.6,
  begin(m) { m.a = { S: bodyAt(m.x, m.y, m.z, m.h), M: newMood(), to: null, next: 2 }; m.go('eats'); },
  props(kit, m) { m.a.beast = put(kit, KINDS.rabbit, m.x, m.z, () => m.phase !== 'gone'); },
  act(m) { m.go('comes'); m.hint = ''; m.gesture('stand', 6); return { who: '', line: 'You stand very still. You are a tree. Not a very good one, but it is early.' }; },
  step(m, out) {
    const { S, M } = m.a, d = m.near(S.x, S.z), a = m.a; m.x = S.x; m.z = S.z; m.y = S.y;
    if (m.phase === 'eats') {
      if (d < 9 && m.p.v > 3.6) { m.sound('rabbit-thump'); m.say('', 'The rabbit has gone. It is not fond of people in a hurry.'); m.go('flees'); m.drop(); }
      else { if (d < 6.5) m.talk(S.x, S.z, 'Keep quite still', 6.5); else m.hint = ''; a.next -= m.dt; if (a.next < 0) { a.next = 2 + m.random() * 4; const h = m.random() * 6.28, x = S.x - Math.sin(h) * 0.9, z = S.z - Math.cos(h) * 0.9; a.to = d > 5 && m.spots.grass(x, z) && m.spots.line(S.x, S.z, x, z, 0.2) ? { x, z } : null; } if (a.to) { if (goTo(S, a.to.x, a.to.z, 1.6, m.dt, m.height)) a.to = null; } else S.v = 0; M.nod = 0.5 + 0.1 * Math.sin(m.t * 11); M.look = 0.5 * Math.sin(m.t * 0.5); }
    } else if (m.phase === 'comes') {
      if (m.p.v > 0.6 && m.pt > 0.8) { m.say('', 'You moved. So did the rabbit.'); m.go('flees'); m.drop(); } M.nod = 0.1;
      if (d > 0.75 && m.spots.line(S.x, S.z, S.x + (m.p.x - S.x) * 0.2, S.z + (m.p.z - S.z) * 0.2, 0.15)) goTo(S, m.p.x, m.p.z, m.pt % 1.6 < 0.7 ? 1.7 : 0, m.dt, m.height); else S.v = 0;
      if (d <= 0.78 || m.pt > 14) { S.v = 0; m.go('sniffs'); m.sound('rabbit-sniff', S.x, S.y, S.z); m.finish(); m.say('The rabbit', 'It sniffs at your left shoe, then at your right one. It prefers the left.'); }
    } else if (m.phase === 'sniffs') { S.v = 0; M.nod = 0.35 + 0.12 * Math.sin(m.t * 17); m.turn(S, m.toPlayer(S.x, S.z), 4); if (m.pt > 7 || m.p.v > 2) m.go('flees'); }
    else if (m.phase === 'flees') { const h = m.toPlayer(S.x, S.z) + Math.PI + 0.4 * Math.sin(m.pt * 3), x = S.x - Math.sin(h), z = S.z - Math.cos(h); if (m.pt < 9 && m.spots.line(S.x, S.z, x, z, 0.15)) goTo(S, x, z, 6, m.dt, m.height, 5); else { S.v = 0; if (!m.seen(S.x, S.y, S.z) || d > 60) m.go('gone'); } M.nod = 0; }
    if (m.phase !== 'gone') move(out, a.beast, S, M, m.dt);
  },
};
