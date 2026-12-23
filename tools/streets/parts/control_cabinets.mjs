// Signal control cabinets, close up: what is fixed to the outside of the cabinets the game stands at signalled
// junctions. The body, the sloped roof, the pad's core and the door slab are the game's own
// (src/street-furniture.js, T.cabinet); everything here lies 3 to 6 mm outside those faces.
// Looks: docs/streets/poles_signs.md 1.2 and 2. All plates are blank.
import { box, tube, bend, lathe, sheet, rect, panel, plate, face } from '../kit.mjs';

export const id = 'control_cabinets';
export const order = 60;
export const budget = 800;
export const materials = {
  // the doors of the game's two cabinets (cabinetDoor in src/street-furniture.js): grey paint, bare metal
  control_cabinets_door: { color: 0x949a9f, kind: 'paint', vary: 0.03 },
  control_cabinets_door_bare: { color: 0xb0b6ba, kind: 'metal', vary: 0.03 },
  control_cabinets_pad: { color: 0xb5b0a6, kind: 'concrete', vary: 0.05 },
  control_cabinets_bead: { color: 0x85827a, kind: 'plain', vary: 0.05 }, // weathered sealant
  control_cabinets_dial: { color: 0xc6cdca, kind: 'glass', vary: 0.02 }, // a pale dial seen through its glass
  control_cabinets_patch: { color: 0xa8adaf, kind: 'paint', vary: 0.05 }, // where something was painted over
};

export function claim() {} // it only adds to cabinets that already stand there

// the game's cabinet, in metres
const W = 0.45, BACK = -0.26, FRONT = 0.26;            // body: half its width, its back and front faces
const DOOR = { w: 0.8, h: 1.22, y: 0.78, z: 0.27 };    // door slab: middle and front face
const PAD = 0.12;
const roofY = (z) => 1.6 - ((0.31 - z) * 0.09) / 0.59; // top of the roof
const LEAN = Math.atan(0.09 / 0.59);
const UP = Math.PI / 2;

export function build(S, out) {
  for (const f of S.furniture) {
    if (f.t !== 'cabinet') continue;
    const r = (why) => S.rand(id, f.x, f.z, why);
    const v = { bare: (f.v & 1) === 1, hand: r('hand') < 0.5 ? -1 : 1, meter: r('side') < 0.36, labels: r('labels'), patch: r('patch') };
    out.stand(f.x, f.z, f.h, (o) => cabinet(o, v));
  }
}

/** hand: the side of the hinges (-1: left). The handle, the meter and the pipe go by it. */
function cabinet(o, { bare, hand, meter, labels, patch }) {
  const skin = bare ? 'stainless' : 'grey_paint', leaf = bare ? 'control_cabinets_door_bare' : 'control_cabinets_door';
  pad(o);
  front(o, leaf, hand);
  roof(o, skin);
  // blank plates: one always, a second on half of them; a painted-over patch
  plate(o, 'white_paint', 0.15, 0.1, { t: 0.003, r: 0.008, at: [hand * 0.12, 1.2, DOOR.z + 0.005] });
  if (labels < 0.5) plate(o, 'signal_yellow', 0.1, 0.13, { t: 0.003, r: 0.008, at: [-hand * 0.2, 1.17, DOOR.z + 0.005] });
  if (patch < 0.6) o.put([hand * (0.05 + patch * 0.2), 0.62 + patch * 0.2, DOOR.z + 0.008], [0, 0, 0.05], () => sheet(o, 'control_cabinets_patch', rect(0.2, 0.13), 0.0005));
  // the sides: a meter on the handle's side, a vent on the other
  if (meter) o.put([-hand * W, 0, 0], [0, -hand * UP, 0], () => meterBox(o));
  o.put([hand * W, 0.4, 0], [0, hand * UP, 0], () => vent(o, skin));
  o.put([0, 0, BACK], [0, Math.PI, 0], () => behind(o, skin, hand));
}

/** The pad's bevelled skin, and the bead of sealant the cabinet sits in. */
function pad(o) {
  box(o, 'control_cabinets_pad', 1.0, PAD, 0.62, { bevel: 0.016 });
  const a = rect(2 * W + 0.03, FRONT - BACK + 0.03), b = rect(2 * W + 0.006, FRONT - BACK + 0.006);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; o.quad('control_cabinets_bead', [a[i][0], PAD, -a[i][1]], [a[j][0], PAD, -a[j][1]], [b[j][0], PAD + 0.014, -b[j][1]], [b[i][0], PAD + 0.014, -b[i][1]]); }
}

function front(o, leaf, hand) {
  // the seam: dark on the body round the leaf; the leaf with its folded edge
  const gap = rect(DOOR.w + 0.016, DOOR.h + 0.016), edge = rect(DOOR.w, DOOR.h);
  o.put([0, DOOR.y, FRONT + 0.003], null, () => { for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; o.quad('gap_dark', [...gap[i], 0], [...gap[j], 0], [...edge[j], 0], [...edge[i], 0]); } });
  panel(o, leaf, DOOR.w + 0.006, DOOR.h + 0.006, { fold: 0.0145, bevel: 0.005, at: [0, DOOR.y, FRONT] });
  // hinge line: one long pin with three knuckles on it
  const x = hand * (DOOR.w / 2 + 0.008);
  lathe(o, leaf, [[0.005, 0.164], [0.005, 1.396]], { n: 4, cap: false, at: [x, 0, FRONT + 0.008] });
  for (const y of [0.34, 0.78, 1.22]) lathe(o, 'stainless', [[0.009, y - 0.045], [0.009, y + 0.045]], { n: 6, at: [x, 0, FRONT + 0.01] });
  // the lever handle on its plate
  o.put([-hand * (DOOR.w / 2 - 0.07), 0.82, DOOR.z + 0.0045], null, () => {
    sheet(o, 'stainless', rect(0.056, 0.2, 0.014, 1), 0.004, { bevel: 0.002 });
    lathe(o, 'stainless', [[0.016, 0], [0.013, 0.018]], { n: 8, cap: false, at: [0, 0.045, 0.004], turn: [UP, 0, 0] });
    box(o, 'stainless', 0.03, 0.19, 0.012, { edges: 'all', bevel: 0.004, open: '', at: [0, -0.12, 0.021] });
  });
  // louvres: a long row under the roof edge, in two banks; the intake low in the door
  slots(o, leaf, 0.75, 0.066, 2, [0, 1.445, FRONT + 0.007]);
  slots(o, leaf, 0.51, 0.15, 4, [0, 0.33, DOOR.z + 0.013]);
}

/** Pressed louvres: n dark slots one under the other, a sloping hood over each, so that they also read from above. */
function slots(o, mat, w, h, n, at) {
  o.put(at, null, () => {
    o.quad('gap_dark', [-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2 - 0.004, 0], [-w / 2, h / 2 - 0.004, 0]);
    const p = h / n, x = w / 2;
    for (let i = 0; i < n; i++) {
      const y = h / 2 - i * p, low = y - p * 0.52, z = 0.011;
      o.quad(mat, [-x, low, z], [x, low, z], [x, y, 0.003], [-x, y, 0.003]);
      o.quad(mat, [-x, low - 0.003, z - 0.002], [x, low - 0.003, z - 0.002], [x, low, z], [-x, low, z]);
    }
  });
}

function roof(o, skin) {
  // folded drip edge along the front and the sides
  const h = 0.014, e = 0.005;
  face(o, skin, [-0.495, 1.532, 0.315], [0.495, 1.532, 0.315], [0.495, 1.532 + h, 0.315], [-0.495, 1.532 + h, 0.315], [0, 0, 1]);
  face(o, skin, [-0.495, 1.532 + h, 0.315], [0.495, 1.532 + h, 0.315], [0.49, 1.535 + h, 0.31], [-0.49, 1.535 + h, 0.31], [0, 1, 0]);
  // a standing seam from front to back, and the lifting eyes near the back corners
  o.put([0, roofY(0.0), 0.0], [-LEAN, 0, 0], () => box(o, skin, 0.03, 0.006 + e, 0.57, { bevel: 0.005 }));
  for (const s of [-1, 1]) o.put([s * 0.42, roofY(-0.17), -0.17], [-LEAN, 0, 0], () => {
    box(o, 'galvanised', 0.05, 0.007, 0.07, { bevel: 0 });
    tube(o, 'galvanised', [[0, 0.004, -0.022], [0, 0.03, -0.022], [0, 0.046, 0], [0, 0.03, 0.022], [0, 0.004, 0.022]], 0.0065, { n: 3, caps: '' });
  });
}

/** An electric meter in a round glass, on its box; its pipe goes down into the pad. +z is out of the side. */
function meterBox(o) {
  box(o, 'galvanised', 0.2, 0.36, 0.045, { open: '-y -z', at: [0, 0.88, 0.0225] });
  o.put([0, 1.1, 0.045], [UP, 0, 0], () => lathe(o, 'stainless', [[0.088, 0], [0.088, 0.014], [0.077, 0.018, 'glass'], [0.074, 0.045, 'glass'], [0.062, 0.056, 'control_cabinets_dial']], { n: 12 }));
  o.put([0, 1.115, 0.1025], null, () => sheet(o, 'plastic_black', rect(0.06, 0.018), 0.0005));
  tube(o, 'galvanised', [[0, PAD, 0.0225], [0, 0.885, 0.0225]], 0.014, { n: 6, caps: '' });
}

/** A small louvred vent in a side, +z out of it. */
function vent(o, skin) {
  sheet(o, skin, rect(0.27, 0.17), 0.004);
  slots(o, skin, 0.24, 0.14, 4, [0, 0, 0.007]);
}

/** The back, +z out of it: a pipe from the ground with its elbow and lock nut, and the seam of the back sheet. */
function behind(o, skin, hand) {
  // lapped edges of the back sheet, and a strip of its joint half way up
  for (const s of [-1, 1]) o.put([s * (W - 0.02), 0.805, 0], null, () => sheet(o, skin, rect(0.03, 1.29), 0.004));
  o.put([0, 0.95, 0], null, () => sheet(o, skin, rect(0.8, 0.035), 0.004));
  const x = -hand * 0.24;
  tube(o, 'galvanised', bend([[x, PAD, 0.028], [x, 0.36, 0.028], [x, 0.36, 0.004]], 0.02, 3), 0.019, { n: 8, caps: '' });
  lathe(o, 'galvanised', [[0.033, 0.002], [0.033, 0.014]], { n: 6, at: [x, 0.36, 0], turn: [UP, 0, 0] });
}
