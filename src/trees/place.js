// What stands where: kind, trunk, height and crown of every tree, for src/trees/forest.js.
//
// The places come from ground.json, or from the public tree lists where those are loaded
// (data.treeInfo, src/street-records.js), which also give kind and trunk. Where the kind is not
// known it is chosen by the place, after docs/streets/planting.md section 1.1; the size follows
// from the trunk by the table measured from the air (section 1.2). The two rows beside the track
// (1.5) are in no list: they are set out here from the counts and spacings given there.
import { buildTransitLayout } from '../transit-data.js';
import { islandShrubs } from '../trolley-cut.js';
import { hash01 } from './hash.js';

/** Botanical name -> [kind, summer tint or 0, height factor, crown factor]. Species before genus. */
const LATIN = {
  'Gleditsia': ['honeylocust'],
  'Acer platanoides': ['maple', 0x3f6132, 0.95, 1.12], 'Acer palmatum': ['cherry', 0x7a3a34, 0.8, 1], 'Acer tataricum': ['cherry'], 'Acer ginnala': ['cherry'], 'Acer campestre': ['cherry'], 'Acer': ['maple'],
  'Ulmus parvifolia': ['laceelm'], 'Ulmus': ['elm'], 'Zelkova': ['zelkova'], 'Celtis': ['zelkova', 0x6b8a48], 'Betula': ['zelkova', 0x7f9a50],
  'Tilia': ['linden'], 'Aesculus': ['linden', 0x47692f, 1, 1.15], 'Corylus': ['linden'], 'Carpinus': ['linden', 0x537540, 0.85, 0.95], 'Ostrya': ['linden'], 'Fagus': ['linden', 0x54743a, 1, 1.2], 'Catalpa': ['linden', 0x7f9f4c], 'Cercidiphyllum': ['linden', 0x6a8c58],
  'Liquidambar': ['sweetgum'], 'Nyssa': ['sweetgum', 0x47702f], 'Liriodendron': ['sweetgum', 0x6b8f46, 1.1, 1], 'Populus': ['plane', 0x6d8d48, 1.1, 0.85],
  'Ginkgo': ['ginkgo'], 'Quercus palustris': ['pinoak'], 'Quercus phellos': ['pinoak', 0x5c7c40], 'Quercus imbricaria': ['pinoak', 0x55773c], 'Quercus': ['oak'],
  'Pyrus': ['pear'], 'Malus': ['cherry', 0x5c7a42], 'Prunus serotina': ['linden', 0x426330], 'Prunus': ['cherry'], 'Crataegus': ['cherry', 0x4f7038], 'Amelanchier': ['cherry', 0x6b8a50], 'Cercis': ['cherry', 0x6f9050], 'Cornus': ['cherry', 0x66874a], 'Syringa': ['cherry', 0x57793f], 'Halesia': ['cherry'], 'Hamamelis': ['cherry'], 'Magnolia': ['cherry', 0x55763d], 'Euonymus': ['cherry'], 'Parrotia': ['cherry'],
  'Styphnolobium': ['pagoda'], 'Sophora': ['pagoda'], 'Gymnocladus': ['pagoda', 0x5f8048], 'Fraxinus': ['pagoda', 0x56773c], 'Robinia': ['pagoda', 0x6f9048], 'Ailanthus': ['pagoda', 0x5f8344], 'Koelreuteria': ['pagoda'], 'Cladrastis': ['pagoda', 0x7a9a50], 'Morus': ['laceelm', 0x567a3a],
  'Platanus': ['plane'], 'Salix': ['willow'],
  'Pinus': ['pine'], 'Pinopsida': ['conifer'], 'Picea': ['conifer'], 'Tsuga': ['conifer'], 'Abies': ['conifer'], 'Thuja': ['conifer', 0, 0.8, 0.7], 'Juniperus': ['conifer', 0, 0.8, 0.7], 'Chamaecyparis': ['conifer'], 'Metasequoia': ['conifer', 0x5f8444], 'Taxodium': ['conifer', 0x65884a],
};

/** In flower in late April (season.js): the colour of the petals; -1: not then, though its shape is. Others: the kind's own (kinds/). */
const BLOOM = {
  'Prunus serrulata': 0xeaa8bb, 'Prunus sargentii': 0xe8a6b8, 'Prunus subhirtella': 0xf4d6dc, 'Prunus yedoensis': 0xf6e6e9, 'Malus': 0xeeb9c8, 'Cercis': 0xb8749a, 'Magnolia': 0xecc3d2,
  'Amelanchier': 0xf4f2ee, 'Halesia': 0xf3f1ee, 'Cornus florida': 0xf1ece0, 'Acer platanoides': 0xb9c24e, 'Acer saccharum': 0xc3c46c, 'Acer saccharinum': 0xb08a58,
  'Cornus': -1, 'Acer palmatum': -1, 'Acer tataricum': -1, 'Acer ginnala': -1, 'Acer campestre': -1, 'Crataegus': -1, 'Syringa': -1, 'Euonymus': -1, 'Hamamelis': -1, 'Parrotia': -1,
};

// planting.md 1.2: trunk (m) -> height low, middle, high; crown low, middle, high (m)
const SIZE = [
  [0.05, 3.9, 5.0, 7.0, 2.6, 3.4, 5.0], [0.11, 5.1, 7.0, 10.2, 3.8, 5.6, 7.8], [0.22, 6.7, 8.8, 13.0, 5.2, 7.7, 10.4],
  [0.38, 8.8, 13.2, 16.4, 6.2, 9.6, 13.0], [0.53, 10.6, 14.6, 17.8, 6.6, 11.2, 14.2], [0.68, 12, 17.1, 22.5, 7.6, 12, 15.3], [0.95, 14.7, 21.6, 27.7, 8.6, 13.4, 17.4],
];
/** Height and crown for a trunk; j, k in 0..1 pick the place between low and high. */
export function sizeOf(dbh, j = 0.5, k = 0.5) {
  let i = 1; while (i < SIZE.length - 1 && SIZE[i][0] < dbh) i++;
  const a = SIZE[i - 1], b = SIZE[i], t = Math.max(0, Math.min(1.15, (dbh - a[0]) / (b[0] - a[0])));
  const at = (c) => a[c] + (b[c] - a[c]) * t, pick = (c, u) => (u < 0.5 ? at(c + 1) + (at(c) - at(c + 1)) * (1 - 2 * u) : at(c + 1) + (at(c + 2) - at(c + 1)) * (2 * u - 1));
  // half way to the ends of the measured range: a street of extremes looks wrong
  return { h: pick(1, 0.25 + j * 0.5), w: pick(4, 0.25 + k * 0.5) };
}

const BY_PLACE = { // [kind, share], trunk m low..high, where neither list nor map names the tree
  river: { mix: [['oak', 3], ['maple', 3], ['plane', 2], ['willow', 2], ['linden', 2], ['elm', 1]], dbh: [0.26, 0.62] },
  bank: { mix: [['maple', 3], ['willow', 2], ['oak', 2], ['plane', 1]], dbh: [0.42, 0.72] },
  mall: { mix: [['elm', 9], ['linden', 1], ['zelkova', 1]], dbh: [0.55, 1.05] },
  lawn: { mix: [['oak', 3], ['maple', 3], ['honeylocust', 2], ['linden', 2], ['sweetgum', 1], ['pinoak', 1], ['cherry', 1]], dbh: [0.18, 0.5] },
  avenue: { mix: [['honeylocust', 3], ['pagoda', 2], ['laceelm', 2], ['maple', 2], ['elm', 1]], dbh: [0.1, 0.24] },
  side: { mix: [['maple', 3], ['linden', 2], ['pear', 2], ['honeylocust', 2], ['zelkova', 1]], dbh: [0.12, 0.34] },
  plaza: { mix: [['honeylocust', 3], ['cherry', 2], ['pear', 1]], dbh: [0.1, 0.2] },
  yard: { mix: [['maple', 5], ['oak', 3], ['linden', 2], ['pagoda', 2], ['cherry', 2], ['elm', 1], ['sweetgum', 1], ['conifer', 1]], dbh: [0.16, 0.62] },   // back gardens
  grove: { mix: [['oak', 4], ['maple', 4], ['pagoda', 2], ['linden', 2], ['elm', 1]], dbh: [0.2, 0.66] },
  back: { mix: [['pagoda', 4], ['maple', 3], ['laceelm', 1], ['elm', 1]], dbh: [0.1, 0.36] },  // what comes up by itself behind buildings
  needles: { mix: [['conifer', 3], ['pine', 1]], dbh: [0.16, 0.42] },
  lot: { mix: [['pear', 2], ['maple', 2], ['ginkgo', 1]], dbh: [0.1, 0.24] },
};

/** Is this botanical name one the forest has a shape for? */
export const knownKind = (latin) => { const w = latin.split(' '); return !!(LATIN[`${w[0]} ${w[1]}`] ?? LATIN[w[0]]); };

/**
 * @param where  a key of BY_PLACE
 * @param info   the tree's record or null; kinds: data.records.treeKinds
 * @returns { x, z, kind, dbh, h, w, tint, bloom }   tint, bloom: its own colour of leaves in summer, of petals in spring (0: the kind's)
 */
export function treeAt(x, z, where, info, kinds) {
  const r = (s) => hash01(x, z, s), latin = info && info.kind >= 0 ? kinds[info.kind].latin : '', word = latin.split(' ');
  let row = LATIN[`${word[0]} ${word[1]}`] ?? LATIN[word[0]], P = BY_PLACE[where] ?? BY_PLACE.side;
  if (!row) { // neighbours are of one kind more often than not: draw per 40 m square, then per tree
    const u = r(60) < 0.6 ? hash01(Math.floor(x / 40) * 7, Math.floor(z / 40) * 7, 61) : r(62);
    let left = u * P.mix.reduce((s, m) => s + m[1], 0), k = P.mix[0][0];
    for (const [name, share] of P.mix) { if (left < share) { k = name; break; } left -= share; }
    row = [k];
  }
  const [kind, tint = 0, fh = 1, fw = 1] = row;
  const dbh = info?.dbh ? Math.min(1.35, Math.max(0.07, info.dbh / 100)) : P.dbh[0] + (P.dbh[1] - P.dbh[0]) * r(63) ** 1.4;
  let { h, w } = sizeOf(dbh, r(64), r(65));
  const F = FORM[kind] ?? [1, 1];
  h *= fh * F[0]; w *= fw * F[1];
  if (kind === 'cherry') { h = Math.min(h, 7.5); w = Math.min(w, 8); }
  if (kind === 'elm' && dbh > 0.7) h = Math.max(h, 17);
  if (dbh < 0.09) w = Math.min(w, 3.6); // newly planted: no trunk like a broom handle under a wide crown
  // the crown stops at the wall it grows beside
  if (info && info.room < 9.9) w = Math.min(w, Math.max(2.4, 2 * (info.room + 0.35)));
  return { x, z, kind, dbh, h, w, tint, bloom: BLOOM[`${word[0]} ${word[1]}`] ?? BLOOM[word[0]] ?? 0 };
}
/** Habit against the table's average: height, crown. */
const FORM = { honeylocust: [0.95, 1.12], pinoak: [1.08, 0.86], sweetgum: [1.08, 0.88], ginkgo: [1.05, 0.78], pear: [1, 0.84], elm: [1.05, 1.08], willow: [0.82, 1.15], linden: [1, 0.92], cherry: [0.72, 1.02], conifer: [1.05, 0.62], pine: [1.1, 0.8], zelkova: [1, 1.05], oak: [1, 1.1], pagoda: [0.95, 1.05] };

/** planting.md 1.5: [side (1 north), x from, x to, trees, middle height, middle crown]. Kind NOT RESOLVED:
 *  dark red-brown in November and tall and narrow in the middle part, so pin oak and maple are taken. */
const ROWS = [
  [1, -137, -11, 18, 7.3, 5.5], [1, 4, 55, 8, 5.6, 5.0], [1, 178, 192, 3, 5.4, 4.4], [1, 225, 279, 9, 5.3, 3.6], [1, 342, 547, 31, 9.0, 4.1], [1, 648, 748, 15, 6.3, 5.4],
  [-1, -132, -28, 10, 5.8, 4.3], [-1, 99, 136, 6, 4.1, 2.7], [-1, 340, 545, 30, 5.5, 3.4], [-1, 646, 748, 15, 7.2, 4.9],
];
/**
 * The trees of the track reservation, between fence and carriageway.
 * @param roadGap (x, z) => metres to the nearest carriageway edge (under 0: on it)
 */
export function reservationTrees(data, roadGap) {
  const T = data.trees ?? [], taken = (x, z) => { for (let i = 0; i + 1 < T.length; i += 2) if ((T[i] - x) ** 2 + (T[i + 1] - z) ** 2 < 9) return true; return false; };
  let L; try { L = buildTransitLayout(data); } catch { return []; }
  const q = {}, line = [], out = [];
  for (let s = 0; s < L.length; s += 0.5) { L.at(s, q); line.push([s, q.x, q.z, q.tx, q.tz, q.h]); }
  const blocked = (s) => L.gaps.some((g) => s > g.s0 - 2.5 && s < g.s1 + 2.5) || L.stops.some((g) => s > g.s0 - 2 && s < g.s1 + 2);
  for (const [side, x0, x1, n, h, w] of ROWS) for (let i = 0; i < n; i++) {
    const x = x0 + ((x1 - x0) * i) / (n - 1), at = line.reduce((b, p) => (Math.abs(p[1] - x) < Math.abs(b[1] - x) ? p : b));
    if (blocked(at[0])) continue;
    let nx = -at[4], nz = at[3]; if (nz * side > 0) { nx = -nx; nz = -nz; }       // north is -z
    // from the fence outward: the middle of the strip before the road begins
    const fence = at[5] + 2.65; let end = fence; while (end < fence + 5 && roadGap(at[1] + nx * end, at[2] + nz * end) > 0.35) end += 0.1;
    if (end - fence < 0.5) continue;
    const d = Math.min(fence + 2.2, (fence + end) / 2 + 0.05), px = at[1] + nx * d, pz = at[2] + nz * d;
    if (taken(px, pz)) continue;
    const j = hash01(px, pz, 70), dbh = 0.09 + h * 0.012;
    out.push({ x: px, z: pz, kind: x > 300 && x < 600 && side > 0 ? 'pinoak' : hash01(x, side, 71) < 0.7 ? 'maple' : 'pear', dbh, h: h * (0.86 + j * 0.28), w: w * (0.9 + hash01(px, pz, 72) * 0.2), tint: 0, bloom: 0, row: true });
    // the shrubs between this tree and the next, in a loose line under the crowns
    if (i + 1 < n) for (let k = 1; k <= 4; k++) {
      const u = k / 5 + (hash01(px, pz, 80 + k) - 0.5) * 0.1, v = (hash01(px, pz, 90 + k) - 0.5) * 0.3, step = (x1 - x0) / (n - 1);
      const sx = px + at[3] * Math.sign(at[3]) * step * u + nx * v, sz = pz + at[4] * Math.sign(at[3]) * step * u + nz * v;
      if (blocked(at[0] + step * u) || roadGap(sx, sz) < 0.65) continue;
      out.push({ x: sx, z: sz, kind: 'shrub', dbh: 0.03, h: 1.1 + 0.5 * hash01(sx, sz, 73), w: 1.35 + 0.4 * hash01(sx, sz, 74), tint: 0, row: true });
    }
  }
  for (const [x, z, h, w] of islandShrubs(L)) out.push({ x, z, kind: 'shrub', dbh: 0.03, h, w, tint: 0, row: true }); // the lawn behind the tunnel's front
  return out;
}
