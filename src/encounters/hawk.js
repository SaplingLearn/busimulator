// Eight pigeons, one hawk, and you, who have seen nothing.
import { KINDS, move, newMood, put } from './animals.js';
import { bodyAt } from './tools.js';

const N = 8;
export default {
  id: 'hawk', title: 'The hawk over the square', blurb: 'It missed. You did not see that.', hours: [7.5, 18.5], at: { on: 'pave', room: 1.9, d: [26, 100] },
  begin(m) { m.a = { flock: Array.from({ length: N }, (_, k) => { const an = k * 2.4, r = 0.45 + 0.42 * Math.sqrt(k); return { S: bodyAt(m.x + Math.cos(an) * r, m.y, m.z + Math.sin(an) * r, k * 1.9), M: newMood(), k, beast: null }; }), H: bodyAt(m.x + 14, m.y + 17, m.z, 0), M: newMood() }; m.a.M.wing = 1; m.go('circles'); },
  props(kit, m) { for (const g of m.a.flock) g.beast = put(kit, KINDS.pigeon, m.x, m.z, () => g.S.y < m.y + 24, 60); m.a.beast = put(kit, KINDS.hawk, m.x, m.z, () => m.a.H.y < m.y + 40, 150); },
  act(m) { m.finish(); m.go('leaves'); m.sound('hawk-cry'); return { who: 'The hawk', line: 'It looks at its empty feet. It looks at you. You look at a lamp post.', note: 'Between you and the hawk, this never happened.' }; },
  step(m, out) {
    const a = m.a, H = a.H, M = a.M, d = m.near(m.x, m.z);
    if (m.phase === 'circles') { const w = m.t * 0.32; H.x = m.x + Math.cos(w) * 14; H.z = m.z + Math.sin(w) * 14; H.y = m.y + 17; H.h = -w + Math.PI; M.beat = 0.25 * Math.sin(m.t * 1.3); if (d < 15) { m.go('dives'); m.sound('hawk-cry', H.x, H.y, H.z); m.n[0] = H.x; m.n[1] = H.y; m.n[2] = H.z; } }
    else if (m.phase === 'dives') { const u = Math.min(1, m.pt / 1.9), e = u * u, dx = m.x - m.n[0], dz = m.z - m.n[2]; H.x = m.n[0] + dx * u; H.z = m.n[2] + dz * u; H.y = m.n[1] + (m.y - m.n[1]) * e; H.h = Math.atan2(-dx, -dz); H.pitch = -0.8 * (1 - u) + 0.3 * u; M.beat = u > 0.75 ? m.pt * 22 : 1.2; if (u > 0.55 && !m.n[3]) { m.n[3] = 1; m.sound('pigeons-up'); } if (u >= 1) { H.pitch = 0; H.y = m.y; m.go('stands'); m.say('', 'Eight pigeons go up. One hawk comes down. Nobody meets.'); } }
    else if (m.phase === 'stands') { M.wing = Math.max(0, M.wing - m.dt * 1.6); M.beat = 0.6; M.look = 1.2 * Math.sin(m.pt * 0.9); m.talk(H.x, H.z, 'Say nothing', 5); if (d < 2) { m.go('leaves'); if (!m.over) m.finish(); } }
    else { M.wing = Math.min(1, M.wing + m.dt * 5); M.beat = m.pt * 11; H.v = 0; if (m.pt > 0.25) { const v = Math.min(9, m.pt * 6); H.x -= Math.sin(H.h) * v * m.dt; H.z -= Math.cos(H.h) * v * m.dt; H.y += m.dt * Math.min(5, m.pt * 5); H.pitch = 0.35; H.h += m.dt * 0.12; } }
    a.beast.fly = m.phase === 'circles' || m.phase === 'dives' || (m.phase === 'leaves' && m.pt > 0.25); move(out, a.beast, H, M, m.dt);
    const up = m.n[3];
    for (const g of a.flock) {
      const S = g.S, P = g.M; if (up) { m.n[4 + g.k] += m.dt; const t = m.n[4 + g.k] - g.k * 0.05; if (t > 0) { const an = g.k * 2.4 + t * 0.7, v = Math.min(8, 2 + t * 5); P.wing = Math.min(1, t * 6); P.beat = t * 34 + g.k; S.x += Math.cos(an) * v * m.dt; S.z += Math.sin(an) * v * m.dt; S.y += m.dt * 4.6; S.h = Math.atan2(-Math.cos(an), -Math.sin(an)); S.pitch = 0.35; P.nod = 0; } if (S.y > m.y + 24) continue; }
      else { const c = m.t * 0.7 + g.k * 1.3, walk = Math.sin(c) > 0.2; if (walk) { S.gone += m.dt * 0.2; S.v = 0.2; S.h += m.dt * 0.9 * Math.sin(g.k * 5 + m.t * 0.3); const nx = S.x - Math.sin(S.h) * 0.2 * m.dt, nz = S.z - Math.cos(S.h) * 0.2 * m.dt; if (Math.hypot(nx - m.x, nz - m.z) < 1.9) { S.x = nx; S.z = nz; } else S.h += m.dt * 3; } else S.v = 0; P.nod = walk ? 0 : 1.1 * Math.max(0, Math.sin(m.t * 5 + g.k * 2)); }
      g.beast.fly = S.y > m.y + 0.05; move(out, g.beast, S, P, m.dt);
    }
  },
};
