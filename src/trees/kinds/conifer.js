// Spruce and the like (the few mapped evergreens): a dark cone down to the ground.
export default {
  tiles: [11], card: [1.1, 1.3],
  leaf: { summer: 0x3f5a3a, spring: 0x4a6640, autumn: [0x3f5a3a] }, winter: 1,
  bark: { hex: 0x5e5348, style: 'plates', step: 0.05 },
  form: {
    env: [[0, 0.95], [0.08, 1], [0.35, 0.72], [0.7, 0.34], [1, 0.02]],
    leader: 0.99, limbs: 26, last: 0.96, angle: [96, 62], ends: [0.02, 0.96], arch: 0.4, second: 4, droop: -0.1, limbR: 0.2, skirt: 1,
    lumpy: 0.2, gather: 0.3, clumps: 40, shell: 0.5, layers: 11, dark: 0.45, crook: 0.002,
  },
  sizes: [ // skirt: m from the trunk where the lowest boughs stop the player
    { h: 11, w: 5.6, dbh: 0.3, clear: 0.7, cards: 520, seeds: 1, skirt: 2.3 },
  ],
};
