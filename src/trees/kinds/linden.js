// Littleleaf linden: a dense egg on a short trunk.
export default {
  tiles: [14], card: [1, 1.05],
  leaf: { summer: 0x4b6c3a, spring: 0xa2b862, autumn: [0xb8a048, 0xa89a4a] }, winter: 0,
  bark: { hex: 0x625b52, style: 'ridged', step: 0.05 },
  form: {
    env: [[0, 0.6], [0.12, 0.9], [0.32, 1], [0.6, 0.84], [0.84, 0.5], [1, 0.08]],
    leader: 0.9, limbs: 16, last: 0.92, angle: [66, 24], ends: [0.06, 0.96], arch: 0.5, second: 5, limbR: 0.3, skirt: 0.8,
    lumpy: 0.2, gather: 0.36, clumps: 36, shell: 0.66, dark: 0.38, crook: 0.008,
  },
  sizes: [
    { h: 6, w: 4, dbh: 0.09, clear: 2, cards: 320, card: [0.72, 0.76], seeds: 2, limbs: 0.75 },
    { h: 13, w: 8.6, dbh: 0.4, clear: 2.6, cards: 660, card: [1.15, 1.2], seeds: 3 },
  ],
};
