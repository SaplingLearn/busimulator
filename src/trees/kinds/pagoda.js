// Pagoda tree: rounded, fairly light, green young twigs.
export default {
  tiles: [3], card: [1.15, 1.1],
  leaf: { summer: 0x5c7f43, spring: 0x9db35c, autumn: [0x9aa04a, 0xa8a550] }, winter: 0,
  flower: { season: 'summer', tile: 15, second: 0xe6e0bc, share: 0.2 }, // cream panicles over the leaves in July and August
  bark: { hex: 0x75695b, style: 'ridged', step: 0.06 },
  form: {
    env: [[0, 0.5], [0.2, 0.86], [0.5, 1], [0.78, 0.8], [0.93, 0.48], [1, 0.12]],
    colony: { wild: 0.22, light: 0.1, droop: 0.05, push: 0.35 },
    leader: 0.5, split: true, limbs: 7, angle: [62, 22], ends: [0.2, 0.94], arch: 0.5, second: 7,
    lumpy: 0.3, gather: 0.42, clumps: 26, shell: 0.5, dark: 0.55, crook: 0.03,
  },
  sizes: [
    { h: 6.2, w: 5.4, dbh: 0.12, clear: 2.2, cards: 300, wood: [350, 1178, 2816, 84], card: [0.9, 0.85], seeds: 1 },
    { h: 9.4, w: 8.4, dbh: 0.24, clear: 2.6, cards: 480, wood: [350, 1214, 4472, 84], seeds: 2 },
  ],
};
