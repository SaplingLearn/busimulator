// Thornless honeylocust: open, flat layers of fine leaf, the sky shows through.
export default {
  tiles: [0], card: [1.35, 1.2],
  leaf: { summer: 0x7f9d4c, spring: 0xb5c765, autumn: [0xddb532, 0xe3c04a] }, winter: 0,
  bark: { hex: 0x5a5148, style: 'plates', step: 0.09 },
  form: {
    env: [[0, 0.35], [0.2, 0.8], [0.5, 1], [0.75, 0.88], [0.92, 0.55], [1, 0.2]],
    colony: { wild: 0.24, light: 0.1, droop: 0.02, push: 0.35 },
    leader: 0.5, split: true, limbs: 6, angle: [58, 24], ends: [0.32, 0.95], arch: 0.55, second: 7, secondL: 0.5, flat: true,
    lumpy: 0.34, gather: 0.42, clumps: 20, shell: 0.4, layers: 5, dark: 0.72, crook: 0.03, wild: 0.3,
  },
  sizes: [
    { h: 6.3, w: 5, dbh: 0.1, clear: 2.3, cards: 230, wood: [300, 1092, 2454, 72], card: [1.05, 0.95], seeds: 2 },
    { h: 9, w: 8.2, dbh: 0.2, clear: 2.7, cards: 380, wood: [300, 1092, 3774, 72], seeds: 2 },
    { h: 14, w: 12, dbh: 0.42, clear: 3.6, cards: 520, wood: [360, 1188, 4962, 72], card: [1.7, 1.5], seeds: 1 },
  ],
};
