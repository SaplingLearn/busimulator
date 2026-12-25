// London plane: tall, wide, big leaves in open masses, cream and olive patches on the trunk.
export default {
  tiles: [8], card: [1.45, 1.45],
  leaf: { summer: 0x64803f, spring: 0xa6b765, autumn: [0xa9853f, 0x9a7a3e] }, winter: 0,
  bark: { hex: 0xa39c84, style: 'patchy', step: 0.12 },
  form: {
    env: [[0, 0.48], [0.18, 0.84], [0.45, 1], [0.72, 0.86], [0.9, 0.52], [1, 0.14]],
    colony: { wild: 0.26, light: 0.12, droop: 0.02, stiff: 0.5 },
    leader: 0.76, limbs: 10, angle: [64, 24], ends: [0.14, 0.94], arch: 0.5, second: 6, droop: -0.04,
    lumpy: 0.34, gather: 0.52, clumps: 22, shell: 0.55, dark: 0.46, crook: 0.02,
  },
  sizes: [
    { h: 7, w: 5, dbh: 0.12, clear: 2.3, cards: 280, wood: [500, 1382, 2840, 120], card: [0.95, 0.95], seeds: 1 },
    { h: 17, w: 13.5, dbh: 0.6, clear: 4.2, cards: 680, wood: [590, 1418, 6380, 120], card: [1.6, 1.6], seeds: 2 },
  ],
};
