// Pagoda tree: rounded, fairly light, green young twigs.
export default {
  tiles: [3], card: [1.15, 1.1],
  leaf: { summer: 0x4e7038, spring: 0x9db35c, autumn: [0x9aa04a, 0xa8a550] }, winter: 0,
  bark: { hex: 0x75695b, style: 'ridged', step: 0.06 },
  form: {
    env: [[0, 0.5], [0.2, 0.86], [0.5, 1], [0.78, 0.8], [0.93, 0.48], [1, 0.12]],
    leader: 0.5, split: true, limbs: 7, angle: [62, 22], ends: [0.2, 0.94], arch: 0.5, second: 7,
    lumpy: 0.3, gather: 0.42, clumps: 26, shell: 0.5, dark: 0.55, crook: 0.03,
  },
  sizes: [
    { h: 6.2, w: 5.4, dbh: 0.12, clear: 2.2, cards: 300, card: [0.9, 0.85], seeds: 3 },
    { h: 9.4, w: 8.4, dbh: 0.24, clear: 2.6, cards: 480, seeds: 3 },
  ],
};
