// Ginkgo: narrow, sparse, a few stiff limbs clothed close to the wood.
export default {
  tiles: [10], card: [0.85, 1],
  leaf: { summer: 0x7c9a48, spring: 0xa9be60, autumn: [0xe6c02f, 0xe9c93f] }, winter: 0,
  bark: { hex: 0x80776b, style: 'ridged', step: 0.06 },
  form: {
    env: [[0, 0.6], [0.2, 0.95], [0.4, 1], [0.7, 0.72], [0.9, 0.38], [1, 0.06]],
    leader: 0.97, limbs: 13, last: 0.92, angle: [56, 34], ends: [0.14, 0.95], arch: 0.4, second: 3, secondL: 0.3, limbR: 0.26,
    lumpy: 0.4, gather: 0.3, clumps: 24, shell: 0.3, dark: 0.62, crook: 0.008,
  },
  sizes: [
    { h: 5.6, w: 2.8, dbh: 0.075, clear: 2, cards: 200, card: [0.6, 0.7], seeds: 3, limbs: 0.7, stakes: true },
    { h: 15, w: 8.3, dbh: 0.43, clear: 3, cards: 540, card: [1.05, 1.2], seeds: 3 },
  ],
};
