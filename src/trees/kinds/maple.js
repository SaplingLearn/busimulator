// Red maple and Norway maple: upright oval, dense, smooth grey bark while young.
export default {
  tiles: [7], card: [1.05, 1.05],
  leaf: { summer: 0x5e8045, spring: 0x9a4a3e, autumn: [0xc2481f, 0xd8742a, 0xb03a22] }, winter: 0,
  flower: { season: 'spring', tile: 13, hex: 0x9e5148, second: 0x7d7268, leaf: 0.6, scale: 0.95 }, // red tassels before the leaves
  bark: { hex: 0x8c8780, style: 'smooth', step: 0.06 },
  form: {
    env: [[0, 0.5], [0.15, 0.85], [0.4, 1], [0.66, 0.88], [0.86, 0.56], [1, 0.12]],
    colony: { light: 0.18, droop: 0.12, push: 0.35 },
    leader: 0.7, limbs: 11, angle: [56, 18], ends: [0.14, 0.95], arch: 0.55, second: 6,
    lumpy: 0.24, gather: 0.4, clumps: 30, shell: 0.62, dark: 0.42, crook: 0.012,
  },
  sizes: [
    { h: 5.6, w: 3.7, dbh: 0.075, clear: 1.9, cards: 290, wood: [530, 1502, 2602, 132], card: [0.7, 0.7], seeds: 2, stakes: true },
    { h: 8.8, w: 6.8, dbh: 0.22, clear: 2.5, cards: 470, wood: [550, 1504, 4450, 132], card: [0.95, 0.95], seeds: 2 },
    { h: 13.6, w: 10, dbh: 0.42, clear: 3, cards: 680, wood: [620, 1556, 6398, 132], card: [1.3, 1.3], seeds: 1 },
  ],
};
