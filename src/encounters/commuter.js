// A pigeon takes the trolley. It has done this before.
import { createFollower } from '../errands/follower.js';
import { KINDS, move, newMood, put } from './animals.js';
export default {
  id: 'commuter', title: 'The regular', blurb: 'A pigeon got on, stood on the right, and got off.', mode: 'tram', anyMode: true, alone: true, weight: 6,
  spot(m, how, out) { const r = m.ctx.ride, p = m.p; if (!r?.on || !(r.at.stop >= 0) || r.at.u > 9) return false; out.x = p.x; out.y = p.y; out.z = p.z; out.h = p.h; return true; }, // (at the stop where he has just got on)
  begin(m) { const { spots, places, ctx } = m, w = { free: (x, z, r, y) => spots.free.isFree(x, z, r, y + 0.28, y + 1), height: m.height, road: (x, z) => places.roadClear(x, z), get obstacles() { return ctx.obstacles; }, seen: m.seen, net: ctx.roadnet, banned: places.banned }, F = createFollower(w, { r: 0.12, gap: 1.4, run: 3, side: 0.7, back: 0.4, accel: 7, turn: 7 }); F.start(m.x, m.y, m.z, m.h); F.pitch = 0; m.a = { F, M: newMood(), up: 0 }; m.go('rides'); },
  props(kit, m) { m.a.beast = put(kit, KINDS.pigeon, m.x, m.z, () => m.a.up < 25, 60); },
  act(m) { m.gesture('stand', 1); m.sound('pigeon-coo'); m.finish(); return { who: 'The pigeon', line: 'It nods back. Pigeons always do, but this one meant it.' }; },
  step(m, out) {
    const { F, M } = m.a, r = m.ctx.ride;
    if (m.phase === 'rides') {
      const aboard = r?.escort(F, m.dt); const heard = r?.word?.(); if (heard === 'on') { m.sound('pigeon-coo', F.x, F.y, F.z); m.say('', 'A pigeon gets on. It stands on the right.', '', 9); }
      if (!aboard) { if (!r?.on) { m.go('flies'); m.a.y = F.y; m.sound('pigeons-up', F.x, F.y, F.z); if (m.n[1]) m.finish(); else m.drop(); } } else m.n[1] = 1;
      m.x = F.x; m.y = F.y; m.z = F.z; M.nod = 0.4 * Math.max(0, Math.sin(m.t * 2.3)); M.look = 0.8 * Math.sin(m.t * 0.7); if (!m.over && aboard && F.v < 0.1) m.talk(F.x, F.z, 'Nod to the pigeon', 2.6); else m.hint = '';
    } else { m.a.up += m.dt * 4; F.y += m.dt * 4; F.x -= Math.sin(F.h) * 4 * m.dt; F.z -= Math.cos(F.h) * 4 * m.dt; F.pitch = 0.35; M.wing = 1; M.beat = m.pt * 34; M.nod = 0; }
    if (m.a.up < 25) move(out, m.a.beast, F, M, m.dt);
  },
};
