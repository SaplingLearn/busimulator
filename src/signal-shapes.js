// The exact shape and place of everything on a traffic signal, for the game's far shapes
// (src/signal-hardware.js) and the close-up parts that fit them (tools/streets/parts). Pure.
// Sizes: docs/streets/poles_signs.md 1.2. Heights are metres above the sidewalk at the pole's foot.
//
//   signalLayout(signals) -> {              signals: src/signals.js, or S.signals of the street kit
//     masts:   [{ x, z, h, black, arms: [{ dx, dz (unit, outwards), h, len, y0, y1, heads: [head], blade }] }]
//     posts:   [{ x, z, h, kind: 'signal' | 'ped' | 'bike', height }]        steel posts of POST.r
//     heads:   [{ x, y, z, h, lane, bike, scale, mount: 'arm' | 'post' | 'bike', plate, edge, arrow }]
//     peds:    [{ x, y, z, h, crossing, post: { x, z, r } }]                 the middle of the housing
//     buttons: [{ x, z, h (faces the walker), r (radius of what it is on), crossing }]
//   }
//   Every h is a heading as everywhere in the game: a thing faces (-sin h, -cos h). The street kit's
//   `out.stand(x, z, h, ...)` has its +z (the front) the other way: give it h + Math.PI.
//   armY(arm, d): the height of an arm's middle line d m from the pole.

export const MAST = { r0: 0.135, r1: 0.1, height: 6.85, armY: 6.12, rise: 0.022, armR0: 0.085, armR1: 0.05, over: 0.35, footing: 0.33, footingY: 0.06 };
export const POST = { r: 0.057, height: 3.05, base: 0.38, baseTop: 0.24, baseY: 0.56, collar: 0.1 };
/** A 12 inch head: three doors, one over the other. It looks to -z; `y` is its middle. */
export const HEAD = { w: 0.345, h: 1.07, d: 0.2, pitch: 0.356, lens: 0.152, visor: 0.25, visorR: 0.17, y: 5.4, postY: 3.7, bikeY: 2.6, bikeScale: 0.667,
  plate: 0.13, plateT: 0.012, plateZ: 0.05, edge: 0.07, hanger: 0.03 };
export const PED = { w: 0.47, h: 0.476, d: 0.2, visor: 0.03, y: 2.56, gap: 0.1 };
export const BUTTON = { y: 1.05, w: 0.1, h: 0.15, d: 0.06 };
export const BLADE = { below: 0.12, t: 0.012, sizes: [[2.44, 0.46], [1.52, 0.38], [1.07, 0.3]], from: 0.55 };

/** bits of the last number of a baked head */
export const HEAD_FLAGS = { post: 1, black: 2, edge: 4, arrow: 8, big: 16 };

export const armY = (arm, d) => arm.y0 + MAST.rise * d;

export function signalLayout(signals) {
  const masts = [], posts = [], heads = [], peds = [], buttons = [], at = new Map();
  const key = (x, z) => `${x},${z}`, face = (dx, dz) => Math.atan2(-dx, -dz);
  for (const h of signals.heads) {
    const k = key(h.poleX, h.poleZ), f = h.flags ?? (h.post ? 1 : 0), post = !!(f & 1);
    let p = at.get(k);
    if (!p) { at.set(k, (p = post ? { x: h.poleX, z: h.poleZ, h: h.heading, kind: 'signal', height: POST.height, r: POST.r } : { x: h.poleX, z: h.poleZ, h: h.heading, black: !!(f & 2), arms: [], r: MAST.r0 })); (post ? posts : masts).push(p); }
    if (p.kind) { // on top of the post; a second one for another approach hangs beside it
      const n = p.n = (p.n ?? 0) + 1;
      if (n === 1) heads.push({ x: h.x, y: HEAD.postY, z: h.z, h: h.heading, lane: h.lane, bike: -1, scale: 1, mount: 'post', plate: false, edge: false, arrow: !!(f & 8) });
      else { const s = Math.sin(h.heading), c = Math.cos(h.heading), o = POST.r + HEAD.d / 2 + 0.06; heads.push({ x: h.x - s * o, y: HEAD.postY - 1.2, z: h.z - c * o, h: h.heading, lane: h.lane, bike: -1, scale: 1, mount: 'side', plate: false, edge: false, arrow: !!(f & 8) }); }
      continue;
    }
    if (post) { // a post head that shares a mast: on the shaft, facing its traffic
      const s = Math.sin(h.heading), c = Math.cos(h.heading), o = MAST.r0 + HEAD.d / 2 + 0.06;
      heads.push({ x: p.x - s * o, y: HEAD.postY, z: p.z - c * o, h: h.heading, lane: h.lane, bike: -1, scale: 1, mount: 'side', plate: false, edge: false, arrow: !!(f & 8) });
      continue;
    }
    const dx = h.x - p.x, dz = h.z - p.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d;
    let a = p.arms.find((q) => q.dx * ux + q.dz * uz > 0.99);
    if (!a) p.arms.push((a = { dx: ux, dz: uz, h: face(ux, uz), len: 0, y0: MAST.armY - p.arms.length * 0.3, heads: [], blade: null, big: false, at: [] }));
    const o = { x: p.x + a.dx * d, y: HEAD.y, z: p.z + a.dz * d, h: h.heading, lane: h.lane, bike: -1, scale: 1, mount: 'arm', plate: true, edge: !!(f & 4), arrow: !!(f & 8), arm: a, d };
    a.heads.push(o); a.len = Math.max(a.len, d + MAST.over); a.big ||= !!(f & 16); heads.push(o);
  }
  for (const m of masts) for (const a of m.arms) {
    a.y1 = armY(a, a.len);
    // a street-name plate under the arm between the pole and the first head, as large as fits
    const room = Math.min(...a.heads.map((h) => h.d)) - HEAD.w / 2 - HEAD.plate - 0.15 - BLADE.from;
    const size = BLADE.sizes.find(([w], i) => w <= room && (i > 0 || a.big));
    if (size) { const d = BLADE.from + size[0] / 2; a.blade = { d, w: size[0], h: size[1], y: armY(a, d) - MAST.armR0 - BLADE.below - size[1] / 2, x: m.x + a.dx * d, z: m.z + a.dz * d }; }
  }
  for (const p of signals.pedHeads) {
    let on = at.get(key(p.x, p.z));
    if (!on) { on = { x: p.x, z: p.z, h: p.heading, kind: 'ped', height: POST.height, r: POST.r }; at.set(key(p.x, p.z), on); posts.push(on); }
    const s = Math.sin(p.heading), c = Math.cos(p.heading), o = on.r + PED.gap + PED.d / 2 - 0.02, low = on.low = (on.low ?? 0) + 1;
    const clash = low > 1 && peds.some((q) => q.post === on && Math.cos(q.h - p.heading) > 0.3); // two heads looking much the same way: one over the other
    peds.push({ x: p.x - s * o, y: PED.y - (clash ? PED.h + 0.06 : 0), z: p.z - c * o, h: p.heading, crossing: p.crossing, post: on });
    buttons.push({ x: p.x, z: p.z, h: p.heading + Math.PI / 2, r: on.r, crossing: p.crossing });
  }
  for (const b of signals.bikeHeads) {
    posts.push({ x: b.x, z: b.z, h: b.heading, kind: 'bike', height: POST.height, r: POST.r });
    const s = Math.sin(b.heading), c = Math.cos(b.heading), o = POST.r + (HEAD.d * HEAD.bikeScale) / 2 + 0.05;
    heads.push({ x: b.x - s * o, y: HEAD.bikeY, z: b.z - c * o, h: b.heading, lane: -1, bike: b.bikeway, scale: HEAD.bikeScale, mount: 'bike', plate: false, edge: false, arrow: false });
  }
  return { masts, posts, heads, peds, buttons };
}
