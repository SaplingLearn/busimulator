// Pin oak: a cone with a straight trunk, the middle limbs level, the lowest hanging.
export default {
  tiles: [5], card: [1.05, 1.1],
  leaf: { summer: 0x4f7238, spring: 0x9aa85c, autumn: [0x8a4b2c, 0x9a4a28] }, winter: 0.45,
  bark: { hex: 0x6a645b, style: 'ridged', step: 0.05 },
  form: {
    env: [[0, 0.72], [0.12, 0.98], [0.3, 1], [0.55, 0.74], [0.8, 0.4], [1, 0.05]],
    colony: { stiff: 0.8, light: 0.02, droop: -0.12, push: 0.4 },
    leader: 0.97, limbs: 20, last: 0.95, angle: [98, 42], ends: [0.02, 0.97], arch: 0.4, second: 5, droop: -0.06, skirt: 0.72, limbR: 0.22,
    lumpy: 0.2, gather: 0.36, clumps: 34, shell: 0.55, dark: 0.45, crook: 0.004, flat: true, tilt: 1,
  },
  sizes: [
    { h: 5.4, w: 3.2, dbh: 0.075, clear: 1.9, cards: 260, wood: [680, 1526, 2380, 168], card: [0.7, 0.75], seeds: 2, limbs: 0.7, stakes: true },
    { h: 9, w: 6, dbh: 0.2, clear: 2.4, cards: 430, wood: [1000, 2152, 4756, 240], card: [0.95, 1], seeds: 1 },
    { h: 17, w: 10.5, dbh: 0.55, clear: 3.2, cards: 720, wood: [1200, 2586, 7734, 288], card: [1.4, 1.45], seeds: 1, limbs: 1.2 },
  ],
};
