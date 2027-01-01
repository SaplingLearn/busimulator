// The vehicles of a Boston street in the 2020s, made in code: no real maker's shape, badge, grille or
// lettering (the invented ones and the plates' numbers: src/car-badges.js). Every car, van and cab is one set of numbers (CARS below) run through
// one builder; sizes are those of ordinary vehicles of each class, the rest are ESTIMATES by eye.
//
//   BODIES[k]                    { name, type (index into traffic-sim TYPES), share, len, wid, hei, ... }
//   buildBody(k, level)          { opaque: faces, glass: faces, blobs... }  level 0 close, 1 middle, 2 far
//   buildWheel(pattern, r, w)    one close wheel (axle along x, outside toward +x, centred on the hub)
//
// Levels: 0 is drawn within about 12 m (seats behind real glass, shut lines, lamps, wheels apart),
// 1 to about 50 m (the same skin with fewer points), 2 beyond (outline, glass, lamps, wheels).
import { curve, clamp, lerp, smooth, VIEW, cut, cutLine, cutSeam, cutPatch, cutRing, mend, clipX, circle, arch, rect, inset, shell, probe, mirrorX, inside, move, turn, flat, box, blob, tube, lathe, grid, faceNormal } from './vehicle-kit.js';
import { sitter } from './vehicle-people.js';
import { oldParts } from './vehicle-old.js';
import { wedgeParts } from './vehicle-wedge.js';

// ---- materials --------------------------------------------------------------------------------------
/** Surface classes (src/vehicle-paint.js). */
export const CLS = { matte: 0, paint: 1, glass: 2, metal: 3, lens: 4, room: 5, mesh: 6, gloss: 7, face: 8, tyre: 9, seam: 10, head: 11, tail: 12, disc: 13, grille: 14, person: 15, badge: 16, dial: 17 };
/** Panels, as far as the lacquer tells them apart (each hangs a little differently, one may come from another car). */
export const PANEL = { wing: 1, front: 2, rear: 3, quarter: 4, bonnet: 5, boot: 6, bumperF: 7, bumperR: 8, roof: 9, pillar: 10 };
/** Lamp codes. */
export const LAMP = { head: 1, tail: 2, drl: 3, cabin: 4, right: 5, display: 6, marker: 7, left: 8, reverse: 9, stop: 10, roof: 11, glow: 12 };
/** Paint codes: 0 own colour, 1 body paint, 2 band colour, 3 body paint or black (roof, mirror caps). */
/** Variant bits per vehicle: parts that only some carry. */
/** Parts that move in the car the player uses (src/vehicle-paint.js turns them): kept in the lamp's byte, 16 x this. */
export const PARTS = { wheel: 1, door: 2 };
export const VAR = { rails: 1, permit: 2, blackRoof: 4, driver: 8, rack: 16, cargo: 32, brush: 64, seat: 128, cng: 1, hybrid: 2 };
const lin = (h) => [16, 8, 0].map((s) => { const c = ((h >> s) & 255) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const M = (hex, cls = 0, o = {}) => ({ c: lin(hex), cls, paint: 0, lamp: 0, var: 0, ao: 1, ...o });
const as = (m, o) => ({ ...m, ...o });
export const MATS = {
  paint: M(0xffffff, CLS.paint, { paint: 1 }), band: M(0xffffff, CLS.paint, { paint: 2 }), roof: M(0xffffff, CLS.paint, { paint: 3 }),
  jamb: M(0x6a6a6a, 0, { paint: 1 }),
  seam: M(0x1c1d1f, 0, { ao: 0.7 }), clad: M(0x232527), trim: M(0x17181a), gloss: M(0x0b0c0e, CLS.gloss), glass: M(0x0d1114, CLS.glass),
  frit: M(0x08090a, CLS.gloss), mesh: M(0x141517, CLS.mesh), chrome: M(0xc4c7ca, CLS.metal), satin: M(0x8d9093, CLS.metal), steel: M(0x5d6063, CLS.metal),
  liner: M(0x0a0a0b, 0, { ao: 0.5 }), under: M(0x0c0c0d, 0, { ao: 0.4 }), tyre: M(0x1b1b1d, CLS.tyre), well: M(0x050505, 0, { ao: 0.4 }),
  room: M(0x1f2124, CLS.room), dash: M(0x17181a, CLS.room), seat: M(0x2c2e31, CLS.room), seatL: M(0x6b6257, CLS.room), carpet: M(0x101112, CLS.room), ceil: M(0x6d6d69, CLS.room),
  bowl: M(0x24272b, CLS.lens), lampHead: M(0xf3f4f2, CLS.lens, { lamp: LAMP.head }), drl: M(0xf6f7f6, CLS.lens, { lamp: LAMP.drl }),
  tail: M(0x7a0a0c, CLS.lens, { lamp: LAMP.tail }), tailDark: M(0x3e0506, CLS.lens), stop: M(0x6a0a0c, CLS.lens, { lamp: LAMP.stop }),
  ambR: M(0x8a4c18, CLS.lens, { lamp: LAMP.right }), ambL: M(0x8a4c18, CLS.lens, { lamp: LAMP.left }), redR: M(0x7a0a0c, CLS.lens, { lamp: LAMP.right }), redL: M(0x7a0a0c, CLS.lens, { lamp: LAMP.left }),
  reverse: M(0xd9dbdc, CLS.lens, { lamp: LAMP.reverse }), reflA: M(0xa85312, CLS.lens), reflR: M(0x6a0a0c, CLS.lens),
  headU: M(0, CLS.head, { lamp: LAMP.head, patch: true, kind: 0 }), tailU: M(0, CLS.tail, { lamp: LAMP.tail, patch: true, kind: 0 }), brakeDisc: M(0, CLS.disc), rubberM: M(0x1b1b1d),
  plate: M(0xe4e3dc), plateDark: M(0x141516), mirror: M(0x9fb0bb, CLS.metal),
  permit: M(0xe2ded2), glow: M(0x46d8ff, CLS.lens, { lamp: LAMP.glow }),
  white: M(0xe9e9e6, CLS.paint), whiteRib: M(0xcfcfcb, CLS.paint), wood: M(0x6f5b43), alu: M(0xa4a7aa, CLS.metal), rubber: M(0x131314), yellow: M(0xe0a11c, CLS.paint),
};
const T = MATS;
/** The shut line in a surface of that material (its own lacquer or plastic runs over the two edges), or null. */
const seams = new Map(), rolls = new Map();
const lined = (m, shine) => ({ c: m.c, cls: CLS.seam, paint: m.paint, lamp: 0, var: m.var, ao: 1, seam: true, grey: m.paint ? 0 : Math.max(0.02, Math.sqrt((m.c[0] + m.c[1] + m.c[2]) / 3)), shine });
export const seamOf = (m) => { if (!m || m.cls > CLS.paint) return null; if (!seams.has(m)) seams.set(m, lined(m, m.cls === CLS.paint ? 1 : 0)); return seams.get(m); };
export const rollOf = (m) => { if (!m || m.cls > CLS.paint) return null; if (!rolls.has(m)) rolls.set(m, lined(m, 0.5)); return rolls.get(m); };
/** Clear glass of the close bodies: how much of the light behind it a pane keeps back. */
export const tint = (k) => as(MATS.glass, { ao: k });
/** A grille: tone of its slats (0 .. 1, as seen), kind 0 slats across, 1 honeycomb, 2 upright bars. */
export const grille = (tone, kind) => ({ ...M(0, CLS.grille), asIs: [tone, 0, kind / 8] });
/** Glass of the middle bodies: one sees through it to the far side (src/vehicle-paint.js). belt, top: heights of the windows; seat: z of the front seats' cushions. */
export const pane = (belt, top, seat) => // (seat 4: the windscreen of something big, belt: the middle of the driver's head)
  ({ ...M(0, CLS.glass), asIs: [belt / 4, top / 4, (seat + 4) / 8] });
const lr = (sd, o) => (sd > 0 ? o === 'amb' ? T.ambR : T.redR : o === 'amb' ? T.ambL : T.redL);

// ---- cars, vans, cabs: the numbers --------------------------------------------------------------------
// len, wid, hei; axF / axR: u of the axles; r: tyre radius, tw: its width
// top     the edge between flank and lid along the car: [[u from the centre, y], ...]
// nose    [[y, how far the front is set back], ...]; tail likewise; side [[share of height, set in]]
// plan    share of the half width along the car: [[u, share], ...]
// bow, cor  sweep of the two ends, and their corners [from share of the half width, depth]
// gh      the glasshouse: ws [base u, top u], rg [base u, top u] (rear glass), w [half width at the
//         belt, at the roof], roof [[u, y], ...], bow [windscreen, rear], bul: how convex the sides are
// dlo     side windows: front / rear edge offsets, posts [[u, width], ...], blind: from this u back no glass
// doors   u of the shut lines; lampF / lampR polygons in (metres from the centre line round the corner, y)
const base = {
  gc: 0.2, tw: 0.225, rr: 0.05, crown: [[-9, 0.03], [0, 0.03], [9, 0.05]], side: [[0, 0.08], [0.12, 0.034], [0.22, 0.008], [0.42, 0.024], [0.63, 0], [0.8, 0.024], [1, 0.045]],
  bow: [0.16, 0.12], cor: [[0.62, 0.3], [0.7, 0.22]], clad: 0, dlo: {}, seats: 2, sill: 0.09, grille: 'low', drl: 'top', tailBar: false, plateF: 0.5, plateR: 0.78, exhaust: true, glassR: true,
};
const CARS = {
  // --- sport utility vehicles, small and middle
  suvA: { up: 0.1, type: 2, share: 13, len: 4.6, wid: 1.86, hei: 1.72, axF: 1.40, axR: -1.29, r: 0.355,
    top: [[-2.3, 1.04], [-1.6, 1.08], [0, 1.03], [1.1, 1.01], [1.7, 0.95], [2.3, 0.83]], nose: [[0.2, 0.1], [0.34, 0.02], [0.52, 0], [0.7, 0.025], [0.86, 0.1]], tail: [[0.22, 0.12], [0.4, 0.01], [0.58, 0], [0.66, 0.05], [0.95, 0.045], [1.1, 0.08]],
    plan: [[-2.3, 0.9], [-1.5, 0.985], [0, 1], [1.5, 0.98], [2.3, 0.9]], clad: 0.05, sill: 0.15,
    gh: { ws: [1.1, 0.34], rg: [-2.14, -1.72], w: [0.875, 0.635], roof: [[-1.9, 1.615], [-1.2, 1.685], [-0.4, 1.72], [0.2, 1.705], [0.5, 1.67]], bow: [0.2, 0.1] },
    dlo: { posts: [[-0.22, 0.085], [-1.18, 0.07]], rear: 0.2 }, doors: [0.86, -0.22, -1.2], spoiler: 0.16,
    lampF: [[0.44, 0.70], [1.02, 0.745], [1.06, 0.81], [0.44, 0.765]], lampR: [[0.3, 0.88], [1.06, 0.86], [1.1, 0.99], [0.3, 0.945]], grille: 'wide' },
  suvB: { up: 0.08, type: 2, share: 11, len: 4.68, wid: 1.87, hei: 1.76, axF: 1.42, axR: -1.29, r: 0.36,
    top: [[-2.34, 1.08], [-1.4, 1.1], [0, 1.07], [1.05, 1.06], [1.8, 1.0], [2.34, 0.9]], nose: [[0.2, 0.08], [0.36, 0.015], [0.56, 0], [0.78, 0.012], [0.94, 0.07]], tail: [[0.22, 0.1], [0.42, 0], [0.6, 0.0], [0.7, 0.05], [1.0, 0.035], [1.15, 0.05]],
    plan: [[-2.34, 0.93], [-1.5, 0.99], [0, 1], [1.6, 0.985], [2.34, 0.93]], clad: 0.06, sill: 0.17, bow: [0.11, 0.08], cor: [[0.72, 0.22], [0.78, 0.17]],
    gh: { ws: [1, 0.42], rg: [-2.22, -1.98], w: [0.885, 0.675], roof: [[-2.1, 1.68], [-1.2, 1.74], [-0.4, 1.76], [0.2, 1.75], [0.6, 1.71]], bow: [0.17, 0.07] },
    dlo: { posts: [[-0.2, 0.09], [-1.2, 0.075]], rear: 0.1 }, doors: [0.88, -0.2, -1.22], spoiler: 0.1,
    lampF: [[0.5, 0.77], [0.98, 0.79], [1.0, 0.9], [0.5, 0.88]], lampR: [[0.62, 0.84], [1.0, 0.84], [1.04, 1.06], [0.68, 1.05]], grille: 'tall', drl: 'low' },
  suvC: { up: 0.1, type: 2, share: 8, len: 5.02, wid: 1.98, hei: 1.82, axF: 1.53, axR: -1.4, r: 0.38,
    top: [[-2.51, 1.1], [-1.6, 1.13], [0, 1.09], [1.1, 1.08], [1.9, 1.03], [2.51, 0.93]], nose: [[0.2, 0.08], [0.36, 0.01], [0.58, 0], [0.82, 0.012], [0.98, 0.08]], tail: [[0.22, 0.1], [0.42, 0], [0.62, 0], [0.72, 0.045], [1.05, 0.035], [1.2, 0.06]],
    plan: [[-2.51, 0.92], [-1.6, 0.99], [0, 1], [1.6, 0.985], [2.51, 0.92]], clad: 0.03, sill: 0.13, bow: [0.13, 0.09], cor: [[0.68, 0.26], [0.76, 0.2]],
    gh: { ws: [1.2, 0.5], rg: [-2.36, -2.02], w: [0.935, 0.7], roof: [[-2.15, 1.73], [-1.2, 1.8], [-0.4, 1.82], [0.3, 1.805], [0.65, 1.77]], bow: [0.19, 0.08] },
    dlo: { posts: [[-0.16, 0.09], [-1.12, 0.085]], rear: 0.12 }, doors: [0.98, -0.16, -1.26], spoiler: 0.12, seats: 3,
    lampF: [[0.48, 0.8], [1.08, 0.84], [1.12, 0.915], [0.48, 0.88]], lampR: [[0.3, 0.95], [1.1, 0.93], [1.14, 1.06], [0.3, 1.0]], grille: 'tall', tailBar: true },
  suvD: { up: 0.1, type: 2, share: 9, len: 4.36, wid: 1.8, hei: 1.65, axF: 1.32, axR: -1.29, r: 0.34,
    top: [[-2.18, 1.0], [-1.5, 1.05], [0, 0.99], [1.0, 0.975], [1.6, 0.92], [2.18, 0.8]], nose: [[0.18, 0.1], [0.32, 0.02], [0.5, 0], [0.68, 0.025], [0.82, 0.1]], tail: [[0.22, 0.12], [0.4, 0.01], [0.56, 0], [0.66, 0.06], [0.92, 0.05], [1.05, 0.09]],
    plan: [[-2.18, 0.89], [-1.4, 0.985], [0, 1], [1.4, 0.98], [2.18, 0.88]], clad: 0.055, sill: 0.16,
    gh: { ws: [1.04, 0.32], rg: [-2.0, -1.5], w: [0.845, 0.61], roof: [[-1.7, 1.54], [-1.1, 1.61], [-0.4, 1.65], [0.1, 1.64], [0.45, 1.6]], bow: [0.2, 0.1] },
    dlo: { posts: [[-0.26, 0.085], [-1.1, 0.07]], rear: 0.24 }, doors: [0.8, -0.26, -1.14], spoiler: 0.15,
    lampF: [[0.4, 0.67], [0.98, 0.72], [1.03, 0.77], [0.4, 0.725]], lampR: [[0.28, 0.85], [1.0, 0.83], [1.05, 0.95], [0.28, 0.91]], grille: 'low' },
  // an electric crossover: smooth nose, no grille
  suvE: { up: 0.05, type: 2, share: 5, len: 4.75, wid: 1.92, hei: 1.62, axF: 1.47, axR: -1.42, r: 0.36,
    top: [[-2.375, 1.03], [-1.5, 1.05], [0, 0.97], [1.1, 0.94], [1.7, 0.87], [2.375, 0.7]], nose: [[0.18, 0.09], [0.3, 0.02], [0.45, 0], [0.6, 0.02], [0.74, 0.12]], tail: [[0.22, 0.13], [0.42, 0.01], [0.58, 0], [0.7, 0.04], [0.98, 0.06], [1.1, 0.12]],
    plan: [[-2.375, 0.88], [-1.4, 0.985], [0, 1], [1.4, 0.985], [2.375, 0.88]], clad: 0, sill: 0.12, bow: [0.2, 0.14], cor: [[0.55, 0.34], [0.64, 0.27]], crown: [[-9, 0.03], [1, 0.04], [2, 0.09], [9, 0.09]],
    gh: { ws: [1.42, 0.35], rg: [-2.2, -1.2], w: [0.88, 0.6], roof: [[-1.7, 1.45], [-1, 1.56], [-0.3, 1.62], [0.2, 1.61], [0.55, 1.57]], bow: [0.24, 0.12] },
    dlo: { posts: [[-0.24, 0.08], [-1.2, 0.05]], rear: 0.18, blackRoof: true }, doors: [0.92, -0.24, -1.24],
    lampF: [[0.52, 0.6], [1.05, 0.68], [1.12, 0.735], [0.52, 0.665]], lampR: [[0.36, 0.88], [1.06, 0.86], [1.12, 0.96], [0.36, 0.93]], grille: 'none', exhaust: false },
  // --- sedans
  sedanA: { up: 0.045, type: 0, share: 12, len: 4.68, wid: 1.82, hei: 1.44, axF: 1.39, axR: -1.31, r: 0.325,
    top: [[-2.34, 0.96], [-1.7, 0.99], [-1, 0.95], [0, 0.9], [1.0, 0.89], [1.7, 0.83], [2.34, 0.69]], nose: [[0.16, 0.09], [0.28, 0.015], [0.45, 0], [0.6, 0.02], [0.74, 0.1]], tail: [[0.2, 0.12], [0.36, 0.01], [0.55, 0], [0.75, 0.035], [0.98, 0.06]],
    plan: [[-2.34, 0.88], [-1.5, 0.98], [0, 1], [1.5, 0.98], [2.34, 0.88]], gc: 0.17,
    gh: { ws: [1.18, 0.22], rg: [-1.92, -1.12], w: [0.845, 0.575], roof: [[-1.5, 1.3], [-1.0, 1.385], [-0.4, 1.435], [0, 1.44], [0.4, 1.405]], bow: [0.22, 0.16] },
    dlo: { posts: [[-0.3, 0.08], [-1.16, 0.05]], rear: 0.3 }, doors: [0.86, -0.3, -1.22], trunk: -1.8,
    lampF: [[0.42, 0.58], [1.0, 0.64], [1.06, 0.7], [0.42, 0.635]], lampR: [[0.34, 0.76], [1.02, 0.76], [1.08, 0.88], [0.34, 0.855]], grille: 'wide', plateF: 0.42, plateR: 0.62 },
  sedanB: { up: 0.045, type: 0, share: 9, len: 4.92, wid: 1.85, hei: 1.45, axF: 1.46, axR: -1.38, r: 0.335,
    top: [[-2.46, 1.0], [-1.8, 1.02], [-1, 0.97], [0, 0.93], [1.0, 0.92], [1.8, 0.87], [2.46, 0.73]], nose: [[0.16, 0.08], [0.3, 0.01], [0.48, 0], [0.64, 0.015], [0.78, 0.09]], tail: [[0.2, 0.11], [0.36, 0], [0.58, 0], [0.78, 0.035], [1.02, 0.05]],
    plan: [[-2.46, 0.9], [-1.5, 0.985], [0, 1], [1.5, 0.985], [2.46, 0.89]], gc: 0.17,
    gh: { ws: [1.2, 0.26], rg: [-2.0, -1.2], w: [0.86, 0.585], roof: [[-1.6, 1.31], [-1.0, 1.4], [-0.4, 1.445], [0, 1.45], [0.45, 1.415]], bow: [0.22, 0.16] },
    dlo: { posts: [[-0.28, 0.08], [-1.24, 0.06]], rear: 0.34 }, doors: [0.88, -0.28, -1.3], trunk: -1.9,
    lampF: [[0.46, 0.63], [1.04, 0.68], [1.08, 0.75], [0.46, 0.69]], lampR: [[0.3, 0.8], [1.04, 0.79], [1.1, 0.92], [0.3, 0.88]], grille: 'tall', plateF: 0.42, plateR: 0.6, tailBar: true, chromeDlo: true },
  sedanE: { up: 0.045, type: 0, share: 5, len: 4.72, wid: 1.85, hei: 1.44, axF: 1.44, axR: -1.43, r: 0.335,
    top: [[-2.36, 0.98], [-1.7, 1.0], [-1, 0.94], [0, 0.88], [1.1, 0.86], [1.8, 0.79], [2.36, 0.63]], nose: [[0.15, 0.09], [0.26, 0.015], [0.42, 0], [0.54, 0.02], [0.68, 0.12]], tail: [[0.2, 0.12], [0.4, 0.01], [0.6, 0], [0.8, 0.05], [1.0, 0.07]],
    plan: [[-2.36, 0.86], [-1.4, 0.98], [0, 1], [1.4, 0.985], [2.36, 0.87]], gc: 0.15, bow: [0.2, 0.16], cor: [[0.55, 0.34], [0.62, 0.28]], crown: [[-9, 0.03], [1, 0.04], [2, 0.08], [9, 0.08]],
    gh: { ws: [1.4, 0.3], rg: [-2.02, -0.95], w: [0.85, 0.565], roof: [[-1.6, 1.26], [-1.0, 1.37], [-0.4, 1.43], [0, 1.44], [0.45, 1.395]], bow: [0.24, 0.16] },
    dlo: { posts: [[-0.26, 0.075], [-1.2, 0.045]], rear: 0.3, blackRoof: true }, doors: [0.92, -0.26, -1.28], trunk: -1.95,
    lampF: [[0.5, 0.55], [1.06, 0.62], [1.12, 0.675], [0.5, 0.605]], lampR: [[0.36, 0.8], [1.04, 0.78], [1.1, 0.9], [0.36, 0.875]], grille: 'none', plateF: 0.38, plateR: 0.6, exhaust: false },
  // an older plain sedan, ten to fifteen years old
  sedanO: { up: 0.045, type: 0, share: 6, len: 4.8, wid: 1.8, hei: 1.47, axF: 1.42, axR: -1.33, r: 0.32,
    top: [[-2.4, 0.98], [-1.8, 1.0], [-1, 0.96], [0, 0.93], [1.0, 0.93], [1.8, 0.88], [2.4, 0.74]], nose: [[0.18, 0.07], [0.32, 0.01], [0.5, 0], [0.66, 0.015], [0.8, 0.08]], tail: [[0.22, 0.1], [0.38, 0], [0.56, 0], [0.8, 0.03], [1.0, 0.04]],
    plan: [[-2.4, 0.9], [-1.5, 0.985], [0, 1], [1.5, 0.985], [2.4, 0.9]], gc: 0.18, bow: [0.17, 0.12], cor: [[0.62, 0.28], [0.7, 0.2]],
    gh: { ws: [1.08, 0.24], rg: [-1.88, -1.2], w: [0.835, 0.595], roof: [[-1.5, 1.37], [-1.0, 1.43], [-0.4, 1.465], [0, 1.47], [0.4, 1.435]], bow: [0.2, 0.14] },
    dlo: { posts: [[-0.32, 0.08], [-1.14, 0.06]], rear: 0.26 }, doors: [0.8, -0.32, -1.2], trunk: -1.76,
    lampF: [[0.42, 0.6], [0.98, 0.64], [1.02, 0.77], [0.42, 0.71]], lampR: [[0.5, 0.76], [1.0, 0.76], [1.04, 0.92], [0.5, 0.9]], grille: 'bar', drl: 'none', plateF: 0.44, plateR: 0.72, sill: 0 },
  // --- hatchbacks and a wagon
  hatchA: { type: 1, share: 6, len: 4.3, wid: 1.79, hei: 1.47, axF: 1.3, axR: -1.3, r: 0.32,
    top: [[-2.15, 0.96], [-1.5, 1.0], [0, 0.93], [1.0, 0.92], [1.6, 0.86], [2.15, 0.73]], nose: [[0.16, 0.09], [0.3, 0.015], [0.46, 0], [0.62, 0.02], [0.76, 0.09]], tail: [[0.2, 0.12], [0.38, 0.01], [0.54, 0], [0.64, 0.05], [0.9, 0.04], [1.0, 0.07]],
    plan: [[-2.15, 0.89], [-1.4, 0.985], [0, 1], [1.4, 0.98], [2.15, 0.88]], gc: 0.17,
    gh: { ws: [1.06, 0.2], rg: [-1.98, -1.55], w: [0.835, 0.59], roof: [[-1.7, 1.38], [-1.1, 1.44], [-0.4, 1.47], [0, 1.465], [0.35, 1.43]], bow: [0.2, 0.1] },
    dlo: { posts: [[-0.32, 0.08], [-1.14, 0.06]], rear: 0.22 }, doors: [0.76, -0.32, -1.18], spoiler: 0.13,
    lampF: [[0.44, 0.61], [0.98, 0.66], [1.02, 0.73], [0.44, 0.67]], lampR: [[0.46, 0.8], [1.0, 0.78], [1.05, 0.92], [0.46, 0.89]], grille: 'low', plateF: 0.42, plateR: 0.66 },
  hatchB: { type: 1, share: 4, len: 4.06, wid: 1.72, hei: 1.52, axF: 1.27, axR: -1.26, r: 0.31,
    top: [[-2.03, 1.0], [-1.4, 1.02], [0, 0.96], [0.95, 0.95], [1.5, 0.9], [2.03, 0.76]], nose: [[0.18, 0.08], [0.3, 0.015], [0.46, 0], [0.64, 0.02], [0.8, 0.09]], tail: [[0.2, 0.1], [0.38, 0.01], [0.56, 0], [0.66, 0.04], [0.95, 0.03], [1.05, 0.05]],
    plan: [[-2.03, 0.9], [-1.4, 0.985], [0, 1], [1.4, 0.98], [2.03, 0.89]], gc: 0.17,
    gh: { ws: [1.1, 0.18], rg: [-1.9, -1.62], w: [0.8, 0.585], roof: [[-1.75, 1.45], [-1.1, 1.5], [-0.4, 1.52], [0, 1.515], [0.35, 1.475]], bow: [0.18, 0.08] },
    dlo: { posts: [[-0.34, 0.08], [-1.12, 0.07]], rear: 0.12 }, doors: [0.74, -0.34, -1.16], spoiler: 0.08,
    lampF: [[0.44, 0.62], [0.92, 0.67], [0.96, 0.79], [0.44, 0.71]], lampR: [[0.62, 0.8], [0.94, 0.8], [0.98, 1.0], [0.66, 0.99]], grille: 'low', drl: 'none', plateF: 0.42, plateR: 0.72 },
  wagon: { type: 1, share: 3, len: 4.5, wid: 1.82, hei: 1.52, axF: 1.36, axR: -1.31, r: 0.34,
    top: [[-2.25, 1.0], [-1.5, 1.02], [0, 0.97], [1.0, 0.96], [1.7, 0.9], [2.25, 0.78]], nose: [[0.18, 0.09], [0.32, 0.015], [0.5, 0], [0.66, 0.02], [0.8, 0.09]], tail: [[0.2, 0.12], [0.4, 0.01], [0.56, 0], [0.66, 0.05], [0.92, 0.04], [1.05, 0.07]],
    plan: [[-2.25, 0.9], [-1.4, 0.985], [0, 1], [1.4, 0.98], [2.25, 0.89]], gc: 0.2, clad: 0.05, sill: 0.15,
    gh: { ws: [1.06, 0.22], rg: [-2.1, -1.66], w: [0.85, 0.61], roof: [[-1.85, 1.44], [-1.1, 1.5], [-0.4, 1.52], [0, 1.515], [0.4, 1.48]], bow: [0.2, 0.1] },
    dlo: { posts: [[-0.3, 0.08], [-1.16, 0.07]], rear: 0.16 }, doors: [0.78, -0.3, -1.2], spoiler: 0.12,
    lampF: [[0.44, 0.65], [1.0, 0.7], [1.04, 0.78], [0.44, 0.72]], lampR: [[0.5, 0.84], [1.02, 0.82], [1.06, 0.97], [0.5, 0.94]], grille: 'wide', plateF: 0.44, plateR: 0.7 },
  // --- minivan
  minivan: { type: 2, share: 4, len: 5.14, wid: 1.99, hei: 1.76, axF: 1.6, axR: -1.45, r: 0.35,
    top: [[-2.57, 1.02], [-1.6, 1.04], [0, 0.98], [1.2, 0.98], [1.9, 0.94], [2.57, 0.78]], nose: [[0.17, 0.09], [0.32, 0.015], [0.5, 0], [0.68, 0.025], [0.84, 0.12]], tail: [[0.2, 0.1], [0.38, 0], [0.56, 0], [0.66, 0.05], [0.95, 0.035], [1.1, 0.05]],
    plan: [[-2.57, 0.92], [-1.6, 0.99], [0, 1], [1.6, 0.98], [2.57, 0.87]], gc: 0.17, sill: 0.08,
    gh: { ws: [1.72, 0.62], rg: [-2.44, -2.12], w: [0.935, 0.72], roof: [[-2.3, 1.66], [-1.2, 1.74], [-0.2, 1.76], [0.4, 1.74], [0.8, 1.7]], bow: [0.24, 0.08] },
    dlo: { posts: [[0.0, 0.1], [-1.2, 0.09]], rear: 0.12 }, doors: [1.14, 0.0, -1.24], slide: true, spoiler: 0.1, seats: 3,
    lampF: [[0.48, 0.66], [1.08, 0.72], [1.14, 0.82], [0.48, 0.735]], lampR: [[0.72, 0.86], [1.08, 0.86], [1.12, 1.02], [0.72, 1.02]], grille: 'wide', plateF: 0.44, plateR: 0.76 },
  // --- pickups: four doors and a short bed
  pickupA: { type: 3, share: 5, len: 5.88, wid: 2.03, hei: 1.95, axF: 1.95, axR: -1.73, r: 0.405, tw: 0.27,
    top: [[-2.94, 1.27], [-1, 1.27], [0, 1.24], [1.3, 1.25], [2.2, 1.22], [2.94, 1.13]], nose: [[0.3, 0.09], [0.45, 0.0], [0.66, 0], [0.72, 0.035], [1.05, 0.035], [1.18, 0.09]], tail: [[0.36, 0.06], [0.5, 0], [0.68, 0], [0.72, 0.07], [1.3, 0.07]],
    plan: [[-2.94, 0.97], [-1.5, 0.985], [0, 1], [1.8, 0.985], [2.94, 0.94]], gc: 0.32, clad: 0.04, sill: 0.05, bow: [0.08, 0.02], cor: [[0.78, 0.18], [0.92, 0.05]], rr: 0.045, side: [[0, 0.06], [0.2, 0.02], [0.5, 0.01], [0.75, 0], [1, 0.012]],
    gh: { ws: [1.42, 0.75], rg: [-0.98, -0.88], w: [0.945, 0.735], roof: [[-0.95, 1.89], [-0.4, 1.94], [0.3, 1.95], [0.7, 1.93], [0.95, 1.89]], bow: [0.16, 0.03], cor: [[0.8, 0.1], [0.9, 0.06]] },
    dlo: { posts: [[0.28, 0.1]], rear: 0.09 }, doors: [1.28, 0.28, -0.84], bed: [-1.08, -2.82, 0.72], seats: 2,
    lampF: [[0.62, 0.86], [1.02, 0.88], [1.05, 1.08], [0.62, 1.06]], lampR: [[0.86, 0.82], [1.06, 0.82], [1.06, 1.22], [0.86, 1.22]], grille: 'truck', drl: 'side', plateF: 0.56, plateR: 0.6, bumper: true },
  pickupB: { type: 3, share: 3, len: 5.4, wid: 1.93, hei: 1.82, axF: 1.72, axR: -1.55, r: 0.385, tw: 0.255,
    top: [[-2.7, 1.15], [-1, 1.16], [0, 1.12], [1.2, 1.12], [2.0, 1.08], [2.7, 0.97]], nose: [[0.28, 0.09], [0.42, 0.01], [0.6, 0], [0.7, 0.03], [0.95, 0.035], [1.05, 0.1]], tail: [[0.34, 0.06], [0.46, 0], [0.62, 0], [0.66, 0.06], [1.2, 0.06]],
    plan: [[-2.7, 0.97], [-1.5, 0.985], [0, 1], [1.6, 0.985], [2.7, 0.91]], gc: 0.3, clad: 0.06, sill: 0.06, bow: [0.11, 0.02], cor: [[0.7, 0.22], [0.92, 0.05]], rr: 0.045, side: [[0, 0.06], [0.2, 0.02], [0.5, 0.01], [0.75, 0], [1, 0.012]],
    gh: { ws: [1.3, 0.62], rg: [-0.95, -0.82], w: [0.89, 0.67], roof: [[-0.9, 1.75], [-0.4, 1.81], [0.2, 1.82], [0.6, 1.8], [0.8, 1.77]], bow: [0.18, 0.03], cor: [[0.78, 0.1], [0.9, 0.06]] },
    dlo: { posts: [[0.18, 0.095]], rear: 0.09 }, doors: [1.12, 0.18, -0.8], bed: [-1.05, -2.58, 0.66], seats: 2,
    lampF: [[0.52, 0.82], [1.0, 0.85], [1.04, 0.96], [0.52, 0.93]], lampR: [[0.82, 0.76], [1.0, 0.76], [1.0, 1.1], [0.82, 1.1]], grille: 'tall', plateF: 0.52, plateR: 0.56, bumper: true },
  // --- vans: a tall one, a small one, both without windows behind the doors
  vanH: { type: 4, share: 5, len: 5.95, wid: 2.05, hei: 2.65, axF: 1.95, axR: -1.7, r: 0.36, tw: 0.235,
    top: [[-2.97, 1.18], [0, 1.18], [1.6, 1.18], [2.2, 1.15], [2.97, 0.98]], nose: [[0.24, 0.08], [0.4, 0.01], [0.6, 0], [0.8, 0.03], [1.0, 0.12]], tail: [[0.3, 0.05], [0.5, 0], [0.66, 0], [0.72, 0.05], [1.2, 0.05]],
    plan: [[-2.97, 0.985], [-1.6, 1], [0, 1], [1.7, 0.985], [2.97, 0.9]], gc: 0.24, sill: 0, bow: [0.12, 0.02], cor: [[0.68, 0.26], [0.95, 0.04]], rr: 0.03, side: [[0, 0.04], [0.2, 0.01], [0.6, 0], [1, 0.0]],
    gh: { ws: [2.18, 1.42], rg: [-2.92, -2.88], w: [1.02, 0.83], roof: [[-2.97, 2.6], [0, 2.65], [0.9, 2.62], [1.25, 2.52], [1.6, 2.36]], bow: [0.18, 0.02], cor: [[0.72, 0.16], [0.95, 0.04]], rr: 0.1, sideIn: [[0, 0], [0.45, 0.02], [0.75, 0.07], [1, 0.19]] },
    dlo: { posts: [], rear: 0, blind: 1.0, top: 0.52 }, doors: [1.72, 0.92, -0.42], slide: true, van: true, seats: 1,
    lampF: [[0.52, 0.8], [1.04, 0.86], [1.08, 1.02], [0.6, 0.98]], lampR: [[0.86, 0.86], [1.04, 0.86], [1.04, 1.4], [0.9, 1.4]], grille: 'bar', drl: 'none', plateF: 0.48, plateR: 0.62, glassR: false, mirror: 'tall' },
  vanS: { type: 4, share: 3, len: 4.75, wid: 1.84, hei: 1.86, axF: 1.45, axR: -1.46, r: 0.325,
    top: [[-2.375, 1.08], [0, 1.08], [1.25, 1.08], [1.7, 1.03], [2.375, 0.82]], nose: [[0.2, 0.09], [0.34, 0.01], [0.52, 0], [0.7, 0.03], [0.86, 0.12]], tail: [[0.26, 0.06], [0.42, 0], [0.6, 0], [0.66, 0.04], [1.1, 0.04]],
    plan: [[-2.375, 0.975], [-1.4, 1], [0, 1], [1.4, 0.985], [2.375, 0.88]], gc: 0.2, sill: 0.1, bow: [0.14, 0.03], cor: [[0.65, 0.27], [0.92, 0.05]], rr: 0.03, side: [[0, 0.05], [0.2, 0.015], [0.6, 0], [1, 0.0]],
    gh: { ws: [1.62, 0.78], rg: [-2.32, -2.26], w: [0.915, 0.73], roof: [[-2.3, 1.82], [-0.6, 1.86], [0.2, 1.84], [0.6, 1.79], [0.95, 1.71]], bow: [0.2, 0.03], cor: [[0.74, 0.13], [0.92, 0.05]], rr: 0.08, sideIn: [[0, 0], [0.4, 0.02], [0.75, 0.07], [1, 0.18]] },
    dlo: { posts: [], rear: 0, blind: 0.2, top: 0.2 }, doors: [1.12, 0.12, -0.72], slide: true, van: true, seats: 1,
    lampF: [[0.46, 0.68], [0.98, 0.76], [1.03, 0.89], [0.5, 0.82]], lampR: [[0.76, 0.84], [0.93, 0.84], [0.93, 1.3], [0.8, 1.3]], grille: 'bar', drl: 'none', plateF: 0.44, plateR: 0.6, glassR: true },
};
/** The cab of the box truck and of the small bus (a van front on a frame). */
const CAB = { len: 2.5, wid: 2.05, hei: 2.2, axF: 0.27, axR: -9, r: 0.4, tw: 0.25,
  top: [[-1.25, 1.36], [0.1, 1.36], [0.6, 1.31], [1.25, 1.1]], nose: [[0.36, 0.05], [0.5, 0], [0.7, 0], [0.76, 0.04], [1.0, 0.05], [1.2, 0.14]], tail: [[0, 0], [2, 0]], plan: [[-1.25, 1], [0.2, 0.99], [1.25, 0.92]], gc: 0.42,
  bow: [0.1, 0], cor: [[0.72, 0.2], [0.98, 0.01]], rr: 0.03, side: [[0, 0.03], [0.3, 0], [1, 0]], sill: 0,
  gh: { ws: [0.58, -0.05], rg: [-1.25, -1.25], w: [1.0, 0.82], roof: [[-1.25, 2.2], [-0.6, 2.2], [-0.2, 2.17], [0.1, 2.08]], bow: [0.14, 0], cor: [[0.75, 0.12], [0.98, 0.01]], rr: 0.08, sideIn: [[0, 0], [0.4, 0.02], [0.75, 0.07], [1, 0.16]] },
  dlo: { posts: [], rear: 0.12, blind: -1.02, top: 0.2 }, doors: [0.42, -1.12], van: true, cab: true, seats: 1, glassR: false,
  lampF: [[0.56, 0.82], [0.98, 0.84], [1.0, 1.04], [0.58, 1.04]], grille: 'truck', drl: 'none', plateF: 0.6, mirror: 'tall', exhaust: false, dually: true };

// how finely each level is cut: columns at the front, in the corners; share of the side stations; rows
const GRID = [
  { f: 3, c: 5, v: [0, 0.1, 0.205, 0.235, 0.44, 0.615, 0.645, 0.82, 1], r: 3, lid: [0.2, 0.58, 1], ds: 0.34, gv: [0, 0.15, 0.4, 0.7, 1], gr: 3, glid: [0.3, 1], arch: 16, wheel: 24 },
  { f: 1, c: 3, v: [0, 0.22, 0.61, 0.66, 1], r: 1, lid: [0.5, 1], ds: 0.9, gv: [0, 0.5, 1], gr: 1, glid: [1], arch: 7, wheel: 14 },
  { f: 1, c: 1, v: [0, 1], r: 0, lid: [1], ds: 9, gv: [0, 1], gr: 0, glid: [1], arch: 0, wheel: 7 },
];
const isSide = (f) => f.v[0][3] > 0.35 && f.v[0][6] < 90;
const isFront = (f) => f.v.reduce((a, v) => a - v[5], 0) > 0.12 * f.v.length;
const isRear = (f) => f.v.reduce((a, v) => a + v[5], 0) > 0.12 * f.v.length;
const isUp = (f) => f.v.reduce((a, v) => a + v[4], 0) > 0.6 * f.v.length;

/** One car, van or cab. */
function car(spec, L) {
  const S = { ...base, ...spec };
  if (S.up) { // stand the flanks, bonnet and lamps higher under the same roof
    const y = (l, k = 1, over = -9) => l.map(([a, b]) => [a, b > over ? b + S.up * k : b]), py = (l) => l.map(([a, b]) => [a > 0.5 ? a + S.up : a, b]);
    S.top = S.top.map(([u, b]) => [u, b + S.up * (1 + 0.3 * smooth(0, S.len / 2, Math.abs(u)))]); S.lampF = y(S.lampF); S.lampR = y(S.lampR); S.nose = py(S.nose); S.tail = py(S.tail); S.plateR += S.up;
  }
  const G = GRID[L], hl = S.len / 2, hw = S.wid / 2, near = L === 0, far = L === 2;
  const topC = curve(S.top), noseC = curve(S.nose), tailC = curve(S.tail), sideC = curve(S.side), planC = curve(S.plan), crownC = curve(S.crown);
  const O = [], glass = [], ra = S.r + 0.055, axles = [S.axF, S.axR].filter((u) => Math.abs(u) < hl);
  const stations = (a, b, extra) => { const n = Math.max(1, Math.round((a - b) / G.ds)), o = []; for (let k = 0; k <= n; k++) o.push(a + ((b - a) * k) / n); for (const u of extra) if (u < a - 0.02 && u > b + 0.02) { const j = o.findIndex((x) => Math.abs(x - u) < G.ds * 0.45); if (j > 0 && j < o.length - 1) o[j] = u; else if (j < 0) o.push(u); } return [...new Set(o)].sort((p, q) => q - p); };

  // ---- lower body
  const uF = hl - S.bow[0] - S.cor[0][1], uR = -hl + S.bow[1] + S.cor[1][1];
  const low0 = (u) => S.gc + 0.09 * smooth(hl - 0.75, hl, Math.abs(u)) * (S.bumper ? 0.3 : 1); // its lower edge
  let tub = shell({
    F: () => hl, R: () => -hl, w: (u) => hw * planC(u), y0: low0, y1: topC, bow: S.bow, corner: S.cor, rr: S.rr, crown: crownC,
    ins: (e, c, y, v) => { const a = c * Math.PI / 2, s2 = Math.sin(a) ** 2; return e === 2 ? sideC(v) : lerp((e ? tailC : noseC)(y), sideC(v), s2); },
    bump: far || S.van || S.old ? null : (u, y) => { let b = 0; for (const x of axles) { const d = Math.hypot(u - x, y - S.r); b = Math.max(b, (1 - smooth(ra + 0.02, ra + 0.2, d)) * 0.034 * smooth(0.1, 0.35, y)); } return b; },
    n: { f: G.f, c: G.c, s: far ? stations(uF, uR, [S.gh.ws[0]]) : stations(uF, uR, axles.flatMap((u) => [u - ra - 0.02, u, u + ra + 0.02])), v: G.v, r: G.r, lid: G.lid },
  }, T.paint);

  /** The lower edge of the body, from the nose to the tail: [x, y, z]. */
  const edge = []; if (!far) { for (const f of tub) for (const v of f.v) if (v[1] - low0(-v[2]) < 0.03 && !edge.some((p) => Math.hypot(p[0] - v[0], p[2] - v[2]) < 1e-5)) edge.push([v[0], v[1], v[2], v[6]]); edge.sort((a, b) => a[3] - b[3]); }

  // ---- glasshouse
  // (cars: the shoulder stands out under the windows, and the roof comes down into both screens in one sweep)
  const soft = S.van ? 0 : S.bed ? 0.5 : 1, g = { ...S.gh, w: [S.gh.w[0] - 0.03 * soft, S.gh.w[1] + 0.03 * soft] }, roof0 = curve(g.roof);
  const roofC = (u) => roof0(u) - soft * (0.032 * smooth(g.ws[1] - 0.5, g.ws[1] + 0.08, u) + 0.018 * smooth(g.rg[1] + 0.45, g.rg[1] - 0.1, u));
  const sideIn = curve(g.sideIn ?? [[0, 0], [0.3, 0.05 * (g.w[0] - g.w[1]) / 0.25], [0.65, 0.42 * (g.w[0] - g.w[1])], [1, g.w[0] - g.w[1]]]);
  const cor = g.cor ?? [[0.87, 0.075], [0.84, 0.09]], beltY = (u) => topC(u) - 0.02 + (S.van ? 0.02 : 0), wBase = g.w[0] - hw + 0.0;
  void wBase;
  const ghp = {
    F: (v) => lerp(g.ws[0], g.ws[1], v) + Math.sin(v * Math.PI) * 0.035, R: (v) => lerp(g.rg[0], g.rg[1], v) - Math.sin(v * Math.PI) * 0.03,
    w: (u, v) => (g.w[0] - sideIn(v)) * lerp(1, planC(u) / planC(0), 0.6), y0: beltY, y1: roofC, bow: g.bow, corner: cor, rr: g.rr ?? 0.045, crown: () => (S.van ? 0.03 : 0.028),
    n: { f: G.f > 1 ? 4 : 1, c: near ? 4 : far ? 1 : 2, s: [], v: G.gv, r: G.gr, lid: G.glid },
  };
  {
    const m = 0.5, a = ghp.F(m) - g.bow[0] - cor[0][1], b = ghp.R(m) + g.bow[1] + cor[1][1], n = far ? 1 : Math.max(2, Math.round((a - b) / (near ? 0.3 : 0.8)));
    for (let k = 0; k <= n; k++) ghp.n.s.push(a + ((b - a) * k) / n);
  }
  let gh = shell(ghp, far && !S.van ? T.glass : T.paint, S.dlo.blackRoof && !far ? T.gloss : T.roof);
  const sideF = (v) => ghp.F(v) - g.bow[0] - cor[0][1], sideR = (v) => ghp.R(v) + g.bow[1] + cor[1][1];
  const yAt = (u, v) => lerp(beltY(u), roofC(u) - ghp.rr, v);

  // side windows: one dark opening from pillar to pillar, the panes set in it
  let sill = null, light = null, door = null; // the front door's foot and bow, the side window's outline; the door itself (close)
  const D = S.dlo, blind = D.blind ?? -99, panes = [], seatZ = -(g.ws[0] - (S.van ? 1.05 : 1.25) - (g.ws[0] > 1.3 && !S.van ? 0.15 : 0));
  const midPane = (u) => pane(beltY(u) + 0.03, roofC(u) - ghp.rr - 0.03, seatZ), dark = S.dark ?? (S.type === 2 ? 0.7 : 0.4); // (dark glass behind the front doors of the tall ones)
  {
    const fU = (v) => sideF(v) - (S.van ? 0.08 : 0.028), rU = (v) => sideR(v) + (D.rear ?? 0.15) * (S.van ? 1 : 0.75 + 0.5 * v), vt = 1 - (D.top ?? 0.045) / Math.max(0.6, S.van ? S.hei - 1.45 : 0);
    const uB0 = fU(0.06), uB1 = rU(0.06), uT0 = fU(vt), uT1 = rU(vt), mid = [0.35, 0.65].map((t) => lerp(uT0, uT1, t));
    const poly = [[uB1, yAt(uB1, 0.06)], [uB0, yAt(uB0, 0.06)], [uT0, yAt(uT0, vt)], ...mid.map((u) => [u, yAt(u, vt)]), [uT1, yAt(uT1, vt)]];
    const dlo = blind > -90 ? clipX(poly, blind, 9) : poly; light = poly;
    if (!far) {
      gh = cut(gh, VIEW.side, dlo, S.chromeDlo ? T.chrome : T.gloss, { pick: isSide });
      const inner = S.chromeDlo ? inset(dlo, -0.012) : dlo;
      if (S.chromeDlo) gh = cut(gh, VIEW.side, inner, T.gloss, { pick: isSide });
      let hi = 99;
      for (const [u, w] of [...D.posts, [-99, 0]]) { const p = clipX(inset(inner, near ? -0.016 : -0.012), u + w / 2, hi); if (p) panes.push(p); hi = u - w / 2; }
      for (const [k, p] of panes.entries()) { const u = p.reduce((a, q) => a + q[0], 0) / p.length; gh = near ? cut(gh, VIEW.side, p, tint(k ? dark : 0.22), { pick: isSide, into: glass }) : cut(gh, VIEW.side, p, midPane(u), { pick: isSide }); }
    } else if (S.van) gh = cut(gh, VIEW.side, dlo, T.glass, { pick: isSide });
  }
  // windscreen and rear glass
  const across = (e, v) => (g.w[0] - sideIn(v)) * (e ? cor[1][0] : cor[0][0]);
  const screen = (e, v0, v1, k) => { const C = e ? ghp.R : ghp.F, w = (v) => across(e, v) * k; return [[-0.001, yAt(C(v0), v0)], [w(v0), yAt(C(v0), v0) - (e ? 0 : 0.02)], [w(v1), yAt(C(v1), v1) - 0.01], [-0.001, yAt(C(v1), v1)]]; };
  const top = S.van ? 1 - (D.top ?? 0) / 1.4 * (S.hei > 2.4 ? 0.4 : 0.2) : 0.98;
  if (!far || S.van) {
    const outer = screen(0, 0.0, top + 0.02, S.van ? 1.13 : 1.105), glassF = screen(0, 0.05, top - 0.035, S.van ? 1.05 : 1.035);
    if (!far) gh = cut(gh, VIEW.front, outer, T.frit, { pick: isFront });
    gh = cut(gh, VIEW.front, glassF, near ? tint(0.2) : far ? T.glass : midPane(0.2), near ? { pick: isFront, into: glass } : { pick: isFront });
  }
  if (S.glassR && !far) {
    const b = S.trunk ? 0.1 : S.van ? 0.25 : 0.22, k = S.van ? 0.92 : 1.0;
    gh = cut(gh, VIEW.front, screen(1, b - 0.05, 0.96, k * 1.06), T.frit, { pick: isRear });
    if (near) gh = cut(gh, VIEW.front, screen(1, b, 0.91, k), tint(dark), { pick: isRear, into: glass });
    else gh = cut(gh, VIEW.front, screen(1, b, 0.91, k), midPane(-1), { pick: isRear });
  }

  // ---- wheel arches, sills, cladding
  const wheels = axles.map((u) => ({ u, r: S.r, w: S.tw, x: hw - S.tw / 2 - 0.045 }));
  if (!far) {
    const pickS = (f) => f.v[0][6] < 90 && Math.max(...f.v.map((v) => v[0])) > hw * 0.7;
    if (S.clad) for (const u of axles) tub = cut(tub, VIEW.side, arch(u, S.r, ra + S.clad, G.arch), T.clad, { pick: pickS });
    if (S.sill) { const y = S.gc + S.sill; tub = cut(tub, VIEW.side, rect(axles[1] ?? -9, 0, axles[0], y), S.clad ? T.clad : T.trim, { pick: (f) => pickS(f) && f.v[0][3] > 0.3 }); }
    for (const u of axles) tub = cut(tub, VIEW.side, arch(u, S.r, ra, G.arch), null, { pick: pickS });
    for (const u of axles) {
      // the well: from the skin inward over the wheel, and its dark back wall
      const n = near ? 14 : 7, P = [[], []], low = S.gc + 0.08, foot = (q) => low0(q) + 0.002;
      for (let k = -1; k <= n + 1; k++) {
        const a = (clamp(k, 0, n) / n) * Math.PI, end = k < 0 || k > n, at = (r) => [u + r * Math.cos(a), end ? low : S.r + r * Math.sin(a)], [pu, py] = at(ra + (near ? 0.009 : 0.004));
        const s = probe(tub, VIEW.side, ...at(ra + 0.004), pickS), x = s ? s[0] - (near ? 0.006 : 0.002) : hw - 0.05;
        const y = end ? foot(pu) : py; P[0].push([x, y, -pu]); P[1].push([hw - S.tw - 0.12, y, -pu]); // (down to the floor: in the air the wheel is not before the gap)
      }
      O.push(...grid(P, T.liner, (a, b) => [0, S.r - (a[1] + b[1]) / 2, -u - (a[2] + b[2]) / 2]));
      if (near) tub = cutRing(tub, VIEW.side, [u, S.r], ra, ra + 0.017, G.arch, rollOf, { pick: pickS });
      O.push(...flat([[u + ra + 0.01, foot(u + ra)], ...arch(u, S.r, ra + 0.01, n).slice(2), [u - ra - 0.01, foot(u - ra)]].map(([q, y]) => [hw - S.tw - 0.12, y, -q]), T.well, [1, 0, 0]));
    }
  }

  // ---- the front: lamps, grille, lower intake; the rear: lamps, plate recess
  const mouth = [];
  if (S.grille === 'low') { const a = S.gc + 0.15, b = S.lampF[0][1] - 0.13; mouth.push([[-0.001, a], [0.46, a], [0.62, a + 0.07], [0.56, b - 0.02], [-0.001, b]], [[-0.001, b + 0.1], [0.36, b + 0.1], [0.42, b + 0.125], [-0.001, b + 0.13]]); };
  if (S.grille === 'wide') { const y1 = S.lampF[0][1] - 0.01, y0 = y1 - 0.11; mouth.push([[-0.001, y0], [0.34, y0 + 0.01], [S.lampF[0][0] - 0.03, y1 + 0.02], [-0.001, y1 + 0.03]], [[-0.001, S.gc + 0.15], [0.52, S.gc + 0.15], [0.66, S.gc + 0.24], [0.4, S.gc + 0.25], [-0.001, S.gc + 0.25]]); }
  if (S.grille === 'tall') { const y1 = S.lampF[3][1] - 0.03; mouth.push([[-0.001, S.gc + 0.25], [0.32, S.gc + 0.26], [S.lampF[0][0] - 0.05, S.gc + 0.36], [S.lampF[0][0] - 0.04, y1 - 0.02], [-0.001, y1]], [[-0.001, S.gc + 0.14], [0.56, S.gc + 0.14], [0.62, S.gc + 0.2], [-0.001, S.gc + 0.2]]); }
  if (S.grille === 'bar') { const y1 = S.lampF[0][1] + (S.van ? 0.02 : 0.09), y0 = y1 - (S.van ? 0.14 : 0.11); mouth.push([[-0.001, y0], [S.lampF[0][0] - 0.08, y0], [S.lampF[0][0] - 0.04, y1], [-0.001, y1]], [[-0.001, S.gc + 0.09], [0.55, S.gc + 0.1], [0.5, S.gc + 0.2], [-0.001, S.gc + 0.21]]); }
  if (S.grille === 'truck') { const y0 = S.lampF[0][1] - 0.08, y1 = S.lampF[3][1] - 0.02; mouth.push([[-0.001, y0], [S.lampF[0][0] - 0.04, y0], [S.lampF[0][0] - 0.03, y1], [-0.001, y1]]); }
  if (S.grille === 'none') mouth.push([[-0.001, S.gc + 0.13], [0.5, S.gc + 0.13], [0.64, S.gc + 0.21], [-0.001, S.gc + 0.21]]);
  if (far) { if (mouth[0]) tub = cut(tub, VIEW.arcF, mouth[0], T.trim, { pick: isFront }); }
  else for (const [k, p] of mouth.entries()) {
    if (near && k === 0 && (S.grille === 'tall' || S.grille === 'truck' || S.grille === 'bar')) tub = cut(tub, VIEW.arcF, inset(p, 0.016).map(([x, y]) => [Math.max(-0.001, x), y]), S.grille === 'truck' ? T.chrome : T.satin, { pick: isFront });
    tub = cut(tub, VIEW.arcF, p, k === 0 ? grille(...(S.slats ?? { low: [0.13, 1], wide: [0.2, 0], tall: [0.3, 0], bar: [0.62, 0], truck: [0.24, 1], none: [0.12, 0] }[S.grille])) : grille(0.14, 1), { pick: isFront });
  }
  const lf = S.lampF, lx = lf.map((p) => p[0]), l0 = Math.min(...lx), l1 = Math.max(...lx);
  const pickF = (f) => f.v[0][6] < 90 && f.v[0][6] < l1 + 0.9 && f.v[0][7] > 1.2;
  if (S.old) { /* its lamps stand on the wings */ } else if (far) tub = cut(tub, VIEW.arcF, lf, T.lampHead, { pick: pickF });
  else {
    if (near) tub = cut(tub, VIEW.arcF, inset(lf, 0.005), T.seam, { pick: pickF });
    tub = cutPatch(tub, VIEW.arcF, lf, as(T.headU, { kind: { top: 0, low: 0.1, side: 0.2, bars: 0.3, ring: 0.4, none: 0.7 }[S.drl] }), { pick: pickF });
  }
  if (S.lampR && !S.old) {
    const lb = S.lampR, pickR = (f) => f.v[0][6] < 90 && f.v[0][7] < 2.2;
    const targets = [tub];
    if (S.tailBar && !far) targets[0] = cut(targets[0], VIEW.arcR, [[-0.001, lb[0][1] + 0.03], [lb[0][0] + 0.01, lb[0][1] + 0.03], [lb[0][0] + 0.01, lb[3][1] - 0.02], [-0.001, lb[3][1] - 0.02]], near ? T.tailDark : T.tail, { pick: pickR });
    if (near && S.tailBar) targets[0] = cut(targets[0], VIEW.arcR, [[-0.001, lerp(lb[0][1], lb[3][1], 0.5)], [lb[0][0], lerp(lb[0][1], lb[3][1], 0.5)], [lb[0][0], lerp(lb[0][1], lb[3][1], 0.66)], [-0.001, lerp(lb[0][1], lb[3][1], 0.66)]], T.tail, { pick: pickR });
    if (far) targets[0] = cut(targets[0], VIEW.arcR, lb, T.tail, { pick: pickR });
    else {
      if (near) targets[0] = cut(targets[0], VIEW.arcR, inset(lb, 0.005), T.seam, { pick: pickR });
      targets[0] = cutPatch(targets[0], VIEW.arcR, lb, as(T.tailU, { kind: lb[3][1] - lb[0][1] > lb[1][0] - lb[0][0] ? 0.5 : 0 }), { pick: pickR });
    }
    tub = targets[0];
  }
  // dark lower bumpers
  if (!far && !S.van && !S.old) {
    const low = (f) => f.v[0][6] < 90 && (f.m === T.paint || f.m === T.clad), h = S.clad ? 0.22 : 0.135;
    tub = cut(tub, VIEW.arcF, rect(-0.001, 0, 0.75 + (hl - S.axF), S.gc + h - 0.02), S.clad ? T.clad : T.trim, { pick: (f) => low(f) && f.v[0][7] > 2.4 });
    tub = cut(tub, VIEW.arcR, rect(-0.001, 0, 0.6 + (hl + S.axR), S.gc + h + 0.03), S.clad ? T.clad : T.trim, { pick: (f) => low(f) && f.v[0][6] > 2.4 });
  }
  if (S.bumper && !far) { // a pickup's chrome or painted step bumper
    tub = cut(tub, VIEW.arcR, rect(-0.001, 0.1, 1.2, 0.69), T.satin, { pick: (f) => isRear(f) && f.v[0][6] < 90 });
    if (near) tub = cut(tub, VIEW.arcR, rect(-0.001, 0.66, 1.2, 0.7), T.clad, { pick: (f) => isRear(f) && f.v[0][6] < 90 });
  }

  // ---- shut lines, seams, small lights (close; the middle level keeps the doors')
  const sideX = (u, y) => { const p = probe(tub, VIEW.side, u, y, (f) => f.v[0][3] > 0.2 && f.v[0][6] < 90); return p ?? [hw, y, -u, 1, 0, 0]; };
  if (!far) {
    const W = 0.017, d = S.doors, yb = S.gc + (S.sill || 0.03), y1 = (u) => topC(u) - 0.005; // W: with the edges on both sides (src/vehicle-paint.js draws the gap in it)
    const line = (pts, view = VIEW.side, pick = isSide) => { tub = cutSeam(tub, view, pts, W, seamOf, { pick }); };
    const rearU = d[2] ?? d[d.length - 1], archR = axles[1] ?? -99, tuck = Math.abs(rearU - archR) < ra + 0.05;
    { // the front door: its leading edge in one bow, a rounded foot, the sill
      const top = y1(d[0]), h = top - yb, bow = curve([[yb, d[0] - 0.052], [yb + 0.55 * h, d[0]], [top, d[0] - 0.035]]), p = [], n = near ? 6 : 2;
      for (let k = 0; k <= n; k++) { const y = lerp(top, yb + (near ? 0.085 : 0), k / n); p.push([bow(y), y]); }
      if (near) p.push([d[0] - 0.066, yb + 0.03], [d[0] - 0.12, yb], [d[1], yb]);
      line(p); sill = p;
    }
    line([[d[1], y1(d[1])], [d[1] - 0.008, y1(d[1]) - 0.3], [d[1] - 0.02, yb]]);
    if (d.length > 2) {
      if (tuck && !S.slide) { const a = Math.acos(clamp((rearU - archR) / (ra + 0.05), -1, 1)), pts = [[rearU - 0.06, y1(rearU)], [rearU - 0.02, S.r + (ra + 0.05) * Math.sin(a) + 0.04]]; for (let k = 0; k <= 3; k++) { const b = a * (1 - k / 3) + 0.12 * (k / 3); pts.push([archR + (ra + 0.05) * Math.cos(b), S.r + (ra + 0.05) * Math.sin(b)]); } pts.push([archR + ra + 0.06, yb]); line(pts.filter((p) => p[1] > yb - 0.01)); }
      else line([[rearU, y1(rearU)], [rearU, yb]]);
    }
    if (near) {
      if (d.length > 2) line([[d[1], yb], [S.slide ? rearU : archR + ra + 0.06, yb]]);
      if (S.slide && !S.cab) tub = cutLine(tub, VIEW.side, [[rearU, y1(0) - 0.16], [-hl + 0.42, y1(-1) - 0.16]], 0.022, T.seam, { pick: isSide });     // the sliding door's rail
      // bonnet: across the front above the lamps and back along the wings
      const yh = lf[3][1] + 0.03;
      if (!S.old) line([[-0.001, yh + 0.005], [l0 + 0.03, yh], [l1 - 0.06, lf[2][1] + 0.022]], VIEW.arcF, (f) => f.v[0][6] < 90 && isFront(f));
      { const xs = (u) => hw * planC(u) - (S.van ? 0.1 : 0.085), a = hl - 0.42, b = S.van ? Math.min(d[0] + 0.12, g.ws[0] - 0.05) : Math.min(d[0], g.ws[0] - g.bow[0] - 0.1), p = [], c = probe(tub, VIEW.arcF, l1 - 0.06, lf[2][1] + 0.022, (f) => f.v[0][6] < 90); if (c) p.push([c[0], -c[2]]); for (let k = 0; k <= 5; k++) { const u = lerp(a, b, k / 5); p.push([xs(u), u]); } line(p, VIEW.top, isUp); }
      // front bumper to wing, rear bumper to wing
      if (!S.old) line([[axles[0] + ra * 0.8, S.r + ra * 0.62], [hl - 0.3, lf[1][1] - 0.02]], VIEW.side, isSide);
      if (archR > -90 && S.lampR && !S.old) line([[archR - ra * 0.86, S.r + ra * 0.52], [-hl + 0.2, S.r + ra * 0.55]], VIEW.side, isSide);
      // tailgate or boot
      if (S.lampR && !S.bed) {
        const lb = S.lampR, x = S.trunk ? 0.72 * hw : S.van ? 0.9 * hw : Math.min(0.8 * hw, lb[0][0] < 0.5 ? 0.76 * hw : lb[0][0] - 0.02), y0 = S.van ? 0.66 : S.trunk ? 0.6 : 0.6 * S.plateR + 0.12, rp = (f) => isRear(f) && f.v[0][6] < 90;
        line([[-0.001, y0], [x - 0.05, y0], [x, y0 + 0.05], [x, topC(-hl)]], VIEW.arcR, rp);
        if (S.van) line([[0.009, y0], [0.009, topC(-hl)]], VIEW.arcR, rp);
        if (S.trunk) line([[0.66 * hw, -hl + 0.12], [0.66 * hw, S.trunk + 0.03]], VIEW.top, isUp);
      }
      if (S.bed) { // the tailgate, its handle in a hollow
        const rp = (f) => isRear(f) && f.v[0][6] < 90, x = S.lampR[0][0] - 0.03, y = topC(-hl) - 0.13;
        line([[-0.001, 0.72], [x, 0.72], [x, topC(-hl)]], VIEW.arcR, rp); tub = cut(tub, VIEW.arcR, rect(-0.001, y - 0.045, 0.15, y + 0.045), T.trim, { pick: rp });
        const p = probe(tub, VIEW.front, 0, y, isRear); if (p) O.push(...box(0.055, y + 0.012, p[2] + 0.008, 0.11, 0.035, 0.02, T.clad, '-x-z'));
      }
      // side reflectors: amber ahead of the front wheel, red behind the rear
      if (!S.old) tub = cut(tub, VIEW.side, rect(axles[0] + ra + 0.07, S.r + 0.17, axles[0] + ra + 0.17, S.r + 0.2), T.reflA, { pick: isSide });
      if (archR > -90 && !S.old) tub = cut(tub, VIEW.side, rect(archR - ra - 0.2, S.r + 0.17, archR - ra - 0.08, S.r + 0.2), T.reflR, { pick: (f) => f.v[0][3] > 0.2 });
      if (S.van) { // the panel van's side: a pressed swage and the upper shut lines go through the "glasshouse"
        const lg = (pts) => { gh = cutSeam(gh, VIEW.side, pts, W, seamOf, { pick: isSide }); };
        lg([[d[1], beltY(d[1])], [d[1], roofC(d[1]) - 0.16]]); if (d.length > 2) { lg([[d[2], beltY(d[2])], [d[2], roofC(d[2]) - 0.14]]); lg([[d[1], roofC(0) - 0.15], [d[2], roofC(0) - 0.15]]); }
        if (!S.cab) { gh = cutSeam(gh, VIEW.front, [[0.009, topC(-hl)], [0.009, roofC(-hl) - 0.08]], W, seamOf, { pick: isRear }); gh = cutSeam(gh, VIEW.front, [[0.9 * hw, topC(-hl)], [0.88 * hw, roofC(-hl) - 0.12], [-0.001, roofC(-hl) - 0.1]], W, seamOf, { pick: isRear }); }
      }
    }
  }

  // the plate at the back sits in a hollow
  if (near && S.lampR && !S.bumper) {
    const w0 = 0.255, w1 = 0.225, b0 = S.plateR - 0.105, b1 = S.plateR + 0.125, deep = 0.028, pick = (f) => isRear(f) && f.v[0][6] < 90, into = [], m = as(T.paint, { ao: 0.6 });
    // (its rim follows the bulge of the tailgate: between two far points one would see through the car)
    const rim = [], way = []; for (const [p, q, n, k] of [[[0, b0], [w0, b0], 3, 0], [[w0, b0], [w1, b1], 6, 1], [[w1, b1], [0, b1], 3, 2]]) for (let i = 0; i < n; i++) { rim.push([lerp(p[0], q[0], i / n), lerp(p[1], q[1], i / n)]); way.push(k); } rim.push([0, b1]);
    rim.forEach(([x, y], i) => { rim[i] = probe(tub, VIEW.front, x, y, pick); });
    if (rim.every(Boolean)) {
      tub = cut(tub, VIEW.front, [[-0.001, b0], [w0, b0], [w1, b1], [-0.001, b1]], null, { pick, into });
      for (const f of into) tub.push({ v: f.v.map((v) => { const q = [...v]; q[2] -= deep; return q; }), m });
      for (let k = 0; k + 1 < rim.length; k++) { const [p, q] = [rim[k], rim[k + 1]]; O.push(...flat([[p[0], p[1], p[2]], [q[0], q[1], q[2]], [q[0], q[1], q[2] - deep], [p[0], p[1], p[2] - deep]], as(T.paint, { ao: way[k] > 1 ? 0.35 : 0.8 }), [way[k] === 1 ? -1 : 0, 1 - way[k], 0.2])); }
    }
  }

  // ---- open the lid under the glasshouse (close), or the bed (pickups)
  const belt = (u) => topC(u);
  if (near) {
    const a = g.ws[0] - g.bow[0] - 0.1, b = Math.max(-hl + 0.1, g.rg[0] + g.bow[1] + (S.trunk ? 0.42 : 0.14)), x = g.w[0] - 0.05;
    tub = cut(tub, VIEW.top, [[-0.001, a + g.bow[0] * 0.9], [x * 0.6, a + g.bow[0] * 0.4], [x, a - 0.04], [x, b], [-0.001, b]], null, { pick: isUp });
  }
  const bedParts = [];
  if (S.bed) {
    const [a, b, fl] = S.bed, x = hw - 0.13;
    if (!far) tub = cut(tub, VIEW.top, [[-0.001, a], [x, a], [x, b], [-0.001, b]], null, { pick: isUp });
    else tub = cut(tub, VIEW.top, [[-0.001, a], [x, a], [x, b], [-0.001, b]], T.under, { pick: isUp });
    if (!far) {
      const y = belt(-1.5) + 0.02, m = T.clad;
      bedParts.push(...flat([[x, fl, -a], [x, fl, -b], [x, y, -b], [x, y, -a]], m, [-1, 0, 0]), ...flat([[0, fl, -b], [x, fl, -b], [x, fl, -a], [0, fl, -a]], m, [0, 1, 0]), ...flat([[0, fl, -b], [0, y, -b], [x, y, -b], [x, fl, -b]], m, [0, 0, -1]), ...flat([[0, fl, -a], [x, fl, -a], [x, y, -a], [0, y, -a]], m, [0, 0, 1]));
      if (near) { for (let k = 0; k < 6; k++) bedParts.push(...box(0.07 + k * 0.14, fl + 0.006, -(a + b) / 2, 0.05, 0.012, a - b - 0.06, m)); const wx = hw - 0.13 - 0.1; bedParts.push(...blob(wx, fl + 0.1, -S.axR, 0.24, 0.3, 0.86, m, { p: 5, nu: 8, nv: 4 }));
        bedParts.push(...box(hw * planC(-2) - 0.07, y + 0.012, -(a + b) / 2, 0.1, 0.02, a - b, T.trim)); }
    }
  }

  // ---- mirrors, handles
  const parts = [];
  const mu = sideF(0.12) - 0.04, my = belt(mu) + (S.mirror === 'tall' ? 0.22 : 0.09), mx = S.mirror === 'tall' ? hw * planC(mu) + 0.02 : ghp.w(mu, 0) + 0.05;
  if (far) parts.push(...(S.mirror === 'tall' ? box(mx + 0.13, my, -mu, 0.16, 0.32, 0.1, T.trim, '-x-y') : box(mx + 0.09, my, -mu, 0.18, 0.12, 0.1, T.roof, '-y-x')));
  else if (S.mirror === 'tall') {
    parts.push(...blob(mx + 0.13, my, -mu + 0.02, 0.17, 0.32, 0.12, T.trim, { p: 5, nu: near ? 10 : 6, nv: near ? 6 : 3 }));
    parts.push(...box(mx - 0.02, my - 0.06, -mu, 0.2, 0.05, 0.06, T.trim)); // (its arm, from inside the door)
    if (near) parts.push(...box(mx + 0.02, my + 0.08, -mu, 0.12, 0.04, 0.05, T.trim));
    if (near) parts.push(...flat([[mx + 0.065, my - 0.12, -mu + 0.082], [mx + 0.2, my - 0.12, -mu + 0.082], [mx + 0.2, my + 0.13, -mu + 0.082], [mx + 0.065, my + 0.13, -mu + 0.082]], T.mirror));
  } else if (!far) {
    parts.push(...blob(mx + 0.09, my + 0.015, -mu, 0.2, 0.135, 0.15, T.roof, { p: 3.4, nu: near ? 12 : 6, nv: near ? 7 : 3 }), ...box(mx - 0.05, my - 0.05, -mu + 0.01, 0.2, 0.05, 0.085, T.trim, '+x')); // (and its arm, from inside the door)
    if (near) {
      parts.push(...blob(mx + 0.075, my - 0.045, -mu + 0.005, 0.17, 0.055, 0.12, T.trim, { p: 4, nu: 8, nv: 3 }), ...flat([[mx + 0.01, my - 0.03, -mu + 0.077], [mx + 0.165, my - 0.025, -mu + 0.077], [mx + 0.165, my + 0.055, -mu + 0.077], [mx + 0.01, my + 0.06, -mu + 0.077]], T.mirror));
      parts.push(...flat([[mx + 0.06, my + 0.0, -mu - 0.078], [mx + 0.19, my + 0.0, -mu - 0.055], [mx + 0.19, my + 0.012, -mu - 0.055], [mx + 0.06, my + 0.012, -mu - 0.078]].reverse(), T.ambR));
    }
  }
  const hung = near && S.mirror !== 'tall' ? parts.splice(0) : []; // what hangs on the front door
  if (near) {
    const hs = [S.doors[1] + 0.17, S.doors.length > 2 ? (S.slide ? S.doors[1] - 0.2 : S.doors[2] + 0.17) : null].filter((u) => u !== null);
    for (const [n, u] of hs.entries()) {
      const y = belt(u) - (S.van ? 0.1 : 0.125), p = sideX(u, y), from = parts.length;
      parts.push(...flat(circle(-u + 0.01, y - 0.006, 0.085, 10, 0, 0.034).map(([z, yy]) => { const q = sideX(-z, yy); return [q[0] + 0.0015, yy, z]; }).reverse(), as(T.paint, { ao: 0.45 }), [1, 0, 0]));
      parts.push(...blob(p[0] + 0.019, y + 0.002, p[2], 0.026, 0.034, 0.225, S.van ? T.trim : T.paint, { p: 3.4, nu: 8, nv: 4 }));
      if (!n) hung.push(...parts.splice(from)); // (the front door's)
    }
  } else if (!far) for (const u of [S.doors[1] + 0.17]) { const y = belt(u) - 0.12, p = sideX(u, y); parts.push(...flat([[p[0] + 0.012, y - 0.014, -u + 0.09], [p[0] + 0.012, y - 0.014, -u - 0.09], [p[0] + 0.012, y + 0.014, -u - 0.09], [p[0] + 0.012, y + 0.014, -u + 0.09]], T.jamb, [1, 0, 0])); }
  // underneath
  if (far && S.sill) { const y = S.gc + S.sill + 0.04, x = hw + 0.004; O.push(...flat([[x, S.gc, -axles[1] || hl], [x, S.gc, -axles[0]], [x, y, -axles[0]], [x, y, -axles[1] || hl]], T.trim, [1, 0, 0])); }
  if (!far) { // closed from edge to edge, all but the wheels' wells: the car that flies is seen from below, with its wheels folded away
    const xw = hw - S.tw - 0.12, cuts = axles.flatMap((u) => [u + ra, u - ra]), row = [];
    for (let k = 0; k < edge.length; k++) {
      const p = edge[k], q = edge[k + 1]; row.push(p); if (!q) break;
      for (const c of cuts) if (-p[2] > c && -q[2] < c) { const t = (p[2] + c) / (p[2] - q[2]); row.push([lerp(p[0], q[0], t), lerp(p[1], q[1], t), -c]); }
    }
    for (let k = 0; k + 1 < row.length; k++) {
      const p = row[k], q = row[k + 1], m = -(p[2] + q[2]) / 2, well = axles.some((u) => Math.abs(m - u) < ra), a = well ? Math.min(p[0], xw) : p[0], b = well ? Math.min(q[0], xw) : q[0]; if (q[2] - p[2] < 1e-5) continue;
      const f = [[0, p[1], p[2]], [a, p[1], p[2]], [b, q[1], q[2]], [0, q[1], q[2]]].filter((v, n, l) => !n || Math.hypot(v[0] - l[n - 1][0], v[2] - l[n - 1][2]) > 1e-6); if (f.length > 2) O.push(...flat(f, T.under, [0, -1, 0]));
    }
  }

  if (near && sill) door = openable();
  if (near) {
    // inner skin of the pillars (those of a flat windscreen too), inner door panels, ceiling
    if (door) door.more.push(...hung); else parts.push(...hung);
    let posts = inside(gh.filter((f) => f.v.every((v) => v[4] < 0.9) && f.v.some((v) => v[4] < 0.5 || v[1] < S.hei - 0.14) && (S.van || f.v.every((v) => v[0] > g.w[1] - 0.2) || !f.v.every((v) => v[1] > S.hei - 0.26 && v[2] < -g.ws[1] + 0.16 && Math.abs(v[5]) > Math.abs(v[3])))), T.trim, 0.03);
    if (S.van) { // a van's are broad: from the seat one sees only the half next to the windscreen, as if there were a small pane in it (from outside it is whole)
      const [, a, b] = light, w = (g.bow[0] + g.cor[0][1]) * 0.5; posts = cut(posts, VIEW.side, [[a[0] - 0.02, a[1] + 0.02], [a[0] + w, a[1] + 0.02], [b[0] + w, b[1]], [b[0] - 0.02, b[1]]], null);
    }
    parts.push(...posts);
    const zf = -(g.ws[0] - 0.42), zr = -(Math.max(g.rg[0] + 0.3, -hl + 0.35)), x = hw * 0.985 - 0.13, fl = S.gc + (S.floor ?? 0.14), yb = (u) => belt(u) - 0.01;
    // (behind, the cabin is narrower up to the height of the wheel's well: else its floor and its wall hang in there)
    const zw = S.van || !axles[1] || zr < -axles[1] - ra ? zr : -axles[1] - ra - 0.012, xw = hw - S.tw - 0.13, yw = S.r + ra + 0.015, out = (z) => Math.min(x + 0.04, g.w[0] - 0.055);
    const N = 4, P = [[], []]; for (let k = 0; k <= N; k++) { const z = lerp(door ? Math.min(zf, -S.doors[0] - 0.12) : zf, zw, k / N); P[0].push([x, fl, z]); P[1].push([out(z), yb(-z), z]); }
    if (zw < zr) parts.push(...flat([[xw, fl, zw], [xw, yw, zw], [xw, yw, zr], [xw, fl, zr]], T.room, [-1, 0, 0]), ...flat([[xw, fl, zw], [x, fl, zw], [x, yw, zw], [xw, yw, zw]], T.room, [0, 0, -1]), ...flat([[xw, yw, zw], [x, yw, zw], [x, yw, zr], [xw, yw, zr]], T.carpet, [0, 1, 0]),
      ...grid([[zw, zr].map((z) => [x, yw, z]), [zw, zr].map((z) => [out(z), yb(-z), z])], T.room, () => [-1, 0, 0]));
    { const wall = grid(P, T.room, () => [-1, 0, 0]); if (door) { const o = door.low.map(([u, y]) => [u, y < S.gc + 0.2 ? fl - 0.05 : y > belt(u) - 0.05 ? y + 0.1 : y]); parts.push(...cut(wall, VIEW.side, o, null, { into: door.card })); } else parts.push(...wall); }
    const bulk = S.van ? S.doors[1] - 0.12 : null, zb = bulk !== null ? -bulk : zr, yr = (u) => roofC(u) - 0.045 - (S.van ? 0.04 : 0);
    { const a = g.ws[1] - (S.van ? 0.2 : 0.12), b = bulk ?? g.rg[1] + 0.12, w = g.w[1] - (S.van ? 0.12 : 0.07), P = [0, 0.5, 1].map((t) => { const u = lerp(a, b, t), y = yr(u); return [[0, y + 0.015, -u], [w, y - 0.015, -u]]; }); if (!S.van) { P[0][1][0] = g.w[1] - 0.01; } if (!S.van) { const u = g.ws[1] - 0.02, y = roofC(g.ws[1]) - ghp.rr * 0.8; P.unshift([[0, y + 0.01, -u], [g.w[1] + 0.01, y - 0.02, -u + 0.06]]); /* (the frame over the screen itself is left out: from in there it would hang before the eyes) */ } parts.push(...grid(P, T.ceil, () => [0, -1, 0])); }
    { const w = zw < zb ? xw : x; parts.push(...flat([[0, fl, zb], [w, fl, zb], [w, fl, zf], [0, fl, zf]], T.carpet, [0, 1, 0])); } if (zw < zb) parts.push(...flat([[xw, fl, zw], [x, fl, zw], [x, fl, zf], [xw, fl, zf]], T.carpet, [0, 1, 0]));
    parts.push(...flat(bulk !== null ? [[0, fl, zb], [0, yr(bulk), zb], [g.w[1] - 0.12, yr(bulk), zb], [x, yb(bulk), zb], [x, fl, zb]] : [[0, fl, zb], [0, yb(-zr), zb], [x, yb(-zr), zb], ...(zw < zb ? [[x, yw, zb], [xw, yw, zb], [xw, fl, zb]] : [[x, fl, zb]])], T.room, [0, 0, -1]));
    if (S.trunk) parts.push(...flat([[0, yb(g.rg[0]) - 0.05, zr], [x, yb(g.rg[0]) - 0.05, zr], [x, yb(g.rg[0]) - 0.05, zr - 0.35], [0, yb(g.rg[0]) - 0.05, zr - 0.35]], T.dash, [0, 1, 0]));
    // dashboard: a rounded shelf from door to door
    const yd = belt(g.ws[0] - 0.6) - 0.02, D0 = [[zf - 0.35, yd - 0.05], [zf + 0.02, yd], [zf + 0.14, yd - 0.015], [zf + 0.2, yd - 0.08], [zf + 0.14, yd - 0.3], [zf + 0.05, fl]];
    parts.push(...grid(D0.map(([z, y]) => [[0, y, z], [x - 0.02, y, z]]), T.dash, (a, b) => [0, (a[1] + b[1]) / 2 - (yd - 0.25), (a[2] + b[2]) / 2 - (zf - 0.15)]));
  }
  if (!far) { tub = mend(tub); gh = mend(gh); numberPanels(tub, gh, S, hl); if (door) numberPanels(door.skin, door.frame, S, hl); }
  const old = S.old ? oldParts(S, L, T, grille(0.42, 2)) : S.wedge ? wedgeParts(S, L, T, { roof: roofC, belt: beltY, glass: ghp, side: sideX, w: (v) => g.w[0] - sideIn(v), rear: (x, y) => probe(tub, VIEW.front, x, y, isRear), front: (x, y) => probe(tub, VIEW.front, x, y, isFront) }) : null;
  const half = [...tub, ...gh, ...O, ...parts, ...bedParts, ...(old?.half ?? []), ...(door ? movable([...door.skin, ...door.frame, ...door.card, ...door.more]) : [])];
  let all = [...half, ...mirrorLamps(mirrorX(half)), ...(old?.whole ?? [])];
  if (near && S.lampR && !S.bed && !S.slide && S.exhaust) { // the fuel flap, on the right (where a sliding door has its rail there is none)
    const u = axles[1] - (S.trunk ? 0.02 : 0.28), y = topC(u) - 0.17, a = 0.078, r = 0.03, o = [[-a + r, -a], [a - r, -a], [a, -a + r], [a, a - r], [a - r, a], [-a + r, a], [-a, a - r], [-a, -a + r], [-a + r, -a]];
    all = cutSeam(all, VIEW.side, o.map(([p, q]) => [u + p, y + q]), 0.017, seamOf, { pick: (f) => f.v[0][3] > 0.35 && f.v[0][6] < 90 && f.m.cls === CLS.paint });
  }
  const gl = near ? [...glass, ...mirrorX(glass)] : []; let cab = null;

  // ---- one of a kind: plates, aerial, wipers, wheel, seats, exhaust
  const ends = (e, y, x = 0) => { const p = probe(tub, VIEW.front, Math.abs(x), y, e ? isRear : isFront); return p ? p[2] : e ? hl : -hl; };
  if (!far) {
    const pl = (e, y) => { const z = e ? Math.max(ends(1, y - 0.07), ends(1, y + 0.07)) : Math.min(ends(0, y - 0.07), ends(0, y + 0.07)), s = e ? 1 : -1, zz = z + s * 0.012; const q = (w, h, d, m) => { const Q = [[-w * s, y - h, zz + s * d], [w * s, y - h, zz + s * d], [w * s, y + h, zz + s * d], [-w * s, y + h, zz + s * d]]; all.push(...flat(Q, m)); }; q(0.17, 0.092, 0, T.plateDark); q(0.152, 0.076, 0.004, T.plate); };
    pl(0, S.plateF); if (S.lampR) pl(1, S.plateR);
  }
  if (S.spoiler && !far) { // the lip over the rear glass, with the high stop lamp in it
    const u = g.rg[1] + 0.05, y = roofC(u) + 0.012, w = g.w[1] * 0.87, z = -u, d = S.spoiler, P = [[], [], [], []], onRoof = (x) => Math.min(0, (probe(gh, VIEW.top, x, u + 0.12, (f) => f.v[0][4] > 0.4)?.[1] ?? y) - roofC(u + 0.12)); // (it goes down with the roof to both sides)
    const n = near ? 6 : 2; for (let k = 0; k <= n; k++) { const x = lerp(-w, w, k / n), s = 1 - 0.35 * (x / w) ** 4, b = 0.05 * (1 - (x / w) ** 2), q = y + onRoof(x); P[0].push([x, q - 0.02 + b * 0.3, z - 0.12]); P[1].push([x, q - 0.012 + b * 0.3, z + d * 0.4 * s]); P[2].push([x, q - 0.045 + b * 0.3, z + d * s]); P[3].push([x, q - 0.075 + b * 0.2, z + d * 0.75 * s]); }
    for (const k of [0, n]) { const c = [P[0][k], P[1][k], P[2][k], P[3][k], [P[3][k][0], P[3][k][1], z - 0.12]]; all.push(...flat(k ? [...c].reverse() : c, T.paint)); } // its two ends are closed
    all.push(...grid(P, T.paint, (a, b) => [0, 1, (a[2] + b[2]) / 2 - z - d * 0.4]));
    if (near) all.push(...flat([[-0.17, y - 0.052, z + d + 0.004], [0.17, y - 0.052, z + d + 0.004], [0.17, y - 0.03, z + d + 0.004], [-0.17, y - 0.03, z + d + 0.004]], T.stop));
  } else if (S.trunk && near) { const v = 0.8, u = ghp.R(v), y = yAt(u, v); all.push(...box(0, y, -u - 0.04, 0.3, 0.03, 0.03, T.stop)); }
  if (S.van && !S.cab && near) { const y = S.hei - 0.14, p = probe(gh, VIEW.front, 0.1, y, isRear); all.push(...box(0, y, p ? p[2] : hl - 0.04, 0.36, 0.035, 0.04, T.stop)); } // (on the door, which leans in)
  if (near) {
    if (!S.van && !S.bed) { const u = g.rg[1] + 0.3, y = roofC(u) + 0.025; all.push(...turn(blob(0, y + 0.012, -u, 0.045, 0.085, 0.17, T.roof, { p: 2.3, nu: 8, nv: 4 }), 'x', 0.3, [0, y, -u])); } // aerial fin
    // wipers at rest on the screen
    for (const [x0, x1] of [[-0.52, 0.02], [0.1, 0.62]]) { const pt = (x, v, d) => { const s = probe(gl, VIEW.front, x, yAt(ghp.F(v), v), isFront); return s ? [s[0] + s[3] * d, s[1] + s[4] * d, s[2] + s[5] * d] : null; }; const q = []; for (let k = 0; k <= 6; k++) { const t = k / 6, p = pt(lerp(x0, x1, t), 0.1 + 0.02 * t, 0.013); if (p) q.push(p); } if (q.length > 2) all.push(...tube(q, 0.009, T.trim, 4)); }
    cab = interior(all, S, g, belt, hw, roofC);
    if (S.exhaust) all.push(...move(lathe([[0.03, 0.0, false, T.well], [0.034, 0, false, T.steel], [0.034, -0.16]], 0, 0, 10, T.steel).map((f) => f), 0, 0, 0).map((f) => ({ v: f.v.map((v) => [-0.5 * hw / 0.9 + v[2], S.gc + 0.085 + v[1], hl - 0.13 + v[0], v[5], v[4], v[3], 9, 9]).reverse(), m: f.m })));
    if (S.rack !== false && !S.van && !S.bed) { // roof rails (some)
      const m = as(T.satin, { var: VAR.rails }), mt = as(T.trim, { var: VAR.rails }), a = g.ws[1] - 0.2, b = g.rg[1] + 0.12, pts = []; for (let k = 0; k <= 6; k++) { const u = lerp(a, b, k / 6); pts.push([g.w[1] - 0.05 - 0.02 * Math.abs(k / 3 - 1) ** 2, roofC(u) + (k === 0 || k === 6 ? 0.005 : 0.04), -u]); }
      if (S.type !== 0 && S.grille !== 'none') for (const sd of [1, -1]) { all.push(...tube(pts.map((p) => [p[0] * sd, p[1], p[2]]), 0.013, m, 5)); for (const k of [1, 3, 5]) all.push(...box(pts[k][0] * sd, pts[k][1] - 0.02, pts[k][2], 0.025, 0.05, 0.08, mt, '-y')); }
    }
    if (S.type <= 2) { // a blank permit card low in the windscreen (some)
      const s = probe(gl, VIEW.front, 0.5, yAt(ghp.F(0.16), 0.16), isFront); if (s) all.push(...flat([[-0.07, -0.05], [0.07, -0.05], [0.07, 0.05], [-0.07, 0.05]].map(([a, b]) => [s[0] - a, s[1] + b * 0.6, s[2] + 0.02 + b * 0.8]), as(T.permit, { var: VAR.permit })));
    }
  }
  if (spec === CARS.sedanB && !far) { // a cab's roof light, blank (its bit is the vans' rack)
    const y = roofC(-0.2) + 0.075; all.push(...blob(0, y, 0.2, 0.5, 0.13, 0.17, as(M(0xe9e6d8, CLS.lens), { var: VAR.rack, lamp: LAMP.roof }), { p: 5, nu: near ? 10 : 6, nv: near ? 5 : 3 }));
  }
  if (S.type === 2 && !far) { // a luggage box on two bars (some): flat below, falling off to the front
    const c = (g.ws[1] + g.rg[1]) / 2 - 0.05, L = Math.min(1.7, (g.ws[1] - g.rg[1]) * 0.86), at = [c + L * 0.27, c - L * 0.27], y = Math.max(...at.map(roofC), roofC(c)) + 0.075, o = (m) => as(m, { var: VAR.cargo });
    const ring = (t, h0, h1, w) => { const z = -(c + L * (0.5 - t)), W = w * 0.39; return [[-0.9, h0], [-1, h0 + 0.02], [-1, lerp(h0, h1, 0.55)], [-0.86, h1 - 0.015], [-0.6, h1], [0.6, h1], [0.86, h1 - 0.015], [1, lerp(h0, h1, 0.55)], [1, h0 + 0.02], [0.9, h0], [-0.9, h0]].map(([x, q]) => [x * W + 0.06, y + 0.02 + q, z]); };
    const hull = (m, R) => { const from = R.map((r) => ring(...r)), mid = (r) => r[0].map((_, k) => (r[0][k] + r[5][k]) / 2), P = [from[0].map(() => mid(from[0])), ...from, from.at(-1).map(() => mid(from.at(-1)))]; return grid(P, m, (a, b) => [(a[0] + b[0]) / 2 - 0.06, ((a[1] + b[1]) / 2 - y - 0.15) * 2, ((a[2] + b[2]) / 2 + c) * 0.3]); };
    all.push(...hull(o(T.clad), [[0, 0.07, 0.13, 0.7], [0.1, 0.01, 0.21, 0.93], [0.4, 0, 0.32, 1], [0.85, 0, 0.31, 1], [1, 0.03, 0.22, 0.88]]));
    for (const u of at) {
      const foot = roofC(u) - 0.02, x = g.w[1] - 0.09; all.push(...box(0, y, -u, g.w[1] * 1.9, 0.03, 0.06, o(T.trim), near ? '' : '-y'));
      for (const sd of [1, -1]) all.push(...box(sd * x, (foot + y) / 2, -u, 0.07, y - foot, 0.1, o(T.trim), '-y')); // its feet, on the rails
    }
  }
  if (S.van && !S.cab && !far) all.push(...delivery(hl, near));
  if (S.van && !S.cab && !far) { // ladder rack (some)
    const m = as(T.alu, { var: VAR.rack }), y = S.hei + 0.12;
    const u0 = Math.min(0.7, g.ws[1] - 0.15), u1 = Math.max(-2.3, g.rg[1] + 0.25); for (const u of [u0, (u0 + u1) / 2, u1]) { const foot = Math.min(S.hei, roofC(u)) - 0.15; for (const sd of [1, -1]) all.push(...box(sd * (g.w[1] - 0.05), (y + foot) / 2, -u, 0.04, y - foot, 0.05, m)); all.push(...box(0, y, -u, g.w[1] * 2, 0.03, 0.03, m)); }
    for (const sd of [1, -1]) all.push(...box(sd * (g.w[1] - 0.05), y - 0.02, -(u0 + u1) / 2, 0.03, 0.03, u0 - u1 + 0.1, m)); // (the legs reach the roof where it rounds off to its sides; a rail joins them)
    if (near) for (const x of [0.12, 0.5]) all.push(...box(x, y + 0.05, 0.7, 0.03, 0.07, 3.4, as(T.alu, { var: VAR.cargo, ao: 0.9 }))); else all.push(...box(0.31, y + 0.05, 0.7, 0.42, 0.05, 3.4, as(T.alu, { var: VAR.cargo })));
    if (near) for (let k = 0; k < 11; k++) all.push(...box(0.31, y + 0.05, -0.9 + k * 0.32, 0.36, 0.025, 0.025, as(T.alu, { var: VAR.cargo })));
  }
  if (S.bed && !far) { // something in the bed (some)
    const m = as(T.wood, { var: VAR.cargo }); all.push(...box(-0.3, S.bed[2] + 0.2, 2.0 * S.len / 5.88, 0.7, 0.38, 0.9, m), ...box(0.4, S.bed[2] + 0.13, 1.8 * S.len / 5.88, 0.5, 0.24, 0.6, as(M(0x2f5d8a), { var: VAR.cargo })));
    all.push(...box(0, belt(-1) - 0.08, -S.bed[0] - 0.3 + 0.62, S.wid - 0.3, 0.3, 0.5, as(M(0x303234), { var: VAR.rack }), '-y'));
  }
  if (cab && door) { cab.hinge = door.hinge; cab.door = [-S.doors[1], belt(S.doors[1] + 0.17) - 0.12]; if (S.wedge) cab.gull = [g.w[1] + 0.02, roofC(0) - 0.05]; } // its rear edge (z), the height of the handle
  return { faces: all, glass: gl, wheels, S, cab };

  /**
   * The front door comes off the body as a part of its own (close model only): skin, window frame and pane along the shut line, a card
   * inside, and round both the door and the opening the depth between skin and card. Shut it is the very same car.
   */
  function openable() {
    const d = S.doors, c0 = Math.min(d[0] - 0.035, light[1][0]), low = [...sill], n = low.length, cardX = hw * 0.985 - 0.13, fl = S.gc + (S.floor ?? 0.14);
    low[n - 1] = [d[1] - 0.02, sill[n - 1][1]]; low.push([d[1] - 0.008, belt(d[1]) - 0.3], [d[1], belt(d[1]) + 0.004]); low[0] = [low[0][0], belt(low[0][0]) + 0.004];
    const up = clipX(light, d[1], c0 + 1e-3).map(([u, y]) => [u, y < belt(u) + 0.12 && Math.abs(y - yAt(u, 0.06)) < 0.03 ? y - 0.14 : y]); // the window, and down to where the skin begins
    const skin = [], frame = [], more = [], card = [], pick = (f) => f.v[0][6] < 90 && f.v[0][0] > hw * 0.6, take = (into) => ({ pick, into });
    tub = cut(tub, VIEW.side, low, null, take(skin)); gh = cut(gh, VIEW.side, up, null, take(frame));
    { const pane = [], rest = cut(glass, VIEW.side, up, null, take(pane)); glass.length = 0; glass.push(...rest, ...movable(pane)); }
    // round it: the outline from the foot of the rear edge forward, up and back; where the skin is, and how thick the door is there
    const top = up.reduce((a, p) => Math.max(a, p[1]), 0), rim = up.filter((p) => p[1] > belt(p[0]) + 0.1).sort((a, b) => b[0] - a[0]), P = [];
    const at = (faces, u, y) => probe(faces, VIEW.side, u, y)?.[0] ?? hw;
    const lower = (u, y) => { const x = at(skin, u, Math.min(y, belt(u) - 0.01)); P.push([[x, y, -u], [cardX + 0.04 * clamp((y - fl) / (belt(u) - fl), 0, 1), Math.max(y, fl), -u]]); };
    const upper = (u, y) => { const x = at(frame, u, y); P.push([[x, y, -u], [x - 0.032, y, -u]]); };
    const foot = low.slice(n - 1), front = low.slice(0, n - 1); // rear edge upward; front edge from the belt down
    lower(...foot[0]); for (const p of [...front].reverse()) lower(...p);
    upper(c0, belt(c0) + 0.02); for (const p of rim) upper(...p); upper(d[1], belt(d[1]) + 0.02);
    for (const p of [...foot].reverse()) lower(...p);
    const mid = [(d[0] + d[1]) / 2, (S.gc + top) / 2];
    for (let k = 0; k + 1 < P.length; k++) {
      const [a, b] = [P[k], P[k + 1]], m = [-(a[0][2] + b[0][2]) / 2 - mid[0], (a[0][1] + b[0][1]) / 2 - mid[1]], e = [-(b[0][2] - a[0][2]), b[0][1] - a[0][1]], L = Math.hypot(...e); if (L < 1e-4) continue;
      let nu = e[1] / L, ny = -e[0] / L; if (nu * m[0] + ny * m[1] < 0) { nu = -nu; ny = -ny; }
      const quad = [a[0], b[0], b[1], a[1]], q = faceNormal(quad), turned = q[1] * ny + q[2] * -nu < 0, out = turned ? [...quad].reverse() : quad;
      more.push(...flat(out, T.trim, [0, ny, -nu])); parts.push(...flat([...out].reverse(), T.jamb, [0, -ny, nu]));
    }
    // the top of the card on both sides of the pane, and the frame from inside
    more.push(...flat([[cardX + 0.04, belt(d[1]) - 0.012, -d[1]], [at(skin, d[1], belt(d[1]) - 0.02), belt(d[1]) - 0.002, -d[1]], [at(skin, c0, belt(c0) - 0.02), belt(c0) - 0.002, -c0], [cardX + 0.04, belt(c0) - 0.012, -c0]], T.trim, [0, 1, 0]));
    more.push(...inside(frame.filter((f) => f.v.every((v) => v[4] < 0.9)), T.trim, 0.03));
    return { skin, frame, card, more, low, hinge: [at(skin, d[0] - 0.06, belt(d[0]) - 0.2) - 0.03, -(d[0] - 0.05)] };
  }
}
/** Which panel each painted face belongs to. */
function numberPanels(tub, gh, S, hl) {
  const own = new Map(), as2 = (m, panel) => { const k = `${m.paint}.${panel}`; if (!own.has(k)) own.set(k, as(m, { panel })); return own.get(k); }, d = S.doors, bump = S.r + (S.r + 0.055) * 0.58, yh = S.lampF[3][1] + 0.03;
  for (const f of tub) if (f.m === T.paint) {
    let u = 0, y = 0, x = 0; for (const v of f.v) { x += v[0]; u -= v[2]; y += v[1]; } x /= f.v.length; u /= f.v.length; y /= f.v.length;
    const lid = f.v.some((v) => v[6] > 90), w = S.wid / 2;
    f.m = as2(f.m, u > d[0] ? (lid ? (x < w * 0.88 ? PANEL.bonnet : PANEL.wing) : u > S.axF && y < bump ? PANEL.bumperF : isFront(f) && y > yh ? PANEL.bonnet : u > hl - 0.35 ? PANEL.bumperF : PANEL.wing)
      : u > d[1] ? PANEL.front : d.length > 2 && u > d[2] ? PANEL.rear : u < S.axR && y < bump ? PANEL.bumperR : (lid || isRear(f)) && x < w * 0.8 ? PANEL.boot : PANEL.quarter);
  }
  for (const f of gh) if (f.m === T.roof || f.m === T.paint) f.m = as2(f.m, f.m === T.roof ? PANEL.roof : PANEL.pillar);
}
/** What a stopped delivery leaves behind the vehicle (its bit is the cars' roof rails): a hand truck with
 *  parcels leaning on it and two on the road. z: the rear of the vehicle. */
export function delivery(z, near) {
  const o = (m) => as(m, { var: VAR.rails }), P = o(M(0x9a7447)), P2 = o(M(0xb08a5a)), W = o(M(0xd8d6cf)), f = [], h = [];
  h.push(...box(0, 0.24, -0.2, 0.44, 0.36, 0.36, P), ...box(0.02, 0.56, -0.19, 0.38, 0.27, 0.32, P2), ...box(-0.03, 0.8, -0.18, 0.3, 0.2, 0.26, W), ...box(0, 0.045, -0.19, 0.42, 0.012, 0.24, o(T.alu)));
  for (const s of [-1, 1]) h.push(...tube([[s * 0.2, 0.05, 0.03], [s * 0.2, 1.05, 0.03], [s * 0.1, 1.2, 0.05]], 0.016, o(M(0x8a1f1c)), near ? 6 : 3), ...tube([[s * 0.21, 0.13, 0.1], [s * 0.27, 0.13, 0.1]], 0.125, o(T.rubberM), near ? 12 : 7));
  for (const y of [0.35, 0.65, 0.95]) h.push(...box(0, y, 0.035, 0.4, 0.025, 0.02, o(M(0x8a1f1c))));
  f.push(...move(turn(h, 'x', 0.16, [0, 0.13, 0.1]), 0.35, 0, z + 0.62), ...turn(box(-0.55, 0.17, z + 0.55, 0.5, 0.34, 0.38, P2), 'y', 0.2, [-0.55, 0, z + 0.55]), ...box(-0.5, 0.44, z + 0.52, 0.32, 0.2, 0.28, P));
  return f;
}
/** Left-hand indicators are their own lamps. */
/** Those faces as parts of the front doors (PARTS.door); `from`: what they are of. */
const moved = new Map();
const movable = (faces, m2 = (m) => { if (!moved.has(m)) moved.set(m, as(m, { part: PARTS.door, from: m })); return moved.get(m); }) => faces.map((f) => ({ v: f.v, m: m2(f.m) }));
const mirrorLamps = (faces) => faces.map((f) => (f.m.from === T.ambR ? movable([{ v: f.v, m: T.ambL }])[0] : f.m === T.ambR ? { v: f.v, m: T.ambL } : f.m === T.redR ? { v: f.v, m: T.redL } : f));

function interior(all, S, g, belt, hw, roofC) {
  const fl = S.gc + (S.floor ?? 0.14), front = g.ws[0] - (S.van ? 1.05 : 1.25) - (g.ws[0] > 1.3 && !S.van ? 0.15 : 0), hip = Math.min(fl + 0.38, belt(front) - 0.42), top = Math.min(S.hei - 0.27, belt(front) + 0.33);
  const seat = (x, u, w, m, hr = true, v = 0) => {
    const q = v ? as(m, { var: v }) : m;
    all.push(...blob(x, hip - 0.06, -u, w, 0.17, 0.5, q, { p: 5, nu: 8, nv: 4 }), ...turn(blob(x, (hip + top) / 2 - 0.02, -u + 0.3, w * 0.96, top - hip + 0.02, 0.15, q, { p: 4, nu: 8, nv: 5 }), 'x', 0.2, [0, hip, -u + 0.24]));
    if (hr) all.push(...blob(x, top + 0.06, -u + 0.38, 0.26, 0.17, 0.1, q, { p: 3.5, nu: 8, nv: 4 }), ...box(x, top - 0.06, -u + 0.37, 0.13, 0.12, 0.025, q, '-y+y'));
  };
  const cloth = S.type === 0 && S.len > 4.85 ? T.seatL : T.seat, sx = hw * 0.41;
  seat(-sx, front, 0.5, cloth); seat(sx, front, 0.5, cloth);
  all.push(...box(0, hip - 0.05, -front + 0.05, 0.2, 0.2, 0.9, T.dash));
  if (!S.van) {
    const glassY = (z) => { const u = -z, t = clamp((u - g.rg[0]) / (g.rg[1] - g.rg[0]), 0, 1); return lerp(belt(g.rg[0]), S.hei - 0.08, t); };
    const rows = S.seats ?? 2; for (let k = 1; k < rows; k++) { const u = front - 0.87 * k - 0.03; if (u - 0.5 < g.rg[0]) break; const w = hw * 1.42; all.push(...blob(0, hip - 0.05, -u, w, 0.16, 0.5, cloth, { p: 7, nu: 8, nv: 4 }), ...turn(blob(0, (hip + Math.min(top, glassY(-u + 0.42) - 0.05)) / 2, -u + 0.3, w * 0.97, Math.min(top, glassY(-u + 0.42) - 0.05) - hip, 0.15, cloth, { p: 6, nu: 8, nv: 5 }), 'x', 0.2, [0, hip, -u + 0.24])); if (glassY(-u + 0.46) - 0.1 > top + 0.04) for (const x of [-sx, sx]) all.push(...blob(x, top + 0.04, -u + 0.38, 0.25, 0.14, 0.09, cloth, { p: 3.5, nu: 8, nv: 4 }), ...box(x, top - 0.06, -u + 0.37, 0.12, 0.1, 0.025, cloth, '-y+y'));
      if (k === 1) { // a snow brush and a coat, or a child's seat, on some back seats
        all.push(...tube([[0.1, hip + 0.06, -u - 0.16], [0.62 * hw, hip + 0.09, -u - 0.02]], 0.013, as(M(0x2b63b0), { var: VAR.brush }), 5), ...box(0.6 * hw, hip + 0.08, -u - 0.0, 0.2, 0.09, 0.05, as(M(0x1a1a1c), { var: VAR.brush })));
        const m = as(M(0x34363c, CLS.room), { var: VAR.seat }); all.push(...blob(sx, hip + 0.14, -u - 0.02, 0.44, 0.24, 0.42, m, { p: 4 }), ...turn(blob(sx, hip + 0.4, -u + 0.16, 0.45, 0.58, 0.16, m, { p: 4 }), 'x', 0.2, [0, hip, -u]));
      } }
  }
  // steering wheel (left), its column, the mirror behind the windscreen, a screen on the dash
  // (as far from the seat as arms reach with a bend in the elbow; it turns in the player's car: PARTS.wheel)
  let instruments = 0; const wu = front + 0.3, wy = Math.min(hip + 0.35, belt(front + 0.52) - 0.05), R = 0.18, P = []; for (let i = 0; i <= 14; i++) { const a = (i / 14) * 2 * Math.PI; P.push([R * Math.cos(a), R * Math.sin(a), 0]); }
  const tilt = (f) => move(turn(f, 'x', -WHEEL_TILT), -sx, wy, -wu), own = (m) => as(m, { part: PARTS.wheel }), rim = own(T.trim), hub = own(T.dash);
  all.push(...tilt(tube(P, 0.015, rim, 5, false)), ...tilt(blob(0, 0, -0.01, 0.13, 0.12, 0.05, hub, { p: 3, nu: 6, nv: 3 })), ...tilt(box(0, 0, -0.005, 0.35, 0.03, 0.015, hub)), ...tilt(box(0, -0.1, -0.005, 0.035, 0.15, 0.015, hub)), ...tilt(tube([[0, 0, -0.03], [0, 0, -0.45]], 0.03, T.dash, 5)));
  all.push(...box(0, belt(front + 0.52) + 0.02, -(front + 0.62), 0.26, 0.15, 0.02, M(0x0a0d12, CLS.gloss)));
  if (!S.van) { const y = S.hei - 0.17, u = g.ws[1] + 0.12; all.push(...blob(0, y, -u, 0.24, 0.065, 0.04, T.trim, { p: 4, nu: 8, nv: 3 })); }
  // the instruments, just over the rim of the wheel as the driver sees it, and the glass of the mirror
  { const zf = -(g.ws[0] - 0.42) + 0.215, low = Math.min(0.45, (roofC(front - 0.25) - 0.18 - wy - 0.165) / 0.49) /* how steeply he looks down over it: less under a low roof */, dial = wy + 0.165 + low * (zf + wu + 0.073) + DIAL.h + 0.016, y = dial, w = DIAL.w, h = DIAL.h, lean = 0.024, q = [[-w, -h], [w, -h], [w, h], [-w, h]];
    all.push(...turn(box(-sx, y - 0.004, zf - 0.028, 2 * w + 0.024, 2 * h + 0.02, 0.05, T.room), 'x', -0.44, [-sx, y, zf]), ...box(-sx, y - 0.09, zf - 0.06, 0.17, 0.12, 0.05, T.dash)); instruments = y - wy;
    all.push(...flat(q.map(([a, b]) => [-sx + a, y + b, zf - (b / h) * lean]), M(0x000000, CLS.dial), [0, 0.2, 1])); }
  if (!S.van) { const y = S.hei - 0.17, z = -(g.ws[1] + 0.12) + 0.0225; all.push(...flat([[-0.105, y - 0.024, z], [0.105, y - 0.024, z], [0.105, y + 0.024, z], [-0.105, y + 0.024, z]], M(0x39434b, CLS.gloss), [0, 0, 1])); }
  // a driver (only in a car that drives)
  const who = { hip: hip - 0.03, z: -front + 0.12, v: VAR.driver, cls: CLS.person };
  all.push(...sitter({ ...who, x: -sx, wheel: [wy + 0.045, -wu - 0.02, R * 0.96] }), ...sitter({ ...who, x: sx, side: 1 }));
  // what src/driving.js needs to put the player there (m, in the car's frame): the seat's middle, the top of its cushion, the front edge of its back,
  // the floor, the ceiling over the head, the steering wheel [y, z, radius]
  return { x: -sx, seat: hip + 0.025, back: -front + 0.22, floor: fl, ceil: roofC(front - 0.25) - 0.05 - (S.van ? 0.04 : 0), wheel: [wy, -wu, R], dial: instruments };
}
/** Half the width and the height of the instruments, m. */
export const DIAL = { w: 0.1035, h: 0.05 };
/** How far a steering wheel leans, rad. */
export const WHEEL_TILT = 0.42;

export { car, CARS, CAB, GRID };
