// After the rain a snail sets out for the other side of the sidewalk. It will be there on Thursday.
import { PI, egg, loft, mix, smooth, soft } from './body.js';
import { ahead } from './tools.js';
export default {
  id: 'snail', title: 'The snail with an appointment', blurb: 'You saved it two days.', when: (c) => c.wet > 0.3, at: { on: 'pave', room: 0.6, d: [10, 60], seen: true },
  begin(m) { m.a = { S: { x: m.x, y: m.y, z: m.z, h: m.h }, to: null, dark: new Float64Array(8) }; for (let k = 0; k < 12 && !m.a.to; k++) { const h = m.random() * 6.28, x = m.x - Math.sin(h) * 2.6, z = m.z - Math.cos(h) * 2.6; if (m.spots.line(m.x, m.z, x, z, 0.2)) { m.a.to = { x, z }; m.a.S.h = h; } } m.go('creeps'); return !!m.a.to; },
  props(kit, m) {
    const at = { x: m.x, z: m.z, moves: true, far: 26, fine: 6 };
    m.a.snail = kit.put({ ...at, key: 'snail/foot' }, (p) => { // the foot, and the head on its neck with the two pairs of horns
      const B = 0xb59a78, skin = (x, y, f, up) => mix(mix(B, 0x6f5a44, soft(0.2, 0.9, up) * 0.6), 0xd8c6a6, soft(0.006, 0.002, y));
      loft(p, [[-0.085, 0.003, 0, 0, 0], [-0.06, 0.005, 0.009, 0.005, 0.005], [-0.02, 0.008, 0.0165, 0.013, 0.008], [0.025, 0.008, 0.017, 0.013, 0.008], [0.055, 0.014, 0.0135, 0.013, 0.014], [0.077, 0.028, 0.0105, 0.0115, 0.0115], [0.089, 0.037, 0, 0, 0]], { n: 11, rings: 15, color: skin, flat: 0 });
      for (const e of [-1, 1]) { loft(p, [[0, 0, 0.0034, 0.0034, 0.0034], [0.02, 0.001, 0.0023, 0.0023, 0.0023], [0.038, 0, 0.0021, 0.0021, 0.0021], [0.041, 0, 0, 0, 0]], { n: 6, rings: 5, color: B, at: [e * 0.005, 0.034, 0.077], pitch: 1.05, yaw: -e * 0.35 }); egg(p, e * 0.0125, 0.0705, 0.0955, 0.0036, 0.0036, 0.0036, 0x241c18); loft(p, [[0, 0, 0.002, 0.002, 0.002], [0.012, -0.002, 0.0014, 0.0014, 0.0014], [0.014, -0.002, 0, 0, 0]], { n: 5, rings: 3, color: B, at: [e * 0.005, 0.023, 0.084], yaw: -e * 0.4, pitch: -0.2 }); }
    });
    m.a.shell = kit.put({ ...at, key: 'snail/shell' }, (p) => { // a tube that winds in, thinner from turn to turn, and a little out to one side
      const n = p.simple ? 7 : 10, turns = 2.6, N = p.simple ? 26 : 52, R0 = 0.031, row = (i) => { const t = i / N, a = -0.75 + t * turns * 2 * PI, k = Math.pow(0.36, t * turns), R = R0 * k, r = Math.min(0.0225 * k, R * 0.9) * (i === N ? 0.02 : 1), cx = 0.016 * (1 - k), cy = Math.sin(a) * R, cz = -Math.cos(a) * R; return { t, a, r, cx, cy, cz, k }; };
      const ring = (q) => { const o = []; for (let k = 0; k < n; k++) { const b = (k / n) * 2 * PI, u = Math.cos(b), w = Math.sin(b), dy = Math.sin(q.a) * u, dz = -Math.cos(q.a) * u; o.push([[q.cx + w * q.r * 1.15, q.cy + dy * q.r, q.cz + dz * q.r], [w, dy, dz], u]); } return o; };
      const col = (q, u) => mix(mix(0xa5673a, 0x5d3520, soft(0.25, 0.0, Math.abs(u - 0.45)) * 0.85), 0xe0b888, soft(0.1, 0.9, -u) * 0.5 + 0.18 * Math.max(0, Math.sin(q.a * 9)));
      let A = row(0), a = ring(A); for (let i = 1; i <= N; i++) { const C = row(i), c = ring(C); for (let k = 0; k < n; k++) { const l = (k + 1) % n; smooth(p, a[l], a[k], c[k], c[l], [col(A, a[l][2]), col(A, a[k][2]), col(C, c[k][2]), col(C, c[l][2])]); } A = C; a = c; }
      egg(p, 0, -0.022, 0.0215, 0.014, 0.017, 0.017, 0xc9ab82, { n: 9, rings: 6 }); // (where the snail comes out of it)
    });
    m.a.sign = kit.put({ x: m.x, z: m.z, moves: true, faces: true, far: 30, on: () => m.phase === 'creeps', key: 'here' }, (p) => { p.sheet([[0.05, 0.05, 0], [0, 0, 0], [-0.05, 0.05, 0], [0, 0.03, 0]], 0xffffff, { glow: 0.7 }); });
  },
  act(m) { if (m.phase === 'creeps') { m.holding = 'cup'; m.sound('snail-pop'); m.go('carried'); return { who: 'The snail', line: 'It goes in. After a while one eye comes out, and then the other, to see what is keeping the first.', note: 'Carry it over. It was heading that way.' }; } m.holding = null; const S = m.a.S; S.x = m.a.to.x; S.z = m.a.to.z; S.y = m.height(S.x, S.z, m.y); m.go('there'); m.sound('snail-pop'); m.finish(); return { who: 'The snail', line: 'It looks about. It is early. It has not been early before.' }; },
  step(m, out) {
    const { S, to, snail, shell, sign } = m.a;
    if (m.phase === 'creeps') { S.x -= Math.sin(S.h) * 0.004 * m.dt; S.z -= Math.cos(S.h) * 0.004 * m.dt; m.talk(S.x, S.z, 'Pick up the snail', 1.5); }
    else if (m.phase === 'carried') { const h = m.hand(), q = h ?? ahead({ x: m.p.x, z: m.p.z, h: m.p.h }, 0.3); S.x = q.x; S.z = q.z; S.y = (h ? h.y : m.p.y + 1) - 0.01; S.h = m.p.h; m.talk(to.x, to.z, 'Set it down here', 1.7); if (m.d > 40 || m.away) { m.holding = null; S.x = to.x; S.z = to.z; S.y = m.height(to.x, to.z, m.y); m.go('there'); m.drop(); } }
    else S.h += m.dt * 0.03;
    if (out.dark) { // the dark under it, along the slope it creeps on; in the hand none
      const D = m.a.dark; D[3] = S.h; D[4] = 0;
      if (m.phase !== 'carried') {
        if (Math.abs(D[0] - S.x) + Math.abs(D[2] - S.z) > 0.01) { const e = 0.08, y = S.y; D[6] = (out.ground(S.x + e, S.z, y) - out.ground(S.x - e, S.z, y)) / (2 * e); D[7] = (out.ground(S.x, S.z + e, y) - out.ground(S.x, S.z - e, y)) / (2 * e); if (Math.abs(D[6]) + Math.abs(D[7]) > 0.5) D[6] = D[7] = 0; D[0] = S.x; D[1] = y; D[2] = S.z; }
        D[4] = 0.055; D[5] = 0.13;
      }
      out.dark(D);
    }
    const w = Math.sin(m.t * 1.6); out.lift(snail, S.x, S.y, S.z, S.h, 0, 0, 1 + 0.07 * w); out.lift(shell, S.x + Math.sin(S.h) * 0.012, S.y + 0.043, S.z + Math.cos(S.h) * 0.012, S.h, 0.05 * w, 0.06); out.prop(sign, S.x, 0.26 + 0.03 * Math.sin(m.t * 3), S.z);
  },
};
