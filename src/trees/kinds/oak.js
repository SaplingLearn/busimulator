// Red oak and swamp white oak: broad, heavy limbs held level, coarse twigs.
//
// Every kind has these fields:
//   tiles      which sprays of src/trees/leaves.js the cards show
//   card       [across, along] metres of one spray; sizes may set their own
//   leaf       colour by season: summer, spring, autumn (several: one is drawn for each tree)
//   winter     share of the leaves that stays on in winter, in the last autumn colour (0: bare)
//   bark       hex colour, style (smooth, ridged, plates, flaky, banded), step: metres between ridges
//   form       env: outline, [height in the crown 0..1, half width 0..1]; leader: the trunk goes on to this
//              share of the height; split: the trunk ends in several equal limbs; limbs: how many;
//              angle: [lowest, highest limb] degrees from upright where it leaves the trunk; ends: where in
//              the crown its tip is; arch: how far it keeps its first direction; second: side branches per
//              limb; droop; lumpy, gather, clumps, shell: how foliage clumps; layers, hang, tilt, wild: how
//              sprays lie; dark: how dark the inside is; skirt: under 1 the crown hangs below the first limb
//   sizes      grown forms: h height, w crown width, dbh trunk width at 1.37 m, clear: first limb (metres),
//              cards, seeds: how many different trees; form: changes for this size; stakes
export default {
  tiles: [4], card: [1.15, 1.2],
  leaf: { summer: 0x587842, spring: 0x8fa35a, autumn: [0x8b4a2e, 0xa98452, 0x94562f] }, winter: 0,
  bark: { hex: 0x5f5a52, style: 'ridged', step: 0.055 },
  form: {
    env: [[0, 0.55], [0.18, 0.92], [0.42, 1], [0.7, 0.82], [0.9, 0.48], [1, 0.12]],
    leader: 0.72, limbs: 9, angle: [82, 32], ends: [0.12, 0.92], arch: 0.45, second: 7, droop: 0.02,
    lumpy: 0.3, gather: 0.5, clumps: 24, shell: 0.6, dark: 0.42, crook: 0.02,
  },
  sizes: [
    { h: 6.2, w: 4.6, dbh: 0.1, clear: 2.1, cards: 330, card: [0.8, 0.85], seeds: 1 },
    { h: 12, w: 10, dbh: 0.38, clear: 2.8, cards: 620, seeds: 2 },
    { h: 18, w: 14.5, dbh: 0.75, clear: 3.6, cards: 760, card: [1.5, 1.55], seeds: 1 },
  ],
};
