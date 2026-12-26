// Chinese (lacebark) elm: rounded, fine leaf, and the bark that flakes in grey, green and orange.
export default {
  tiles: [1], card: [1, 1],
  leaf: { summer: 0x4f7040, spring: 0x93ab58, autumn: [0xa89a48, 0x8a5a50] }, winter: 0,
  bark: { hex: 0x8d877b, style: 'flaky', step: 0.07 },
  form: {
    env: [[0, 0.45], [0.2, 0.84], [0.5, 1], [0.76, 0.84], [0.92, 0.5], [1, 0.12]],
    colony: { wild: 0.22, light: 0.08, droop: -0.05, push: 0.35 },
    leader: 0.46, split: true, limbs: 7, angle: [55, 18], ends: [0.25, 0.94], arch: 0.55, second: 8, droop: -0.1,
    lumpy: 0.26, gather: 0.42, clumps: 28, shell: 0.5, dark: 0.5, crook: 0.03,
  },
  sizes: [
    { h: 6.9, w: 5.8, dbh: 0.15, clear: 2.3, cards: 360, wood: [350, 1376, 3410, 84], card: [0.8, 0.82], seeds: 2 },
    { h: 9, w: 8, dbh: 0.24, clear: 2.6, cards: 480, wood: [350, 1430, 4640, 84], seeds: 1 },
  ],
};
