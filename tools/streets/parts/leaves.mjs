// Single fallen leaves under the trees, by kind: small yellow confetti under honeylocusts, hand-sized brown ones under
// planes and oaks, densest under the crown. The trees are green, so this is what lies about all year, not November
// (docs/streets/planting.md 1.6). Drifts at the kerb are the part `drifts`.
import { fallen } from '../plants.mjs';

export const id = 'leaves';
export const order = 90;
export const loose = 5; // gives way where something else lies or a cell is full (tidy in bake.mjs)
export const budget = 700;
export const materials = {
  leaves_tan: { color: 0xa9814d, kind: 'leaf', vary: 0.2 },
  leaves_brown: { color: 0x7a5534, kind: 'leaf', vary: 0.2 },
  leaves_dark: { color: 0x59432d, kind: 'leaf', vary: 0.2 },
  leaves_yellow: { color: 0xcda43a, kind: 'leaf', vary: 0.16 },
  leaves_rust: { color: 0x9a4a2a, kind: 'leaf', vary: 0.18 },
  leaves_green: { color: 0x7f8f45, kind: 'leaf', vary: 0.18 },
};
// by the first word of the city's name of the kind: size in m, width to length, colours from many to few
const OAK = [0.11, 0.55, ['leaves_brown', 'leaves_tan', 'leaves_brown', 'leaves_dark']], KINDS = {
  Gleditsia: [0.032, 0.45, ['leaves_yellow', 'leaves_yellow', 'leaves_tan', 'leaves_green']], Styphnolobium: [0.045, 0.5, ['leaves_yellow', 'leaves_green', 'leaves_tan']], Robinia: [0.04, 0.55, ['leaves_yellow', 'leaves_tan']],
  Acer: [0.09, 0.9, ['leaves_tan', 'leaves_rust', 'leaves_brown', 'leaves_yellow']], Quercus: OAK, Platanus: [0.15, 0.95, ['leaves_tan', 'leaves_brown']], Liquidambar: [0.1, 0.95, ['leaves_rust', 'leaves_brown', 'leaves_yellow', 'leaves_dark']],
  Ulmus: [0.065, 0.55, ['leaves_tan', 'leaves_brown', 'leaves_yellow']], Zelkova: [0.055, 0.5, ['leaves_rust', 'leaves_tan', 'leaves_brown']], Ginkgo: [0.06, 1, ['leaves_yellow', 'leaves_yellow', 'leaves_green']],
  Tilia: [0.075, 0.9, ['leaves_yellow', 'leaves_brown', 'leaves_tan']], Pyrus: [0.06, 0.65, ['leaves_rust', 'leaves_dark', 'leaves_brown']], Pinus: null, Picea: null, Tsuga: null, Thuja: null, Juniperus: null, Abies: null, Taxodium: null, Metasequoia: null,
}, ANY = [0.08, 0.65, ['leaves_brown', 'leaves_tan', 'leaves_dark', 'leaves_yellow']];
/** What falls from tree i of S.trees: [size, width, colours] or null (needles). */
export function leafOf(S, t, i) {
  const info = S.ground.treeInfo?.[i], w = S.ground.records?.treeKinds?.[info?.kind]?.latin?.split(' ')[0] ?? '';
  if (w in KINDS) return KINDS[w];
  return ANY;
}
const SOFT = { grass: 0.45, wood: 0.5, sidewalk: 1, path: 0.8, plaza: 0.8, base: 1, carriageway: 0.3, parking: 0.4 };

export function build(S, out) {
  S.trees.forEach((t, i) => {
    const zone = S.zone(t.x, t.z); if (zone === 'far') return;
    const L = leafOf(S, t, i); if (!L) return;
    const [size, wide, mats] = L, R = Math.min(5.5, t.radius), n = Math.round((zone === 'path' ? 9 : 16) + R * (size < 0.05 ? 7 : 3)), r = (k, w) => S.rand(id, t.x, t.z, k, w), y0 = S.lie(t.x, t.z), list = [];
    for (let k = 0; k < n; k++) {
      const a = k * 2.4 + r(k, 'a'), d = R * (0.12 + 1.1 * Math.pow(r(k, 'd'), 0.7)), x = t.x + Math.cos(a) * d, z = t.z + Math.sin(a) * d;
      const g = S.slope(x, z); if (Math.abs(S.lie(x, z) - y0) > 0.002 || Math.abs(S.y(x, z) - S.y(t.x, t.z)) > 0.6 || g && Math.hypot(...g) > 0.05 || r(k, 'on') > (SOFT[S.surface(x, z)] ?? 0)) continue;
      if (list.some((q) => Math.hypot(q[0] + t.x - x, q[1] + t.z - z) < size)) continue; // none on top of another
      list.push([x - t.x, z - t.z, Math.floor(r(k, 't') * 16), Math.round((0.75 + 0.5 * r(k, 's')) * 5) / 5 * size, mats[Math.floor(r(k, 'm') ** 1.4 * mats.length)], S.y(x, z) - S.y(t.x, t.z)]);
    }
    if (list.length) out.stand(t.x, t.z, 0, (o) => { list.forEach(([x, z, k, s, m, y], e) => fallen(o, m, x, z, k, s, y + 0.005 + (e % 11) * 0.0012, wide)); });
  });
}
