// A duck and her seven, in step, on their way to something official.
import { KINDS, move, newMood, put } from './animals.js';
import { bodyAt, createTrail, goTo } from './tools.js';
const N = 8, q = { x: 0, y: 0, z: 0 };
export default {
  id: 'ducks', title: 'The parade', blurb: 'Eight ducks, one direction, no permit.', hours: [6.5, 20], at: { on: 'pave', room: 0.8, d: [20, 90] },
  begin(m) { const r = m.random() * 6.28; let to = null; for (let k = 0; k < 14 && !to; k++) for (const L of [26, 17, 11]) { const h = r + k * 0.45, x = m.x - Math.sin(h) * L, z = m.z - Math.cos(h) * L; if (!to && m.spots.line(m.x, m.z, x, z, 0.3)) { to = { x, z }; m.h = h; } } if (!to) return false; m.a = { l: Array.from({ length: N }, (_, k) => ({ S: Object.assign(bodyAt(m.x, m.y, m.z, m.h), { k }), M: newMood(), beast: null })), to, home: { x: m.x, z: m.z }, trail: createTrail(120) }; m.a.trail.reset(m.x, m.y, m.z); m.go('gather'); return true; },
  props(kit, m) { m.a.l.forEach((d, k) => { d.beast = put(kit, k ? KINDS.duckling : KINDS.duck, m.x, m.z, null, 70); }); },
  act(m) { m.gesture('wave', 2.5); m.sound('duck-quack', m.a.l[0].S.x, m.y, m.a.l[0].S.z); m.finish(); return { who: 'The duck', line: 'Quack.', note: 'Seven small ones turn their heads at once. Then they remember that they are on duty.' }; },
  step(m, out) {
    const a = m.a, D = a.l[0], d = m.near(D.S.x, D.S.z); m.x = D.S.x; m.z = D.S.z; m.y = D.S.y;
    if (m.phase === 'gather') { if (d < 22) { m.go('march'); m.sound('duck-march', D.S.x, D.S.y, D.S.z); } } else if (m.phase === 'march') { if (goTo(D.S, a.to.x, a.to.z, 0.55, m.dt, m.height)) { D.S.v = 0; if (!m.n[0]) m.n[0] = m.t; if (m.t - m.n[0] > 4) { const h = a.home; a.home = a.to; a.to = h; m.n[0] = 0; } } a.trail.push(D.S.x, D.S.y, D.S.z); }
    if (!m.over && m.phase === 'march') { m.talk(D.S.x, D.S.z, 'Salute', 3.6); if (d < 8 && !m.n[1]) { m.n[1] = 1; m.say('', 'A parade. Nobody has told you about a parade.'); } }
    for (let k = 0; k < N; k++) { const o = a.l[k], S = o.S, M = o.M; if (k && m.phase === 'march') { a.trail.at(k, q); const g = Math.hypot(q.x - S.x, q.z - S.z); if (g > 0.06) goTo(S, q.x, q.z, Math.min(1.4, 0.3 + g), m.dt, m.height, 7); else S.v = 0; } else if (k) { S.x = D.S.x + Math.cos(k * 2.4) * 0.3; S.z = D.S.z + Math.sin(k * 2.4) * 0.3; } M.wag = 0.3 * Math.sin(m.t * 12 + k); M.look = m.over && m.t < 1.6 ? m.wrap(m.toPlayer(S.x, S.z) - S.h) * 0.6 : 0; move(out, o.beast, S, M, m.dt); }
  },
};
