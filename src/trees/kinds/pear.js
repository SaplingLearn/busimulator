// Callery pear: a tight egg, limbs steep, glossy leaf, white in April.
export default {
  tiles: [2], card: [0.9, 0.95],
  leaf: { summer: 0x456b38, spring: 0xf3f1ea, autumn: [0x7c2e30, 0x8e3a2c] }, winter: 0, blossom: true,
  bark: { hex: 0x5c534b, style: 'ridged', step: 0.045 },
  form: {
    env: [[0, 0.5], [0.12, 0.84], [0.32, 1], [0.58, 0.86], [0.82, 0.5], [1, 0.07]],
    leader: 0.8, limbs: 13, angle: [40, 12], ends: [0.12, 0.95], arch: 0.55, second: 5, limbR: 0.34,
    lumpy: 0.16, gather: 0.3, clumps: 34, shell: 0.66, dark: 0.36, crook: 0.006,
  },
  sizes: [
    { h: 6.2, w: 4, dbh: 0.11, clear: 1.9, cards: 330, card: [0.7, 0.74], seeds: 3 },
    { h: 9, w: 6, dbh: 0.24, clear: 2.2, cards: 480, seeds: 3 },
  ],
};
