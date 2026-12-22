// What a tree of a given kind and trunk size looks like: form, height, crown, leaf colour. Pure.
//
//   treeShape(latin, dbh, jitter) -> { form, height, crown, tint } | null (kind not in the table)
//     latin   botanical name from the city's tree list ("Gleditsia triacanthos")
//     dbh     trunk diameter in cm; 0 = not recorded (a young street tree of 18 cm is taken)
//     form    index into the canopy shapes (trees-landscape.js TL_FORM)
//     height  m to the top; crown = m across; tint = leaf colour (sRGB hex)
//
// The kinds and trunk sizes are records; the shapes are not: every number below is an ESTIMATE of the
// ordinary habit of the kind in a street (full-grown height and crown, reached along a curve that
// flattens as the trunk thickens: about 0.6 of the way at a 35 cm trunk).

const ROUND = 0, VASE = 1, COLUMN = 2, SMALL = 3, CONE = 4;
// genus (or genus species): form, full-grown height m, full-grown crown m, tint
const KINDS = {
  'Gleditsia': [ROUND, 18, 14, 0x9dbb5a],              // honeylocust: open, wide, light yellow-green
  'Acer rubrum': [ROUND, 18, 12, 0x6f9a4c], 'Acer saccharinum': [VASE, 24, 17, 0x86a868], 'Acer platanoides': [ROUND, 16, 14, 0x4f7a3a],
  'Acer palmatum': [SMALL, 6, 6, 0x9a4a3e], 'Acer tataricum': [SMALL, 7, 7, 0x6f9448], 'Acer ginnala': [SMALL, 7, 7, 0x6f9448], 'Acer': [ROUND, 18, 13, 0x64904a],
  'Ulmus parvifolia': [ROUND, 15, 13, 0x6d9148], 'Ulmus': [VASE, 24, 17, 0x5f8a45], 'Zelkova': [VASE, 19, 14, 0x67914a],
  'Tilia': [CONE, 19, 12, 0x6c9a4a], 'Liquidambar': [CONE, 20, 11, 0x5d9147], 'Ginkgo': [CONE, 18, 10, 0x93b757],
  'Quercus palustris': [CONE, 21, 12, 0x5a8a40], 'Quercus robur': [COLUMN, 16, 5, 0x4f7d3b], 'Quercus': [ROUND, 21, 16, 0x567f3f],
  'Pyrus': [CONE, 12, 8, 0x5f9244], 'Styphnolobium': [ROUND, 16, 14, 0x6a9650], 'Sophora': [ROUND, 16, 14, 0x6a9650], 'Gymnocladus': [ROUND, 18, 12, 0x6b9360],
  'Fraxinus': [ROUND, 19, 14, 0x62904a], 'Celtis': [VASE, 17, 14, 0x74994f], 'Platanus': [ROUND, 24, 19, 0x7da055], 'Morus': [ROUND, 11, 11, 0x5d8c3f],
  'Malus': [SMALL, 6.5, 7, 0x6c9550], 'Prunus serotina': [ROUND, 17, 11, 0x4d7a3c], 'Prunus': [SMALL, 8, 8, 0x6d9450], 'Crataegus': [SMALL, 7, 7, 0x5d8a45],
  'Amelanchier': [SMALL, 6.5, 5, 0x779c5c], 'Cercis': [SMALL, 7, 7, 0x7da35c], 'Cornus': [SMALL, 6.5, 6.5, 0x72995a], 'Syringa': [SMALL, 7, 5.5, 0x628e4c],
  'Halesia': [SMALL, 9, 7, 0x7da25c], 'Koelreuteria': [SMALL, 9, 9, 0x78a04c], 'Hamamelis': [SMALL, 4.5, 4.5, 0x7a9f55],
  'Carpinus': [CONE, 11, 8, 0x5e8b45], 'Ostrya': [CONE, 12, 8, 0x688f4c], 'Nyssa': [CONE, 14, 8, 0x4f843d], 'Liriodendron': [CONE, 26, 13, 0x7aa550],
  'Salix': [ROUND, 15, 15, 0xa3b868], 'Populus': [VASE, 25, 17, 0x7ba053], 'Betula': [ROUND, 16, 11, 0x86a85c], 'Aesculus': [ROUND, 18, 13, 0x4f7f3c],
  'Catalpa': [ROUND, 16, 11, 0x86ab5a], 'Cercidiphyllum': [ROUND, 14, 10, 0x7aa368], 'Fagus': [ROUND, 20, 16, 0x5b7f45], 'Robinia': [ROUND, 17, 10, 0x7d9f58],
  'Ailanthus': [ROUND, 18, 12, 0x6f9a50], 'Magnolia': [SMALL, 7, 7, 0x5f8f4c], 'Cladrastis': [ROUND, 12, 12, 0x86ac5c], 'Corylus': [CONE, 14, 8, 0x628c48], 'Parrotia': [SMALL, 9, 8, 0x688f4a],
  'Metasequoia': [CONE, 25, 8, 0x6f9c52], 'Taxodium': [CONE, 22, 8, 0x759c58], 'Pinus': [CONE, 20, 10, 0x44714a], 'Picea': [CONE, 18, 7, 0x3f6b4b],
  'Tsuga': [CONE, 16, 8, 0x3f6b45], 'Abies': [CONE, 16, 7, 0x3e6a4a], 'Thuja': [COLUMN, 9, 3.5, 0x4a7446], 'Juniperus': [COLUMN, 9, 3.5, 0x4c7352], 'Pinopsida': [CONE, 13, 7, 0x44704a],
};

export function treeShape(latin, dbh, jitter = 0.5) {
  const w = latin.split(' '), k = KINDS[`${w[0]} ${w[1]}`] ?? KINDS[w[0]];
  if (!k) return null;
  const [form, H, C, tint] = k, d = dbh || 18, j = 0.93 + jitter * 0.14;
  return { form, height: (2.6 + (H - 2.6) * (1 - Math.exp(-d / 36))) * j, crown: (1.1 + (C - 1.1) * (1 - Math.exp(-d / 40))) * j, tint };
}
