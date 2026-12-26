// Weeping willow at the river: a broad dome, curtains of long leaves hang almost to the grass.
export default {
  tiles: [9], card: [0.8, 2.2],
  leaf: { summer: 0x7d9850, spring: 0xb9c765, autumn: [0xc9b84a, 0xbdb050] }, winter: 0,
  bark: { hex: 0x665c4e, style: 'ridged', step: 0.08 },
  form: {
    env: [[0, 0.98], [0.3, 1], [0.6, 0.94], [0.82, 0.7], [0.95, 0.4], [1, 0.15]],
    colony: { light: 0.18, droop: -0.06, push: 0.3 },
    leader: 0.45, split: true, limbs: 7, spread: 0.6, angle: [50, 18], ends: [0.55, 0.94], arch: 0.7, second: 9, secondL: 0.42, droop: -0.5, skirt: 1.5,
    lumpy: 0.24, gather: 0.5, clumps: 26, shell: 0.72, hang: 1, dark: 0.5, crook: 0.04, flare: 0.8,
  },
  sizes: [
    { h: 11, w: 11.5, dbh: 0.6, clear: 2.6, cards: 760, wood: [420, 1680, 7344, 84], seeds: 2 },
  ],
};
