// Callery pear: a tight egg, limbs steep, glossy leaf, white in April.
export default {
  tiles: [2], card: [0.9, 0.95],
  leaf: { summer: 0x4f7840, spring: 0xa3b85e, autumn: [0x7c2e30, 0x8e3a2c] }, winter: 0, blossom: true,
  flower: { season: 'spring', tile: 15, hex: 0xf3f1ea, second: 0x7f8a4a, leaf: 0.45, scale: 1.15 },
  bark: { hex: 0x5c534b, style: 'ridged', step: 0.045 },
  form: {
    env: [[0, 0.5], [0.12, 0.84], [0.32, 1], [0.58, 0.86], [0.82, 0.5], [1, 0.07]],
    colony: { light: 0.3, droop: 0.28, push: 0.25, stiff: 0.7 },
    leader: 0.8, limbs: 13, angle: [40, 12], ends: [0.12, 0.95], arch: 0.55, second: 5, limbR: 0.34,
    lumpy: 0.16, gather: 0.3, clumps: 34, shell: 0.66, dark: 0.36, crook: 0.006,
  },
  sizes: [
    { h: 6.2, w: 4, dbh: 0.11, clear: 1.9, cards: 330, wood: [650, 1514, 2852, 156], card: [0.7, 0.74], seeds: 2 },
    { h: 9, w: 6, dbh: 0.24, clear: 2.2, cards: 480, wood: [650, 1496, 4508, 156], seeds: 1 },
  ],
};
