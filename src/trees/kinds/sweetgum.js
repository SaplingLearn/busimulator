// Sweetgum: a tall cone, dense, one straight trunk, star leaves.
export default {
  tiles: [6], card: [1.05, 1.05],
  leaf: { summer: 0x55793c, spring: 0xa0b55c, autumn: [0x7a2f3a, 0xb2402c, 0xd08a34, 0x8f3a34] }, winter: 0,
  bark: { hex: 0x756b5f, style: 'ridged', step: 0.045 },
  form: {
    env: [[0, 0.6], [0.14, 0.95], [0.32, 1], [0.6, 0.78], [0.84, 0.44], [1, 0.06]],
    colony: { light: 0.1, droop: 0.06, push: 0.4, stiff: 0.75 },
    leader: 0.96, limbs: 18, last: 0.94, angle: [74, 34], ends: [0.08, 0.97], arch: 0.45, second: 5, limbR: 0.24, skirt: 0.85,
    lumpy: 0.24, gather: 0.42, clumps: 30, shell: 0.6, dark: 0.42, crook: 0.005, warm: 0.2,
  },
  sizes: [
    { h: 6, w: 3.4, dbh: 0.09, clear: 2, cards: 270, wood: [650, 1442, 2546, 156], card: [0.72, 0.72], seeds: 1, limbs: 0.7 },
    { h: 13.7, w: 8.3, dbh: 0.4, clear: 2.9, cards: 600, wood: [900, 1962, 6036, 216], card: [1.15, 1.15], seeds: 2 },
    { h: 18, w: 10.5, dbh: 0.55, clear: 3.4, cards: 760, wood: [900, 2016, 7500, 216], card: [1.35, 1.35], seeds: 1 },
  ],
};
