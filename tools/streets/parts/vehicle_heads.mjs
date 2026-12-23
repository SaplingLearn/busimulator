// What is on a vehicle signal head close by: three doors with their hinges and latches, lens rims, the turned-out
// edge of each visor, section joints, the end cap, the folded rim and screws of a back plate, and what holds the
// head to its post. The game goes on drawing the head itself and its lamps (src/signal-hardware.js): every piece
// here lies a few millimetres outside those surfaces and none in front of a lens.
// Sizes: src/signal-shapes.js; docs/streets/poles_signs.md 1.2.
import { face, sheet, rect, lathe, box } from '../kit.mjs';
import { signalLayout, HEAD, MAST } from '../../../src/signal-shapes.js';

export const id = 'vehicle_heads';
export const order = 62;
export const budget = 1200; // 8 heads
export const materials = {};
export function claim() {} // hangs on what already stands there

const BLACK = 'signal_black', STEEL = 'galvanised', DARK = 'gap_dark', RAD = Math.PI / 180;
const X = HEAD.w / 2, Y = HEAD.h / 2, Z = HEAD.d / 2, JOINT = HEAD.pitch / 2;
const VISOR = [-35, 5, 45, 90, 135, 175, 215].map((d) => d * RAD); // the corners of the game's visor
const RIM = [210, 240, 270, 300, 330].map((d) => d * RAD);         // the rim shows where the visor is open

/** A ridge along y on the side s (-1, 1) of the housing: hinge rods [4], latches with a foot [6]. */
function ridge(o, s, y, h, z, d, out, foot = false) {
  const a = [s * X, z - d / 2], b = [s * (X + out), z - d * 0.2], c = [s * (X + out), z + d * 0.2], e = [s * X, z + d / 2], p = ([x, zz], k) => [x, y + (k * h) / 2, zz];
  const mid = [s * (X + out), z]; // a ridge has one crest, a latch a flat one
  if (!foot) { face(o, BLACK, p(a, -1), p(mid, -1), p(mid, 1), p(a, 1), [s, 0, -1]); face(o, BLACK, p(mid, -1), p(e, -1), p(e, 1), p(mid, 1), [s, 0, 1]); return; }
  face(o, BLACK, p(b, -1), p(c, -1), p(c, 1), p(b, 1), [s, 0, 0]);
  face(o, BLACK, p(c, -1), p(e, -1), p(e, 1), p(c, 1), [s, 0, 1]);
  face(o, BLACK, p(a, -1), p(b, -1), p(c, -1), p(e, -1), [0, -1, 0]);
}
/** A screw head as it reads from the ground: one small bright face [2]. */
const screw = (o, x, y, z, r = 0.009) => o.quad(STEEL, [x - r, y, z], [x, y - r, z], [x + r, y, z], [x, y + r, z]);

/** mount decides what is worth drawing: the rims are lost on small heads and on those high over the road. */
function body(o, mount) {
  for (let k = 0; k < 3; k++) {
    const y = (1 - k) * HEAD.pitch;
    sheet(o, BLACK, rect(HEAD.w - 0.006, HEAD.pitch - 0.012), 0.007, { bevel: 0.007, at: [0, y, Z] });
    // the visor's edge, turned out
    const reach = (a) => Z + HEAD.visor * (0.55 + 0.45 * Math.max(0, Math.sin(a))), at = (a, r, z) => [Math.cos(a) * r, y + Math.sin(a) * r, reach(a) + z];
    for (let i = 0; i + 1 < VISOR.length; i++) { const a = VISOR[i], b = VISOR[i + 1], m = (a + b) / 2; face(o, BLACK, at(a, HEAD.visorR + 0.007, -0.009), at(b, HEAD.visorR + 0.007, -0.009), at(b, HEAD.visorR - 0.005, 0.003), at(a, HEAD.visorR - 0.005, 0.003), [Math.cos(m), Math.sin(m), 1]); }
    // the lens rim: a cone from the door to just before the glass, outside its edge
    const on = (a, r, z) => [Math.cos(a) * r, y + Math.sin(a) * r, z];
    if (mount === 'post' || mount === 'side') for (let i = 0; i + 1 < RIM.length; i++) { const a = RIM[i], b = RIM[i + 1], m = (a + b) / 2; face(o, BLACK, on(a, HEAD.lens + 0.012, Z + 0.006), on(b, HEAD.lens + 0.012, Z + 0.006), on(b, HEAD.lens + 0.001, Z + 0.018), on(a, HEAD.lens + 0.001, Z + 0.018), [Math.cos(m), Math.sin(m), 1]); }
    ridge(o, 1, y, 0.2, Z - 0.012, 0.03, 0.014);
    ridge(o, -1, y, 0.05, Z - 0.014, 0.036, 0.02, true);
  }
  // joints between the sections, on the sides and the back
  for (const y of [-JOINT, JOINT]) {
    const a = y - 0.005, b = y + 0.005, x = X + 0.003, z = Z + 0.003;
    for (const s of [-1, 1]) face(o, DARK, [s * x, a, -Z], [s * x, a, Z], [s * x, b, Z], [s * x, b, -Z], [s, 0, 0]);
    if (mount !== 'arm') face(o, DARK, [-X, a, -z], [X, a, -z], [X, b, -z], [-X, b, -z], [0, 0, -1]);
    if (mount === 'post' || mount === 'side') for (const s of [-1, 1]) o.put([s * (X - 0.03), y, -z - 0.001], [0, Math.PI, 0], () => screw(o, 0, 0, 0, 0.011)); // what holds the rear covers
  }
}
const endCap = (o) => sheet(o, BLACK, rect(HEAD.w - 0.05, HEAD.d - 0.04), 0.012, { bevel: 0.012, at: [0, -Y, 0], turn: [Math.PI / 2, 0, 0] });

function backPlate(o) {
  const w = X + HEAD.plate, h = Y + HEAD.plate, c = 0.07, z = -HEAD.plateZ;
  const ring = (d, zz) => [[-w + c, -h - d], [w - c, -h - d], [w + d, -h + c], [w + d, h - c], [w - c, h + d], [-w + c, h + d], [-w - d, h - c], [-w - d, -h + c]].map(([x, y]) => [x, y, zz]);
  // folded forward round the edge: its outside, and a narrow lip over the front
  const back = ring(0.0005, z - 0.006), out = ring(0.002, z + 0.007), lip = ring(-0.012, z + 0.01);
  for (let i = 0; i < 8; i++) { const j = (i + 1) % 8, n = [out[i][0] + out[j][0], out[i][1] + out[j][1]]; face(o, BLACK, back[i], back[j], out[j], out[i], [...n, 0]); face(o, BLACK, out[i], out[j], lip[j], lip[i], [0, 0, 1]); }
  for (const x of [-1, 1]) for (const y of [-1, 1]) screw(o, x * (X + 0.03), y * HEAD.pitch, z + 0.012);
}
/** The strap that holds the head to the pipe behind it. */
const pipeClamp = (o, y) => box(o, BLACK, 0.11, 0.06, 0.042, { bevel: 0, open: '-z +y', at: [0, y, -Z - 0.021], turn: [0, Math.PI, 0] });

/** A band round a round post, r thick, middle at z = -d, from y0 to y1; open where the arm meets it [14]. */
function band(o, mat, r, y0, y1, d) {
  const at = (k, y) => { const a = ((k + 0.5) * Math.PI) / 4; return [Math.sin(a) * r, y, Math.cos(a) * r - d]; };
  for (let k = 0; k < 7; k++) o.quad(mat, at(k, y0), at(k + 1, y0), at(k + 1, y1), at(k, y1));
}
/** Two short arms from the back of a head (its back face at z) to a band round the post r thick at -d. */
function arms(o, ys, z, d, r) {
  for (const y of ys) {
    box(o, BLACK, 0.05, 0.045, d + z - r + 0.012, { bevel: 0, open: '-z +z', at: [0, y, (z - d + r - 0.012) / 2] });
    band(o, STEEL, r, y + 0.004, y + 0.041, d);
  }
}

export function build(S, out) {
  const { heads, posts, masts } = signalLayout(S.signals);
  for (const h of heads) {
    const k = h.scale, arm = h.mount === 'arm';
    let post = null, d = 0;
    if (!arm) for (const p of [...posts, ...masts]) { const q = Math.hypot(p.x - h.x, p.z - h.z); if (!post || q < d) { post = p; d = q; } }
    out.stand(h.x, h.z, h.h + Math.PI, (u) => u.put([0, h.y - S.foot(h.x, h.z), 0], null, (o) => {
      o.put([0, 0, 0], null, () => body(o, h.mount), k);
      if (h.plate) { backPlate(o); pipeClamp(o, 0.3); }
      if (h.mount === 'post') { // slipped over the top of the post
        const top = post.height - h.y, r = post.r / Math.cos(Math.PI / 8) + 0.006;
        lathe(o, BLACK, [[r, top - 0.07], [r, top + 0.02], [0.105, -Y + 0.002]], { n: 8, cap: false, spin: Math.PI / 8 });
      } else {
        o.put([0, 0, 0], null, () => endCap(o), k);
        if (!arm) {
          const r0 = post.arms ? MAST.r0 + (MAST.r1 - MAST.r0) * h.y / MAST.height : post.r;
          arms(o, [HEAD.pitch * k - 0.02, -HEAD.pitch * k - 0.02], -Z * k, d, (r0 * 1.03) / Math.cos(Math.PI / 8) + 0.003);
        }
      }
    }));
  }
}
