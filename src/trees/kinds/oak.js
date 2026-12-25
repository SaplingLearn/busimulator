// Red oak and swamp white oak: broad, heavy limbs held level, coarse twigs.
//
// Every kind has these fields:
//   tiles      which sprays of src/trees/leaves.js the cards show
//   card       [across, along] metres of one spray; sizes may set their own
//   leaf       colour by season: summer, spring, autumn (several: one is drawn for each tree)
//   flower     when the kind is in flower: season, tile (leaves.js), second: colour of twigs and young leaves, or of the
//              flowers where share is given (they stand among the leaves, on that share of the sprays); hex: petals;
//              leaf: share of the sprays, scale: of their size. blossom: it sheds petals (src/drift.js)
//   winter     share of the leaves that stays on in winter, in the last autumn colour (0: bare)
//   bark       hex colour, style (smooth, ridged, plates, flaky, banded), step: metres between ridges
//   form       colony: grown by space colonization (src/trees/colony.js), with these changes: step, kill, reach, air (how
//              many points draw), stiff, light, droop, push, wild, start (how much of a limb is the kind's own rule), pipe;
//              without it (conifers, pines, shrubs) limbs and side branches are set out by rule
//              env: outline, [height in the crown 0..1, half width 0..1]; leader: the trunk goes on to this
//              share of the height; split: the trunk ends in several equal limbs; limbs: how many;
//              angle: [lowest, highest limb] degrees from upright where it leaves the trunk; ends: where in
//              the crown its tip is; arch: how far it keeps its first direction; second: side branches per
//              limb; droop; lumpy, gather, clumps, shell: how foliage clumps; layers, hang, tilt, wild: how
//              sprays lie; dark: how dark the inside is; skirt: under 1 the crown hangs below the first limb
//   sizes      grown forms: h height, w crown width, dbh trunk width at 1.37 m, clear: first limb (metres),
//              cards, wood: [limbs, + branches, + twigs, limbs from afar] triangles it may cost, seeds: how many different trees; form: changes for this size; stakes
export default {
  tiles: [4], card: [1.15, 1.2],
  leaf: { summer: 0x587842, spring: 0x8fa35a, autumn: [0x8b4a2e, 0xa98452, 0x94562f] }, winter: 0,
  bark: { hex: 0x5f5a52, style: 'ridged', step: 0.055 },
  form: {
    env: [[0, 0.55], [0.18, 0.92], [0.42, 1], [0.7, 0.82], [0.9, 0.48], [1, 0.12]],
    colony: { stiff: 0.45, wild: 0.34, light: 0.08, droop: 0.05 },
    leader: 0.72, limbs: 9, angle: [82, 32], ends: [0.12, 0.92], arch: 0.45, second: 7, droop: 0.02,
    lumpy: 0.3, gather: 0.5, clumps: 24, shell: 0.6, dark: 0.42, crook: 0.02,
  },
  sizes: [
    { h: 6.2, w: 4.6, dbh: 0.1, clear: 2.1, cards: 330, wood: [450, 1386, 3108, 108], card: [0.8, 0.85], seeds: 1 },
    { h: 12, w: 10, dbh: 0.38, clear: 2.8, cards: 620, wood: [490, 1336, 5650, 108], seeds: 2 },
    { h: 18, w: 14.5, dbh: 0.75, clear: 3.6, cards: 760, wood: [540, 1386, 7020, 108], card: [1.5, 1.55], seeds: 1 },
  ],
};
