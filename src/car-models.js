// Who made which car: three invented makers and a model for every body, with its habits. Pure; no real maker, model or badge.
//
//   modelOf(body, id)   { maker, name, full, body, horn, pace, line, hint, hello }: body is the index in BODIES or its name. One body, one model;
//                       two models of nearly one shape are two bodies (VARIANTS), and `variantOf` says which of them car `id` is.
//   lookOf(name, id)    the bits over VAR in a vehicle's bits: white roof, stripe, what marks this one car, its sticker (LOOK)
//   colourOf(name, id)  which of PAINT it has. Every model has its favourites, and yet each type of car has the street's shares of colours
//   plateOf(id, drives) its number, plateText(n) how it reads: no two alike
// The badges and plates themselves: src/car-badges.js. What stands on a roof or hangs at a tail: src/car-extras.js.
import { PAINT } from './traffic-sim.js';

export const MAKERS = ['Hoopsen', 'Snorvig', 'Pibbet'];
const H = 0, S = 1, P = 2;
const [WHITE, BLACK, GREY, SILVER, BLUE, NAVY, RED, MAROON, GREEN, BEIGE, BROWN, YELLOW, ORANGE] = PAINT.map((_, i) => i);

/**
 * horn: src/horns.js. pace: how lively it is against the others (1 as they all are), for whoever drives it. line: said once it is boarded.
 * likes: how many times as often as others it has a colour. rails, black, white: share with roof rails, a black, a white roof.
 * stripe: [which (1 two along the middle, 2 a line along the flank, 3 one beside the middle), share]. word: height of its name at the back, m.
 */
export const MODELS = {
  // Hoopsen: sober cars for people with appointments
  suvA: { maker: H, name: 'Humdrum', horn: 'wheeze', pace: 0.95, line: 'Nobody has ever noticed one.', likes: { [GREY]: 2.5, [SILVER]: 2 }, rails: 0 },
  suvA2: { maker: H, name: 'Kerfuffle', horn: 'goose', pace: 1.05, line: 'It has never arrived quietly.', likes: { [RED]: 4, [ORANGE]: 8, [BLUE]: 2 }, rails: 1, black: 0.15 },
  suvB: { maker: H, name: 'Traipse', horn: 'duck', pace: 0.95, line: 'It knows the long way round.', likes: { [WHITE]: 2, [GREEN]: 3 }, rails: 0.4, black: 0.05 },
  minivan: { maker: H, name: 'Jostler', horn: 'bulb', pace: 0.85, line: 'Seven seats, forty crumbs each.', likes: { [SILVER]: 3, [NAVY]: 3, [BEIGE]: 5 }, rails: 0.5 },
  sedanA: { maker: H, name: 'Dawdle', horn: 'wah', pace: 0.9, line: 'Three speeds: slow, slower and later.', likes: { [GREY]: 2, [WHITE]: 1.5 } },
  sedanA2: { maker: H, name: 'Dillydal', horn: 'duck', pace: 1.1, line: 'Sporty, if it ever gets going.', likes: { [BLUE]: 3, [RED]: 4 }, stripe: [3, 0.12] },
  sedanO: { maker: H, name: 'Dodderel', horn: 'wheeze', pace: 0.8, line: 'It remembers when all this was tram depots.', likes: { [BEIGE]: 14, [MAROON]: 8, [GREEN]: 4, [BROWN]: 14 } },
  // Snorvig: from somewhere cold, with room for a sledge
  suvB2: { maker: S, name: 'Trudger', horn: 'squeak', pace: 0.95, line: 'Built for snow. Afraid of puddles.', likes: { [GREEN]: 6, [ORANGE]: 8, [WHITE]: 1.5 }, rails: 1, black: 0.1, stripe: [2, 0.55] },
  sedanB: { maker: S, name: 'Lollop', horn: 'kazoo', pace: 1.05, line: 'As long as a Sunday.', likes: { [BLACK]: 2.5, [NAVY]: 2 } },
  wagon: { maker: S, name: 'Schlep', horn: 'wah', pace: 0.95, line: 'It has moved eleven friends. None have called.', likes: { [GREEN]: 4, [MAROON]: 4, [NAVY]: 3 }, rails: 0.8, stripe: [2, 0.3] },
  pickupA: { maker: S, name: 'Clomper', horn: 'train', pace: 0.9, line: 'Mind the gap.', likes: { [BLACK]: 1.5, [RED]: 1.5 }, word: 0.12 },
  pickupB: { maker: S, name: 'Hobblet', horn: 'squeak', pace: 1, line: 'Half the truck, twice the opinions.', likes: { [YELLOW]: 6, [ORANGE]: 6, [BLUE]: 2 }, stripe: [2, 0.3], word: 0.1 },
  vanH: { maker: S, name: 'Dumpel', horn: 'duck', pace: 0.8, line: 'Something in the back is loose.', word: 0.075 },
  boxtruck: { maker: S, name: 'Bobbelo', horn: 'kazoo', pace: 0.7, line: 'It bobs.', word: 0.11 },
  bus: { maker: S, name: 'Trundle', horn: 'ship', pace: 0.7, line: 'It will be there in a minute.', word: 0.1 },
  articR: { maker: S, name: 'Trundle Twice', horn: 'ship', pace: 0.65, line: 'The back half has its own ideas.', word: 0.1 },
  // Pibbet: small and round, and the electric ones
  suvC: { maker: P, name: 'Lumpling', horn: 'bulb', pace: 0.9, line: 'The largest thing Pibbet ever let out.', likes: { [BLACK]: 2, [WHITE]: 1.5 }, rails: 0.5 },
  suvD: { maker: P, name: 'Galumph', horn: 'wobble', pace: 1, line: 'Light on its feet, it says.', likes: { [BLUE]: 3, [RED]: 3 }, rails: 0.3, black: 0.4, white: 0.12 },
  suvE: { maker: P, name: 'Fumblo', horn: 'kazoo', pace: 1.15, line: 'Runs on electricity and good intentions.', likes: { [WHITE]: 2.5, [NAVY]: 3 }, black: 0.2 },
  sedanE: { maker: P, name: 'Noodlet', horn: 'wobble', pace: 1.2, line: 'Quiet. Slippery. Best with sauce.', likes: { [WHITE]: 2, [RED]: 2.5 } },
  hatchA: { maker: P, name: 'Wobblet', horn: 'train', pace: 1.05, line: 'Small car. Very large feelings.', likes: { [RED]: 3, [BLUE]: 2, [YELLOW]: 4 }, black: 0.15, stripe: [3, 0.3] },
  hatchB: { maker: P, name: 'Dollop', horn: 'ship', pace: 0.9, line: 'One spoonful of car.', likes: { [WHITE]: 2, [BEIGE]: 8 }, black: 0.1, white: 0.1 },
  hatchB2: { maker: P, name: 'Gumdrip', horn: 'fanfare', pace: 1.1, line: 'It sticks to every corner.', likes: { [ORANGE]: 10, [YELLOW]: 10, [RED]: 3, [GREEN]: 4 }, black: 0.1, white: 0.35, stripe: [1, 0.3] },
  vanS: { maker: P, name: 'Pomplet', horn: 'goose', pace: 0.9, line: 'It delivers. Mostly itself.', word: 0.065 },
  stepvan: { maker: P, name: 'Waddle', horn: 'duck', pace: 0.7, line: 'Every parcel arrives slightly seasick.', word: 0.1 },
  minibus: { maker: P, name: 'Mufflet', horn: 'bulb', pace: 0.75, line: 'Sit down, please.', word: 0.09 },
  wagonO: { maker: S, name: 'Dirgel', horn: 'ship', pace: 0.9, line: 'Every arrival is an event.', likes: { [BLACK]: 60, [NAVY]: 3, [MAROON]: 6 }, rails: 0, plain: true }, // (its horn is a church organ; it looks like an old car: owner, 31 December 2026)
  hatchF: { maker: P, name: 'Yesterling', horn: 'wah', pace: 1.25, line: 'It left tomorrow.', likes: { [GREY]: 400 }, rails: 0, plain: true }, // (a car from the future as people once drew it; its horn and tune are synthesizers: owner, 31 December 2026)
};
/** The front half of the long shuttle belongs to its rear half. */
const SAME = { articF: 'articR' };

/** A second model on the same floor: `share` of the cars of body `of`; what it changes of its numbers in src/vehicle-bodies.js (never its length and width: parked rows stay as they are). */
export const VARIANTS = {
  suvA2: { of: 'suvA', share: 0.4, hei: 1.77, gh: { ws: [1.02, 0.42], rg: [-2.2, -1.98], w: [0.88, 0.67], roof: [[-2.08, 1.7], [-1.2, 1.75], [-0.4, 1.77], [0.2, 1.755], [0.6, 1.715]], bow: [0.18, 0.07] },
    dlo: { posts: [[-0.22, 0.09], [-1.18, 0.08]], rear: 0.1 }, spoiler: 0.09, lampF: [[0.46, 0.72], [0.96, 0.745], [0.99, 0.86], [0.46, 0.835]], lampR: [[0.66, 0.84], [1.02, 0.84], [1.05, 1.05], [0.7, 1.04]], drl: 'bars', rim: [2, 6, 0] },
  suvB2: { of: 'suvB', share: 0.35, lampF: [[0.52, 0.79], [0.98, 0.8], [0.99, 0.92], [0.52, 0.91]], lampR: [[0.74, 0.82], [1.0, 0.82], [1.03, 1.12], [0.78, 1.11]], clad: 0.09, sill: 0.2, grille: 'bar', drl: 'bars', rim: [6, 3] },
  sedanA2: { of: 'sedanA', share: 0.4, hei: 1.41, gh: { ws: [1.2, 0.2], rg: [-2.02, -0.98], w: [0.845, 0.565], roof: [[-1.55, 1.24], [-1.0, 1.345], [-0.4, 1.4], [0, 1.41], [0.4, 1.375]], bow: [0.22, 0.16] }, trunk: -1.95,
    lampR: [[0.22, 0.785], [1.02, 0.775], [1.08, 0.87], [0.22, 0.86]], drl: 'low', grille: 'low', tailBar: true, rim: [4, 1, 2] },
  hatchB2: { of: 'hatchB', share: 0.4, hei: 1.57, gh: { ws: [1.02, 0.26], rg: [-1.93, -1.72], w: [0.805, 0.625], roof: [[-1.82, 1.5], [-1.1, 1.55], [-0.4, 1.57], [0, 1.565], [0.42, 1.525]], bow: [0.17, 0.07] },
    lampF: [[0.5, 0.62], [0.9, 0.64], [0.93, 0.8], [0.5, 0.78]], drl: 'ring', rim: [5, 4, 2] },
};
// a car of the 1940s: a narrow body, an upright screen, a round back; its wings, lamps and chrome: src/vehicle-old.js
VARIANTS.wagonO = { of: 'wagon', share: 0.14, hei: 1.64, old: true, r: 0.36, tw: 0.19, axF: 1.34, axR: -1.3, gc: 0.27, sill: 0, clad: 0, spoiler: 0, exhaust: false, rack: false, grille: 'plain', drl: 'none', rim: [7], plateF: 0.44, plateR: 0.78, rr: 0.09, trunk: 0,
  top: [[-2.25, 0.72], [-2.0, 0.93], [-1.6, 1.05], [-0.8, 1.08], [0, 1.08], [0.8, 1.09], [1.5, 1.06], [2.0, 1.0], [2.25, 0.94]], nose: [[0.2, 0.05], [0.4, 0], [0.8, 0], [1.0, 0.06]], tail: [[0.25, 0.1], [0.45, 0], [0.6, 0.03], [0.8, 0.12], [1.0, 0.24]],
  plan: [[-2.25, 0.74], [-1.8, 0.83], [-1.2, 0.88], [-0.4, 0.89], [0.5, 0.87], [0.9, 0.76], [1.5, 0.56], [2.25, 0.36]], crown: [[-9, 0.05], [0, 0.03], [1, 0.07], [2.25, 0.1]], bow: [0.05, 0.12], cor: [[0.55, 0.12], [0.62, 0.26]],
  gh: { ws: [0.86, 0.56], rg: [-1.96, -1.26], w: [0.775, 0.6], roof: [[-1.7, 1.38], [-1.35, 1.52], [-0.9, 1.61], [-0.3, 1.64], [0.3, 1.63], [0.7, 1.575]], bow: [0.06, 0.16], rr: 0.1 },
  dlo: { posts: [[-0.3, 0.1], [-1.0, 0.09]], rear: 0.42, top: 0.12 }, doors: [0.66, -0.3, -1.06], lampF: [[0.46, 0.76], [0.66, 0.76], [0.66, 0.96], [0.46, 0.96]], lampR: [[0.67, 0.61], [0.77, 0.61], [0.77, 0.71], [0.67, 0.71]] };
// a wedge from the future as people once drew it: low, flat faces, doors that open upward; its louvres, lights and jets: src/vehicle-wedge.js
VARIANTS.hatchF = { of: 'hatchA', share: 0.05, hei: 1.265, wedge: true, floor: 0.03, r: 0.32, tw: 0.24, axF: 1.32, axR: -1.28, gc: 0.175, sill: 0.1, clad: 0, spoiler: 0, exhaust: false, rack: false, grille: 'bar', slats: [0.1, 0], drl: 'none', rim: [6], plateF: 0.33, plateR: 0.46, rr: 0.03, trunk: 0, seats: 1,
  top: [[-2.15, 0.86], [-1.6, 0.9], [-0.9, 0.88], [0, 0.835], [0.9, 0.8], [1.4, 0.75], [1.8, 0.665], [2.15, 0.575]], nose: [[0.15, 0.1], [0.28, 0.02], [0.4, 0], [0.52, 0.03], [0.62, 0.1]], tail: [[0.2, 0.12], [0.36, 0], [0.62, 0], [0.88, 0.05]],
  side: [[0, 0.07], [0.16, 0.02], [0.44, 0], [0.5, 0.012], [0.8, 0.03], [1, 0.05]], plan: [[-2.15, 0.94], [-1.4, 0.995], [0, 1], [1.4, 0.985], [2.15, 0.9]], crown: [[-9, 0.012], [0, 0.012], [9, 0.015]], bow: [0.09, 0.03], cor: [[0.8, 0.13], [0.86, 0.09]],
  gh: { ws: [1.12, 0.14], rg: [-1.8, -0.72], w: [0.835, 0.575], roof: [[-0.95, 1.2], [-0.6, 1.25], [-0.2, 1.265], [0.1, 1.255], [0.3, 1.215]], bow: [0.1, 0.04], rr: 0.035 },
  dlo: { posts: [[-0.62, 0.12]], rear: 0.5 }, doors: [0.8, -0.56], lampF: [[0.42, 0.455], [0.86, 0.46], [0.87, 0.54], [0.42, 0.535]], lampR: [[0.34, 0.6], [0.84, 0.6], [0.85, 0.74], [0.34, 0.74]] };
/** What a model changes of its own body (no other shares it): the lamps' look by day. */
export const SHAPE = {
  wagon: { drl: 'bars' }, pickupB: { drl: 'bars' }, sedanB: { drl: 'bars' },
  suvC: { drl: 'ring' }, suvD: { drl: 'ring' }, hatchA: { drl: 'ring' }, hatchB: { drl: 'ring' }, suvE: { drl: 'low' }, sedanE: { drl: 'low' },
};

const NAMES = Object.keys(MODELS);
for (const [body, m] of Object.entries(MODELS)) {
  m.body = body; m.no = NAMES.indexOf(body); m.full = `${MAKERS[m.maker]} ${m.name}`; m.hint = `E · drive the ${m.full}`; m.hello = `${m.full}. ${m.line}`;
}
/** Those the player can drive; what somebody has driven is kept by the place in this list (src/passport-records.js): a new one goes to the end of MODELS. */
export const DRIVABLE = NAMES.filter((n) => !/^(van|box|step|mini?bus|bus|artic)/.test(n));

let order = [];
/** src/vehicles.js says which body has which number. */
export const setBodies = (names) => { order = names; };
export const modelNamed = (name) => MODELS[SAME[name] ?? name];
export function modelOf(body, id = 0) { void id; return modelNamed(typeof body === 'number' ? order[body] : body); }

/** A stable random number 0..1 for a vehicle (as `chance` in src/vehicles.js, with numbers `n` of its own). */
function draw(id, n) {
  let x = Math.imul(id + 1, 2246822519) ^ Math.imul(n + 11, 3266489917);
  x ^= x >>> 16; x = Math.imul(x, 2654435761); x ^= x >>> 13; x = Math.imul(x, 40503 * 65537); x ^= x >>> 15;
  return (x >>> 0) / 4294967296;
}
/** Car `id` of body `name`: that one, or its second model. */
export function variantOf(name, id) {
  for (const v in VARIANTS) if (VARIANTS[v].of === name) return draw(id, 1) < VARIANTS[v].share ? v : name;
  return name;
}

// ---- how one car looks ------------------------------------------------------------------------------------------------------
/** Where in a vehicle's bits (after the eight of VAR): the shader reads the same numbers. */
export const LOOK = { white: 256, stripe: 9, mark: 11, sticker: 15 };
/** What marks one car among its like. From `rack` on it is a thing of its own (src/car-extras.js). */
export const MARK = { none: 0, door: 1, bonnet: 2, rack: 3, board: 4, sign: 5, cup: 6, dice: 7 };
/** Of a hundred ordinary cars. ESTIMATES: rare enough that one still turns round for it. */
export const MARKS = [[MARK.door, 1.5], [MARK.bonnet, 3], [MARK.rack, 2], [MARK.board, 0.6], [MARK.sign, 1], [MARK.cup, 0.5], [MARK.dice, 3]];
export const STICKERS = 6, STICKER_SHARE = 0.12;
export function lookOf(name, id) {
  const m = modelNamed(name); let b = 0; if (!m || !m.likes) return 0; // (work vehicles are all alike)
  if (m.white && draw(id, 2) < m.white) b |= LOOK.white;
  if (m.stripe && draw(id, 3) < m.stripe[1]) b |= m.stripe[0] << LOOK.stripe;
  let r = draw(id, 4) * 100, mark = 0; for (const [k, share] of MARKS) { r -= share; if (r < 0) { mark = k; break; } }
  if (/^pickup/.test(m.body) && mark >= MARK.rack && mark <= MARK.cup) mark = 0; // (no roof or tail for it)
  b |= mark << LOOK.mark;
  if (draw(id, 5) < STICKER_SHARE) b |= (1 + Math.floor(draw(id, 6) * STICKERS)) << LOOK.sticker;
  return b;
}
export const markOf = (bits) => (bits >> LOOK.mark) & 15, stickerOf = (bits) => (bits >> LOOK.sticker) & 7, stripeOf = (bits) => (bits >> LOOK.stripe) & 3;
/** Shares of roof rails and of a black roof, or null where the model has no opinion. */
export const railsOf = (name) => modelNamed(name)?.rails ?? null, blackOf = (name) => modelNamed(name)?.black ?? 0;

// ---- colours: each model its favourites, the street its shares --------------------------------------------------------------
const mixes = new Map(); // body -> running sums over PAINT
/**
 * types: lists of [body, share], one for each type of car. Within a type the shares of the colours come out as in PAINT whatever the
 * models like (rows and columns fitted in turn), so the street keeps the survey's colours.
 */
export function mixColours(types) {
  const want = PAINT.map(([, w]) => w), sum = want.reduce((a, b) => a + b, 0); for (let c = 0; c < want.length; c++) want[c] /= sum;
  for (const list of types) {
    const all = list.reduce((a, [, w]) => a + w, 0), Q = list.map(([n, w]) => want.map((p, c) => (w / all) * p * (modelNamed(n)?.likes?.[c] ?? 1)));
    for (let k = 0; k < 60; k++) {
      Q.forEach((q, i) => { const s = q.reduce((a, b) => a + b, 0), f = list[i][1] / all / s; for (let c = 0; c < q.length; c++) q[c] *= f; });
      for (let c = 0; c < want.length; c++) { let s = 0; for (const q of Q) s += q[c]; for (const q of Q) q[c] *= want[c] / s; }
    }
    list.forEach(([n], i) => { let a = 0; const s = Q[i].reduce((x, y) => x + y, 0); mixes.set(n, Q[i].map((q) => (a += q / s))); });
  }
}
/** Which of PAINT car `id` of body `name` has; -1: whatever it was given. */
export function colourOf(name, id) {
  const m = mixes.get(name); if (!m) return -1; const r = draw(id, 7);
  for (let c = 0; c < m.length; c++) if (r < m[c]) return c;
  return 0;
}

// ---- plates ----------------------------------------------------------------------------------------------------------------
/** Three figures and two letters, a layout of our own. */
export const PLATE = { first: 'ABCDEFGHJKLM', second: 'NPRTVWXYZCD', count: 131072 };
/** 0 .. PLATE.count - 1, another for every id below 65536; drives: numbered by the simulation, not by the kerb. */
export function plateOf(id, drives = false) {
  let x = ((drives ? 65536 : 0) + (id & 65535)); // each step below can be undone, so no two ids meet
  x = (Math.imul(x, 40503) + 9973) & 131071; x ^= x >>> 9; x = Math.imul(x, 74165) & 131071; x ^= x >>> 7;
  return x;
}
export const plateText = (n) => { const l = Math.floor(n / 1000); return `${String(n % 1000).padStart(3, '0')} ${PLATE.first[l % 12]}${PLATE.second[Math.floor(l / 12)]}`; };
