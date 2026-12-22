// Close-up detail of two steel lamps with a flat head, laid on the shapes of src/lamp-models.js (measures:
// src/lamp-looks.js): 'octagon', the eight-sided tapered post on a flared foot of Bay State Road, and 'highway',
// the tall plain pole of the parkways and the turnpike. Nothing below y 0.12: the foot belongs to lamp_feet.
// Forms: docs/streets/poles_signs.md 1.1; the small sizes ESTIMATE. The head and the arm's foot are lamp_concrete's.
import { lathe, face } from '../kit.mjs';
import { armFoot, flatHead, spin } from './lamp_concrete.mjs';

export const id = 'lamp_octagon';
export const order = 64;
export const budget = 2000;
export const materials = {};

const N = 8, PI = Math.PI;
const flat = (r) => r * Math.cos(PI / N);

/** A raised line up the middle of the post's face k, w wide, along points [[radius of the post, y], ...] [6 a stretch]. */
function weld(o, mat, k, w, pts) {
  o.put([0, 0, 0], [0, (k / N) * 2 * PI, 0], () => {
    for (let i = 0; i + 1 < pts.length; i++) {
      const [r, y] = pts[i], [q, v] = pts[i + 1], a = flat(r), b = flat(q), t = 0.006;
      o.quad(mat, [-w / 2, y, a + t], [w / 2, y, a + t], [w / 2, v, b + t], [-w / 2, v, b + t]);
      for (const s of [-1, 1]) face(o, mat, [s * w / 2, y, a + t], [s * w, y, a - 0.002], [s * w, v, b - 0.002], [s * w / 2, v, b + t], [s, 0, 0.5]);
    }
  });
}
/** A closed cap over the head of the post, wide enough for the knob the game draws there [6 n - 2 to 5 n]. */
const cap = (o, m, r, top, n) => lathe(o, m, [[r + 0.009, top - 0.045], [0.086, top + 0.06], [0.062, top + 0.207], ...(n > 6 ? [[0, top + 0.235]] : [])], { n, spin: spin(n) });

const POST = {
  octagon(o, L, R) {
    const m = 'lamp_steel', top = L.post.at(-1)[1];
    // the ring where the shaft is welded into the foot
    lathe(o, m, [[0.112, 0.69], [0.124, 0.712], [0.1, 0.742]], { n: N, cap: false, spin: spin(N) });
    weld(o, m, 1, 0.012, [[R(0.745), 0.745], [R(top), top - 0.05]]);
    cap(o, m, R(top), top, N);
  },
  highway(o, L, R) {
    const m = 'galvanised', top = L.post.at(-1)[1];
    lathe(o, m, [[0.114, 0.137], [0.1, 0.165]], { n: N, cap: false, spin: spin(N) });
    weld(o, m, 1, 0.012, [[R(0.165), 0.165], [R(top), top - 0.05]]);
    cap(o, m, R(top), top, 6);
  },
};

function arm(o, lamp, r) {
  const high = lamp.look === 'highway', A = lamp.spec.arm, m = high ? 'galvanised' : 'aluminium';
  armFoot(o, lamp.spec, flat(r), { half: 0.12, w: 0.08, mat: m, bolts: !high });
  if (!high) for (const s of [-1, 1]) lathe(o, m, [[r + 0.007, A.y + s * 0.085 - 0.018], [r + 0.007, A.y + s * 0.085 + 0.018]], { n: N, cap: false, spin: spin(N) });
  else lathe(o, m, [[r + 0.007, A.y - 0.05], [r + 0.007, A.y + 0.05]], { n: N, cap: false, spin: spin(N) });
  flatHead(o, lamp.spec, m, high ? 0 : 3);
}

export function claim() {} // it only adds to posts that already stand there

export function build(S, out) {
  for (const lamp of S.lamps) {
    const post = POST[lamp.look], R = (y) => S.lampRadius(lamp, y);
    if (!post || S.buildingPoly(lamp.x, lamp.z)) continue; // two items: what reaches out over the road is one of its own
    out.stand(lamp.x, lamp.z, lamp.h, (o) => post(o, lamp.spec, R));
    out.stand(lamp.x, lamp.z, lamp.h, (o) => arm(o, lamp, R(lamp.spec.arm.y)));
  }
}
