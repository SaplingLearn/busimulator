// What the pieces of the street are made of. ONE table, by name: the parts (tools/streets/parts) and
// the kit only ever say 'cast_iron'. The game looks the name up here when it loads the baked file,
// so a colour changed here changes at once, without a new bake and without touching a part.
// Pure (no three.js, no DOM): the bake reads it under node.

/** Surface kinds, for the shader. A kind is its place in this list: ADD AT THE END, never reorder. */
export const STREET_KINDS = [
  'plain', 'iron', 'metal', 'paint', 'stone', 'concrete', 'brick', 'wood', 'rubber', 'glass',
  'plastic', 'soil', 'leaf', 'lid', 'tactile', 'dark',
  'weave', 'tread', 'pebble',
  'sheeting', // reflective sign sheeting: after dark it gives back a share of its own colour (src/streets.js)
  'perforated', // a square sign tube: round holes every 25 mm along its middle (uv: across from the middle, up)
];

// color  sRGB, flat (no photo, no lettering)
// kind   one of STREET_KINDS
// vary   how much one item may be lighter or darker than the next (0.05 = 5 %), so rows do not repeat
export const STREET_MATERIALS = {
  // metal
  cast_iron: { color: 0x4b4a48, kind: 'iron', vary: 0.1 },        // covers, grates, bases
  cast_iron_worn: { color: 0x6d6b68, kind: 'iron', vary: 0.08 },  // polished by feet and wheels
  cast_iron_lid: { color: 0x504f4c, kind: 'lid', vary: 0.1 },     // the top of a cover: the shader draws studs
  rust: { color: 0x7a4a30, kind: 'iron', vary: 0.12 },
  galvanised: { color: 0x9ea3a6, kind: 'metal', vary: 0.05 },
  stainless: { color: 0xbcc2c6, kind: 'metal', vary: 0.03 },
  aluminium: { color: 0xaeb3b6, kind: 'metal', vary: 0.03 },
  bronze: { color: 0x6b5638, kind: 'metal', vary: 0.05 },
  brass: { color: 0xa98a45, kind: 'metal', vary: 0.05 },
  // tops whose pattern the shader draws (until it does they are plain): diamonds on cast_iron_lid above,
  cast_iron_weave: { color: 0x56504a, kind: 'weave', vary: 0.12 },  // basket weave: covers in walks
  tread_plate: { color: 0x6d7075, kind: 'tread', vary: 0.08 },      // steel hatches and road plates
  polymer_concrete: { color: 0xa9a8a2, kind: 'pebble', vary: 0.05 }, // grey hand-hole lids
  // painted metal
  lamp_black: { color: 0x1b1e1e, kind: 'paint', vary: 0.02 },    // the lamp posts (src/citylights.js poleColor)
  black_paint: { color: 0x24272a, kind: 'paint', vary: 0.05 },
  green_paint: { color: 0x2c4a3a, kind: 'paint', vary: 0.05 },
  grey_paint: { color: 0x9ba1a6, kind: 'paint', vary: 0.05 },
  white_paint: { color: 0xe4e3dd, kind: 'paint', vary: 0.03 },
  red_paint: { color: 0xb3302a, kind: 'paint', vary: 0.04 },
  blue_paint: { color: 0x24509a, kind: 'paint', vary: 0.04 },
  hydrant_yellow: { color: 0xe2b81c, kind: 'paint', vary: 0.05 },
  hydrant_cap: { color: 0xc99a12, kind: 'paint', vary: 0.05 },
  signal_yellow: { color: 0xe0a91e, kind: 'paint', vary: 0.03 },
  signal_black: { color: 0x1b1d1f, kind: 'paint', vary: 0.03 },
  tactile_yellow: { color: 0xe3b02c, kind: 'tactile', vary: 0.06 },
  tactile_red: { color: 0x9c4433, kind: 'tactile', vary: 0.06 },
  // street lamps other than the black ones, and sign sheeting (src/street-signs.js SIGN_COLORS)
  lamp_steel: { color: 0xb9b8b6, kind: 'metal', vary: 0.04 },
  lamp_stone: { color: 0x8d8a83, kind: 'concrete', vary: 0.05 },
  sign_red: { color: 0xb3202c, kind: 'sheeting', vary: 0.03 },
  sign_white: { color: 0xefefea, kind: 'sheeting', vary: 0.02 },
  sign_black: { color: 0x1a1c1e, kind: 'sheeting', vary: 0.02 },
  sign_green: { color: 0x0e7a5c, kind: 'sheeting', vary: 0.03 },
  sign_blue: { color: 0x2a56a6, kind: 'sheeting', vary: 0.03 },
  sign_yellow: { color: 0xf0b81c, kind: 'sheeting', vary: 0.03 },
  sign_lime: { color: 0xc8e31f, kind: 'sheeting', vary: 0.03 },
  sign_tube: { color: 0xa3a8aa, kind: 'perforated', vary: 0.05 },
  sign_back: { color: 0x8f9598, kind: 'metal', vary: 0.04 },
  // stone and earth
  granite: { color: 0xbcbdbb, kind: 'stone', vary: 0.09 },
  granite_dark: { color: 0x8f918f, kind: 'stone', vary: 0.08 },
  concrete: { color: 0xc9c5bb, kind: 'concrete', vary: 0.06 },
  grout: { color: 0xa9a59b, kind: 'concrete', vary: 0.06 },
  asphalt_patch: { color: 0x7c818b, kind: 'concrete', vary: 0.08 },
  asphalt_dark: { color: 0x5f646d, kind: 'concrete', vary: 0.08 },   // a fresh collar or patch, against the model's pale road
  brick: { color: 0xa04c37, kind: 'brick', vary: 0.1 },
  soil: { color: 0x5b4a3a, kind: 'soil', vary: 0.1 },
  mulch: { color: 0x4a3b2e, kind: 'soil', vary: 0.12 },
  // the rest
  timber: { color: 0x8a6f52, kind: 'wood', vary: 0.12 },
  timber_dark: { color: 0x5d4836, kind: 'wood', vary: 0.12 },
  rubber: { color: 0x2b2b2c, kind: 'rubber', vary: 0.05 },
  glass: { color: 0x5b7078, kind: 'glass', vary: 0.02 },          // opaque: the tier has no blending
  plastic_black: { color: 0x2f3337, kind: 'plastic', vary: 0.04 },
  plastic_white: { color: 0xdedfdc, kind: 'plastic', vary: 0.03 },
  plastic_orange: { color: 0xe06a22, kind: 'plastic', vary: 0.05 },
  leaf_green: { color: 0x5d8f4e, kind: 'leaf', vary: 0.15 },
  leaf_brown: { color: 0x8d6a3c, kind: 'leaf', vary: 0.2 },
  paper: { color: 0xe6e2d6, kind: 'plain', vary: 0.05 },
  gap_dark: { color: 0x17181a, kind: 'dark', vary: 0 },           // holes, slots, the dark under a grate
};
