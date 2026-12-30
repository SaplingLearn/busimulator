// At night somebody goes through the bins, and it is not a student.
import { KINDS, move, newMood, put } from './animals.js';
import { bodyAt, goTo } from './tools.js';

const LID = 0.98;
export default {
  id: 'raccoon', title: 'The night shift at the bins', blurb: 'It shook your hand. The hand has been sticky since.', hours: [20.5, 5], weight: 1.5, at: { on: 'pave', room: 0.7, d: [18, 90] },
  begin(m) { m.a = { S: bodyAt(m.x, m.y + LID, m.z, m.h), M: newMood(), pizza: 'mouth', h: m.h }; m.go('digs'); },
  props(kit, m) {
    kit.put({ x: m.x, z: m.z, h: m.h, solid: { r: 0.3 }, far: 90, key: 'bin' }, (p) => { p.tube(0.24, 0.29, 0.86, 10, 0, 0.03, 0, 0x3c4a44); p.tube(0.31, 0.31, 0.05, 10, 0, 0.86, 0, 0x2b3530); p.tube(0.22, 0.2, 0.07, 10, 0, 0.91, 0, 0x1c2220); p.box(0.16, 0.08, 0.02, 0, 0.6, -0.285, 0xcfd6d0, { under: true }); });
    m.a.beast = put(kit, KINDS.raccoon, m.x, m.z, () => m.phase !== 'gone'); m.a.slice = kit.put({ x: m.x, z: m.z, moves: true, far: 40, on: () => m.phase !== 'gone', key: 'slice' }, (p) => { p.sheet([[0.07, 0, 0.08], [-0.07, 0, 0.08], [-0.004, 0, -0.12], [0.004, 0, -0.12]], 0xe8b84a); p.box(0.15, 0.022, 0.025, 0, -0.008, 0.085, 0xb87c3c, { under: true }); for (const [x, z] of [[0.02, 0.03], [-0.025, 0.045], [0, -0.03]]) p.box(0.026, 0.006, 0.026, x, 0.002, z, 0xb8402f); });
  },
  act(m) { m.finish(); m.gesture('give', 2.2); m.sound('raccoon-chitter'); m.go('shakes'); return { who: 'The raccoon', line: 'It puts the pizza down, shakes your hand, looks you in the eye, and picks the pizza up again.', note: 'You are colleagues now.' }; },
  step(m, out) {
    const a = m.a, S = a.S, M = a.M, d = m.near(m.x, m.z), from = m.spot;
    if (m.phase === 'digs') { M.sit = 0; M.nod = 0.8 + 0.25 * Math.sin(m.t * 7); M.wag = 0.4 * Math.sin(m.t * 2); if (!m.n[1] || m.t > m.n[1]) { m.n[1] = m.t + 4 + m.random() * 5; m.sound('bin-rattle'); } if (d < 5) { m.go('looks'); m.sound('raccoon-chitter'); m.say('A raccoon', 'It looks up. It has been doing this job for longer than you have been here.'); } }
    else if (m.phase === 'looks' || m.phase === 'shakes') { M.sit = Math.min(1, M.sit + m.dt * 3); M.paws = m.phase === 'shakes' && m.pt < 3 ? 0.8 + 0.2 * Math.sin(m.pt * 12) : M.sit; M.nod *= 0.9; M.wag = 0.3 * Math.sin(m.t * 1.3); m.turn(S, m.toPlayer(S.x, S.z), 4); if (m.phase === 'looks') m.talk(m.x, m.z, 'Shake hands', 1.9); if ((m.phase === 'shakes' && m.pt > 5) || (d > 9 && m.pt > 6)) { if (d > 9) m.drop(); m.go('down'); const h = m.toPlayer(from.x, from.z) + Math.PI; a.to = null; for (let k = 0; k < 9 && !a.to; k++) for (const r of [18, 10, 5]) { const w = h + (k & 1 ? 1 : -1) * k * 0.35, x = from.x - Math.sin(w) * r, z = from.z - Math.cos(w) * r, x0 = from.x - Math.sin(w) * 0.65, z0 = from.z - Math.cos(w) * 0.65; if (m.spots.line(x0, z0, x, z, 0.2)) { a.to = { x, z, x0, z0 }; break; } } a.to ??= { x: from.x, z: from.z, x0: from.x, z0: from.z }; } }
    else if (m.phase === 'down') { M.sit = M.paws = Math.max(0, M.sit - m.dt * 5); const u = Math.min(1, m.pt / 0.5); S.x = from.x + (a.to.x0 - from.x) * u; S.z = from.z + (a.to.z0 - from.z) * u; S.y = from.y + LID * (1 - u * u); S.h = Math.atan2(from.x - a.to.x, from.z - a.to.z); if (u >= 1) m.go('off'); }
    else if (m.phase === 'off') { if (goTo(S, a.to.x, a.to.z, 1.9, m.dt, m.height)) { M.sit = Math.min(1, M.sit + m.dt * 3); if (!m.seen(S.x, S.y, S.z)) m.go('gone'); } }
    if (m.phase === 'gone') return; move(out, a.beast, S, M, m.dt); const up = m.phase === 'shakes' && m.pt < 3, q = M.paws > 0.5 && !up ? a.beast.hands : a.beast.mouth, f = M.paws > 0.5 ? 0.02 : 0.05; if (up) out.lift(a.slice, S.x - Math.sin(S.h) * 0.2, S.y + 0.02, S.z - Math.cos(S.h) * 0.2, S.h + 0.3); else out.lift(a.slice, q.x - Math.sin(S.h) * f, q.y + (M.paws > 0.5 ? 0.025 : 0), q.z - Math.cos(S.h) * f, S.h + 0.3, -0.25);
  },
};
