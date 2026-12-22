// Red and white pine: a bare lower trunk, needles in level tufts at the ends of the limbs.
export default {
  tiles: [11], card: [1.15, 1.15],
  leaf: { summer: 0x47623f, spring: 0x4d6a42, autumn: [0x47623f] }, winter: 1,
  bark: { hex: 0x7a5c4a, style: 'plates', step: 0.08 },
  form: {
    env: [[0, 0.55], [0.2, 0.95], [0.4, 1], [0.7, 0.7], [0.9, 0.36], [1, 0.08]],
    leader: 0.97, limbs: 18, last: 0.95, angle: [92, 52], ends: [0.06, 0.96], arch: 0.4, second: 4, droop: 0.06, limbR: 0.22, skirt: 1,
    lumpy: 0.34, gather: 0.72, clumps: 34, shell: 0.7, layers: 9, dark: 0.5, crook: 0.006,
  },
  sizes: [
    { h: 13, w: 8, dbh: 0.36, clear: 4, cards: 480, seeds: 1 },
  ],
};
