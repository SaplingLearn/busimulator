// Somebody has bagels left over. A squirrel has been waiting for you to take one.
import { loft } from './body.js';
import { KINDS, move, newMood, put } from './animals.js';
import { ahead, bagel, bare, bodyAt, goTo, show } from './tools.js';

export default {
  id: 'bagel', title: 'The bagel', blurb: 'It was yours for eleven seconds.', hours: [7, 19], at: { on: 'pave', room: 0.6, tree: true },
  begin(m) { m.a = { who: bodyAt(m.x, m.y, m.z, m.h), sq: bodyAt(m.x, m.y, m.z), mood: newMood(), tree: m.spot.tree, bagel: 'box', runs: false, beast: null, item: 0 }; m.go('offer'); },
  people: (m) => [{ as: 'bagel-giver', pose: 'hold', look: bare({ top: { kind: 'coat', color: 0x3f6b57 } }) }],
  props(kit, m) {
    const a = m.a; a.beast = put(kit, KINDS.squirrel, m.x, m.z, () => a.runs); a.item = kit.put({ x: m.x, z: m.z, moves: true, far: 40, on: () => a.bagel === 'hand' ? !!m.hand() : a.bagel === 'squirrel', key: 'bagel' }, bagel);
    a.twig = kit.put({ x: m.x, z: m.z, moves: true, far: 70, on: () => m.phase === 'eats', key: 'twig' }, (p) => loft(p, [[-0.42, -0.03, 0.022, 0.022, 0.022], [-0.1, -0.004, 0.017, 0.017, 0.017], [0.1, 0, 0.014, 0.014, 0.014], [0.34, 0.03, 0.006, 0.006, 0.006], [0.36, 0.032, 0, 0, 0]], { n: 7, rings: 8, color: 0x5d4a3a }));
    a.box = kit.put({ x: m.x, z: m.z, h: m.h, moves: true, far: 80, key: 'bagels' }, (p) => { p.box(0.36, 0.09, 0.26, 0, 0.98, -0.36, 0xb08a5c, { under: true }); for (let i = 0; i < 6; i++) p.tube(0.05, 0.045, 0.035, 7, -0.11 + (i % 3) * 0.11, 1.055, -0.42 + (i > 2 ? 0.12 : 0), i % 2 ? 0xc98f4e : 0xd6a366); });
  },
  act(m) {
    const a = m.a;
    if (m.phase === 'offer') { a.bagel = 'hand'; m.holding = 'cup'; m.sound('paper-bag'); m.go('has'); m.hint = ''; return { who: 'Somebody with a box', line: 'Take one, please. The meeting was cancelled, the bagels were not. Mind the squirrels.' }; }
    m.sound('squirrel-chatter', a.sq.x, a.sq.y, a.sq.z); m.finish(); return { who: 'The squirrel', line: 'It looks at you, turns the bagel round, and begins on the other side.', note: 'It was everything it had hoped for.' };
  },
  step(m, out) {
    const a = m.a, G = a.who, S = a.sq, M = a.mood, near = m.near(G.x, G.z); m.turn(G, near < 7 ? m.toPlayer(G.x, G.z) : m.h, 4); show(m, out, 0, G, near < 6 && a.bagel === 'box' ? 'give' : 'hold'); out.lift(a.box, G.x, G.y, G.z, G.h);
    if (m.phase === 'offer') { const q = ahead(G, 0.9); m.talk(q.x, q.z, 'Take a bagel'); return; }
    if (m.phase === 'has') { // it comes from the nearest tree with a free way to him
      if (m.pt > 5 && m.away) return m.drop();
      if (m.pt > 6) { const t = m.spots.treeBy(m.p.x, m.p.z, 3, 16); if (t) { const d = m.near(t.x, t.z), k = (d - 0.65) / d; a.tree = t; S.x = m.p.x + (t.x - m.p.x) * k; S.z = m.p.z + (t.z - m.p.z) * k; S.y = m.height(S.x, S.z, m.p.y); a.runs = true; m.sound('squirrel-run', S.x, S.y, S.z); m.go('comes'); } else m.pt = 5; }
      if (m.t > 90 && m.phase === 'has') { a.bagel = 'gone'; m.holding = null; m.finish(); m.say('', 'You eat the bagel. Somewhere, a squirrel feels that something is wrong.'); }
      return;
    }
    if (m.phase === 'comes') {
      if (m.near(S.x, S.z) > 0.45 ? (goTo(S, m.p.x, m.p.z, 6.5, m.dt, m.height), false) : true) { a.bagel = 'squirrel'; m.holding = null; m.sound('squirrel-chatter', S.x, S.y, S.z); m.sound('gasp'); m.say('', 'Your bagel has been taken over by a squirrel.'); m.go('back'); } else if (m.pt > 12) { m.go('back'); a.bagel = 'gone'; m.holding = null; m.drop(); }
    } else if (m.phase === 'back') {
      const t = a.tree, d = Math.hypot(t.x - S.x, t.z - S.z), k = Math.max(0, d - 0.3) / (d || 1); if (goTo(S, S.x + (t.x - S.x) * k, S.z + (t.z - S.z) * k, 6, m.dt, m.height) || m.pt > 12) { m.go('climbs'); a.foot = S.y; S.v = 1; }
    } else if (m.phase === 'climbs') { S.pitch = Math.min(1.45, S.pitch + m.dt * 9); S.y += m.dt * 2.2; S.gone += m.dt * 2.2; S.v = 2; if (S.y > a.foot + 2.35) { m.go('eats'); S.v = 0; m.t = 0; } }
    else if (m.phase === 'eats') { S.pitch += (0 - S.pitch) * Math.min(1, m.dt * 6); M.sit = Math.min(1, M.sit + m.dt * 3); M.nod = 0.25 + 0.2 * Math.sin(m.pt * 14); M.wag = 0.25 * Math.sin(m.pt * 2.1); if (m.pt < 0.1) S.h += Math.PI; if (!m.over) { m.talk(S.x, S.z, 'Ask for it back', 3.4); if (m.pt > 40) m.finish(); } }
    move(out, a.beast, S, M, m.dt);
    if (a.bagel === 'squirrel') { const q = m.phase === 'eats' ? a.beast.hands : a.beast.mouth, e = m.phase === 'eats' ? 0.03 : 0.045, f = Math.cos(S.pitch) * e; out.lift(a.item, q.x - Math.sin(S.h) * f, q.y + Math.sin(S.pitch) * e, q.z - Math.cos(S.h) * f, S.h, 1.35 + (m.phase === 'eats' ? 0 : S.pitch), m.phase === 'eats' ? m.pt * 0.7 : 0); }
    if (m.phase === 'eats') out.lift(a.twig, S.x, S.y - 0.017, S.z, S.h);
    if (a.bagel === 'hand') { const h = m.hand(); if (h) out.lift(a.item, h.x, h.y + 0.02, h.z, m.p.h, 0.5); }
  },
};
