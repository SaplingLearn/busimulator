// Cherries, crabapples, serviceberry, dogwood: small ornamental trees, low forked, wide for their height.
export default {
  tiles: [2], card: [0.8, 0.82],
  leaf: { summer: 0x5a7a40, spring: 0xa8b062, autumn: [0xb5582e, 0xa8432f, 0xc08a3a] }, winter: 0, blossom: true,
  flower: { season: 'spring', tile: 12, hex: 0xf0c4cc, second: 0x7a5a48, leaf: 0.45, scale: 1.15 },
  bark: { hex: 0x5a4640, style: 'banded', step: 0.05 },
  form: {
    env: [[0, 0.42], [0.2, 0.8], [0.45, 1], [0.7, 0.9], [0.9, 0.56], [1, 0.15]],
    colony: { light: 0.06, droop: 0.1, push: 0.4, wild: 0.18 },
    leader: 0.36, split: true, limbs: 6, angle: [62, 20], ends: [0.2, 0.92], arch: 0.5, second: 7, droop: -0.05,
    lumpy: 0.3, gather: 0.45, clumps: 24, shell: 0.5, dark: 0.55, crook: 0.03,
  },
  sizes: [
    { h: 5.4, w: 5.4, dbh: 0.13, clear: 1.7, cards: 320, wood: [300, 1002, 2748, 72], seeds: 2 },
    // on the street: grafted high, people pass under it
    { h: 6.2, w: 5.2, dbh: 0.13, clear: 2.6, cards: 320, wood: [300, 1002, 2814, 72], seeds: 2, street: true, form: { leader: 0.47 } },
  ],
};
