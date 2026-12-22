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
// no relief), 2 the full one.
//
// For the glass shader (src/building-glass.js): see surfaceHooks and SURFACE GLSL below.

import * as THREE from 'three';
import { WALL_LIGHT_GLSL, wallLightUniforms } from './wall-lights.js';
import { ANISOTROPY, ATLAS_BANDS, atlasLookupGlsl, halve, maxTextureSize, patchAtlasMaterial } from './atlas.js';
import { toWorld } from './frame.js';
import { FANCY, LAYER, LOOK, PHOTO } from './look.js';


const TABLES_URL = '/models/facade-surface.bin';
const FOOTPRINTS_URL = '/data/building-footprints.json';

// ---- kinds of surface ------------------------------------------------------------------------
// Metres. h, l: course height and unit length between joint centres (0: no such joint); jh, jl:
// joint widths; off: how far alternate courses are shifted (in units; -1: at random, as ashlar);
// tone: spread of the units' brightness; relief: how deep the joints are cut (negative: a raised
// seam); joint: colour of the joints over the wall's average, where the atlas doesn't say; tile:
// size of the grain's repeat; grain: strength of [fine grain, mottling, tooling along the course,
// pits and stones]; dirt: how much weathering it takes; tint: how much of the per-building tint.
// `glass` and `none` are left alone. The numbers are the shader's ids; add new kinds at the end.
const kind = (k) => ({ h: 0, l: 0, jh: 0, jl: 0, off: 0, tone: 0, relief: 0, joint: 0.7, tile: 1, grain: [0, 0, 0, 0], dirt: 1, tint: 1, ...k });
const BRICK = { h: 0.0677, l: 0.213, jh: 0.0105, jl: 0.01, off: 0.5, tone: 0.15, relief: 0.0045, tile: 0.8, grain: [0.07, 0.06, 0, 0.05] };
const KINDS = {
  none: kind({ dirt: 0, tint: 0 }),
  glass: kind({ dirt: 0, tint: 0 }),            // windows: a room behind
  glass_sheet: kind({ dirt: 0, tint: 0 }),      // railings and canopies: nothing behind
  // masonry
  brick: kind(BRICK),                           // running bond
  brick_old: kind(BRICK),                       // running, Flemish or common bond, by building
  ashlar: kind({ h: 0.406, l: 0.84, jh: 0.005, jl: 0.005, off: -1, tone: 0.035, relief: 0.002, joint: 0.72, grain: [0.045, 0.045, 0.03, 0.02] }),
  ashlar_large: kind({ h: 0.61, l: 1.42, jh: 0.006, jl: 0.006, off: -1, tone: 0.028, relief: 0.002, joint: 0.74, grain: [0.045, 0.045, 0.025, 0.02] }),
  block: kind({ h: 0.38, l: 0.56, jh: 0.005, jl: 0.005, off: 0.5, tone: 0.035, relief: 0.002, joint: 0.72, grain: [0.035, 0.05, 0, 0.02] }),
  sandstone: kind({ h: 0.3, l: 0.62, jh: 0.007, jl: 0.007, off: -1, tone: 0.08, relief: 0.003, joint: 0.72, grain: [0.06, 0.06, 0.05, 0.02] }),
  rustic: kind({ h: 0.45, l: 1.05, jh: 0.024, jl: 0.02, off: 0.5, tone: 0.03, relief: 0.012, joint: 0.55, grain: [0.045, 0.045, 0.03, 0.02] }),
  granite: kind({ h: 0.46, l: 1.1, jh: 0.007, jl: 0.007, off: -1, tone: 0.05, relief: 0.003, joint: 0.66, tile: 0.7, grain: [0.13, 0.04, 0, 0.16] }),
  brownstone: kind({ h: 0.4, l: 0.8, jh: 0.004, jl: 0.004, off: -1, tone: 0.05, relief: 0.0018, joint: 0.7, grain: [0.05, 0.07, 0.07, 0.03] }),
  rockface: kind({ h: 0.28, l: 0.52, jh: 0.014, jl: 0.013, off: -1, tone: 0.08, relief: 0.014, joint: 0.58, tile: 0.9, grain: [0.09, 0.2, 0, 0.08] }),
  // concrete
  boards: kind({ h: 0.145, l: 2.4, jh: 0.0045, jl: 0.004, off: -1, tone: 0.045, relief: 0.0016, joint: 0.74, tile: 1.3, grain: [0.035, 0.05, 0.09, 0.03] }),
  precast: kind({ h: 1.65, l: 2.9, jh: 0.014, jl: 0.014, off: 0, tone: 0.025, relief: 0.006, joint: 0.5, tile: 1.3, grain: [0.05, 0.06, 0, 0.05] }),
  aggregate: kind({ tile: 0.8, joint: 0.7, grain: [0.09, 0.05, 0, 0.2] }),
  stucco: kind({ tile: 0.9, grain: [0.05, 0.05, 0, 0.02] }),
  // cladding
  terracotta: kind({ h: 0.3, l: 1.2, jh: 0.01, jl: 0.01, off: 0, tone: 0.06, relief: 0.006, joint: 0.45, grain: [0.03, 0.04, 0.04, 0], dirt: 0.6 }),
  clapboard: kind({ h: 0.115, l: 3.6, jh: 0.009, jl: 0.003, off: -1, tone: 0.02, relief: 0.007, joint: 0.42, grain: [0.01, 0.02, 0.05, 0], dirt: 0.7 }),
  ribbed: kind({ l: 0.24, jl: 0.05, relief: 0.012, joint: 0.8, grain: [0.01, 0.03, 0, 0], dirt: 0.5 }),
  seam: kind({ l: 0.42, jl: 0.022, relief: -0.012, joint: 1.12, tile: 1.6, grain: [0.02, 0.05, 0, 0], dirt: 0.4 }),
  copper: kind({ l: 0.42, jl: 0.022, relief: -0.012, joint: 1.1, tile: 1.6, grain: [0.05, 0.14, 0, 0.04], dirt: 0.3 }),
  panel: kind({ h: 1.2, l: 1.5, jh: 0.008, jl: 0.008, off: 0, tone: 0.02, relief: 0.004, joint: 0.5, tile: 2, grain: [0.012, 0.03, 0, 0], dirt: 0.5 }),
  // roofs
  slate: kind({ h: 0.19, l: 0.25, jh: 0.007, jl: 0.004, off: 0.5, tone: 0.16, relief: 0.006, joint: 0.5, tile: 0.8, grain: [0.06, 0.08, 0.05, 0], dirt: 0.2 }),
  gravel: kind({ tile: 1.1, grain: [0.22, 0.1, 0, 0.3], dirt: 0 }),
  membrane: kind({ h: 2.1, l: 11, jh: 0.03, jl: 0.03, off: -1, tone: 0.04, relief: 0.002, joint: 0.82, tile: 2.3, grain: [0.03, 0.09, 0, 0.03], dirt: 0 }),
  // pieces: no joints, so a sill or a cornice doesn't get cut at random
  trim_stone: kind({ joint: 0.8, grain: [0.05, 0.05, 0.03, 0.02] }),
  trim_brown: kind({ joint: 0.8, grain: [0.05, 0.07, 0.07, 0.03] }),
  trim_concrete: kind({ joint: 0.8, tile: 1.3, grain: [0.05, 0.06, 0, 0.06] }),
  trim_granite: kind({ tile: 0.7, grain: [0.13, 0.04, 0, 0.16] }),
  painted: kind({ tile: 1.6, grain: [0.012, 0.03, 0, 0], dirt: 0.35, tint: 0.3 }),
  metal: kind({ tile: 1.6, grain: [0.015, 0.035, 0, 0], dirt: 0.4, tint: 0 }),
  wood: kind({ l: 0.14, jl: 0.005, relief: 0.003, joint: 0.55, tone: 0.06, tile: 1.3, grain: [0.03, 0.05, 0.05, 0], dirt: 0.4, tint: 0 }),
  paving: kind({ tile: 0.9, grain: [0.07, 0.07, 0, 0.08], dirt: 0, tint: 0 }),
  trim_brick: kind({ tile: BRICK.tile, grain: BRICK.grain }), // bricks modelled one by one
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
  photonics_deck: 'trim_concrete', photonics_deck_soffit: 'trim_concrete', photonics_deck_floor: 'paving', photonics_deck_core: 'none',
  myles_gfrc: 'precast', morse_booth_uhpc: 'trim_concrete', morse_booth_uhpc_dk: 'trim_concrete', named_pbr_screen: 'terracotta',
  ord_brownstone: 'rockface', blk_granite: 'granite', chapel_step: 'trim_granite', morse_vine: 'none', morse_vine_dk: 'none',
  roof_gravel: 'gravel', roof_dark: 'membrane', roof_light: 'membrane', roof_green: 'none', roof_metal: 'seam', roof_copper: 'copper',
  slate: 'slate', slate_grey: 'slate', chapel_slate: 'slate', copper: 'copper', copper_green: 'copper', morse_copper: 'copper',
  row_copper: 'copper', myles_copper: 'panel', fin_sand: 'panel', fin_rust: 'panel', cds_russet: 'panel', cds_soffit: 'panel',
  penthouse: 'panel', cds_pent: 'panel', mech: 'panel', shops_rtu: 'panel', photonics_hvac: 'panel', morse_booth_alu: 'panel',
  morse_booth_alu_warm: 'panel', morse_booth_alu_cool: 'panel', morse_booth_ipe: 'wood', water_tank: 'wood', door: 'painted',
  gsu_paving: 'paving', row_area: 'paving', shops_floor: 'paving', kenmore_stucco: 'stucco', glass_rail: 'glass_sheet',
  kenmore_glass_under: 'glass_sheet', photonics_glass: 'glass', trim_white: 'painted', trim_brown: 'trim_brown', trim_metal: 'metal',
  grass: 'none', seat_green: 'none', pole_yellow: 'none', board_black: 'none', cds_gap: 'none', cas_void: 'none', cds_terrace: 'none',
};
const RULES = [
  [/shrub|vine|grass|plant|soil|leaf_green|ivy|awning|fabric|sign|banner|fascia|void|lamp|light|panel_blank/, 'none'],
  [/glass_(rail|sheet|canopy|under)|canopy_glass/, 'glass_sheet'],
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
// ?look=photo: which photographed material a kind of wall takes, and how: [layer, size of the picture (m),
// strength of its colour, strength of its relief]. Brick brings its own courses and mortar (20 courses
// a picture, so 1.354 m keeps the model's 67.7 mm course); stone keeps the drawn joints and takes only
// its grain, from another place of the picture for every block.
const LOOK_WALL = {
  brick: ['brick', 1.354, 1, 0.9], brick_old: ['brick_old', 1.354, 1, 0.9], trim_brick: ['brick', 1.354, 0.3, 0.3],
  ashlar: ['limestone', 1.9, 0.75, 0.7], ashlar_large: ['limestone', 1.9, 0.75, 0.7], block: ['limestone', 1.9, 0.75, 0.7], sandstone: ['limestone', 1.7, 0.9, 0.8], rustic: ['limestone', 1.9, 0.8, 0.8], trim_stone: ['limestone', 1.5, 0.7, 0.6],
  brownstone: ['brownstone', 1.7, 0.9, 0.7], rockface: ['brownstone', 1.6, 0.8, 0.8], trim_brown: ['brownstone', 1.7, 0.85, 0.6],
  granite: ['granite', 0.7, 0.8, 0.3], trim_granite: ['granite', 0.7, 0.8, 0.3],
  boards: ['concrete', 2.4, 0.9, 0.7], precast: ['concrete', 2.4, 0.8, 0.6], aggregate: ['asphalt', 1.2, 0.5, 0.7], stucco: ['concrete', 1.9, 0.6, 0.7], trim_concrete: ['concrete', 1.9, 0.8, 0.6], paving: ['concrete', 1.8, 0.9, 0.7],
  slate: ['slate', 0, 0, 0], gravel: ['asphalt', 1.0, 1.2, 1], membrane: ['asphalt', 2.0, 0.5, 0.4],
  painted: ['metal', 1.3, 0.22, 0.4], metal: ['metal', 1.3, 0.6, 0.5], panel: ['metal', 1.9, 0.6, 0.4], ribbed: ['metal', 1.7, 0.6, 0.3], seam: ['metal', 1.7, 0.7, 0.4], copper: ['metal', 1.5, 1, 0.5],
};
const lookWall = KIND_NAMES.map((n) => { const k = LOOK_WALL[n]; return k && k[1] ? new THREE.Vector4(LAYER[k[0]], k[1], k[2], k[3]) : new THREE.Vector4(0, 1, 0, 0); });
const IS_BRICK = `(surfK == ${SURFACE_KIND.brick} || surfK == ${SURFACE_KIND.brick_old})`;

const kindTable = [];
for (const n of KIND_NAMES) {
  const k = KINDS[n];
  kindTable.push(
    new THREE.Vector4(k.h || 1e4, k.l || 1e4, k.jh, k.jl),
    new THREE.Vector4(k.off, k.tone, k.relief, k.tile),
    new THREE.Vector4(...k.grain),
    new THREE.Vector4(k.joint, k.dirt, k.tint, 0),
  );
}
const zeros = (n) => Array.from({ length: n }, () => new THREE.Vector4());
/** Shared by every patched material; the glass shader may read them too. */
export const surfaceUniforms = {
  surfLevel: { value: 2 },          // 0 off, 1 cheap, 2 full
  surfKind: { value: kindTable },   // 4 vec4 per kind
  surfBand: { value: zeros(ATLAS_BANDS * 3) }, // per band: slot A, slot B (kind, joint rgb), then (B's first and last row / 64, softness, windows)
  surfMask: { value: null },        // the class image: r glass, g frame, b trim, rest wall; a: 1 under a sill, falling to 0 LEDGE_ROWS lower
  ...(PHOTO ? { lookWall: { value: lookWall } } : {}),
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
  if (q !== null && q !== '') forced = Math.max(0, Math.min(2, Number(q) || 0));
} catch { /* no location under node */ }
if (forced !== null) surfaceUniforms.surfLevel.value = forced;

/** Match the quality preset: the low one gets the cheap path. ?surface= wins. */
export function setSurfaceQuality(preset) {
  surfaceUniforms.surfLevel.value = forced ?? (preset === 'low' ? 1 : 2);
}

// ---- loading ------------------------------------------------------------------------------------
/** Fetch the tables and the footprints. Never rejects: without them the walls are drawn plain. */
export async function loadSurface() {
  const get = (url, as) => fetch(url).then((r) => (r.ok ? r[as]() : null)).catch(() => null);
  const [bin, feet] = await Promise.all([get(TABLES_URL, 'arrayBuffer'), get(FOOTPRINTS_URL, 'json')]);
  try {
    let bytes = new Uint8Array(bin ?? []);
    if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
      bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    }
    setSurfaceTables(bytes);
  } catch (err) {
    console.warn('[surface] facade-surface.bin unreadable, walls stay plain:', err);
  }
  if (feet) buildingIndex = indexFootprints(feet); // (after the tables: they say which are homes)
}

const LEDGE_ROWS = 20; // rows of a band's 64 over which the mask's alpha falls from 1 to 0 below a sill

/** Decode facade-surface.bin (inflated bytes; format: write_surface_bin in the generator). */
export function setSurfaceTables(bytes) {
  if (bytes.length < 8 || String.fromCharCode(...bytes.subarray(0, 4)) !== 'SRF1') throw new Error('not a surface file');
  const jl = new DataView(bytes.buffer, bytes.byteOffset).getUint32(4, true);
  const head = JSON.parse(new TextDecoder().decode(bytes.subarray(8, 8 + jl)));
  if (head.bands !== ATLAS_BANDS) throw new Error(`${head.bands} bands, expected ${ATLAS_BANDS}`);
  const { width: w, height: h, cell } = head;
  const cls = bytes.subarray(8 + jl, 8 + jl + w * h);
  if (cls.length !== w * h) throw new Error('short class image');
  homes = new Set(head.homes);
  Object.assign(surfaceRects, { cell, windows: head.windows, openings: head.openings, glazing: head.glazing, ledges: head.ledges });

  // class image -> coverage per class, so it can be filtered and mipmapped like a colour
  const px = new Uint8ClampedArray(w * h * 4);
  const soft = new Uint8Array(ATLAS_BANDS);
  const bh = h / ATLAS_BANDS;
  for (let i = 0; i < cls.length; i++) {
    const v = cls[i];
    if (v === 0) continue;
    const a = v & 3, share = v >> 4;
    if (a) px[i * 4 + a - 1] = 255 - share * 17;
    if (share) {
      const b = (v >> 2) & 3;
      if (b) px[i * 4 + b - 1] += share * 17;
      soft[Math.floor(i / w / bh)] = 1;
    }
  }
  const sx = w / cell[0], sy = bh / cell[1];
  for (const [band, list] of Object.entries(head.ledges)) {
    for (const [x0, x1, y] of list) {
      for (let r = Math.round(y * sy); r < Math.min(bh, (y + LEDGE_ROWS) * sy); r++) {
        const v = 255 * (1 - (r + 0.5 - y * sy) / (LEDGE_ROWS * sy));
        for (let c = Math.round(x0 * sx); c < Math.round(x1 * sx); c++) {
          const o = ((Number(band) * bh + r) * w + c) * 4 + 3;
          if (px[o] < v) px[o] = v;
        }
      }
    }
  }
  let level = { data: px, width: w, height: h };
  const limit = maxTextureSize();
  while ((level.width > limit || level.height > limit) && (level.height / ATLAS_BANDS) % 2 === 0) level = halve(level.data, level.width, level.height);
  const levels = [level];
  while (level.height / ATLAS_BANDS >= 2 && level.height % (2 * ATLAS_BANDS) === 0) levels.push((level = halve(level.data, level.width, level.height)));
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
  surfaceUniforms.surfNoise.value ??= makeNoise();
  ready = true;
}

/** 512 x 512 tiling grain. Each channel averages 0.5, so it vanishes with distance on its own. */
function makeNoise(n = 512) {
  let s = 0x9e3779b9;
  const rnd = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const m = n - 1, ch = [0, 1, 2, 3].map(() => new Float32Array(n * n));
  const lattice = (cx, cy) => { // smooth value noise on a cx x cy lattice
    const g = Float32Array.from({ length: cx * cy }, () => rnd() * 2 - 1);
    const f = (t) => t * t * (3 - 2 * t);
    return (x, y) => {
      const u = (x * cx) / n, v = (y * cy) / n, i = Math.floor(u), j = Math.floor(v), a = f(u - i), b = f(v - j);
      const i1 = (i + 1) % cx, j1 = (j + 1) % cy;
      return (g[j * cx + i] * (1 - a) + g[j * cx + i1] * a) * (1 - b) + (g[j1 * cx + i] * (1 - a) + g[j1 * cx + i1] * a) * b;
    };
  };
  const fine = lattice(256, 256), b1 = lattice(8, 8), b2 = lattice(20, 20), b3 = lattice(52, 52), s1 = lattice(6, 128), s2 = lattice(14, 256);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const i = y * n + x;
      ch[0][i] = 0.75 * fine(x, y) + 0.5 * (rnd() * 2 - 1);
      ch[1][i] = 0.55 * b1(x, y) + 0.5 * b2(x, y) + 0.35 * b3(x, y);
      ch[2][i] = 0.8 * s1(x, y) + 0.6 * s2(x, y);
    }
  }
  for (let k = 0; k < 2600; k++) { // stones and pits: soft discs, two dark to one pale
    const cx = rnd() * n, cy = rnd() * n, r = 1.2 + 2.6 * rnd() * rnd(), v = rnd() < 0.67 ? -1 : 0.9;
    for (let y = Math.floor(cy - r); y <= cy + r; y++) {
      for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d < r) ch[3][(y & m) * n + (x & m)] = v * Math.min(1, (r - d) * 1.2);
      }
    }
  }
  const data = new Uint8Array(n * n * 4);
  ch.forEach((a, c) => {
    let mean = 0;
    for (const v of a) mean += v;
    mean /= a.length;
    for (let i = 0; i < a.length; i++) data[i * 4 + c] = Math.max(0, Math.min(255, Math.round(127.5 + 127.5 * (a[i] - mean))));
  });
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = FANCY ? 8 : 4;
  t.needsUpdate = true;
  return t;
}

// ---- which building, and which way its walls run ------------------------------------------------
let buildingIndex = null, homes = new Set();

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
  return {
    seed, axis,
    at(x, z) {
      const c = Math.floor(x - x0), r = Math.floor(z - z0);
      return c >= 0 && r >= 0 && c < w && r < h ? grid[r * w + c] - 1 : -1;
    },
  };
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
 * @returns {[number, number]}  building 1..255, direction in 1/65536 turns
 */
export function wallNumbers(x, z, nx, nz) {
  const b = buildingIndex ? buildingIndex.at(x - nx * 0.3, z - nz * 0.3) : -1;
  return [b >= 0 ? buildingIndex.seed[b] : 1, turns(wallAngle(b, Math.atan2(nx, nz)))];
}
const turns = (angle) => Math.round((angle / (2 * Math.PI) + 0.5) * 65536) & 65535;

const DIM = 65535 / 128; // wallDim: metres, 0..128
/**
 * Add the surface attributes to a merged geometry (flat faces with vertices of their own):
 *   surf     Uint8 x 4    kind id (plain) or atlas band (textured); a number 1..255 per building, even
 *                         for homes;
 *                         the wall's direction in 1/65536 turns, high byte then low byte
 *   wallDim  Uint16 x 4   textured only, normalised, times 128 m: width of a bay (one u), height of
 *                         a storey (one band), and the height where this wall starts and ends
 * @param {THREE.BufferGeometry} geometry  position, normal, index and, when textured, uv
 * @param {Array<[number, number, number]>} ranges  [first vertex, count, surfaceClass(name)]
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
    const ang = flat ? (bi >= 0 ? buildingIndex.axis[bi] : 0) : wallAngle(bi, Math.atan2(nx, nz));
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
${PHOTO ? `uniform vec4 lookWall[${KIND_NAMES.length}];` : ''}
uniform int surfLevel;
uniform vec4 surfKind[${KIND_NAMES.length * 4}];
uniform sampler2D surfNoise;
flat varying vec4 vSurfT;
flat varying vec4 vSurfN;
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
  float e = max(0.5 * w, 0.0018), b = max(w, 0.003);
  return -k * (surfInside(r + e, d, b) - surfInside(r - e, d, b)) / (2.0 * e);
}

/**
 * Courses of units with joints. p: metres on the wall, f: size of the pixel. mul: colour over the
 * wall's average; slope: tilt of the surface; sun: how much direct light the recessed joints get;
 * id: a number per unit.
 */
void surfMasonry(int k, vec3 joint, vec2 p, vec2 f, vec3 L, float seed, bool full,
                 out vec3 mul, out vec2 slope, out float sun, out float id) {
  vec4 a = surfKind[k * 4], b = surfKind[k * 4 + 1];
  float H = a.x, len = a.y, relief = b.z;
  float row = floor(p.y / H);
  float ry = p.y - H * floor(p.y / H + 0.5);
  float x = p.x, col, rx, shareX;
  float bond = fract(seed * 7.31);
  bool flemish = k == ${SURFACE_KIND.brick_old} && bond < 0.34;
  if (k == ${SURFACE_KIND.brick_old} && bond > 0.67 && mod(row, 6.0) == 0.0) { len *= 0.5; x += 0.25 * a.y; } // common bond: a course of headers
  if (flemish) { // stretcher, header, stretcher ..., each header over the middle of a stretcher
    len = 0.3195;
    x += mod(row, 2.0) * 0.5 * len;
    col = floor(x / len);
    float q = x - len * col;
    rx = q < 0.1065 ? q : q < 0.26625 ? q - 0.213 : q - len;
    col = 2.0 * col + step(0.213, q);
    shareX = 2.0 * a.w / len;
  } else {
    x += len * (b.x < 0.0 ? surfHash(vec2(row, seed * 91.0)) : b.x * mod(row, 2.0));
    col = floor(x / len);
    rx = x - len * floor(x / len + 0.5);
    shareX = a.w / len;
  }
  float shareY = a.z / H;
  // the pattern gives way to its average as the pixel grows to the size of a unit
  float fy = smoothstep(0.45, 1.0, f.y / H), fx = max(smoothstep(0.45, 1.0, f.x / len), fy);
  float cy = mix(surfOverlap(ry, f.y, -0.5 * a.z, 0.5 * a.z), shareY, fy);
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
  unit *= 1.0 + b.y * vis * (t * vec3(1.0, 0.86, 0.78) + (id2 - 0.5) * vec3(0.25, -0.05, -0.2));
  mul = mix(unit, joint, cov);
  slope = vec2(0.0);
  sun = 1.0;
  if (full) {
    slope.y = surfEdge(ry, a.z, relief, f.y) * (1.0 - fy);
    slope.x = surfEdge(rx, a.w, relief, f.x) * (1.0 - fx) * (1.0 - cy);
    slope += (vec2(id2, fract(id * 91.7)) - 0.5) * 0.035 * vis * step(0.03, b.y);
    slope = clamp(slope, -1.3, 1.3);
    // the upper edge throws its shadow into the joint, the side edges into the head joints
    float reach = max(relief, 0.0) / max(L.z, 0.12);
    float sy = min(reach * max(L.y, 0.0), a.z);
    float shade = surfOverlap(ry, f.y, 0.5 * a.z - sy, 0.5 * a.z) * (1.0 - fy);
    float side = cx * min(reach * abs(L.x), a.w) / max(a.w, 1e-4) * (1.0 - fx);
    sun = 1.0 - 0.8 * max(shade, side);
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
  float surfFoot = surfDim.z, surfTop = surfDim.w;
#else
  int surfK = int(vSurfT.w + 0.5);
  vec4 surfW = surfK == ${SURFACE_KIND.glass} || surfK == ${SURFACE_KIND.glass_sheet} ? vec4(1.0, 0.0, 0.0, 0.0) : vec4(0.0, 0.0, 0.0, 1.0);
  vec3 surfJoint = vec3(surfKind[surfK * 4 + 3].x);
  if (surfK == ${SURFACE_KIND.brick} || surfK == ${SURFACE_KIND.brick_old}) {
    // plain brick has no painted joint colour: a pale mortar taking after the brick, as bright and as
    // tinted as the mortar of the painted bands is beside theirs (kit.py _mortar() is the same)
    vec3 c = max(vColor.rgb, 0.003);
    float m = max(c.r, max(c.g, c.b));
    surfJoint = (0.1 + 0.95 * m) * pow(c / m, vec3(0.3333)) / c;
  }
  float surfFoot = 0.0, surfTop = 128.0;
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

  if (surfLevel > 0 && surfW.x < 0.99) {
    bool full = surfLevel > 1;
    vec4 kc = surfKind[surfK * 4 + 2], kd = surfKind[surfK * 4 + 3];
    vec4 unit = surfKind[surfK * 4];
    float stone = surfW.w + surfW.z;             // what weathers
    vec3 wall = vec3(1.0);
${PHOTO ? '    vec4 pic = lookWall[surfK];' : ''}
    float id = 0.0;
    #ifdef USE_MAP
    if (surfK == ${SURFACE_KIND.precast}) { // panel joints on the bay and storey lines
      vec2 cell = vec2(vMapUv.x, 1.0 - surfCell.y) * surfDim.xy;
      vec2 r = vec2(cell.x - surfDim.x * floor(vMapUv.x + 0.5), min(cell.y, surfDim.y - cell.y));
      vec2 d = unit.zw;
      float c = max(surfOverlap(r.x, surfF.x, -0.5 * d.y, 0.5 * d.y) * (1.0 - smoothstep(0.2, 0.6, surfF.x / surfDim.x)),
                    surfOverlap(r.y, surfF.y, -0.5 * d.x, 0.5 * d.x) * (1.0 - smoothstep(0.2, 0.6, surfF.y / surfDim.y)));
      wall = mix(vec3(1.0), surfJoint, c);
      id = surfHash(vec2(floor(vMapUv.x), floor(surfP.y / surfDim.y)) + surfSeed * 31.0);
      wall *= 1.0 + surfKind[surfK * 4 + 1].y * (2.0 * id - 1.0) * (1.0 - smoothstep(0.3, 0.9, surfF.x / surfDim.x));
    } else
    #endif
    if (${PHOTO ? `!${IS_BRICK} && ` : ''}surfW.w > 0.01 && unit.z + unit.w > 0.0 && surfF.y < unit.x && (surfF.x < unit.y || unit.x < 100.0)) { // near enough to tell the units apart
      vec2 slope;
      surfMasonry(surfK, surfJoint, surfP, surfF, surfL, surfSeed, full, wall, slope, surfSun, id);
      surfSlope.xy = slope * surfW.w;
      surfSun = mix(1.0, surfSun, surfW.w);
    }
    if (surfK == ${SURFACE_KIND.boards} && surfF.x < 0.05) { // the holes the form ties left
      vec2 q = surfP + vec2(0.3, 0.42);
      q -= vec2(1.2, 0.87) * floor(q / vec2(1.2, 0.87) + 0.5);
      float d = length(q), w = max(surfF.x, surfF.y);
      float hole = clamp((0.0135 - d) / w + 0.5, 0.0, 1.0) * min(1.0, 0.03 / w);
      wall *= 1.0 - 0.6 * hole;
      surfSlope.y += hole * clamp(q.y / 0.0135, -1.0, 1.0) * 0.5 * surfW.w;
    }

    float grime = 0.5;
    vec3 trim = vec3(1.0);
${PHOTO ? `
    lookF0 = 0.03; lookRough = 0.9;
    if (pic.z > 0.0) {
      vec2 s; float r;
      vec2 off = ${IS_BRICK} ? vec2(floor(surfSeed * 6.0) * 0.6, 0.0) : vec2(id * 7.0 + surfSeed * 3.0, id * 3.0);
      vec3 k = lookMat(int(pic.x + 0.5), surfP / pic.y + off, surfPx / pic.y, surfPy / pic.y, s, r);
      // a red brick's colours suit red walls only: a buff one takes just the light and dark of it
      k = mix(vec3(dot(k, vec3(0.3333))), k, ${IS_BRICK} ? smoothstep(1.7, 3.2, diffuseColor.r / max(diffuseColor.g, 0.001)) : 0.8);
      wall *= max(mix(vec3(1.0), k, pic.z), 0.0);
      vec3 t = mix(vec3(1.0), ${IS_BRICK} ? lookMat(${LAYER.limestone}, surfP / 1.5, surfPx / 1.5, surfPy / 1.5, s, r) : k, 0.7);
      trim *= t;
      surfSlope.xy += s * pic.w * (stone + 0.5 * surfW.y);
      lookRough = clamp(r, 0.35, 0.95) * (surfW.y > 0.5 ? 0.6 : 1.0);
    }` : FANCY ? '    lookF0 = 0.03; lookRough = 0.88;' : ''}
    if (full && stone > 0.01 && max(surfF.x, surfF.y) < 0.3) { // beyond that its mipmaps are flat grey
      // each unit takes its grain from another place, so the tile never repeats across a wall
      float tile = surfKind[surfK * 4 + 1].w;
      vec4 n = textureGrad(surfNoise, surfP / tile + vec2(id * 7.0, id * 3.0), surfPx / tile, surfPy / tile) * 2.0 - 1.0;
      wall *= max(0.0, 1.0 + dot(n, kc)${PHOTO ? ' * (1.0 - 0.8 * min(pic.z, 1.0))' : ''});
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
${FANCY ? `    { // long stains and patches of soot, larger than any one stone
      float big = texture2D(surfNoise, vec2(surfP.x / 17.0 + surfSeed * 5.0, high / 31.0)).g - 0.5;
      dirt += 0.16 * big + 0.05; tint *= 1.0 + 0.10 * big;
    }` : ''}
    vec3 soil = 1.0 - kd.y * dirt * vec3(0.86, 0.94, 1.0);
    vec3 paint = 1.0 - 0.25 * dirt * vec3(0.9, 0.95, 1.0); // painted metal and wood stay cleaner

    #ifdef USE_MAP
    wall *= tint * soil;
    trim *= mix(vec3(1.0), tint, 0.5) * soil;
    diffuseColor.rgb *= wall * surfW.w + trim * surfW.z + paint * surfW.y + surfW.x;
    surfAO = mix(1.0, surfAO, stone + 0.6 * surfW.y);
    #else
    if (surfK > ${SURFACE_KIND.glass_sheet}) diffuseColor.rgb *= wall * tint * soil;
    else { surfAO = 1.0; surfSun = 1.0; surfSlope = vec3(0.0); }
    #endif
  }
`;

/**
 * Give a buildings material its surfaces. Falls back to the plain band-safe atlas lookup when the
 * tables are missing. The geometry needs addSurfaceAttributes().
 * @param {THREE.MeshLambertMaterial} material  with or without the facade atlas as `map`
 */
export function patchSurfaceMaterial(material) {
  if (!ready || !(material.map ? material.map.userData.atlasBands === ATLAS_BANDS : true)) {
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
flat varying vec4 vSurfT;
flat varying vec4 vSurfN;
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
    #ifdef USE_MAP
    int b = int(surf.x + 0.5) * 3;
    vSurfDim = wallDim * 128.0;
    vSurfA = surfBand[b];
    vSurfB = surfBand[b + 1];
    vSurfRow = surfBand[b + 2].xyz;
    #endif
  }
${surfaceHooks.vertex}`);
    f = put(f, '#include <lights_lambert_pars_fragment>', `${pars}\n${WALL_LIGHT_GLSL}\n${surfaceHooks.pars}`);
    f = f.replace('#include <map_fragment>', () => body);
    f = put(f, '#include <normal_fragment_maps>', `  normal = normalize(normal - surfSlope.x * surfTv - surfSlope.y * surfBv);\n${surfaceHooks.glass}`);
    f = put(f, '#include <lights_fragment_end>', `  reflectedLight.indirectDiffuse *= surfAO;\n  reflectedLight.directDiffuse *= surfSun;
  if (wallLightOn > 0.0) reflectedLight.directDiffuse += diffuseColor.rgb * wallLights(cameraPosition + (vec4(surfE, 0.0) * viewMatrix).xyz, surfN);
${surfaceHooks.after}`);
    shader.vertexShader = v;
    shader.fragmentShader = f;
  };
  material.customProgramCacheKey = () => `surface-${ATLAS_BANDS}-${surfaceHooks.key}-${LOOK}`;
}
