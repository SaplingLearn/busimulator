// Wall surfaces of the buildings: real-size brick, stone, concrete, metal and slate drawn in the
// fragment shader, weathering, and the shade a wall gets at its foot and under its ledges. No
// photographs and no pattern textures: a course of brick is arithmetic on the wall's own metres.
//
// How it fits together
// - tools/make_building_models.py paints the facade atlas with each wall area as ONE flat colour,
//   the average of its masonry, and writes public/models/facade-surface.bin beside it: which class
//   every texel is (wall, glass, frame, trim), what each band's wall is made of, and the rectangles
//   of its windows. Format: write_surface_bin there. loadSurface() reads it.
// - Every pattern below multiplies the painted colour by something whose average is 1, box-filtered
//   over the pixel, and fades to exactly 1 before it goes sub-pixel. So nothing shimmers, and a
//   distant building has the colour it always had.
// - addSurfaceAttributes() gives each vertex what the shader can't know: the class of a plain
//   material (by its name, surfaceClass()), a number per building, the direction of the wall.
// - patchSurfaceMaterial() puts it into a MeshLambertMaterial. It only changes the diffuse colour,
//   the normal and two occlusion factors, so lights, shadows, fog and night stay three.js's own.
//
// ?surface=0 turns it off (flat painted walls), 1 is the cheap path the low preset uses (no grain,
// no relief), 2 the medium one (grain, relief worked out from the pattern itself), 3 the full one: the
// grain has a relief of its own near by, water has left its marks on roofs, bricks stand upright over
// openings. 2 reads no texture more than the grain; 3 one more on roofs, and one on brick close by.
//
// For the glass shader (src/building-glass.js): see surfaceHooks and SURFACE GLSL below.

import * as THREE from 'three';
import { shaderLevel } from './shader-level.js';
import { WALL_LIGHT_GLSL, wallLightUniforms } from './wall-lights.js';
import { LEDGE_ROWS, NOISE_SIZE, maskLevels, noisePixels, readSurface } from './images.js';
import { ANISOTROPY, ATLAS_BANDS, atlasLookupGlsl, halve, maxTextureSize, patchAtlasMaterial } from './atlas.js';
import { toWorld } from './frame.js';
import { LAND_BOX, landY } from './land.js';
import { frontUse, hallFinder, packSheets } from './glass-sheets.js';
import { LEAVES_GLSL } from './foliage.js';

export const TABLES_URL = '/models/facade-surface.bin';
const FOOTPRINTS_URL = '/data/building-footprints.json';

// ---- kinds of surface ------------------------------------------------------------------------
// Metres. h, l: course height and unit length between joint centres (0: no such joint); jh, jl:
// joint widths; off: how far alternate courses are shifted (in units; -1: at random, as ashlar);
// tone: spread of the units' brightness; relief: how deep the joints are cut (negative: a raised
// seam); joint: colour of the joints over the wall's average, where the atlas doesn't say; tile:
// size of the grain's repeat; grain: strength of [fine grain, mottling, tooling along the course,
// pits and stones]; dirt: how much weathering it takes; tint: how much of the per-building tint.
// lap: every course hangs over the one below, its lower edge this thick (slates, shingles, clapboards);
// relief then says how unevenly those edges hang. Below 0: no lap, but faces that swell toward their
// middle by so much, as split stone does.
// `glass` and `none` are left alone. The numbers are the shader's ids; add new kinds at the end.
const kind = (k) => ({ h: 0, l: 0, jh: 0, jl: 0, off: 0, tone: 0, relief: 0, joint: 0.7, tile: 1, grain: [0, 0, 0, 0], dirt: 1, tint: 1, lap: 0, ...k });
const BRICK = { h: 0.0677, l: 0.213, jh: 0.0105, jl: 0.01, off: 0.5, tone: 0.15, relief: 0.0045, tile: 0.8, grain: [0.07, 0.06, 0, 0.05] };
const KINDS = {
  none: kind({ dirt: 0, tint: 0 }),
  glass: kind({ dirt: 0, tint: 0 }),            // windows: a room behind
  glass_sheet: kind({ dirt: 0, tint: 0 }),      // railings and canopies: nothing behind
  // masonry
  brick: kind(BRICK),                           // running bond
  brick_old: kind(BRICK),                       // running, Flemish or common bond, by building
  ashlar: kind({ h: 0.406, l: 0.84, jh: 0.005, jl: 0.005, off: -1, tone: 0.035, relief: 0.002, joint: 0.72, grain: [0.055, 0.045, 0.01, 0.03] }),
  ashlar_large: kind({ h: 0.61, l: 1.42, jh: 0.006, jl: 0.006, off: -1, tone: 0.028, relief: 0.002, joint: 0.74, grain: [0.055, 0.045, 0.006, 0.03] }),
  block: kind({ h: 0.38, l: 0.56, jh: 0.005, jl: 0.005, off: 0.5, tone: 0.035, relief: 0.002, joint: 0.72, grain: [0.035, 0.05, 0, 0.02] }),
  sandstone: kind({ h: 0.3, l: 0.62, jh: 0.007, jl: 0.007, off: -1, tone: 0.08, relief: 0.003, joint: 0.72, grain: [0.06, 0.06, 0.018, 0.02] }),
  rustic: kind({ h: 0.45, l: 1.05, jh: 0.024, jl: 0.02, off: 0.5, tone: 0.03, relief: 0.014, joint: 0.55, grain: [0.045, 0.045, 0.01, 0.02] }),
  granite: kind({ h: 0.46, l: 1.1, jh: 0.007, jl: 0.007, off: -1, tone: 0.05, relief: 0.003, joint: 0.66, tile: 0.7, grain: [0.13, 0.04, 0, 0.16] }),
  brownstone: kind({ h: 0.4, l: 0.8, jh: 0.004, jl: 0.004, off: -1, tone: 0.05, relief: 0.0018, joint: 0.7, grain: [0.05, 0.07, 0.025, 0.03] }),
  rockface: kind({ h: 0.28, l: 0.52, jh: 0.014, jl: 0.013, off: -1, tone: 0.08, relief: 0.014, lap: -0.022, joint: 0.58, tile: 0.9, grain: [0.09, 0.2, 0, 0.08] }),
  // concrete
  boards: kind({ h: 0.145, l: 2.4, jh: 0.0045, jl: 0.004, off: -1, tone: 0.045, relief: 0.0016, joint: 0.74, tile: 1.3, grain: [0.035, 0.05, 0.09, 0.03] }),
  precast: kind({ h: 1.65, l: 2.9, jh: 0.014, jl: 0.014, off: 0, tone: 0.025, relief: 0.006, joint: 0.5, tile: 1.3, grain: [0.05, 0.06, 0, 0.05] }),
  aggregate: kind({ tile: 0.8, joint: 0.7, grain: [0.09, 0.05, 0, 0.2] }),
  stucco: kind({ tile: 0.9, grain: [0.05, 0.05, 0, 0.02] }),
  // cladding
  terracotta: kind({ h: 0.3, l: 1.2, jh: 0.01, jl: 0.01, off: 0, tone: 0.06, relief: 0.006, joint: 0.45, grain: [0.03, 0.04, 0.04, 0], dirt: 0.6 }),
  clapboard: kind({ h: 0.115, l: 3.6, jh: 0.006, jl: 0.003, off: -1, tone: 0.025, relief: 0.001, lap: 0.013, joint: 0.42, grain: [0.01, 0.02, 0.05, 0], dirt: 0.7 }),
  ribbed: kind({ l: 0.24, jl: 0.05, relief: 0.012, joint: 0.8, grain: [0.01, 0.03, 0, 0], dirt: 0.5 }),
  seam: kind({ l: 0.42, jl: 0.022, relief: -0.012, joint: 1.12, tile: 1.6, grain: [0.02, 0.05, 0, 0], dirt: 0.4 }),
  copper: kind({ l: 0.42, jl: 0.022, relief: -0.012, joint: 1.1, tile: 1.6, grain: [0.05, 0.14, 0, 0.04], dirt: 0.3 }),
  panel: kind({ h: 1.2, l: 1.5, jh: 0.008, jl: 0.008, off: 0, tone: 0.02, relief: 0.004, joint: 0.5, tile: 2, grain: [0.012, 0.03, 0, 0], dirt: 0.5 }),
  // roofs
  slate: kind({ h: 0.19, l: 0.25, jh: 0.006, jl: 0.004, off: 0.5, tone: 0.17, relief: 0.008, lap: 0.009, joint: 0.5, tile: 0.8, grain: [0.06, 0.08, 0.05, 0], dirt: 0.2 }),
  gravel: kind({ tile: 1.1, grain: [0.22, 0.1, 0, 0.3], dirt: 0 }),
  membrane: kind({ h: 2.1, l: 11, jh: 0.03, jl: 0.03, off: -1, tone: 0.04, relief: 0.002, joint: 0.82, tile: 2.3, grain: [0.03, 0.09, 0, 0.03], dirt: 0 }),
  // pieces: no joints, so a sill or a cornice doesn't get cut at random
  trim_stone: kind({ joint: 0.8, grain: [0.05, 0.05, 0.008, 0.02] }),
  trim_brown: kind({ joint: 0.8, grain: [0.05, 0.07, 0.025, 0.03] }),
  trim_concrete: kind({ joint: 0.8, tile: 1.3, grain: [0.05, 0.06, 0, 0.06] }),
  trim_granite: kind({ tile: 0.7, grain: [0.13, 0.04, 0, 0.16] }),
  painted: kind({ tile: 1.6, grain: [0.012, 0.03, 0, 0], dirt: 0.35, tint: 0.3 }),
  metal: kind({ tile: 1.6, grain: [0.015, 0.035, 0, 0], dirt: 0.4, tint: 0 }),
  wood: kind({ l: 0.14, jl: 0.005, relief: 0.003, joint: 0.55, tone: 0.06, tile: 1.3, grain: [0.03, 0.05, 0.05, 0], dirt: 0.4, tint: 0 }),
  paving: kind({ tile: 0.9, grain: [0.07, 0.07, 0, 0.08], dirt: 0, tint: 0 }),
  trim_brick: kind({ tile: BRICK.tile, grain: BRICK.grain }), // bricks modelled one by one
  mirror: kind({ dirt: 0, tint: 0 }),           // polished metal panels: drawn as glass that hardly lets anything through
  // coverings the generator may ask for as <kind>_<colour>; no building of its has them yet
  shingle: kind({ h: 0.143, l: 0.305, jh: 0.004, jl: 0.007, off: 0.5, tone: 0.2, relief: 0.001, lap: 0.006, joint: 0.55, tile: 0.7, grain: [0.16, 0.08, 0, 0.12], dirt: 0.2 }), // asphalt, three tabs a strip
  claytile: kind({ h: 0.36, l: 0.24, jh: 0.008, jl: 0, off: 0, tone: 0.2, relief: 0.006, lap: 0.02, joint: 0.45, tile: 0.9, grain: [0.06, 0.1, 0, 0.05], dirt: 0.2 }),          // barrel tiles, up and down
  shake: kind({ h: 0.17, l: 0.15, jh: 0.006, jl: 0.005, off: -1, tone: 0.17, relief: 0.012, lap: 0.012, joint: 0.45, tile: 1.1, grain: [0.05, 0.08, 0.1, 0.02], dirt: 0.6 }),  // wood shingles, no two as wide
  // light through and in things (src/building-glass.js): awnings, sign boards, coloured tubes, lamp glass
  cloth: kind({ dirt: 0.3, tint: 0 }),
  sign: kind({ dirt: 0.2, tint: 0 }),
  neon: kind({ dirt: 0, tint: 0 }),
  lampglass: kind({ dirt: 0, tint: 0 }),
  signlit: kind({ dirt: 0.2, tint: 0 }), // words and faces of the shop signs that are lit after dark (tools/closeup/signs.py)
  // large bare sheets (tools/closeup/bare_walls.py)
  render: kind({ h: 3.3, l: 4.9, jh: 0.016, jl: 0.016, off: 0, tone: 0.015, relief: 0.005, joint: 0.55, tile: 0.9, grain: [0.05, 0.05, 0, 0.02] }), // stucco or paint, with the joints that keep it from cracking
  indoor: kind({ tile: 1.1, grain: [0.045, 0.05, 0, 0.05], dirt: 0, tint: 0 }), // open parking levels: under lamps that burn day and night
  indoorlamp: kind({ dirt: 0, tint: 0 }),       // those lamps
  greens: kind({ dirt: 0, tint: 0 }),           // clipped hedges and shrubs, modelled as plain bodies: leaves (src/foliage.js)
  shade: kind({ dirt: 0, tint: 0 }),            // the sheets that shade the ground inside the houses (tools/closeup/seams.py): in the shadow map only
};
const KIND_NAMES = Object.keys(KINDS);
/** id of every kind of surface, as in the vertex attribute and the shader */
export const SURFACE_KIND = Object.freeze(Object.fromEntries(KIND_NAMES.map((n, i) => [n, i])));

// ---- which kind a plain material is --------------------------------------------------------------
// By material name: the names below first, then the first rule that matches. A name nobody listed
// comes out as `painted`, which hardly shows, so new materials are safe; end a name in one of the
// rules' words (.._brick, .._stone, .._granite, .._frame, .._steel, .._roof) to get its surface.
const BY_NAME = {
  wall_brick: 'brick_old', wall_buff: 'brick', wall_brownstone: 'brownstone', wall_limestone: 'ashlar',
  wall_concrete: 'boards', wall_modern: 'precast', wall_metal: 'ribbed', wall_wood: 'clapboard', wall_glass: 'glass',
  warren_pier: 'brick', chimney: 'brick', warren_rib_pale: 'precast', warren_terra: 'terracotta', warren_terra_cap: 'painted',
  cas_lime: 'ashlar_large', chapel_stone: 'ashlar', stone: 'ashlar', sandstone: 'sandstone', east_sandstone: 'sandstone',
  east_lime_468: 'ashlar', east_lime_475: 'ashlar', morse_marble: 'ashlar', morse_cfa_buff: 'block', kenmore_lime: 'trim_stone',
  gsu_concrete: 'aggregate', gsu_reveal: 'aggregate', concrete_fin: 'trim_concrete', photonics_spandrel: 'trim_concrete',
  photonics_deck: 'trim_concrete', photonics_deck_soffit: 'indoor', photonics_deck_floor: 'indoor', photonics_deck_core: 'indoor',
  myles_gfrc: 'precast', morse_booth_uhpc: 'trim_concrete', morse_booth_uhpc_dk: 'trim_concrete', named_pbr_screen: 'terracotta',
  ord_brownstone: 'rockface', blk_granite: 'granite', chapel_step: 'trim_granite', morse_vine: 'greens',
  roof_gravel: 'gravel', roof_dark: 'membrane', roof_light: 'membrane', roof_green: 'none', roof_metal: 'seam', roof_copper: 'copper',
  slate: 'slate', slate_grey: 'slate', chapel_slate: 'slate', copper: 'copper', copper_green: 'copper', morse_copper: 'copper',
  row_copper: 'copper', myles_copper: 'panel', fin_sand: 'panel', fin_rust: 'panel',
  penthouse: 'panel', cds_pent: 'panel', mech: 'panel', shops_rtu: 'panel', photonics_hvac: 'panel', morse_booth_alu: 'panel',
  morse_booth_alu_warm: 'panel', morse_booth_alu_cool: 'panel', morse_booth_ipe: 'wood', morse_booth_ipe_old: 'painted', water_tank: 'wood', door: 'painted',
  gsu_paving: 'paving', row_area: 'paving', shops_floor: 'paving', kenmore_stucco: 'stucco', glass_rail: 'glass_sheet',
  photonics_glass: 'glass', trim_white: 'painted', trim_brown: 'trim_brown', trim_metal: 'metal',
  grass: 'none', seat_green: 'none', pole_yellow: 'none', board_black: 'none', cas_void: 'none', cds_terrace: 'none',
  shade_floor: 'shade', bay_lime_panels: 'ashlar_large', bay_rubble: 'rockface', bay_ssw_courses: 'rustic', bay_acad_concrete: 'trim_concrete',
};
const RULES = [
  [/^deck_lamp$/, 'indoorlamp'], [/^deck_/, 'indoor'], // tools/closeup/hojo.py
  [/awning|canvas|noren/, 'cloth'],
  [/neon/, 'neon'],
  [/^sg_lit/, 'signlit'],
  [/^sg_/, 'none'],
  [/^kit_lamp$|^chapel_lamp_glass$|^warren_sign_amber$/, 'lampglass'],
  [/^(blk|wf|warren|ar)_sign|^comm_board/, 'sign'],
  [/shrub|heather_plant|pink_plant|flower_plant/, 'greens'],
  [/shrub|vine|grass|plant|soil|leaf_green|ivy|awning|fabric|sign|banner|fascia|void|lamp|light|panel_blank/, 'none'],
  [/glass_(rail|sheet|canopy|under)|canopy_glass/, 'glass_sheet'],
  [/mirror/, 'mirror'],
  [/glass|glazing|pane\b/, 'glass'],
  [/frame|sash|door|muntin|mullion|casing|shutter|paint|leaf|board|bulkhead/, 'painted'],
  [/brick/, 'brick'],
  [/granite/, 'trim_granite'],
  [/brown/, 'trim_brown'],
  [/concrete|precast|gfrc|uhpc|cement/, 'trim_concrete'],
  [/stone|lime|marble|sill|lintel|trim|cornice|cream|terra|relief|reveal|band|sand|pier|coping|mould/, 'trim_stone'],
  [/slate/, 'slate'],
  [/copper/, 'copper'],
  [/gravel/, 'gravel'],
  [/roof/, 'membrane'],
  [/paving|floor|step|kerb/, 'paving'],
  [/wood|_ipe|timber|plank/, 'wood'],
  [/iron|steel|metal|alu|bronze|brass|pipe|vent|duct|rail|hvac|rtu|louvre|gutter|spout|wire|pole|post|fan|unit/, 'metal'],
];
// laid_<material>: units the close-up kit sets one by one, joints and all (tools/closeup/kit.py laid()),
// so without the courses that kind of wall has
const LAID = {
  brick: 'trim_brick', brick_old: 'trim_brick', granite: 'trim_granite', rockface: 'trim_brown', brownstone: 'trim_brown', boards: 'trim_concrete', precast: 'trim_concrete',
  ashlar: 'trim_stone', ashlar_large: 'trim_stone', block: 'trim_stone', sandstone: 'trim_stone', rustic: 'trim_stone', terracotta: 'trim_stone',
};
const classCache = new Map();
function kindOf(name) {
  if (name.startsWith('laid_')) { const k = kindOf(name.slice(5)); return LAID[k] ?? k; }
  const exact = /^([a-z_]+)_[0-9a-f]{6}$/.exec(name); // <kind>_<colour>: the kit's match of a painted wall (Storey.brick())
  if (exact && exact[1] in KINDS) return exact[1];
  return BY_NAME[name] ?? RULES.find(([re]) => re.test(name))?.[1] ?? 'painted';
}
/** Surface kind id of a plain material, by its name in tools/make_building_models.py. */
export function surfaceClass(name = '') {
  let c = classCache.get(name);
  if (c === undefined) classCache.set(name, (c = SURFACE_KIND[kindOf(name)]));
  return c;
}

// ---- shared uniforms -------------------------------------------------------------------------------
const kindTable = [];
for (const n of KIND_NAMES) {
  const k = KINDS[n];
  kindTable.push(
    new THREE.Vector4(k.h || 1e4, k.l || 1e4, k.jh, k.jl),
    new THREE.Vector4(k.off, k.tone, k.relief, k.tile),
    new THREE.Vector4(...k.grain),
    new THREE.Vector4(k.joint, k.dirt, k.tint, k.lap),
  );
}
const zeros = (n) => Array.from({ length: n }, () => new THREE.Vector4());
/** Shared by every patched material; the glass shader may read them too. */
export const SURFACE_GATES = 4;
export const surfaceUniforms = {
  // the front doors that stand open, or that somebody indoors looks out through (src/interiors.js): what is drawn in their holes, the shut doors, is folded away.
  // Two vec4 each: the middle of the threshold and how high; the way out (x, z), half the width,
  // 1.5 + how far out its leaves' faces begin (0: none) + 8 * mm that something of them reaches past the hole (+ 64: at any depth, not only in their own plane)
  surfGate: { value: Array.from({ length: SURFACE_GATES * 2 }, () => new THREE.Vector4()) },
  surfKind: { value: kindTable },   // 4 vec4 per kind
  surfBand: { value: zeros(ATLAS_BANDS * 3) }, // per band: slot A, slot B (kind, joint rgb), then (B's first and last row / 64, softness, windows)
  surfMask: { value: null },        // the class image: r glass, g frame, b trim, rest wall; a: 1 under a sill, falling to 0 LEDGE_ROWS lower
  surfLand: { value: null },        // how low the ground lies round Student Village I (landTexture())
  surfNoise: { value: null },       // tiling grain, average 0.5: r fine, g mottling, b along u, a pits
};
/** Rectangles per band as painted, units of the 128 x 64 cell with y down: [x0, y0, x1, y1]. */
export const surfaceRects = { cell: [128, 64], windows: {}, openings: {}, glazing: {}, ledges: {} };
/**
 * The same as a flat list in atlas coordinates (v grows downwards: v0 is the head of the window).
 * Kinds: 'window' (what the lit quads cover at night), 'opening' (the outer edge of a frame, where
 * a reveal starts), 'glazing' (one sheet of glass; muntins and bars may cross it).
 * @returns {Array<{band: number, u0: number, u1: number, v0: number, v1: number, kind: string}>}
 */
export function surfaceRectList() {
  const [w, h] = surfaceRects.cell, out = [];
  for (const [set, name] of [['windows', 'window'], ['openings', 'opening'], ['glazing', 'glazing']]) {
    for (const [band, list] of Object.entries(surfaceRects[set])) {
      for (const [x0, y0, x1, y1] of list) {
        const b = Number(band);
        out.push({ band: b, u0: x0 / w, u1: x1 / w, v0: (b + y0 / h) / ATLAS_BANDS, v1: (b + y1 / h) / ATLAS_BANDS, kind: name });
      }
    }
  }
  return out;
}
/**
 * GLSL for the glass: assign before the first frame is drawn. `pars` goes before main(), `glass`
 * right after the wall has been shaded and before the lights, with the names listed at SURFACE
 * GLSL in scope; `after` once the lights are summed (reflectedLight, totalEmissiveRadiance).
 * `uniforms` are added to the program. `key` must change whenever the code does. `prepare(material)`
 * is called for every patched material once the tables are there. src/building-glass.js fills these in.
 */
export const surfaceHooks = { key: '', uniforms: {}, vertexPars: '', vertex: '', pars: '', glass: '', after: '', prepare: null };

let ready = false;     // tables loaded
let forced = null;     // ?surface=
try {
  const q = new URLSearchParams(globalThis.location?.search ?? '').get('surface');
  if (q !== null && q !== '') forced = Math.max(0, Math.min(3, Number(q) || 0));
} catch { /* no location under node */ }
shaderLevel.surface = forced; // else one more than the preset's level: 1 cheap, 2 with relief, 3 full (0 is off)


// ---- loading ------------------------------------------------------------------------------------
const LAND_STEP = 1.5; // m
const BOATS = [-252, -240, -208, -212]; // round the boathouse by the river: a second rectangle, at the foot of the picture
/** The heights of src/land.js as a picture: the walls that stand on the low ground have their dirty foot down there. */
function landTexture() {
  const size = ([x0, z0, x1, z1]) => [Math.ceil((x1 - x0) / LAND_STEP), Math.ceil((z1 - z0) / LAND_STEP)], [w, h] = size(LAND_BOX), low = size(BOATS), px = new Float32Array(w * (h + low[1]));
  for (const [[x0, z0], [m, n], from] of [[LAND_BOX, [w, h], 0], [BOATS, low, h]]) for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) px[(from + j) * w + i] = landY(x0 + (i + 0.5) * LAND_STEP, z0 + (j + 0.5) * LAND_STEP);
  const t = new THREE.DataTexture(px, w, h + low[1], THREE.RedFormat, THREE.FloatType);
  t.needsUpdate = true;
  return t;
}

/** Fetch the tables and the footprints. Never rejects: without them the walls are drawn plain. */
export async function loadSurface({ footprints = true, made = null } = {}) { // false: thawWalls() brings them
  const get = (url, as) => fetch(url).then((r) => (r.ok ? r[as]() : null)).catch(() => null);
  const [bin, feet] = await Promise.all([get(TABLES_URL, 'arrayBuffer'), footprints ? get(FOOTPRINTS_URL, 'json') : null]);
  try {
    let bytes = new Uint8Array(bin ?? []);
    if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
      bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    }
    setSurfaceTables(bytes, await made);
  } catch (err) {
    console.warn('[surface] facade-surface.bin unreadable, walls stay plain:', err);
  }
  if (feet) indexWalls(feet); // (after the tables: they say which are homes)
}

export function indexWalls(feet) { buildingIndex = indexFootprints(feet); }


/**
 * Decode facade-surface.bin (inflated bytes; format: write_surface_bin in the generator).
 * made: { mask: the mask's mip levels, noise: the grain's pixels }, when the world came baked.
 */
export function setSurfaceTables(bytes, made = null) {
  const { head, cls } = readSurface(bytes), { width: w, height: h, cell } = head;
  homes = new Set(head.homes);
  Object.assign(surfaceRects, { cell, windows: head.windows, openings: head.openings, glazing: head.glazing, ledges: head.ledges });

  const soft = new Uint8Array(ATLAS_BANDS), limit = maxTextureSize();
  for (let i = 0; i < cls.length; i++) if (cls[i] >> 4) soft[Math.floor(i / w / (h / ATLAS_BANDS))] = 1;
  const levels = made ? [...made.mask] : maskLevels(cls, head);
  while ((levels[0].width > limit || levels[0].height > limit) && levels.length > 1) levels.shift();
  const mask = new THREE.DataTexture(levels[0].data, levels[0].width, levels[0].height, THREE.RGBAFormat);
  mask.mipmaps = levels;
  mask.generateMipmaps = false;
  mask.wrapS = THREE.RepeatWrapping; // u repeats once per bay, like the atlas
  mask.magFilter = THREE.LinearFilter;
  mask.minFilter = THREE.LinearMipmapLinearFilter;
  mask.anisotropy = ANISOTROPY; // as the atlas, or the two would part at a grazing angle
  mask.needsUpdate = true;
  surfaceUniforms.surfMask.value = mask;

  const table = surfaceUniforms.surfBand.value;
  for (let b = 0; b < ATLAS_BANDS; b++) {
    const slots = head.walls[b] ?? [];
    const put = (v, s) => (s ? v.set(SURFACE_KIND[s[0]] ?? 0, s[3][0], s[3][1], s[3][2]) : v.set(0, 1, 1, 1));
    put(table[b * 3], slots[0]);
    put(table[b * 3 + 1], slots[1]);
    table[b * 3 + 2].set(slots[1] ? slots[1][1] / cell[1] : 2, slots[1] ? slots[1][2] / cell[1] : 2, soft[b], (head.windows[b] ?? []).length);
  }
  surfaceUniforms.surfNoise.value ??= noiseTexture(made?.noise);
  surfaceUniforms.surfLand.value ??= landTexture();
  ready = true;
}

/** The grain (src/images.js noisePixels), made here or by src/world-worker.js. */
function noiseTexture(data = noisePixels(), n = NOISE_SIZE) {
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

// ---- which building, and which way its walls run ------------------------------------------------
let buildingIndex = null, homes = new Set();
let halls = [], halls_ = null; // panes with a hall behind them (packSheets), of the silhouette; the finder made of them

/** What the walls' numbers were worked out with, as plain data for tools/bake_world.mjs, and back. */
export function freezeWalls() {
  const { grid, w, h, x0, z0, seed, axis, shops } = buildingIndex;
  return { grid, w, h, x0, z0, seed, axis, shops, halls: Int16Array.from(halls), angles: [...wallAngles] };
}
export function thawWalls({ grid, w, h, x0, z0, seed, axis, shops, halls: panes, angles }) {
  halls = null; halls_ = hallFinder(panes);
  buildingIndex = buildingLookup(grid, w, h, x0, z0, seed, axis, shops);
  addWallAngles(angles);
}
/** Is there plain glass with a hall behind it at (x, y, z)? The walls' shader lights that itself, by night too. */
export const isHallPane = (x, y, z) => (halls_ ??= hallFinder(halls ?? []))(x, y, z);
export function addWallAngles(angles) { for (const [k, v] of angles) wallAngles.set(k, v); }
const buildingLookup = (grid, w, h, x0, z0, seed, axis, shops) => ({
  grid, w, h, x0, z0, seed, axis, shops,
  at(x, z) {
    const c = Math.floor(x - x0), r = Math.floor(z - z0);
    return c >= 0 && r >= 0 && c < w && r < h ? grid[r * w + c] - 1 : -1;
  },
});

// ---- curved fronts: many narrow panes, each turned a little further ----
/** Footprints as a 1 m grid of building numbers, grown by 2 m so sills and cornices find theirs. */
function indexFootprints(feet) {
  const rings = [];
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  const axis = [], seed = [];
  feet.forEach((f, b) => {
    let best = 0, ang = 0, hash = 2166136261;
    for (const c of String(f.osm)) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
    for (const r of f.rings) {
      const pts = r.map(([lng, lat]) => toWorld(lng, lat));
      rings.push([b, pts]);
      pts.forEach(([x, z], i) => {
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
        const [px, pz] = pts[(i + pts.length - 1) % pts.length], L = Math.hypot(x - px, z - pz);
        if (L > best) { best = L; ang = Math.atan2(-(z - pz), x - px); }
      });
    }
    axis.push(ang);
    // 1..255, even where people live: the glass shader puts homes behind those windows, not offices
    seed.push(((hash ^ (hash >>> 13)) >>> 0) % 127 * 2 + (homes.has(f.osm) ? 2 : 1));
  });
  x0 = Math.floor(x0) - 4; z0 = Math.floor(z0) - 4;
  const w = Math.ceil(x1) + 4 - x0, h = Math.ceil(z1) + 4 - z0;
  const grid = new Uint16Array(w * h); // building number + 1
  for (const [b, pts] of rings) {
    let lo = Infinity, hi = -Infinity;
    for (const [, z] of pts) { lo = Math.min(lo, z); hi = Math.max(hi, z); }
    for (let r = Math.floor(lo - z0); r <= hi - z0; r++) {
      const z = z0 + r + 0.5, cut = [];
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[j];
        if ((az > z) !== (bz > z)) cut.push(((bx - ax) * (z - az)) / (bz - az) + ax);
      }
      cut.sort((p, q) => p - q);
      for (let i = 0; i + 1 < cut.length; i += 2) {
        for (let c = Math.ceil(cut[i] - x0 - 0.5); c + 0.5 <= cut[i + 1] - x0; c++) grid[r * w + c] ||= b + 1;
      }
    }
  }
  for (let pass = 0; pass < 2; pass++) {
    const add = [];
    for (let i = w; i < grid.length - w; i++) {
      if (grid[i]) continue;
      const v = grid[i - 1] || grid[i + 1] || grid[i - w] || grid[i + w];
      if (v) add.push(i, v);
    }
    for (let k = 0; k < add.length; k += 2) grid[add[k]] = add[k + 1];
  }
  return buildingLookup(grid, w, h, x0, z0, seed, axis, feet.map((f) => frontUse(f.osm)));
}

// One wall direction per building and 0.17 degrees: quads of one wall have normals that differ in
// the last bits, which a kilometre from the origin would shift the bricks by centimetres.
const ANGLE_STEP = 0.003;
const wallAngles = new Map();
let lastB = -2, lastA = 9;
function wallAngle(b, a) {
  if (b === lastB && Math.abs(a - lastA) < ANGLE_STEP) return lastA;
  const k = Math.round(a / ANGLE_STEP), base = (b + 2) * 8192 + 4096;
  let v;
  for (const d of [0, -1, 1]) {
    const c = wallAngles.get(base + k + d);
    if (c !== undefined && Math.abs(c - a) < ANGLE_STEP) { v = c; break; }
  }
  if (v === undefined) wallAngles.set(base + k, (v = a));
  lastB = b; lastA = v;
  return v;
}

/**
 * The building number and the wall's direction as the vertex attribute has them, for whatever is
 * drawn on a wall by another mesh (the lit windows). x, z: a point on it; nx, nz: out of it.
 * plain: on glass without paint.
 * @returns {[number, number]}  building 1..255, direction in 1/65536 turns
 */
export function wallNumbers(x, z, nx, nz, plain = false) {
  const b = buildingIndex ? buildingIndex.at(x - nx * 0.3, z - nz * 0.3) : -1, a = Math.atan2(nx, nz);
  return [b >= 0 ? buildingIndex.seed[b] : 1, turns(wallAngle(b, a))];
}
const turns = (angle) => Math.round((angle / (2 * Math.PI) + 0.5) * 65536) & 65535;

/** What stands behind plain glass at (x, z): sheetRoom()'s use (src/glass-sheets.js). */
const useAt = (x, z) => {
  const b = buildingIndex ? buildingIndex.at(x, z) : -1;
  return b < 0 ? 0 : (buildingIndex.seed[b] % 2 ? 0 : 1) + buildingIndex.shops[b];
};

const DIM = 65535 / 128; // wallDim: metres, 0..128
/**
 * Add the surface attributes to a merged geometry (flat faces with vertices of their own):
 *   surf     Uint8 x 4    kind id (plain) or atlas band (textured); a number 1..255 per building, even
 *                         for homes;
 *                         the wall's direction in 1/65536 turns, high byte then low byte
 *   wallDim  Uint16 x 4   textured only, normalised, times 128 m: width of a bay (one u), height of
 *                         a storey (one band), and the height where this wall starts and ends
 * @param {THREE.BufferGeometry} geometry  position, normal, index and, when textured, uv
 *            for glass without paint surf holds something else: src/glass-sheets.js
 * @param {Array<[number, number, number, string?]>} ranges  [first vertex, count, surfaceClass(name), name]
 */
export function addSurfaceAttributes(geometry, ranges) {
  const P = geometry.attributes.position.array, N = geometry.attributes.normal.array;
  const uv = geometry.attributes.uv?.array, I = geometry.index.array;
  const n = P.length / 3;
  const surf = new Uint8Array(n * 4), dim = uv ? new Uint16Array(n * 4) : null, done = new Uint8Array(n);
  if (!uv) for (const [first, count, c] of ranges) for (let v = first; v < first + count; v++) surf[v * 4] = c;
  const walls = new Map(), faceOf = dim ? new Array(n).fill(null) : null; // walls by plane; vertex -> its wall face

  for (let t = 0; t < I.length; t += 3) {
    const a = I[t], b = I[t + 1], c = I[t + 2];
    const from = done[a] ? a : done[b] ? b : done[c] ? c : -1;
    if (from >= 0) { // another triangle of a face that has its numbers already
      if (done[a] && done[b] && done[c]) continue;
      for (let i = t; i < t + 3; i++) {
        const v = I[i];
        if (done[v]) continue;
        done[v] = 1;
        for (let k = uv ? 0 : 1; k < 4; k++) surf[v * 4 + k] = surf[from * 4 + k];
        if (!dim) continue;
        for (let k = 0; k < 4; k++) dim[v * 4 + k] = dim[from * 4 + k];
        const w = faceOf[from];
        if (w) { faceOf[v] = w; w.v.push(v); grow(w, P, v); }
      }
      continue;
    }
    const nx = N[a * 3], ny = N[a * 3 + 1], nz = N[a * 3 + 2];
    const cx = (P[a * 3] + P[b * 3] + P[c * 3]) / 3, cz = (P[a * 3 + 2] + P[b * 3 + 2] + P[c * 3 + 2]) / 3;
    const bi = buildingIndex ? buildingIndex.at(cx - nx * 0.3, cz - nz * 0.3) : -1;
    const flat = nx * nx + nz * nz < 0.02;
    const facing = Math.atan2(nx, nz);
    const ang = flat ? (bi >= 0 ? buildingIndex.axis[bi] : 0) : wallAngle(bi, facing);
    const q = turns(ang);
    const seed = bi >= 0 ? buildingIndex.seed[bi] : 1;
    const band = uv ? Math.max(0, Math.min(ATLAS_BANDS - 1, Math.floor(uv[a * 2 + 1] * ATLAS_BANDS))) : 0;
    for (let i = t; i < t + 3; i++) {
      const v = I[i];
      done[v] = 1;
      if (uv) surf[v * 4] = band;
      surf[v * 4 + 1] = seed;
      surf[v * 4 + 2] = q >> 8;
      surf[v * 4 + 3] = q & 255;
    }
    if (!dim) continue;
    // metres per unit of u and v
    const u1 = uv[b * 2] - uv[a * 2], v1 = uv[b * 2 + 1] - uv[a * 2 + 1], u2 = uv[c * 2] - uv[a * 2], v2 = uv[c * 2 + 1] - uv[a * 2 + 1];
    const det = u1 * v2 - u2 * v1;
    let bay = 3, storey = 3.4;
    if (Math.abs(det) > 1e-9) {
      bay = storey = 0;
      for (let k = 0; k < 3; k++) {
        const e = P[b * 3 + k] - P[a * 3 + k], f = P[c * 3 + k] - P[a * 3 + k];
        bay += (e * v2 - f * v1) ** 2;
        storey += (f * u1 - e * u2) ** 2;
      }
      bay = Math.sqrt(bay) / Math.abs(det);
      storey = Math.sqrt(storey) / Math.abs(det) / ATLAS_BANDS;
    }
    for (let i = t; i < t + 3; i++) {
      const v = I[i];
      dim[v * 4] = Math.min(65535, bay * DIM);
      dim[v * 4 + 1] = Math.min(65535, storey * DIM);
      dim[v * 4 + 2] = 0;
      dim[v * 4 + 3] = 65535;
    }
    if (!flat && Math.abs(ny) < 0.05) {
      const tx = Math.cos(ang), tz = -Math.sin(ang), off = cx * -tz + cz * tx; // the plane, seen from above
      const key = `${bi}|${q}|${Math.round(off / 0.2)}`;
      const w = { v: [a, b, c], tx, tz, u0: Infinity, u1: -Infinity, y0: Infinity, y1: -Infinity, foot: 0, top: 0 };
      for (const v of w.v) { grow(w, P, v); faceOf[v] = w; }
      const list = walls.get(key);
      if (list) list.push(w); else walls.set(key, [w]);
    }
  }
  if (dim) {
    for (const list of walls.values()) stackWalls(list);
    for (const list of walls.values()) {
      for (const w of list) {
        if (w.top - w.foot < 1.8) continue; // a lone panel: it stands in some other wall
        for (const v of w.v) {
          dim[v * 4 + 2] = Math.max(0, Math.min(65535, Math.round(w.foot * DIM)));
          dim[v * 4 + 3] = Math.max(0, Math.min(65535, Math.round(w.top * DIM)));
        }
      }
    }
    geometry.setAttribute('wallDim', new THREE.BufferAttribute(dim, 4, true));
  }
  if (!uv) { // panes: their size and room take the place of the wall's direction
    const panes = ranges.filter(([, , c]) => c === SURFACE_KIND.glass).map(([first, count, , name = '']) => [first, count, name]);
    if (panes.length) packSheets(surf, P, N, I, panes, useAt, halls);
  }
  geometry.setAttribute('surf', new THREE.BufferAttribute(surf, 4, false));
  return geometry;
}

function grow(w, P, v) {
  const u = P[v * 3] * w.tx + P[v * 3 + 2] * w.tz, y = P[v * 3 + 1];
  if (u < w.u0) w.u0 = u;
  if (u > w.u1) w.u1 = u;
  if (y < w.y0) w.y0 = y;
  if (y > w.y1) w.y1 = y;
}

/** Storeys drawn one above the other are one wall: find where each stack starts and ends. */
function stackWalls(list) {
  const over = (p, q) => Math.min(p.u1, q.u1) - Math.max(p.u0, q.u0) > 0.3 * Math.min(p.u1 - p.u0, q.u1 - q.u0);
  // first of `sorted` whose `key` is at least y
  const from = (sorted, key, y) => { let a = 0, b = sorted.length; while (a < b) { const m = (a + b) >> 1; if (sorted[m][key] < y) a = m + 1; else b = m; } return a; };
  const byFoot = list.sort((p, q) => p.y0 - q.y0), byTop = [...list].sort((p, q) => p.y1 - q.y1);
  for (const q of byFoot) { // upwards, so the face below has its foot already
    q.foot = q.y0;
    for (let i = from(byTop, 'y1', q.y0 - 0.3); i < byTop.length && byTop[i].y1 < q.y0 + 0.3; i++) {
      const p = byTop[i];
      if (p.y0 < q.y0 && p.foot < q.foot && over(p, q)) q.foot = p.foot;
    }
  }
  for (let k = byTop.length - 1; k >= 0; k--) { // and down again for the top
    const p = byTop[k];
    p.top = p.y1;
    for (let i = from(byFoot, 'y0', p.y1 - 0.3); i < byFoot.length && byFoot[i].y0 < p.y1 + 0.3; i++) {
      const q = byFoot[i];
      if (q.y1 > p.y1 && q.top > p.top && over(p, q)) p.top = q.top;
    }
  }
}

// ---- SURFACE GLSL ----------------------------------------------------------------------------------
// In scope for surfaceHooks.glass (and in `after`), for textured and plain materials alike:
//   int   surfK        kind of the wall or plain material here (SURFACE_KIND)
//   vec4  surfW        share of this pixel that is glass, frame, trim, wall (sums to 1). Plain
//                      materials: all wall, or all glass for the kinds glass and glass_sheet
//   vec3  surfT, surfB, surfN      along the wall (left to right seen from outside), up it, out of
//                      it: world space. surfTv, surfBv, surfNv: the same in view space
//   vec2  surfP        position on the wall in metres along surfT and surfB (surfB is world up on a
//                      wall, so surfP.y is the height). surfPx, surfPy: its screen derivatives
//   vec2  surfF        size of the pixel on the wall, metres
//   vec3  surfV        unit vector from the eye to the wall, in (surfT, surfB, surfN): z < 0
//   vec3  surfL        direction to the sun or moon in the same axes (0 without a key light)
//   float surfSeed     0..1 per building
//   textured only (USE_MAP):
//   vec2  surfCell     where in the band's cell: x 0..1 across the bay, y 0..1 DOWN the storey
//                      (surfaceRects / its cell size are the same units)
//   float surfBay      whole number of the bay along the wall quad
//   vec4  surfDim      metres: width of a bay, height of a storey, the wall's foot, its top
//   float atlasBand; vec2 atlasUv, atlasDx, atlasDy     to sample the atlas or surfMask again
// Written: diffuseColor, vec3 surfSlope (tilt of the normal along T, B), float surfAO (ambient only),
// float surfSun (direct light only).

const pars = /* glsl */ `
uniform vec4 surfKind[${KIND_NAMES.length * 4}];
uniform sampler2D surfNoise;
flat varying vec4 vSurfT;
flat varying vec4 vSurfN;
varying float vSurfLow; // the ground before the wall, where it is lower than the avenue
#ifdef USE_MAP
uniform sampler2D surfMask;
flat varying vec4 vSurfDim;
flat varying vec4 vSurfA;
flat varying vec4 vSurfB;
flat varying vec3 vSurfRow;
#endif

float surfHash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
/** Share of the pixel [r - w/2, r + w/2] inside [a, b]. */
float surfOverlap(float r, float w, float a, float b) {
  return clamp((min(r + 0.5 * w, b) - max(r - 0.5 * w, a)) / w, 0.0, 1.0);
}
/** 1 inside a joint of width d around 0, with edges e wide. */
float surfInside(float r, float d, float e) {
  return clamp((0.5 * d - abs(r)) / e + 0.5, 0.0, 1.0);
}
/** Slope of the wall's face where a joint of width d and depth k is cut into it, averaged over the pixel. */
float surfEdge(float r, float d, float k, float w) {
  float e = max(0.5 * w, max(0.0018, 0.4 * abs(k))), b = max(w, 0.003);
  return -k * (surfInside(r + e, d, b) - surfInside(r - e, d, b)) / (2.0 * e);
}
/** Share of the pixel that lies in the shadow of an edge. A joint (k deep, d wide) is shaded on the side the light comes
 *  from, a raised seam (k below 0) throws its shadow beside it. l: the light along r; z: its share out of the wall. */
float surfCast(float r, float w, float d, float k, float l, float z) {
  float s = abs(k * l) / max(z, 0.12), at = k > 0.0 ? 0.5 * d - min(s, d) : -0.5 * d - min(s, 8.0 * d);
  return surfOverlap(l < 0.0 ? -r : r, w, at, k > 0.0 ? 0.5 * d : -0.5 * d);
}

/**
 * Courses of units with joints. p: metres on the wall, f: size of the pixel. mul: colour over the
 * wall's average; slope: tilt of the surface; sun: how much direct light the recessed joints get;
 * id: a number per unit. soldier: one course of units side by side, p.y along it (bricks on end).
 * Lapped courses (lap > 0) lean: the face rises toward its lower edge, which stands out over the course
 * below and throws its shadow there. What the lean gains in light and what the shadow takes is the same
 * amount, so both may go with the distance and the wall keeps its colour.
 */
void surfMasonry(int k, vec3 joint, vec2 p, vec2 f, vec3 L, float seed, bool full, bool soldier,
                 out vec3 mul, out vec2 slope, out float sun, out float id) {
  vec4 a = surfKind[k * 4], b = surfKind[k * 4 + 1];
  float H = a.x, len = a.y, lap = surfKind[k * 4 + 3].w, relief = lap > 0.0 ? lap : b.z;
  float line = floor(p.y / H + 0.5), ry = p.y - H * line; // the nearest bed joint
  float x = p.x, col, rx, shareX;
  if (full && lap > 0.0 && b.z > 0.002 && f.y < 0.12 * H) { // no two slates hang quite level
    float u = p.x / len + (b.x < 0.0 ? surfHash(vec2(line, seed * 91.0)) : b.x * mod(line, 2.0));
    ry -= b.z * (surfHash(vec2(floor(u), line) + seed * 57.0) - 0.5);
  }
  float row = line - step(ry, 0.0);
  float bond = fract(seed * 7.31);
  bool flemish = !soldier && k == ${SURFACE_KIND.brick_old} && bond < 0.34;
  if (k == ${SURFACE_KIND.brick_old} && bond > 0.67 && mod(row, 6.0) == 0.0) { len *= 0.5; x += 0.25 * a.y; } // common bond: a course of headers
  if (soldier) {
    col = 0.0; rx = 0.5 * len; shareX = a.w / len;
  } else if (flemish) { // stretcher, header, stretcher ..., each header over the middle of a stretcher
    len = 0.3195;
    x += mod(row, 2.0) * 0.5 * len;
    col = floor(x / len);
    float q = x - len * col;
    rx = q < 0.1065 ? q : q < 0.26625 ? q - 0.213 : q - len;
    col = 2.0 * col + step(0.213, q);
    shareX = 2.0 * a.w / len;
  } else {
    x += len * (b.x < 0.0 ? surfHash(vec2(row, seed * 91.0)) : b.x * mod(row, 2.0));
    if (k == ${SURFACE_KIND.shake} || k == ${SURFACE_KIND.rockface}) x += 0.32 * len * sin(x / len * 2.4 + row * 4.1); // some wide, some narrow
    col = floor(x / len);
    rx = x - len * floor(x / len + 0.5);
    shareX = a.w / len;
  }
  float shareY = a.z / H;
  // the pattern gives way to its average as the pixel grows to the size of a unit
  float fy = smoothstep(0.45, 1.0, f.y / H), fx = max(smoothstep(0.45, 1.0, f.x / len), fy);
  float mid = lap > 0.0 ? 0.5 * a.z : 0.0; // under a lap the dark line lies below the edge
  float cy = mix(surfOverlap(ry + mid, f.y, -0.5 * a.z, 0.5 * a.z), shareY, fy);
  float cx = mix(surfOverlap(rx, f.x, -0.5 * a.w, 0.5 * a.w), shareX, fx);
  float share = 1.0 - (1.0 - shareX) * (1.0 - shareY);
  float cov = 1.0 - (1.0 - cx) * (1.0 - cy);
  joint *= 0.86; // the bottom of a joint sees little sky
  vec3 unit = max((1.0 - share * joint) / (1.0 - share), 0.0);
  float vis = 1.0 - smoothstep(0.3, 0.9, max(f.x / len, f.y / H));
  id = surfHash(vec2(col, row) + seed * 173.0);
  float t = 2.0 * id - 1.0;
  float id2 = fract(id * 57.31);
  t += 0.065 - 1.3 * step(0.95, id2); // a few overfired or stained ones
  if (flemish) t += mod(col, 2.0) > 0.5 ? -0.6 : 0.3; // the headers burnt darker
  unit *= 1.0 + b.y * vis * (t * vec3(1.0, 0.86, 0.78) + (id2 - 0.5) * vec3(0.25, -0.05, -0.2) * (lap > 0.0 ? 2.0 : 1.0));
  mul = mix(unit, joint, cov);
  slope = vec2(0.0);
  sun = 1.0;
  if (full) {
    float z = max(L.z, 0.12), shade = 0.0;
    float side = surfCast(rx, f.x, a.w, relief, L.x, L.z) * step(1e-4, a.w) * (1.0 - fx);
    slope.x = surfEdge(rx, a.w, relief, f.x) * step(1e-4, a.w) * (1.0 - fx) * (1.0 - cy);
    if (lap > 0.0) {
      float e = max(f.y, 0.7 * lap);
      slope.y = lap * (surfInside(ry, e, max(f.y, 0.002)) / e - 1.0 / H) * (1.0 - fy);
      shade = surfOverlap(ry, f.y, -min(lap * max(L.y, 0.0) / z, 0.5 * H), 0.0) * (1.0 - fy);
    } else {
      slope.y = surfEdge(ry, a.z, relief, f.y) * step(1e-4, a.z) * (1.0 - fy);
      // the upper edge throws its shadow into the joint, the side edges into the head joints
      shade = surfCast(ry, f.y, a.z, relief, L.y, L.z) * (1.0 - fy);
      if (lap < 0.0) slope += 8.0 * lap * vis * vec2((x / len - col - 0.5) / len, (p.y / H - row - 0.5) / H); // split faces
    }
    if (k == ${SURFACE_KIND.claytile}) { // barrel tiles: troughs between rounds
      float w = 6.2832 * p.x / len, wave = 1.0 - smoothstep(0.2, 0.6, f.x / len);
      slope.x -= 0.62 * sin(w) * wave;
      mul *= 1.0 + 0.2 * cos(w) * wave;
    }
    slope += (vec2(id2, fract(id * 91.7)) - 0.5) * (lap != 0.0 ? 0.07 : 0.035) * vis * step(0.018, b.y);
    slope = clamp(slope, -1.3, 1.3);
    sun = 1.0 - 0.9 * max(shade, side);
  }
}
`;

const body = /* glsl */ `
#ifdef USE_MAP
  ${atlasLookupGlsl(ATLAS_BANDS, 'vSurfRow.z')}
  diffuseColor *= textureGrad(map, atlasUv, atlasDx, atlasDy);
  vec4 surfM = textureGrad(surfMask, atlasUv, atlasDx, atlasDy);
  vec4 surfW = vec4(surfM.rgb, max(0.0, 1.0 - surfM.r - surfM.g - surfM.b));
  vec2 surfCell = vec2(fract(vMapUv.x), clamp(vMapUv.y * ${ATLAS_BANDS.toFixed(1)} - vSurfT.w, 0.0, 1.0));
  float surfBay = floor(vMapUv.x);
  vec4 surfDim = vSurfDim;
  bool surfSlotB = surfCell.y >= vSurfRow.x && surfCell.y < vSurfRow.y;
  vec4 surfSlot = surfSlotB ? vSurfB : vSurfA;
  int surfK = int(surfSlot.x + 0.5);
  vec3 surfJoint = surfSlot.yzw;
  float surfFoot = surfDim.z < 1.5 && vSurfLow < -0.05 ? vSurfLow : surfDim.z, surfTop = surfDim.w;
#else
  int surfK = int(vSurfT.w + 0.5);
  vec4 surfW = surfK == ${SURFACE_KIND.glass} || surfK == ${SURFACE_KIND.glass_sheet} || surfK == ${SURFACE_KIND.mirror} ? vec4(1.0, 0.0, 0.0, 0.0) : vec4(0.0, 0.0, 0.0, 1.0);
  vec3 surfJoint = vec3(surfKind[surfK * 4 + 3].x);
  if (surfK == ${SURFACE_KIND.brick} || surfK == ${SURFACE_KIND.brick_old}) {
    // plain brick has no painted joint colour: a pale mortar taking after the brick, as bright and as
    // tinted as the mortar of the painted bands is beside theirs (kit.py _mortar() is the same)
    vec3 c = max(vColor.rgb, 0.003);
    float m = max(c.r, max(c.g, c.b));
    surfJoint = (0.1 + 0.95 * m) * pow(c / m, vec3(0.3333)) / c;
  }
  float surfFoot = vSurfLow, surfTop = 128.0;
#endif
  vec3 surfSlope = vec3(0.0);
  float surfAO = 1.0, surfSun = 1.0;
  vec3 surfT = vSurfT.xyz, surfN = vSurfN.xyz;
  vec3 surfB = abs(surfN.y) < 0.02 ? vec3(0.0, 1.0, 0.0) : normalize(cross(surfN, surfT));
  vec3 surfTv = (viewMatrix * vec4(surfT, 0.0)).xyz, surfBv = (viewMatrix * vec4(surfB, 0.0)).xyz, surfNv = (viewMatrix * vec4(surfN, 0.0)).xyz;
  // metres on the wall, relative to the camera first: steady to a fraction of a millimetre
  vec3 surfE = -vViewPosition;
  vec3 surfEx = dFdx(surfE), surfEy = dFdy(surfE);
  vec2 surfP = vec2(dot(surfT, cameraPosition), dot(surfB, cameraPosition)) + vec2(dot(surfTv, surfE), dot(surfBv, surfE));
  vec2 surfPx = vec2(dot(surfTv, surfEx), dot(surfBv, surfEx)), surfPy = vec2(dot(surfTv, surfEy), dot(surfBv, surfEy));
  vec2 surfF = max(sqrt(surfPx * surfPx + surfPy * surfPy) * 1.15, vec2(1e-5));
  vec3 surfV = normalize(surfE);
  surfV = vec3(dot(surfV, surfTv), dot(surfV, surfBv), dot(surfV, surfNv));
  #if NUM_DIR_LIGHTS > 0
    vec3 surfL = directionalLights[0].direction;
    surfL = vec3(dot(surfL, surfTv), dot(surfL, surfBv), dot(surfL, surfNv));
  #else
    vec3 surfL = vec3(0.0);
  #endif
  float surfSeed = vSurfN.w;

  if (SURF_LEVEL > 0 && surfW.x < 0.99) {
    const bool full = SURF_LEVEL > 1, best = SURF_LEVEL > 2;
    vec4 kc = surfKind[surfK * 4 + 2], kd = surfKind[surfK * 4 + 3];
    vec4 unit = surfKind[surfK * 4];
    float stone = surfW.w + surfW.z;             // what weathers
    vec3 wall = vec3(1.0);
    float id = 0.0;
    #ifdef USE_MAP
    if (surfK == ${SURFACE_KIND.precast}) { // panel joints on the bay and storey lines
      vec2 cell = vec2(vMapUv.x, 1.0 - surfCell.y) * surfDim.xy;
      vec2 r = vec2(cell.x - surfDim.x * floor(vMapUv.x + 0.5), cell.y - surfDim.y * step(0.5, 1.0 - surfCell.y));
      vec2 d = unit.wz, gone = 1.0 - smoothstep(vec2(0.2), vec2(0.6), surfF / surfDim.xy);
      float c = max(surfOverlap(r.x, surfF.x, -0.5 * d.x, 0.5 * d.x) * gone.x, surfOverlap(r.y, surfF.y, -0.5 * d.y, 0.5 * d.y) * gone.y);
      wall = mix(vec3(1.0), surfJoint, c);
      if (full) {
        float k = surfKind[surfK * 4 + 1].z;
        surfSlope.xy = vec2(surfEdge(r.x, d.x, k, surfF.x), surfEdge(r.y, d.y, k, surfF.y)) * gone * surfW.w;
        surfSun = 1.0 - 0.9 * surfW.w * max(surfCast(r.x, surfF.x, d.x, k, surfL.x, surfL.z) * gone.x, surfCast(r.y, surfF.y, d.y, k, surfL.y, surfL.z) * gone.y);
      }
      id = surfHash(vec2(floor(vMapUv.x), floor(surfP.y / surfDim.y)) + surfSeed * 31.0);
      wall *= 1.0 + surfKind[surfK * 4 + 1].y * (2.0 * id - 1.0) * (1.0 - smoothstep(0.3, 0.9, surfF.x / surfDim.x));
    } else
    #endif
    if (surfW.w > 0.01 && unit.z + unit.w > 0.0 && surfF.y < unit.x && (surfF.x < unit.y || unit.x < 100.0)) { // near enough to tell the units apart
      vec2 slope, at = surfP, px = surfF;
      vec3 light = surfL;
      float upright = 0.0; // of the point a brick's length further down: how much of it is a window
      #ifdef USE_MAP
      if (best && (surfK == ${SURFACE_KIND.brick} || surfK == ${SURFACE_KIND.brick_old}) && surfF.y < 0.05) { // a flat arch: bricks on end over a window
        float below = surfCell.y + unit.y / surfDim.y;
        vec4 m = textureGrad(surfMask, vec2(atlasUv.x, atlasUv.y + unit.y / surfDim.y / ${ATLAS_BANDS.toFixed(1)}), atlasDx, atlasDy);
        upright = below < 0.98 ? m.r + m.g : 0.0;
      }
      if (upright > 0.5) { at = surfP.yx; px = surfF.yx; light = surfL.yxz; }
      #endif
      surfMasonry(surfK, surfJoint, at, px, light, surfSeed, full, upright > 0.5, wall, slope, surfSun, id);
      if (upright > 0.5) slope = slope.yx;
      #ifdef USE_MAP
      wall = mix(wall, surfJoint * 0.86, clamp(1.6 - 4.0 * abs(upright - 0.5), 0.0, 1.0) * step(0.1, upright) * (1.0 - smoothstep(0.02, 0.05, surfF.y))); // the bed joint round it
      #endif
      surfSlope.xy = slope * surfW.w;
      surfSun = mix(1.0, surfSun, surfW.w);
    }
    if (surfK == ${SURFACE_KIND.boards}) {
      if (full) { // poured in lifts of eighteen boards: no two of one mix, and a ragged line where one was set on the other
        float lift = surfP.y / 2.61 + 0.11, y = (lift - floor(lift + 0.5)) * 2.61 + 0.004 * sin(surfP.x * 5.0 + 2.0 * sin(surfP.x * 1.7)), near = 1.0 - smoothstep(0.02, 0.1, surfF.y);
        wall *= 1.0 + 0.07 * (surfHash(vec2(floor(lift), surfSeed * 77.0)) - 0.5) * (1.0 - smoothstep(0.5, 1.3, surfF.y));
        wall *= 1.0 - (0.3 * surfOverlap(y, surfF.y, -0.006, 0.006) + 0.07 * exp(-12.0 * max(-y, 0.0)) * step(y, 0.0)) * near;
        surfSlope.y += surfEdge(y, 0.012, 0.004, surfF.y) * near * surfW.w;
      }
      if (surfF.x < 0.05) { // the holes the form ties left
        vec2 q = surfP + vec2(0.3, 0.42);
        q -= vec2(1.2, 0.87) * floor(q / vec2(1.2, 0.87) + 0.5);
        float d = length(q), w = max(surfF.x, surfF.y);
        float hole = clamp((0.0135 - d) / w + 0.5, 0.0, 1.0) * min(1.0, 0.03 / w);
        wall *= 1.0 - 0.6 * hole;
        surfSlope.xy += hole * clamp(q / 0.0135, -1.0, 1.0) * 0.7 * surfW.w;
      }
    }

    float grime = 0.5;
    vec3 trim = vec3(1.0);
    if (full && stone > 0.01 && max(surfF.x, surfF.y) < 0.3) { // beyond that its mipmaps are flat grey
      // each unit takes its grain from another place, so the tile never repeats across a wall
      float tile = surfKind[surfK * 4 + 1].w;
      vec4 n = textureGrad(surfNoise, surfP / tile + vec2(id * 7.0, id * 3.0), surfPx / tile, surfPy / tile) * 2.0 - 1.0;
      wall *= max(0.0, 1.0 + dot(n, kc));
      if (best) { // near by the grain is rough to the light as well: grains that know nothing of each other say which way it leans
        vec2 lean = vec2(n.r * kc.x + n.a * kc.w, (0.55 * n.r - 0.6 * n.g) * kc.x + 0.7 * n.b * kc.z - 0.5 * n.a * kc.w) * 2.6; // (b runs along the course, only where a tool did: smooth stone must not look like brushed wood)
        surfSlope.xy += clamp(lean, -0.35, 0.35) * (1.0 - smoothstep(0.004, 0.01, max(surfF.x, surfF.y))) * (surfW.w + surfW.z);
      }
      trim *= 1.0 + dot(n, vec4(0.05, 0.05, 0.02, 0.03));
      grime += 0.5 * n.g;
    }

    // slow drift of tone over many metres, and a tint of its own for every building
    float drift = sin(surfP.x * 0.41 + surfSeed * 40.0 + 1.7 * sin(surfP.y * 0.33 + surfSeed * 9.0)) * sin(surfP.y * 0.57 + 1.3 * sin(surfP.x * 0.21));
    vec3 tint = 1.0 + kd.z * ((fract(surfSeed * 13.7) - 0.5) * 0.09 + (fract(surfSeed * 29.3) - 0.5) * vec3(0.05, 0.0, -0.06) + 0.03 * drift);

    // weathering. Upright faces: a dirty, damp foot, soot and streaks from the top, streaks from the sills
    float high = dot(surfB, vec3(0.0, 1.0, 0.0)) > 0.999 ? surfP.y : cameraPosition.y + dot((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, surfE);
    float up = high - surfFoot, down = surfTop - high;
    float dirt = 0.0;
    if (abs(surfN.y) < 0.3) {
      // rain finds the same few paths: noise across the wall, stretched down it
      float s = surfP.x * 7.0 + surfSeed * 50.0, si = floor(s), sf = s - si;
      float run = mix(surfHash(vec2(si, 3.0)), surfHash(vec2(si + 1.0, 3.0)), sf * sf * (3.0 - 2.0 * sf));
      run = mix(smoothstep(0.35, 0.95, run), 0.34, smoothstep(0.05, 0.2, surfF.x));
      float splash = 1.0 - smoothstep(0.05, 0.75, up + 0.35 * (grime - 0.5) + 0.12 * run);
      dirt += (surfFoot < 1.5 ? 0.2 : 0.08) * splash;
      surfAO *= 1.0 - 0.42 * exp(-4.0 * max(up, 0.0));
      float soot = 1.0 - smoothstep(0.0, 1.6, down);
      dirt += soot * soot * (0.1 + 0.16 * run);
      surfAO *= 1.0 - 0.3 * exp(-3.5 * max(down, 0.0));
      #ifdef USE_MAP
      if (surfM.a > 0.004) {
        float below = (1.0 - surfM.a) * ${(LEDGE_ROWS / 64).toFixed(5)} * surfDim.y; // metres under a painted sill
        dirt += surfM.a * surfM.a * 0.3 * run;
        surfAO *= 1.0 - 0.3 * exp(-14.0 * below) * surfW.w;
        float drop = clamp(0.055 * max(surfL.y, 0.0) / max(surfL.z, 0.1), 0.0, 0.35);
        surfSun *= 1.0 - 0.75 * surfW.w * surfOverlap(below, max(surfF.y, 0.004), -1.0, drop) * (1.0 - smoothstep(0.02, 0.09, surfF.y));
      }
      #endif
    } else if (surfN.y < -0.5) {
      surfAO *= 0.82; // a soffit
      dirt += 0.06;
    } else if (surfN.y > 0.5) {
      dirt += 0.07 * grime; // dust and lichen on sills and copings
    }
    #ifndef USE_MAP
    if (full && surfN.y > 0.12 && (kd.w > 0.0 || surfK == ${SURFACE_KIND.seam} || surfK == ${SURFACE_KIND.copper} || surfK == ${SURFACE_KIND.membrane} || surfK == ${SURFACE_KIND.gravel})) { // a roof
      bool level = surfN.y > 0.97;
      vec2 size = level ? vec2(1.0 / 17.0) : vec2(1.0 / 2.6, 1.0 / 15.0); // down a slope everything is drawn out
      float wash = best ? textureGrad(surfNoise, surfP * size + surfSeed * 5.0, surfPx * size, surfPy * size).g * 2.0 - 1.0 : 0.35 * drift;
      if (level) { // puddles that dried: a dark floor, a pale rim of dust
        float pool = smoothstep(0.1, 0.2, wash);
        wall *= 1.03 - 0.13 * pool + 0.09 * pool * (1.0 - smoothstep(0.2, 0.27, wash));
      } else {
        wall *= 1.0 + (surfK == ${SURFACE_KIND.copper} ? 0.3 : 0.13) * wash;
        if (kd.w > 0.0) { // moss and lichen, thickest where the sun does not come (north is -z)
          float moss = smoothstep(0.05, 0.85, wash - 0.25 * surfN.z - 0.1 + 0.3 * (fract(id * 31.7) - 0.5));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 1.0, 0.6) * (0.02 + 0.32 * (diffuseColor.r + diffuseColor.g + diffuseColor.b)), 0.55 * moss);
        }
      }
    }
    #endif
    vec3 soil = 1.0 - kd.y * dirt * vec3(0.86, 0.94, 1.0);
    vec3 paint = 1.0 - 0.25 * dirt * vec3(0.9, 0.95, 1.0); // painted metal and wood stay cleaner

    #ifdef USE_MAP
    wall *= tint * soil;
    trim *= mix(vec3(1.0), tint, 0.5) * soil;
    diffuseColor.rgb *= wall * surfW.w + trim * surfW.z + paint * surfW.y + surfW.x;
    surfAO = mix(1.0, surfAO, stone + 0.6 * surfW.y);
    #else
    if (surfK == ${SURFACE_KIND.greens}) {
      vec3 P = cameraPosition + (vec4(surfE, 0.0) * viewMatrix).xyz, N = abs(surfN); // by the place in the world, so that two faces have one pattern
      vec2 p = N.y > max(N.x, N.z) ? P.xz : N.x > N.z ? P.zy : P.xy;
      float see = 1.0 - smoothstep(0.35, 0.9, min(length(surfEx), length(surfEy)) / 0.055);
      diffuseColor.rgb *= 1.25; surfAO = 1.0; surfSun = 1.0; surfSlope = vec3(0.0);
      bool blooms = diffuseColor.r > diffuseColor.g || diffuseColor.b > diffuseColor.g; // a cushion of flowers: green shows between them
      if (blooms && see <= 0.0) diffuseColor.rgb = mix(vec3(0.05, 0.1, 0.025), diffuseColor.rgb, 0.7);
      if (see <= 0.0) { if (!blooms) diffuseColor.rgb *= flMean; }
      else {
        vec2 lean; vec3 shade = flPlant(p, 0.055, lean), C = diffuseColor.rgb;
        if (blooms) {
          vec3 f = flBlossoms(p, 0.05); vec3 G = vec3(0.07, 0.14, 0.035) * shade;
          if (f.y > 0.0) { G = f.z > 0.5 ? vec3(0.35, 0.2, 0.03) : C * (0.75 + 0.6 * f.x) * (0.35 + 0.8 * f.y); lean *= 0.4; }
          diffuseColor.rgb = mix(mix(vec3(0.05, 0.1, 0.025), C, 0.7), G, see);
        } else diffuseColor.rgb = C * mix(flMean, shade, see) * (1.0 + 0.12 * (flHash(floor(p * 3.0)) - 0.5) * see);
        surfSlope = vec3(-0.7 * see * lean, 0.0);
      }
    }
    else if (surfK > ${SURFACE_KIND.glass_sheet} && surfK != ${SURFACE_KIND.mirror}) diffuseColor.rgb *= wall * tint * soil;
    else { surfAO = 1.0; surfSun = 1.0; surfSlope = vec3(0.0); }
    #endif
  }
`;

/**
 * Give a buildings material its surfaces. Falls back to the plain band-safe atlas lookup when the
 * tables are missing. The geometry needs addSurfaceAttributes().
 * @param {THREE.MeshLambertMaterial} material  with or without the facade atlas as `map`
 */
export function patchSurfaceMaterial(material, early = false) { // early: the tables are on their way (src/warm-up.js)
  if (!(ready || early) || !(material.map ? material.map.userData.atlasBands === ATLAS_BANDS : true)) {
    if (material.map) patchAtlasMaterial(material);
    return;
  }
  surfaceHooks.prepare?.(material);
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, surfaceUniforms, wallLightUniforms, surfaceHooks.uniforms);
    const put = (src, at, add, before = false) => {
      if (!src.includes(at)) throw new Error(`surface shader: ${at} is gone from three.js's Lambert shader`);
      return src.replace(at, () => (before ? `${add}\n${at}` : `${at}\n${add}`));
    };
    let v = shader.vertexShader, f = shader.fragmentShader;
    v = put(v, '#include <common>', /* glsl */ `
attribute vec4 surf;
uniform highp sampler2D surfLand;
uniform vec4 surfGate[${SURFACE_GATES * 2}];
flat varying vec4 vSurfT;
flat varying vec4 vSurfN;
varying float vSurfLow;
#ifdef USE_MAP
attribute vec4 wallDim;
uniform vec4 surfBand[${ATLAS_BANDS * 3}];
flat varying vec4 vSurfDim;
flat varying vec4 vSurfA;
flat varying vec4 vSurfB;
flat varying vec3 vSurfRow;
#endif
${surfaceHooks.vertexPars}`);
    v = put(v, '#include <normal_vertex>', /* glsl */ `
  {
    float a = ((surf.z * 256.0 + surf.w) / 65536.0 - 0.5) * 6.283185307179586;
    vSurfT = vec4(cos(a), 0.0, -sin(a), surf.x);
    vSurfN = vec4(normalize((vec4(transformedNormal, 0.0) * viewMatrix).xyz), surf.y / 255.0);
    ivec2 q = ivec2(floor((position.xz + 1.2 * normal.xz - vec2(${LAND_BOX[0].toFixed(2)}, ${LAND_BOX[1].toFixed(2)})) / ${LAND_STEP.toFixed(2)})), m = textureSize(surfLand, 0);
    m.y -= ${Math.ceil((BOATS[3] - BOATS[1]) / LAND_STEP)};
    ivec2 r = ivec2(floor((position.xz + 1.2 * normal.xz - vec2(${BOATS[0].toFixed(2)}, ${BOATS[1].toFixed(2)})) / ${LAND_STEP.toFixed(2)}));
    if (r.x >= 0 && r.y >= 0 && r.x < ${Math.ceil((BOATS[2] - BOATS[0]) / LAND_STEP)} && r.y < ${Math.ceil((BOATS[3] - BOATS[1]) / LAND_STEP)}) vSurfLow = texelFetch(surfLand, r + ivec2(0, m.y), 0).r;
    else vSurfLow = q.x < 0 || q.y < 0 || q.x >= m.x || q.y >= m.y ? 0.0 : texelFetch(surfLand, q, 0).r;
    #ifdef USE_MAP
    int b = int(surf.x + 0.5) * 3;
    vSurfDim = wallDim * 128.0;
    vSurfA = surfBand[b];
    vSurfB = surfBand[b + 1];
    vSurfRow = surfBand[b + 2].xyz;
    #endif
  }
${surfaceHooks.vertex}`);
    // A shade sheet hangs 1.3 m over the floor, also over recesses and passages one can walk into: from a camera below it, it was a
    // black ceiling. The picture leaves it out; the shadow map has a material of its own and keeps it.
    v = put(v, '#include <begin_vertex>', `#ifndef USE_MAP\n  if (normal.y < -0.99 && abs(surf.x - ${SURFACE_KIND.shade.toFixed(1)}) < 0.5) transformed = vec3(0.0);\n#endif
  // the shut door in a hole one looks out through: all of it into one line under the threshold and behind the wall, so nothing of it has a face left
  for (int i = 0; i < ${SURFACE_GATES * 2}; i += 2) {
    vec4 g = surfGate[i], o = surfGate[i + 1];
    if (o.w < 0.5) break;
    vec3 q = position - g.xyz;
    float d = dot(q.xz, o.xy);
    float e = abs(dot(q.xz, vec2(-o.y, o.x))), at = mod(o.w, 8.0) - 1.5; // (and a little beside the hole, where something of them reaches there: folded() of tools/bake_front_doors.mjs)
    float pad = floor(o.w / 8.0), deep = step(64.0, pad); pad = (pad - 64.0 * deep) * 0.001;
    if (d > at && d < (at > -0.45 ? at + 0.22 : 0.4) && q.y > 0.03 && q.y < g.w && (e < o.z || e < o.z + pad && (deep > 0.5 || d < at + 0.009))) { transformed.xz -= o.xy * (d + 0.5); transformed.y = g.y - 0.1; }
  }`);
    f = put(f, '#include <lights_lambert_pars_fragment>', `${pars}\n${LEAVES_GLSL}\n${WALL_LIGHT_GLSL}\n${surfaceHooks.pars}`);
    f = f.replace('#include <map_fragment>', () => body);
    f = put(f, '#include <normal_fragment_maps>', `  normal = normalize(normal - surfSlope.x * surfTv - surfSlope.y * surfBv);\n${surfaceHooks.glass}`);
    f = put(f, '#include <lights_fragment_end>', `  reflectedLight.indirectDiffuse *= surfAO;\n  reflectedLight.directDiffuse *= surfSun;
  if (wallLightOn > 0.0) reflectedLight.directDiffuse += diffuseColor.rgb * wallLights(cameraPosition + (vec4(surfE, 0.0) * viewMatrix).xyz, surfN);
${surfaceHooks.after}`);
    shader.vertexShader = v;
    shader.fragmentShader = f;
  };
  material.customProgramCacheKey = () => `surface-${ATLAS_BANDS}-${surfaceHooks.key}`;
}
