// The Commonwealth Avenue lamp seen close: what lies ON the post, arm and bell that the game draws
// (src/lamp-models.js, look 'avenue', measures in src/lamp-looks.js; form and sizes docs/streets/poles_signs.md 1.1).
// Twelve raised fillets on the shaft, the bell-shaped base casting with its mouldings, the scrolls under the
// arm, two clamps with hooks, the arm's collar, the lantern's rim, rings, dome and photocell cap, the spear.
// Below y 0.12, and everything bolted to the foot, belongs to lamp_feet.mjs: no moulding here lies between
// y 0.14 and 0.48, so a door fits there.
import { lathe, tube } from '../kit.mjs';

export const id = 'lamp_avenue';
export const order = 61;
export const budget = 2600;
// the raised faces of the gloss enamel, which catch the light: without it the flutes drown in the black
export const materials = { lamp_avenue_gloss: { color: 0x363c3e, kind: 'paint', vary: 0.02 } };
export function claim() {} // it only adds to posts that already stand there

const M = 'lamp_black', GLOSS = 'lamp_avenue_gloss', TAU = Math.PI * 2;
const flat = (n) => Math.cos(Math.PI / n);         // middle of a side : corner
const G8 = { n: 8, spin: Math.PI / 8, cap: false }; // the game's own eight sides

export function build(S, out) {
  for (const lamp of S.lamps) {
    if (lamp.look !== 'avenue') continue;
    const { x, z, h, spec } = lamp, R = (y) => S.lampRadius(lamp, y), H = spec.post.at(-1)[1];
    // one lamp (x 972, z 128) stands with its foot in a wall: no casting there
    const inWall = Array.from({ length: 8 }, (_, i) => (i / 8) * TAU).some((a) => S.buildingPoly(x + R(0.12) * Math.sin(a), z + R(0.12) * Math.cos(a)));
    // two items: what goes round the post, and what hangs over the road (tools/check_streets.mjs looks for the
    // solid post in the middle of an item)
    out.stand(x, z, h, (o) => { if (!inWall) base(o, R); flutes(o, R, H); clamps(o, spec.arm, R); });
    out.stand(x, z, h, (o) => {
      spear(o, R, H, spec.top);
      scrolls(o, spec.arm);
      // the arm's collar
      lathe(o, M, [[0.06, 0.085], [0.03, 0.15]], { n: 6, cap: false, at: [0, spec.arm.y, 0], turn: [-Math.PI / 2, 0, 0] });
      o.put([0, 0, -spec.arm.reach], null, () => lantern(o, spec.arm, spec.lantern));
    });
  }
}

/** The casting: twelve sides whose middles lie 4 mm or more outside the game's corners. */
function base(o, R) {
  const k = 1 / flat(12), g = (y, more = 0.004) => [(R(y) + more) * k, y];
  lathe(o, M, [g(0.12), g(0.31), g(0.37, 0.011), g(0.51), g(0.535, 0.025), g(0.655, 0.005), [...g(0.675, 0.02), GLOSS], g(0.722, 0.014), [0.096, 0.775]], { n: 12, spin: Math.PI / 12, cap: false });
}

function flutes(o, R, H) {
  const y0 = 0.785, y1 = y0 + 0.022, y2 = H - 0.025, w = 0.0135, up = 0.006;
  for (let i = 0; i < 12; i++) o.put([0, 0, 0], [0, (i / 12) * TAU, 0], () => {
    const a = R(y1) + up, b = R(y2) + up, c = R(y0) * 0.9, d = R(y2) * 0.9, e = w * 0.4;
    o.quad(GLOSS, [-w, y1, a], [w, y1, a], [w, y2, b], [-w, y2, b]);
    o.quad(M, [w, y1, a], [e, y0, c], [w, y2, d], [w, y2, b]);
    o.quad(M, [-e, y0, c], [-w, y1, a], [-w, y2, b], [-w, y2, d]);
    o.quad(M, [-e, y0, c], [e, y0, c], [w, y1, a], [-w, y1, a]);
  });
}

/** Two straps for wires, each with a small hook on the sidewalk side. */
function clamps(o, A, R) {
  for (const y of [A.y - 0.69, A.y - 1.27]) {
    const r = R(y) + 0.02;
    lathe(o, M, [[r, y - 0.022], [r, y + 0.022]], G8);
    tube(o, M, [[0, y, r - 0.012], [0, y - 0.012, r + 0.05], [0, y + 0.04, r + 0.062]], 0.009, { n: 3, caps: '' });
  }
}

/** The cap that closes the shaft, and two crossed blades through the game's plain spear. */
function spear(o, R, H, top) {
  lathe(o, M, [[R(H) + 0.016, H - 0.02], [0.05, H + 0.03]], G8);
  for (const [x, z] of [[1, 0], [0, 1]]) for (const s of [1, -1]) {
    const p = (r, y) => [x * r * s, y, z * r * s];
    o.quad(M, p(0, H + 0.13), p(0.07, H + 0.21), p(0, top), p(-0.07, H + 0.21));
  }
}

/** The game draws the bow from the post up to the arm; here the volute that fills its corner and touches post,
 *  arm and bow, and the curl that carries the bow's end on. */
function scrolls(o, A) {
  const volute = (y, z, r0, r1, hold, a0, a1, n) => tube(o, M, Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, a = a0 + (a1 - a0) * t, r = r0 + (r1 - r0) * Math.max(0, (t - hold) / (1 - hold));
    return [0, y + r * Math.sin(a), z - r * Math.cos(a)];
  }), 0.013, { n: 3, caps: '' });
  volute(A.y - 0.135, -0.2, 0.1, 0.03, 0.5, -Math.PI * 0.25, -Math.PI * 2.15, 9);
  volute(A.y - 0.172, -0.625, 0.08, 0.035, 0.2, 1.117, -Math.PI * 1.15, 5);
}

function lantern(o, A, L) {
  const y = L.y0, r = L.r, k = 1 / flat(12);
  // rim: the lip seen from below, closing the gap round the bowl, then the band
  lathe(o, M, [[0.19, y + 0.115], [(r + 0.016) * k, y + 0.05], [(r + 0.007) * k, y + 0.165]], { n: 12, spin: Math.PI / 12, cap: false });
  // the ringed neck
  for (const [q, h] of [[0.142, 0.45], [0.128, 0.535]]) lathe(o, M, [[q - 0.01, h], [q + 0.014, h + 0.018], [q - 0.01, h + 0.045]], { ...G8, at: [0, y, 0] });
  // the dome
  lathe(o, M, [[0.148, 0.645], [0.13, 0.725], [0.05, 0.808]], { ...G8, at: [0, y, 0] });
  // the round block that holds the arm, and the photocell cap on it
  lathe(o, M, [[0.052, A.y - 0.06], [0.052, A.y + 0.045], [0.036, A.y + 0.055], [0.034, A.y + 0.105]], { n: 6 }); // its flat top: 4 more
}
