// Reactions: whoever stands still for long enough and looks at something is soon not alone.
import { bare, bodyAt, goTo, show } from './tools.js';
const N = 4;
export default {
  id: 'onlookers', title: 'What are we looking at?', blurb: 'You stood still. It became an event.', hours: [8, 22], react: true, when: (c) => c.still > 35,
  spot(m, how, out) { Object.assign(out, { x: m.p.x, y: m.p.y, z: m.p.z, h: m.p.h }); return m.spots.ok(m.p.x, m.p.z, m.p.y, 0.4); },
  begin(m) { m.a = { l: [] }; for (let k = 0; k < 40 && m.a.l.length < N; k++) { const i = m.a.l.length, side = (i % 2 ? 1 : -1) * (0.95 + 0.75 * (i >> 1)), x = m.x + Math.cos(m.h) * side + Math.sin(m.h) * 0.25 * (i >> 1), z = m.z - Math.sin(m.h) * side + Math.cos(m.h) * 0.25 * (i >> 1), a = m.random() * 6.28, r = 9 + m.random() * 6, sx = x + Math.cos(a) * r, sz = z + Math.sin(a) * r; if (!m.spots.ok(x, z, m.y, 0.25) || m.seen(sx, m.y, sz) || !m.spots.line(x, z, sx, sz, 0.28, m.y)) continue; m.a.l.push(Object.assign(bodyAt(sx, m.height(sx, sz, m.y), sz, 0), { tx: x, tz: z, from: i * 2.5 })); } m.go('come'); return m.a.l.length >= 2; },
  people: (m) => m.a.l.map((_, i) => ({ as: `onlooker-${i}`, soft: true, look: bare() })),
  act(m) { m.finish(); m.sound('giggle'); return { who: 'Somebody', line: 'We hoped that you knew. It is very good, though. I would give it four stars.' }; },
  step(m, out) {
    let here = 0; m.a.l.forEach((S, i) => { if (m.t > S.from && !m.over ? goTo(S, S.tx, S.tz, 1.4, m.dt, m.height) : true) { S.v = 0; if (Math.hypot(S.x - S.tx, S.z - S.tz) < 0.1) { here++; m.turn(S, m.over && m.t < 4 ? m.toPlayer(S.x, S.z) : m.h, 4); } } show(m, out, i, S, m.over && m.t < 5 ? 'talk' : ['stand', 'point', 'arms', 'wait'][i]); });
    if (here && !m.n[0]) { m.n[0] = 1; m.sound('hm', m.a.l[0].x, m.y + 1.5, m.a.l[0].z); } if (here >= Math.min(2, m.a.l.length) && !m.over) { m.talk(m.a.l[0].x, m.a.l[0].z, 'Ask what they are looking at', 3); if (m.d > 7) { m.say('Somebody', 'Is it over? What was it?', '', 25); m.finish(); } } else if (m.d > 9) m.drop();
  },
};
