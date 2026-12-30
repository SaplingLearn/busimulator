// Somebody has walked into a lamp post, politely, and apologised to it.
import { bare, bodyAt, show } from './tools.js';
export default {
  id: 'sorry', title: 'The lamp post accepts the apology', blurb: 'They acted as if nothing had happened. So did the post.', hours: [7, 23],
  spot(m, how, out) {
    const L = m.ctx.cityLights?.lamps; if (!L) return false; const n = L.length / 4; for (let k = 0; k < 40; k++) { const i = Math.floor(m.random() * n) * 4, x = L[i], z = L[i + 1], d = m.near(x, z); if (d < 16 || d > 95) continue; for (let q = 0; q < 6; q++) { const h = m.random() * 6.283, X = x + Math.sin(h) * 0.62, Z = z + Math.cos(h) * 0.62, y = m.height(X, Z, m.p.y); if (Math.abs(y - m.p.y) > 2 || !m.spots.ok(X, Z, y, 0.31) || m.spots.offWalk(X, Z) < 0.95 || !m.spots.joined(X, Z, y) || (d < 70 && m.seen(X, y, Z))) continue; Object.assign(out, { x: X, y, z: Z, h }); return true; } } return false;
  },
  begin(m) { m.a = { A: bodyAt(m.x, m.y, m.z, m.h) }; m.go('waits'); }, people: () => [{ as: 'sorry', look: bare({ top: { kind: 'hoodie', color: 0x4d6a8a } }) }],
  act(m) { m.gesture('stand', 2); m.finish(); m.go('leans'); m.sound('hm'); return { who: 'Somebody beside a lamp post', line: 'Nothing. I was checking whether it is firm. It is. Very well built. Have a nice day.' }; },
  step(m, out) {
    const A = m.a.A, d = m.near(A.x, A.z); let pose = 'phone';
    if (m.phase === 'waits') { m.turn(A, m.h, 4); if (d < 9) { m.go('bumps'); m.sound('bonk', A.x, A.y + 1.5, A.z); m.sound('oof', A.x, A.y + 1.5, A.z); m.say('Somebody with a phone', 'Oh! Sorry. So sorry. My fault entirely.', 'It is a lamp post.'); } }
    else if (m.phase === 'bumps') { pose = m.pt < 4 ? 'talk' : 'stand'; m.turn(A, m.pt < 4 ? m.h : m.toPlayer(A.x, A.z), 5); if (m.pt > 2) m.talk(A.x, A.z, 'Ask if all is well', 2.6); } else { pose = m.pt < 5 ? 'wave' : 'arms'; m.turn(A, m.toPlayer(A.x, A.z), 3); }
    show(m, out, 0, A, pose);
  },
};
