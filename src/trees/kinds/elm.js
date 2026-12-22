// American, Accolade and Princeton elm: a vase. Limbs part low at a narrow angle, arch out high up,
// and the twigs hang from the rim.
export default {
  tiles: [1], card: [1.1, 1.25],
  leaf: { summer: 0x56763e, spring: 0x9fb35f, autumn: [0xc9a53a, 0xb99a3e] }, winter: 0,
  bark: { hex: 0x6b6156, style: 'ridged', step: 0.075 },
  form: {
    env: [[0, 0.16], [0.15, 0.34], [0.4, 0.72], [0.65, 1], [0.84, 0.9], [0.95, 0.6], [1, 0.25]],
    leader: 0.36, split: true, limbs: 7, spread: 0.35, angle: [30, 10], ends: [0.5, 0.95], arch: 0.6, second: 8, secondL: 0.36, droop: -0.12, limbR: 0.5,
    lumpy: 0.26, gather: 0.42, clumps: 30, shell: 0.6, dark: 0.45, wild: 0.35, flare: 0.8,
  },
  sizes: [
    { h: 5.8, w: 3.7, dbh: 0.075, clear: 2, cards: 260, card: [0.72, 0.82], seeds: 3, stakes: true, form: { leader: 0.5, limbs: 6 } },
    { h: 8.8, w: 7, dbh: 0.22, clear: 2.6, cards: 440, card: [0.95, 1.05], seeds: 2 },
    { h: 14.5, w: 11, dbh: 0.5, clear: 3.6, cards: 640, card: [1.35, 1.5], seeds: 2 },
    { h: 23.4, w: 15, dbh: 0.95, clear: 5.4, cards: 900, card: [1.75, 1.95], seeds: 3, form: { limbs: 6 } },
  ],
};
