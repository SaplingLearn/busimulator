// The many-stemmed shrubs under the reservation's trees (planting.md 1.5: a dense line, dark red-brown in
// November; kind NOT RESOLVED).
export default {
  tiles: [2], card: [0.5, 0.52],
  leaf: { summer: 0x557840, spring: 0x93a95a, autumn: [0x7a3a30, 0x8a4a30] }, winter: 0,
  bark: { hex: 0x6a5048, style: 'plain', step: 0.05 },
  form: {
    env: [[0, 0.55], [0.3, 0.9], [0.6, 1], [0.85, 0.75], [1, 0.3]],
    leader: 0.25, split: true, limbs: 7, spread: 0.2, angle: [48, 8], ends: [0.4, 0.95], arch: 0.55, second: 4, limbR: 0.7,
    lumpy: 0.3, gather: 0.35, clumps: 14, shell: 0.55, dark: 0.5, flare: 0.1, skirt: 1,
  },
  sizes: [
    { h: 1.35, w: 1.6, dbh: 0.03, clear: 0.12, cards: 90, seeds: 2 },
  ],
};
