// A stranger falls into step beside you. Nobody says a word. It is rather nice.
import { createFollower } from '../errands/follower.js';
import { bare } from './tools.js';
export default {
  id: 'companion', title: 'Seventy metres in silence', blurb: 'You never learned the name. You miss them a little.', hours: [7, 23], alone: true, at: { on: 'pave', room: 0.5, d: [16, 60] },
  begin(m) {
    const { ctx, spots, places } = m, w = { free: (x, z, r, y) => spots.free.isFree(x, z, r, y + 0.28, y + 1.6), height: m.height, road: (x, z) => Math.min(places.roadClear(x, z), places.railSlack?.(x, z) ?? 99), get obstacles() { return ctx.obstacles; }, seen: m.seen, net: ctx.roadnet, banned: places.banned };
    m.a = { F: createFollower(w, { r: 0.27, gap: 1.15, run: 4, side: 0.8, back: 0.02, accel: 4.5, turn: 5 }) }; m.a.F.start(m.x, m.y, m.z, m.h); m.go('waits');
  },
  people: () => [{ as: 'companion', soft: true, look: bare({ top: { kind: 'coat', color: 0x4d5a73 } }) }],
  act(m) {
    const k = m.n[1]++; m.sound('hm', m.x, m.y + 1.5, m.z);
    if (m.phase === 'waits') { m.go('walks'); return { who: 'A stranger', line: '...', note: 'They walk along with you. It would be odd to say something now.' }; }
    return { who: 'A stranger', line: ['Mm.', '...', 'Mm-hm.', '... Quite.'][k % 4] };
  },
  step(m, out) {
    const F = m.a.F, P = m.ctx.player, d = m.near(F.x, F.z);
    if (m.phase === 'waits') { if (d < 5 && m.p.v > 0.6) { m.sound('hm', F.x, F.y + 1.5, F.z); m.go('walks'); } m.talk(F.x, F.z, 'Nod'); m.turn(F, d < 9 ? m.toPlayer(F.x, F.z) : m.h, 3); }
    else if (m.phase === 'walks') {
      F.step(m.dt, { x: m.p.x, y: m.p.y, z: m.p.z, vx: P.velocity.x, vz: P.velocity.y }, m.away); m.x = F.x; m.y = F.y; m.z = F.z; m.talk(F.x, F.z, 'Say something', 1.9);
      if (F.gone > 70 || (m.pt > 80 && F.gone > 8)) { m.go('ends'); m.sound('hm', F.x, F.y + 1.5, F.z); m.say('A stranger', 'Good talk.', 'They nod, and are home, or somewhere.'); m.finish(); } else if (m.away || m.pt > 110) { m.drop(); m.go('ends'); }
    } else { F.v = 0; if (m.pt < 4) m.turn(F, m.toPlayer(F.x, F.z), 3); }
    const v = m.phase === 'walks' && F.v > 0.12 ? F.v : 0; out.person(0, F.x, F.z, F.h, v ? 'walk' : m.phase === 'ends' && m.pt < 3 ? 'wave' : 'stand', v, F.y);
  },
};
