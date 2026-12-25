// Zelkova: a vase of many upright limbs from one point, smooth grey bark.
export default {
  tiles: [1], card: [1, 1.1],
  leaf: { summer: 0x5c7c44, spring: 0xa0b45e, autumn: [0xa85f32, 0xb5723a] }, winter: 0,
  bark: { hex: 0x85807a, style: 'banded', step: 0.05 },
  form: {
    env: [[0, 0.2], [0.2, 0.52], [0.48, 0.88], [0.7, 1], [0.86, 0.84], [0.96, 0.5], [1, 0.2]],
    colony: { light: 0.2, droop: 0.12, push: 0.4, stiff: 0.75 },
    leader: 0.38, split: true, limbs: 10, spread: 0.3, angle: [36, 8], ends: [0.36, 0.95], arch: 0.5, second: 6, secondL: 0.34, limbR: 0.42,
    lumpy: 0.22, gather: 0.4, clumps: 30, shell: 0.6, dark: 0.45,
  },
  sizes: [
    { h: 6.7, w: 5.2, dbh: 0.12, clear: 2.1, cards: 340, wood: [500, 1832, 3230, 120], card: [0.78, 0.86], seeds: 2 },
    { h: 11.5, w: 9.2, dbh: 0.34, clear: 2.7, cards: 560, wood: [530, 1916, 5486, 120], card: [1.15, 1.25], seeds: 1 },
  ],
};
