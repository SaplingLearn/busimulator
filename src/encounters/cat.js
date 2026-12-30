// A cat that is going your way for a while.
import { createFollower } from '../errands/follower.js';
import { KINDS, move, newMood, put } from './animals.js';

export default {
  id: 'cat', title: 'The cat that was going your way', blurb: 'It did not follow you. You were both walking.', alone: true, at: { on: 'pave', room: 0.5 },
  begin(m) {
    const { ctx, spots } = m, places = m.places, w = { free: (x, z, r, y) => spots.free.isFree(x, z, r, y + 0.28, y + 1), height: m.height, road: (x, z) => places.roadClear(x, z), get obstacles() { return ctx.obstacles; }, seen: m.seen, net: ctx.roadnet, banned: places.banned };
    m.a.F = createFollower(w, { r: 0.18, gap: 1.0, run: 6, side: 0.75, back: 0.1, accel: 7, turn: 7 }); m.a.F.start(m.x, m.y, m.z, m.h); m.a.F.pitch = 0; m.a.M = newMood(); m.go('sits');
  },
  props(kit, m) { m.a.beast = put(kit, KINDS.cat, m.x, m.z, null, 80); },
  act(m) { m.sound('cat-meow'); m.gesture('wait', 1.2); if (m.phase === 'sits') { m.go('walks'); return { who: 'A cat', line: 'Mrrp.', note: 'It seems that you have an appointment.' }; } m.sound('cat-purr'); return { who: 'The cat', line: ['It leans on your shoe, and then looks as if it had not.', 'Purring. From the shoe upwards.'][m.n[1]++ % 2] }; },
  step(m, out) {
    const { F, M } = m.a, pl = m.p;
    if (m.phase === 'walks') {
      F.step(m.dt, { x: pl.x, y: pl.y, z: pl.z, vx: m.ctx.player.velocity.x, vz: m.ctx.player.velocity.y }, m.away); m.x = F.x; m.y = F.y; m.z = F.z;
      if (F.gone > 110 || (m.pt > 100 && F.v < 0.1) || (m.away && m.pt > 5)) { m.go('home'); m.finish(); if (!m.away) { m.sound('cat-meow'); m.say('The cat', 'It sits down. It has arrived. Nobody else can see at what.'); } }
    } else { F.v = 0; m.turn(F, m.near(F.x, F.z) < 8 ? m.toPlayer(F.x, F.z) : F.h, 1.5); }
    if (!m.over) m.talk(F.x, F.z, m.phase === 'sits' ? 'Say hello to the cat' : F.v < 0.2 ? 'Scratch its ear' : '', 1.9);
    M.sit += ((F.v < 0.1 ? 1 : 0) - M.sit) * Math.min(1, m.dt * 4); M.wag = Math.sin(m.t * 1.7) * 0.5; M.look = F.v < 0.1 ? 0.4 * Math.sin(m.t * 0.6) : 0; move(out, m.a.beast, F, M, m.dt); if (F.v > 0.1) out.mover(F.x, F.z, F.vx, F.vz);
  },
};
