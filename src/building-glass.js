// Windows: the pane set back in its reveal, a room behind it, and what the glass reflects. All of it
// is worked out in the fragment shader from the view ray and the painted window's rectangle: there is
// no geometry for it, the wall stays one flat quad.
//
// How it fits together
// - src/building-surface.js tells glass from frame and wall (surfW) and runs `glass`/`after` of its
//   surfaceHooks; this file fills those in. GLASS_GLSL (the reveal, the room, blinds) is shared with
//   the lit windows (src/citylights-windows.js): by day and unlit the wall draws the room, at night a
//   lit window adds the light of its lamps to the very same room. Both find the same room by the same
//   three numbers: bay, storey and wall (GLASS_KEY).
// - glassTable, a small float texture, says per painted band what kind of room it has, how deep the
//   glass lies and where its panes are (BANDS below, and the rectangles the generator painted).
// - Reflections use the sky's own uniforms (bindGlassSky), so they follow dusk and night.
//
// - src/glass-rooms.js: shops and halls, what a window looks like from afar, the street in the glass (GLSL).
// - src/glass-inside.js: near a house that can be walked into its built rooms take the place of these.
// - src/glass-sheets.js: panes that are quads of a plain material, not painted: their size and room are packed into the
//   vertex attribute they have anyway, so they get rooms, blinds and lamps like the painted ones.
//
// The rooms are ours, not surveyed: ordinary homes, offices, shops and lobbies, picked by a hash. Only
// the shops of Warren Towers and of 708 to 744 Commonwealth Avenue are told apart one by one (UNIT_KITS).
//
// ?glass=0 turns it off, 1 is the cheap path of the low preset (reveal and reflection, no room by
// day), 2 the full one. It follows the walls' level (src/shader-level.js) otherwise.

import * as THREE from 'three';
import { shaderLevel } from './shader-level.js';
import { CLOUD_GLSL, cloudUniforms } from './clouds.js';
import { ATLAS_BANDS } from './atlas.js';
import { ROOMS_GLSL, STREET_GLSL } from './glass-rooms.js';
import { SHEET, SHEET_GLSL, SHEET_VERTEX, SHEET_VERTEX_PARS } from './glass-sheets.js';
import { SURFACE_KIND, surfaceHooks, surfaceRects, surfaceUniforms } from './building-surface.js';
import { KIT_NAMES, KIT_ROWS, KIT_W, kitTable } from './room-kits.js';
import { SHEET as ROOM_SHEET } from './room-sheet.js';
import { least, memory } from './memory.js';
import { roomGlsl } from './room-shader.js';
import { INSIDE_GLSL, insideUniforms } from './glass-inside.js';
import { FRONTS_GLSL, MOST_LOOKS, frontUniforms, loadFronts } from './front-looks.js';
import { TEXELS, loadPictures, pictureUniforms, picturesGlsl, readPictures } from './front-pictures.js';
import { LIFE_GLSL, NOTICE_GLSL, lifeOf } from './glass-life.js';

// ---- which band has which glass ----------------------------------------------------------------
// room: what is behind the panes. deep: how far the glass lies behind the wall's face (m). bays: how
// many bays share a room. far: depth of the room (m). f0: how much the glass reflects square on
// (float glass about 0.09 for two panes, coated curtain walls more).
// louvres: blades before a third of a bay, negative where they lean to the left. Beyond the detail tier, which has the
// blades themselves (tools/closeup/cds.py), they still hide the glass from whoever looks at the wall aslant.
const PLAIN = 0, ROOM = 1, SHOP = 2, LOBBY = 3, CHURCH = 4, OFFICE = 5, HOME = 6, PARK = 7; // ROOM: a home or an office, by building; PARK: an open parking level, no glass at all
const MASONRY = { room: ROOM, deep: 0.11, bays: 1, far: 4.6, f0: 0.12 };
const CURTAIN = { room: OFFICE, deep: 0.03, bays: 3, far: 7, f0: 0.2 };
const SHOPS = { room: SHOP, deep: 0.05, bays: 2, far: 7.5, f0: 0.1 };
const HALL = { room: LOBBY, deep: 0.05, bays: 9, far: 8.5, f0: 0.11 };
const LEADED = { room: CHURCH, deep: 0.14, bays: 1, far: 8, f0: 0.05 };
const BANDS = { // by number in tools/make_building_models.py (B_...); the rest are MASONRY
  4: { ...HALL, deep: 0.1, bays: 1, far: 5 },   // LIME_GROUND: a glazed door
  5: CURTAIN, 6: HALL, 8: { ...CURTAIN, deep: 0.05 }, 9: SHOPS,
  11: { ...CURTAIN, deep: 0.05 }, 13: { ...HALL, bays: 2, deep: 0.1 }, 14: { ...CURTAIN, louvres: -1 }, 15: { ...MASONRY, far: 6 },
  17: { room: PARK, deep: 0.22, bays: 8, far: 15, f0: -1 }, 18: { ...CURTAIN, louvres: 1 }, 19: { ...CURTAIN, deep: 0.1 }, 23: { ...MASONRY, room: LOBBY, far: 7 },
  25: { ...MASONRY, room: OFFICE, far: 6 }, 27: { ...CURTAIN, deep: 0.08 }, 28: { ...MASONRY, room: OFFICE, far: 6 },
  30: { ...MASONRY, room: OFFICE, far: 6 }, 31: CURTAIN, 32: { ...MASONRY, room: OFFICE, far: 6 }, 33: { ...MASONRY, room: OFFICE, far: 7 },
  35: { ...CURTAIN, louvres: 2 }, 36: { ...CURTAIN, louvres: -2 }, 37: CURTAIN, 38: { ...HALL, deep: 0.03 }, 39: LEADED, 40: LEADED, 42: LEADED, 46: HALL,
  47: { ...MASONRY, room: OFFICE, bays: 2, far: 7 }, 48: { ...MASONRY, room: OFFICE, bays: 2, far: 7, deep: 0.16 },
  49: { ...MASONRY, room: OFFICE, far: 7, deep: 0.16 }, 50: { ...HALL, bays: 1, deep: 0.16 },
  51: { ...HALL, deep: 0.08 }, 53: HALL, 54: { ...MASONRY, room: OFFICE, far: 6 },
  59: { ...SHOPS, far: 11 }, 60: { ...MASONRY, room: OFFICE, deep: 0.09, bays: 2, far: 8 }, 61: { ...MASONRY, room: OFFICE, deep: 0.09, bays: 2, far: 8 },
};
/** Warren Towers' storefront band, and the atlas u its shops start at (tools/closeup/warren.py unit_u): UNIT_U * (8 * kind + bays - 1). */
const UNIT_BAND = 46, UNIT_U = 16;
const MAX_PANES = 4, ENTRY = 3.6; // m: a hall's band with one bay up to so wide is a door
const STRIP = 2.1, STRIP_HEAD = 3.5;   // m: a pane painted for a whole storey but squeezed lower than STRIP is the light over a door; its head is so high above the floor
const TABLE_W = Math.max(4 + MAX_PANES, KIT_W); // the furnished rooms' rows are longer (src/room-kits.js)
const LOOK_ROW = ATLAS_BANDS + KIT_ROWS;        // from here on: the looks of rooms that are really there (src/front-looks.js)
const PICTURE_ROW = LOOK_ROW + MOST_LOOKS, MOST_PICTURES = 4500; // and then the pictures of real rooms (src/front-pictures.js), TEXELS each
const TABLE_H = PICTURE_ROW + Math.ceil((MOST_PICTURES * TEXELS) / TABLE_W); // (glass without paint has no row: src/glass-sheets.js)
// The furnished room of each kind of shop told apart, 1 to 11: a convenience store, a sandwich counter, a sushi counter, a coffee bar, cash machines
// (tools/closeup/warren.py), a cookie counter, chairs before mirrors, a grill and pizza counter, a cafe, a florist, a dining room (comm_shops.py).
// (Until January 2027 each had its own lines in the shader, glassUnit() and glassTrade(). With them a driver for graphics inside a processor took 12 s for the walls' shader, and 4 without.)
const UNIT_KITS = ['grocer', 'takeaway', 'takeaway', 'cafe', 'tellers', 'bakery', 'salon', 'takeaway', 'cafe', 'plants', 'dining'].map((k) => KIT_NAMES.indexOf(k));
/** Is a pane at atlas u of a band one of the shops told apart (UNIT_KITS)? */
export const isGlassUnit = (band, u) => band === UNIT_BAND && u > UNIT_U * 7.5;
/** 'shop', 'hall' or '' : what stands behind the panes of an atlas band. */
export const glassRow = (band) => (BANDS[band]?.room === SHOP ? 'shop' : BANDS[band]?.room === LOBBY ? 'hall' : '');

const table = new THREE.DataTexture(new Float32Array(TABLE_W * TABLE_H * 4), TABLE_W, TABLE_H, THREE.RGBAFormat, THREE.FloatType);
table.minFilter = table.magFilter = THREE.NearestFilter;
table.image.data.set(kitTable(TABLE_W), ATLAS_BANDS * TABLE_W * 4);
table.needsUpdate = true;

// ---- uniforms -----------------------------------------------------------------------------------
let forced = null; // ?glass=
try {
  const q = new URLSearchParams(globalThis.location?.search ?? '').get('glass');
  if (q !== null && q !== '') forced = Math.max(0, Math.min(3, Number(q) || 0));
} catch { /* no location under node */ }
shaderLevel.glass = forced;

const colour = (hex) => ({ value: new THREE.Color(hex) });
const noSheet = new THREE.DataTexture(new Uint8Array(4), 1, 1); // rooms are bare until the sheet has come
noSheet.needsUpdate = true;
export const glassUniforms = {
  glassTable: { value: table },
  roomSheet: { value: noSheet },              // the furniture (public/models/rooms.png), once it is there
  glassShops: { value: 0 },                   // 0 .. 1: how much of the light of shopfronts is on (src/citylights.js)
  // the sky's own (src/sky.js), once bindGlassSky() has been called
  skyZenith: colour(0x6fa8dc), skyHorizon: colour(0xdcebf5), skyGlow: colour(0xff8a3c), skySun: colour(0xfff3dc),
  skySunDir: { value: new THREE.Vector3(0.4, 0.8, 0.4) }, skyTwilight: { value: 0 }, skySunVis: { value: 1 }, ...cloudUniforms,
  ...insideUniforms, ...frontUniforms, ...pictureUniforms,
};
/** Share the sky dome's uniforms, before the first frame. @param U  uniforms of src/sky.js createSky() */
export function bindGlassSky(U) {
  Object.assign(glassUniforms, {
    skyZenith: U.zenith, skyHorizon: U.horizon, skyGlow: U.glowColor, skySun: U.sunColor,
    skySunDir: U.sunDir, skyTwilight: U.twilight, skySunVis: U.sunVis,
  });
  Object.assign(surfaceHooks.uniforms, glassUniforms);
}

/** Fetch the sheet of furniture; decoded off the main thread. Never rejects: without it the rooms have two plain boxes.
 *  With it comes what the rooms look like that are really there (src/front-looks.js). */
export async function loadRooms(url = ROOM_SHEET.url) {
  const put = (row, i) => (v) => table.image.data.set(v, (row * TABLE_W + i) * 4);
  loadFronts((i, texel, v) => put(LOOK_ROW + i, texel)(v), (file) => readPictures(file, MOST_PICTURES, (i, v) => put(PICTURE_ROW, i)(v)))
    .then((n) => { if (n) { table.needsUpdate = true; return loadPictures(); } return null; }).catch((err) => console.warn('[fronts]', err));
  try {
    const res = await fetch(url);
    if (!res.ok) return;
    const image = await createImageBitmap(await res.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...(least() ? { resizeWidth: ROOM_SHEET.w >> 1, resizeQuality: 'medium' } : {}) });
    const t = new THREE.Texture(image);
    t.colorSpace = THREE.SRGBColorSpace;
    t.flipY = false;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    if (memory.room !== 'full') t.onUpdate = () => { t.onUpdate = null; t.image = { width: image.width, height: image.height }; image.close(); }; // (the graphics card has it)
    t.needsUpdate = true;
    glassUniforms.roomSheet.value = t;
  } catch (err) {
    console.warn('[rooms] no furniture:', err);
  }
}

// ---- the table ----------------------------------------------------------------------------------
/** Panes of a band as [x0, y0, x1, y1] in the band's cell, y DOWN: the sheets of glass, or the lites
 *  between the mullions where one sheet spans several registered windows. */
function panesOf(b) {
  const glazing = surfaceRects.glazing[b] ?? [], windows = surfaceRects.windows[b] ?? [];
  const out = [];
  for (const g of glazing) {
    const lites = windows.filter((w) => w[0] >= g[0] - 1 && w[2] <= g[2] + 1 && w[1] >= g[1] - 1 && w[3] <= g[3] + 1);
    if (lites.length > 1) out.push(...lites.map((w) => [w[0] - 1, Math.min(w[1], g[1]), w[2] + 1, Math.max(w[3], g[3])]));
    else out.push(g);
  }
  return (out.length ? out : windows).slice(0, MAX_PANES);
}

/** A byte of the picture as light: what Color.setRGB() makes of it, for all 256 once. */
let bytes_ = null;
const lightOf = () => (bytes_ ??= Float64Array.from({ length: 256 }, (_, v) => new THREE.Color().setRGB(v / 255, v / 255, v / 255, THREE.SRGBColorSpace).r));
/** Average colour (linear) of the painted glass and of the frame round it, per band. */
function paintOf(map, b) {
  const img = map?.image, mask = surfaceUniforms.surfMask.value?.image;
  const glass = [0, 0, 0, 0], frame = [0, 0, 0, 0];
  if (img?.data && mask?.data && img.width === mask.width && img.height === mask.height) {
    const w = img.width, bh = img.height / ATLAS_BANDS, px = img.data, kind = mask.data, light = lightOf();
    for (let y = 1; y < bh; y += 3) {
      for (let x = 0; x < w; x += 3) {
        const i = ((b * bh + y) * w + x) * 4;
        const to = kind[i] > 250 ? glass : kind[i + 1] > 250 ? frame : null;
        if (!to) continue;
        to[0] += light[px[i]]; to[1] += light[px[i + 1]]; to[2] += light[px[i + 2]]; to[3]++;
      }
    }
  }
  const mean = (a, d) => (a[3] ? a.slice(0, 3).map((v) => v / a[3]) : d);
  return [mean(glass, [0.012, 0.018, 0.028]), mean(frame, [0.1, 0.1, 0.1])];
}

function fillTable(map) {
  const [cw, ch] = surfaceRects.cell, D = table.image.data;
  for (let b = 0; b < ATLAS_BANDS; b++) {
    const k = BANDS[b] ?? MASONRY, panes = panesOf(b), [glass, frame] = paintOf(map, b), life = lifeOf(b);
    const at = (t) => (b * TABLE_W + t) * 4;
    D.set([k.room, k.deep, k.bays, k.far], at(0));
    D.set([panes.length, k.f0, k.louvres ?? 0, life.old], at(1));
    D.set([...glass, life.dirt], at(2));
    D.set([...frame, life.coat + 2 * life.two], at(3)); // (coat is under 1)
    panes.forEach((p, i) => D.set([p[0] / cw, 1 - p[3] / ch, p[2] / cw, 1 - p[1] / ch], at(4 + i)));
  }
  table.needsUpdate = true;
}

// ---- GLSL shared by the walls and the lit windows ------------------------------------------------
// Wall axes: x along the wall (to the right seen from outside), y up, z out of it. Metres; x from the
// start of the wall (atlas u = 0), y from the floor of the storey.
export const GLASS_GLSL = /* glsl */ `
uniform highp sampler2D glassTable;

/** One place: which storey of which wall, and where on it. */
struct GlassAt { int band; float bay, storey, key, home; vec2 p; vec3 V; float px, eye, built; vec3 at; vec2 T; vec4 real; int look; }; // real, look: what glassReal() says; built: how brightly a room that is really there is to be shown (src/glass-inside.js); at, T: the place on the glass and the way along the wall, in the world; life: with what src/glass-life.js adds
/** The pane there, and what the eye meets first: the glass, or a side of the reveal. */
struct GlassPane { vec4 rect; vec4 kind; vec2 at; float side, deep; vec2 face; float number; };

vec4 glassHash(vec3 p) {
  vec4 q = fract(vec4(p.xyzx) * vec4(0.1031, 0.1030, 0.0973, 0.1099));
  q += dot(q, q.wzxy + 33.33);
  return fract((q.xxyz + q.yzzw) * q.zywx);
}

/** Find the pane of the painted band under a.p; \`own\` is the pane where there is no paint. */
GlassPane glassFind(GlassAt a, vec4 own) {
  GlassPane w;
  w.kind = texelFetch(glassTable, ivec2(0, a.band), 0);
  w.rect = own;
  w.number = 0.0;
  int n = int(texelFetch(glassTable, ivec2(1, a.band), 0).x + 0.5);
  float bay = floor(a.p.x / a.bay), best = 1e9;
  vec2 c = vec2(a.p.x / a.bay - bay, a.p.y / a.storey);
  for (int i = 0; i < ${MAX_PANES}; i++) {
    if (i >= n || best < 0.0) break;
    vec4 r = texelFetch(glassTable, ivec2(4 + i, a.band), 0);
    vec2 o = max(r.xy - c, c - r.zw);
    float d = max(o.x, o.y);
    if (d < best) { best = d; w.rect = vec4(bay + r.x, r.y, bay + r.z, r.w) * vec4(a.bay, a.storey, a.bay, a.storey); w.number = float(i); }
  }
  // down the reveal: the pane lies kind.y behind the wall's face
  float down = w.kind.y / max(-a.V.z, 0.02);
  vec2 q = a.p + a.V.xy * down;
  vec2 past = max(w.rect.xy - q, q - w.rect.zw);
  vec2 dir = vec2(a.V.x > 0.0 ? 1.0 : -1.0, a.V.y > 0.0 ? 1.0 : -1.0);
  vec2 reach = max((mix(w.rect.xy, w.rect.zw, step(0.0, a.V.xy)) - a.p) * dir, 0.0) / max(abs(a.V.xy), 1e-4);
  w.side = clamp(max(past.x, past.y) / max(a.px, 1e-4) + 0.5, 0.0, 1.0);
  w.face = reach.x < reach.y ? vec2(-dir.x, 0.0) : vec2(0.0, -dir.y);
  w.deep = clamp(min(reach.x, reach.y) / down, 0.0, 1.0);
  w.at = clamp(q, w.rect.xy, w.rect.zw);
  return w;
}

/** Share of the sun that gets past the head and the jambs to a point z behind the wall's face. */
float glassSun(vec2 at, float z, vec4 rect, vec3 L) {
  if (L.z < 0.02) return 0.0;
  vec2 q = at + L.xy * (z / L.z);
  vec2 past = max(rect.xy - q, q - rect.zw);
  return 1.0 - smoothstep(-0.006, 0.006 + 0.03 * z, max(past.x, past.y));
}

/** Of a pixel w wide at x: the share that lies in the first \`part\` of each whole number. */
float glassShare(float x, float part, float w) {
  float a = x - 0.5 * w, b = x + 0.5 * w;
  return ((floor(b) - floor(a)) * part + min(fract(b), part) - min(fract(a), part)) / w;
}

/** Ray against a box: distance or 1e9; n: the side it meets. */
float glassBox(vec3 o, vec3 inv, vec3 lo, vec3 hi, out vec3 n) {
  vec3 a = (lo - o) * inv, b = (hi - o) * inv, m = min(a, b), M = max(a, b);
  float t = max(max(m.x, m.y), m.z);
  n = -sign(inv) * step(m.yzx, m.xyz) * step(m.zxy, m.xyz);
  return t > 0.0 && t < min(min(M.x, M.y), M.z) ? t : 1e9;
}

${roomGlsl(ATLAS_BANDS)}
/** Goods on shelves: boards every 0.4 m, on each a run of one thing, then a run of another. */
vec3 glassShelves(vec2 p, float r, float px) {
  float row = floor(p.y / 0.4), up = fract(p.y / 0.4), x = p.x + row * 0.37;
  float h = fract(sin(floor(x / 0.85) * 12.9898 + row * 78.233 + r * 40.0) * 43758.55);
  float wide = 0.07 + 0.1 * fract(h * 5.3), one = fract(x / wide);
  float one1 = fract(sin(floor(x / wide) * 4.7 + h * 50.0) * 917.3);
  vec3 goods = mix(vec3(0.56, 0.5, 0.41), 0.4 + 0.22 * cos(6.283 * (h * 3.0 + r + vec3(0.0, 0.33, 0.6))), 0.42) * (0.6 + 0.6 * fract(h * 7.3));
  float fine = 1.0 - smoothstep(0.015, 0.06, px), seen = 1.0 - smoothstep(0.06, 0.2, px);
  goods *= 1.0 + fine * (0.3 * (one1 - 0.5) - 0.4 * step(one, 0.12));
  float full = step(up, 0.5 + 0.3 * fract(h * 3.7) + 0.08 * fine * one1);
  vec3 c = mix(vec3(0.1, 0.09, 0.08), goods, mix(0.6, full, seen));
  return mix(c, vec3(0.4, 0.35, 0.28), step(0.92, up) * seen);
}

/**
 * The room behind a pane. o: where the ray enters, x from the room's left wall and y from its floor;
 * d: the ray, z INTO the room; S: size of the room; win: the pane in the room's axes; r: its numbers.
 * day: the light outside; sun: the sun's; L: the way to it (wall axes); lamp: the electric light.
 */
vec3 glassRoom(vec3 o, vec3 d, vec3 S, int kind, vec4 r, vec4 win, vec3 day, vec3 sun, vec3 L, vec3 lamp, float px) {
  d = mix(d, vec3(1e-4), vec3(lessThan(abs(d), vec3(1e-4))));
  vec3 inv = 1.0 / d;
  vec3 to = (step(0.0, d) * S - o) * inv;
  float t = min(to.x, min(to.y, to.z));
  vec3 n = -sign(d) * (t == to.z ? vec3(0.0, 0.0, 1.0) : t == to.y ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0));
  vec3 p = o + d * t, m;
  float along = n.x != 0.0 ? p.z : p.x, glow = 0.0;
  vec4 k = fract(r * vec4(17.3, 23.7, 31.1, 41.9));
  float per = px * (1.0 + 0.35 * t); // the pixel there, roughly

  // the shell
  vec3 wall, floorC, lampAt;
  vec3 aLo, aHi, bLo, bHi, aC, bC;
  if (kind == ${HOME}) {
    wall = mix(vec3(0.7, 0.64, 0.53), 0.56 + 0.13 * cos(6.283 * (r.x + vec3(0.0, 0.1, 0.24))), step(0.35, k.x));
    floorC = vec3(0.3, 0.19, 0.11) * (0.7 + 0.7 * k.y);
    if (n.z != 0.0) { // a picture, a doorway
      vec2 q = abs(p.xy - vec2(S.x * (0.25 + 0.5 * k.z), 1.65)) - vec2(0.24 + 0.3 * k.w, 0.3);
      if (max(q.x, q.y) < 0.0) wall = max(q.x, q.y) > -0.04 ? vec3(0.12, 0.09, 0.07) : 0.32 + 0.22 * cos(6.283 * (k.w + vec3(0.0, 0.3, 0.55)) + p.y * 3.0);
      if (r.w > 0.45 && abs(p.x - S.x * (0.85 - 0.7 * k.z)) < 0.42 && p.y < 2.05) wall = vec3(0.17, 0.14, 0.12);
    }
    float x = (S.x - 2.0) * k.w;
    aLo = vec3(x, 0.0, S.z - 1.6); aHi = vec3(x + 1.9, 0.78, S.z - 0.75);
    aC = 0.3 + 0.17 * cos(6.283 * (k.y + vec3(0.0, 0.2, 0.45)));
    x = r.y < 0.5 ? 0.0 : S.x - 0.4;                       // a bookcase or a wardrobe on a side wall
    bLo = vec3(x, 0.0, S.z * 0.35); bHi = vec3(x + 0.4, 1.75 + 0.4 * k.z, S.z * 0.35 + 1.0 + 0.6 * k.x);
    bC = mix(vec3(0.26, 0.16, 0.09), vec3(0.66, 0.63, 0.57), step(0.55, k.y));
    lampAt = r.z < 0.55 ? vec3(S.x * 0.5, S.y - 0.42, S.z * 0.5) : vec3(S.x * (0.2 + 0.6 * k.x), 1.5, S.z * 0.72);
  } else if (kind == ${OFFICE}) {
    wall = mix(vec3(0.66, 0.65, 0.61), vec3(0.54, 0.58, 0.6), k.x);
    floorC = mix(vec3(0.17, 0.18, 0.2), vec3(0.25, 0.2, 0.15), step(0.6, k.y));
    if (n.z != 0.0) {
      vec2 q = abs(p.xy - vec2(S.x * (0.3 + 0.4 * k.z), 1.5)) - vec2(1.0, 0.55);
      if (max(q.x, q.y) < 0.0) wall = r.w < 0.5 ? vec3(0.82) : vec3(0.1, 0.16, 0.13);   // a white board or a black one
      if (abs(p.x - S.x * 0.93) < 0.46 && p.y < 2.1) wall = vec3(0.3, 0.2, 0.13);
    }
    if (n.y < 0.0) {
      vec2 q = abs(fract(p.xz / vec2(2.4, 1.8) + vec2(0.0, 0.2)) - 0.5) * vec2(2.4, 1.8) - vec2(0.6, 0.16);
      glow = 2.6 * clamp(0.5 - max(q.x, q.y) / max(per, 0.02), 0.0, 1.0);
    }
    float x = (S.x - 1.7) * k.w;
    aLo = vec3(x, 0.0, 0.9 + 1.2 * k.z); aHi = aLo + vec3(1.6, 0.74, 0.75);
    aC = mix(vec3(0.44, 0.33, 0.22), vec3(0.5), step(0.5, k.x));
    bLo = vec3(S.x * k.y * 0.8, 0.0, S.z - 0.4); bHi = bLo + vec3(1.1, 1.1 + k.x, 0.4);
    bC = vec3(0.33, 0.29, 0.25);
    lampAt = vec3(0.0);
  } else { // behind a door (halls themselves: glassHall)
    wall = mix(vec3(0.63, 0.6, 0.55), vec3(0.42, 0.29, 0.18) * (0.75 + 0.5 * step(0.2, fract(along / 0.17))), n.z != 0.0 ? 1.0 - smoothstep(0.04, 0.12, per) : 0.0);
    floorC = mix(vec3(0.3, 0.29, 0.27), vec3(0.42, 0.39, 0.34), step(0.5, step(0.5, fract(p.x / 1.2)) + step(0.5, fract(p.z / 1.2)) - 1.0));
    if (n.y < 0.0) {
      float q = abs(fract(p.z / 1.9 + 0.3) - 0.5) * 1.9 - 0.07;
      glow = 3.4 * clamp(0.5 - q / max(per, 0.02), 0.0, 1.0);
    }
    // a lobby as wide as the door, a mat, and the inner doors with the light of the house behind them
    if (n.z != 0.0) {
      vec2 q = abs(p.xy - vec2(S.x * 0.5, 1.08)) - vec2(min(0.95, S.x * 0.5 - 0.1), 1.08);
      float leaf = max(max(q.x, q.y), 0.03 - abs(p.x - S.x * 0.5));
      wall = mix(vec3(0.6, 0.56, 0.49), vec3(0.13, 0.11, 0.09), clamp(0.5 - max(q.x, q.y) / max(per, 0.01), 0.0, 1.0));
      float pane = clamp(0.5 - (leaf + 0.09) / max(per, 0.01), 0.0, 1.0);
      glow = 0.42 * pane; wall = mix(wall, mix(vec3(0.42, 0.33, 0.24), vec3(0.72, 0.66, 0.56), smoothstep(0.7, 1.5, p.y)), pane);
    } else if (n.y > 0.0) floorC = mix(floorC, vec3(0.09, 0.085, 0.08), step(abs(p.x - S.x * 0.5), S.x * 0.5 - 0.2) * step(abs(p.z - 0.9), 0.65));
    aLo = aHi = bLo = bHi = vec3(-9.0);
    lampAt = vec3(0.0);
  }
  vec3 c = n.y > 0.0 ? floorC : n.y < 0.0 ? vec3(0.74, 0.73, 0.7) : wall;

  // two masses of furniture
  float tb = glassBox(o, inv, aLo, aHi, m);
  if (tb < t) { t = tb; n = m; c = aC; glow = 0.0; }
  tb = glassBox(o, inv, bLo, bHi, m);
  if (tb < t) { t = tb; n = m; c = bC; glow = 0.0; if (kind == ${HOME} && k.y < 0.55 && m.x != 0.0) c = glassShelves((o + d * t).zy, r.z, per) * 0.8; }
  p = o + d * t;

  // corners get less light
  vec3 e = min(p, S - p);
  float near = max(min(e.x, e.y), min(max(e.x, e.y), e.z));
  c *= 1.0 - 0.32 * exp(-4.5 * max(near, 0.0));
  // daylight falls off quickly behind a window
  vec3 light = day * (n.y > 0.0 ? 1.1 : n.y < 0.0 ? 0.75 : 0.95) * (0.36 / (1.0 + 0.85 * p.z * p.z) + 0.034);
  if (L.z > 0.02 && sun.r + sun.g > 0.01) { // a patch of sun
    light += sun * glassSun(p.xy, p.z, win, L) * max(dot(n, vec3(L.xy, -L.z)), 0.0) / L.z * 0.3;
  }
  if (kind == ${HOME}) {
    vec3 q = lampAt - p;
    light += lamp * (0.34 + 1.5 / (1.0 + 0.8 * dot(q, q)));
    // the lamp itself: a shade, on a cord from the ceiling or on a stand
    vec3 h = lampAt - o;
    float flat2 = max(dot(d.xz, d.xz), 1e-6), at = dot(h.xz, d.xz) / flat2;
    if (at > 0.0 && at < t) {
      float side = abs(h.x * d.z - h.z * d.x) / sqrt(flat2), up = d.y * at - h.y; // where the ray passes it: beside it, over it
      float shade_ = clamp(0.5 - max(side - (0.17 + 0.06 * k.w) * (1.0 - 2.2 * up), abs(up) - 0.13) / max(per, 0.01), 0.0, 1.0);
      float rod = clamp(0.5 - (side - 0.011) / max(per, 0.004), 0.0, 1.0) * min(1.0, 0.03 / max(per, 0.004)) * step(0.1, r.z < 0.55 ? up : -up);
      c = mix(mix(c * light, vec3(0.1, 0.085, 0.07) * (day * 0.12 + lamp * 0.5), rod), vec3(0.62, 0.54, 0.42) * day * 0.13, shade_);
      light = vec3(1.0); glow = 3.2 * shade_;
    }
  } else {
    light += lamp * (n.y > 0.0 ? 0.95 : n.y < 0.0 ? 0.7 : 0.72 + 0.4 * p.y / S.y);
  }
  return c * light + (lamp + day * 0.03) * glow;
}

${ROOMS_GLSL}
${INSIDE_GLSL}
${FRONTS_GLSL}
${picturesGlsl(PICTURE_ROW, TABLE_W)}
/**
 * The room that is really there, where a house has an inside: a.real, its light and how much of it is seen. Near by it is the built one
 * (src/glass-inside.js), farther off its picture (src/front-pictures.js), the same room in the same light. a.look: how a room worked out here has to look.
 */
void glassReal(inout GlassAt a, GlassPane w) {
  vec3 V = normalize(a.at - cameraPosition);
  vec2 mid = 0.5 * (w.rect.xy + w.rect.zw) - w.at;
  a.real = glassBuilt(a.eye, -a.V.z);
  a.look = frontLook(a.at, V, a.T, mid);
  if (a.look > ${MOST_LOOKS}) {
    int n = a.look - ${MOST_LOOKS + 1};
    a.look = int(frontRow(n, 0).w + 0.5);
    float more = (1.0 - a.real.a) * frontDay.w;
    if (more > 0.004) {
      vec4 c = frontPicture(n, a.at, V, a.T, mid, a.px, a.eye);
      more *= c.a;
      a.real = vec4((a.real.rgb * a.real.a + c.rgb * more) / max(a.real.a + more, 0.001), a.real.a + more);
    }
  }
  a.real.rgb *= a.built;
}
${NOTICE_GLSL}
/**
 * What is behind a pane: the room, and the blind or the curtains that hang in front of it.
 * day, sun: the sky's and the sun's light outside, as an upright white surface sends it back; lamp: the
 * light of the room's lamps, works: more of it that shops and halls keep on by day.
 */
const int UNIT_KITS[${UNIT_KITS.length}] = int[](${UNIT_KITS.join(', ')});
vec3 glassBehind(GlassAt a, GlassPane w, vec3 L, vec3 day, vec3 sun, vec3 lamp, vec3 works) {
  int kind = int(w.kind.x + 0.5);
  if (kind == ${ROOM}) kind = a.home > 0.5 ? ${HOME} : ${OFFICE};
  if (kind == ${CHURCH}) { // leaded lights: small quarries of tinted glass, dim by day
    vec2 q = vec2(w.at.x + w.at.y, w.at.x - w.at.y) / 0.17, f = abs(fract(q) - 0.5);
    float h = fract(sin(dot(floor(q), vec2(12.9898, 78.233))) * 43758.55);
    float seen = 1.0 - smoothstep(0.02, 0.08, a.px), lead = max(f.x, f.y) > 0.43 ? 1.0 : 0.0;
    vec3 tint = mix(vec3(0.6, 0.55, 0.42), 0.42 + 0.3 * cos(6.283 * (h + vec3(0.0, 0.3, 0.62))), 0.35 * seen) * (0.75 + 0.5 * mix(0.5, fract(h * 5.7), seen));
    return tint * mix(1.0 - 0.14, 1.0 - lead, seen) * (day * 0.035 + lamp * 1.5);
  }
  vec4 built = a.real;                         // a room one can walk into: that one, and not one made up
  int look = a.look;                           // and where there is no picture of it one of its kind
  // The furnished room (glassKit) is asked for in three cases and written once, at the end of them: a driver copies a function in wherever
  // it is called, and three copies of this one were a third of the time the walls' shader took to make
  int way = 0, kKit = 0, kLook = 0; // 1 a shop told apart, 2 a garage, 3 any other
  vec3 kO = vec3(0.0), kLamp = vec3(0.0);
  vec2 kSize = vec2(1.0);
  vec4 kHash = vec4(0.0), kWin = vec4(0.0);
  if (a.band == ${UNIT_BAND}) { // a shop told apart: its u says which, and how wide
    float unit = floor(a.p.x / a.bay / ${UNIT_U.toFixed(1)});
    if (unit > 7.5) {
      vec3 o = vec3(w.at - vec2(unit * ${UNIT_U.toFixed(1)} * a.bay, 0.0), 0.0), d = vec3(a.V.xy, -a.V.z);
      float wide = (mod(unit, 8.0) + 1.0) * a.bay;
      int shop = int(unit / 8.0);
      if (built.a > 0.995) return built.rgb;
      if (roomsReady()) { // (until the sheet is there: a hall like any other)
        way = 1; kO = o; kSize = vec2(wide, max(a.storey - 0.3, w.rect.w + 0.03)); kLook = look; kKit = look > 0 ? int(texelFetch(glassTable, ivec2(0, ${LOOK_ROW - 1} + look), 0).r + 0.5) : UNIT_KITS[clamp(shop, 1, ${UNIT_KITS.length}) - 1];
        kHash = glassHash(vec3(unit, 3.7, a.key)); kWin = w.rect - vec4(unit * ${UNIT_U.toFixed(1)} * a.bay, 0.0, unit * ${UNIT_U.toFixed(1)} * a.bay, 0.0); kLamp = lamp + works;
      }
    }
  }
  float bays = max(w.kind.z, 1.0), storey = a.storey;
  bool strip = storey < ${STRIP.toFixed(1)};
  // what lies behind a single door is not another shop than the one beside it
  bool entry = look == 0 && ((kind == ${SHOP} && a.bay < 1.3) || (kind == ${LOBBY} && bays < 1.5 && a.bay < ${ENTRY.toFixed(1)}));
  if (entry) { kind = ${LOBBY}; bays = 1.0; }
  float room = floor(a.p.x / a.bay / bays);
  vec4 r = glassHash(vec3(room, 3.7, 0.0) + vec3(0.0, w.kind.x, a.key));
  vec4 s = glassHash(vec3(floor(a.p.x / a.bay) * 4.0 + w.number, 11.0, a.key + 0.5));
  vec3 d = vec3(a.V.xy, -a.V.z);
  if (way == 0 && kind == ${PARK}) {
    float left = room * bays * a.bay;
    if (!roomsReady() || built.a > 0.995) return mix(vec3(0.02), built.rgb, built.a);
    way = 2; kO = vec3(w.at.x - left, w.at.y - 0.02, 0.0); kSize = vec2(bays * a.bay, storey - 0.25); kKit = ${KIT_NAMES.indexOf('parking')}; kHash = r; kWin = w.rect - vec4(left, 0.02, left, 0.02); kLamp = vec3(0.5, 0.48, 0.44);
  }
  float shut = fract(r.x * 7.7 + r.z * 3.1);   // some shops have the blind half down, and a few of them are closed today
  if (kind == ${SHOP} || kind == ${LOBBY} || (kind == ${OFFICE} && r.y > 0.4)) lamp += works; // by day too
  if (look > 0) shut = 1.0;                    // (not one that is really there: its door opens)
  if (kind == ${SHOP} && shut < 0.06) lamp *= 0.06;

  // blinds and curtains, 7 cm behind the glass
  vec2 q = w.at + d.xy * (0.07 / max(d.z, 0.05));
  vec2 size = w.rect.zw - w.rect.xy;
  vec3 cloth = vec3(0.0);
  float cover = 0.0, thin = 1.0, leak = 0.0;  // thin: how readily light comes through it here; leak: bare light between the slats
  if (kind == ${HOME} || kind == ${OFFICE}) {
    float drop = s.x < 0.34 ? 0.0 : s.x < 0.9 ? 0.12 + 0.62 * s.x * s.y : 0.985;
    if (look > 0) drop = s.x < 0.7 ? 0.0 : 0.3 * s.y;   // where there is a room to be seen the blinds are up
    if (GLASS_LEVEL > 2 && s.w > 0.86 && drop > 0.1 && drop < 0.9) drop += 0.1 * (q.x - w.rect.x) / max(size.x, 0.3) / max(size.y, 0.5); // one that hangs askew
    float foot = w.rect.w - size.y * drop, slats = max(step(0.5, r.w), step(0.9, s.x)); // (one all the way down is never a plain grey board)
    float edge = clamp((q.y - foot) / max(a.px, 0.002) + 0.5, 0.0, 1.0) * step(0.001, drop);
    // slats of 5 cm, each averaged over the pixel; long before two of them share one they give way to their mean, or they beat against the picture in rings
    float rib = q.y / 0.05, w1 = max(a.px / 0.05, 0.04), seen = 1.0 - smoothstep(0.16, 0.4, w1);
    cloth = mix(vec3(0.68, 0.64, 0.55), vec3(0.62, 0.64, 0.64), step(0.5, r.z)) * (1.0 - slats * (0.05 + 0.3 * mix(0.28, 1.0 - glassShare(rib, 0.72, w1), seen)));
    cloth *= 1.0 - 0.45 * clamp((0.012 - abs(q.y - foot - 0.012)) / max(a.px, 0.002) + 0.5, 0.0, 1.0) * min(1.0, 0.024 / a.px);
    leak = slats * mix(0.075, glassShare(rib, 0.075, w1), seen);
    cover = edge;
    if (kind == ${HOME} && look == 0 && s.z < 0.5) { // curtains drawn back to the sides (not before a lobby or a shop under flats)
      float wide = size.x * (0.13 + 0.17 * s.w), in0 = min(q.x - w.rect.x, w.rect.z - q.x) + 0.02 * sin(q.y * 2.1 + s.w * 9.0);
      float c1 = clamp((wide - in0) / max(a.px, 0.002) + 0.5, 0.0, 1.0);
      float fold = 0.8 + 0.2 * sin(q.x * 74.0 + 1.4 * sin(q.y * 1.7) + s.w * 20.0) * (1.0 - smoothstep(0.02, 0.05, a.px));
      cloth = mix(cloth, (0.5 + 0.2 * cos(6.283 * (r.y + vec3(0.0, 0.09, 0.22)))) * fold, c1);
      cover = max(cover, c1); leak *= 1.0 - c1;
      thin = mix(1.0, 0.7 + 1.9 * (fold - 0.6), c1); // stretched on the back of a fold, doubled in its valley
    }
  }
  if (kind == ${SHOP} && shut < 0.16 && !strip) {
    float foot = 2.0 + 0.7 * fract(shut * 47.0), seen = 1.0 - smoothstep(0.02, 0.06, a.px);
    cover = clamp((q.y - foot) / max(a.px, 0.002) + 0.5, 0.0, 1.0);
    cloth = (0.42 + 0.16 * cos(6.283 * (r.y + vec3(0.0, 0.08, 0.2)))) * (1.0 - 0.5 * seen * step(abs(q.y - foot - 0.02), 0.02)) * (1.0 - 0.06 * seen * step(0.5, fract(q.y / 0.35)));
  }
  vec3 seenC = vec3(0.0);
  bool sills = false;
  if (way == 0 && cover < 0.995 && built.a < 0.995) {
    float ground = strip ? w.rect.w - (kind == ${HOME} ? 2.3 : ${STRIP_HEAD.toFixed(1)}) : min(0.02, w.rect.y), left = room * bays * a.bay; // (behind a strip: the upper wall, the ceiling and its lamps, never a floor of its own; a home's is a basement)
    float ceiling = max(storey - 0.3, w.rect.w + 0.03);
    vec3 S = vec3(bays * a.bay, ceiling - ground, w.kind.w * (0.8 + 0.45 * r.y));
    vec4 win = w.rect - vec4(left, ground, left, ground);
    vec3 from = vec3(w.at - vec2(left, ground), 0.0);
    if (entry) S.z = 2.6;
    // shops, halls and offices are furnished from the painted sheet (src/room-kits.js) once it is there. A hall of more than
    // one storey keeps its galleries (glassHall), and until the sheet has come the rooms are those of src/glass-rooms.js
    if ((kind != ${HOME} && !entry && (kind != ${LOBBY} || S.y < 5.5) || look > 0) && roomsReady()) {
      way = 3; kO = from; kSize = S.xy; kLook = look; kHash = r; kWin = win; kLamp = lamp;
      kKit = look > 0 ? int(texelFetch(glassTable, ivec2(0, ${LOOK_ROW - 1} + look), 0).r + 0.5) : roomPick(kind == ${SHOP} ? 0 : kind == ${OFFICE} ? 2 : 1, a.home > 0.5, S.x, r.w);
    }
    else if (kind != ${HOME} && kind != ${OFFICE} && !entry) seenC = glassHall(from, d, S, r, win, day, sun, L, lamp, a.px);
    else seenC = glassRoom(from, d, S, kind, r, win, day, sun, L, lamp, a.px);
    sills = (kind == ${HOME} || kind == ${OFFICE}) && size.x > 0.6 && size.y > 0.8;
  }
  if (way > 0) seenC = glassKit(kO, d, kSize.x, kSize.y, kKit, kLook, kHash, kWin, day, sun, L, kLamp, a.px, a.eye);
  if (way == 1 || way == 2) return mix(seenC, built.rgb, built.a);
  if (sills) {
    vec2 sill = w.at + d.xy * (0.14 / max(d.z, 0.05));
    vec3 on = day * 0.34 + sun * glassSun(sill, w.kind.y + 0.14, w.rect, L) * 0.5 + lamp * 0.25;
    if (max(max(w.rect.x - sill.x, sill.x - w.rect.z), sill.y - w.rect.w) < 0.0) seenC = glassSill(seenC, sill, w.rect, s, kind == ${HOME}, on, max(a.px, 0.002));
  }
  seenC = mix(seenC, built.rgb, built.a);
  if (GLASS_LEVEL > 2 && (kind == ${SHOP} || kind == ${LOBBY} && a.band == ${ATLAS_BANDS}) && (a.band != ${ATLAS_BANDS} || a.key < 1.0)) { // on the glass of a front at the street
    vec4 note = lifeNotice(w.at - w.rect.xy, size, w.rect.y, fract(s * vec4(31.7, 47.3, 59.9, 71.1)), kind == ${SHOP}, max(a.px, 0.0015));
    if (note.a > 0.0) seenC = mix(seenC, note.rgb * (day * 0.6 + sun * glassSun(w.at, w.kind.y, w.rect, L) * 0.7 + lamp * 0.3), note.a);
  }
  if (cover > 0.005) {
    float hot = glassSun(q, w.kind.y + 0.07, w.rect, L);
    vec3 lit = day * 0.6 + sun * hot * 0.7;                   // outside light on the cloth ...
    if (lamp.r + lamp.g > 0.001) {                             // ... and the room's lamps through it
      float glow = 0.35 + 0.35 * (q.y - w.rect.y) / size.y;
      if (kind == ${HOME}) { // the lamp of glassRoom() as the cloth spreads it: a bright place before it, that wanders as one walks past
        vec4 k = fract(r * vec4(17.3, 23.7, 31.1, 41.9));
        float wide = bays * a.bay, away = r.z < 0.55 ? 1.3 : 0.8;
        vec2 at = vec2(room * wide + (r.z < 0.55 ? 0.5 : 0.2 + 0.6 * k.x) * wide, r.z < 0.55 ? min(storey - 0.7, w.rect.w) : 1.5);
        vec2 e = q - at, f = q + d.xy * (away / max(d.z, 0.3)) - at;
        glow = 0.24 + 0.62 / (1.0 + 0.9 * dot(e, e)) + 0.55 * exp(-1.7 * dot(f, f));
      }
      vec3 through = mix(vec3(1.0, 0.70, 0.42), vec3(1.04, 1.0, 0.94), smoothstep(0.25, 1.15, glow * thin)); // little light, much cloth: warmer
      lit += lamp * through * (glow * thin * 1.15 + 1.3 * leak);
    }
    seenC = mix(seenC, cloth * lit, cover);
  }
  return seenC;
}
${SHEET_GLSL}
`;

// ---- the walls' side: reflections, dirt, and putting it together ---------------------------------
/** GLSL, vertex: the number of a storey of a wall. start: where bay 0 begins, along the wall from the
 *  world's origin; floorY: height of the storey's floor. The same for the wall and for its lit quads. */
export const GLASS_KEY = /* glsl */ `
float glassKey(float start, float floorY, float building) {
  return floor(start * 0.7 + 0.31) + 131.0 * floor(floorY + 0.37) + 7.0 * building;
}
`;

const pars = /* glsl */ `
${GLASS_GLSL}
${CLOUD_GLSL}
uniform vec3 skyZenith;
uniform vec3 skyHorizon;
uniform vec3 skyGlow;
uniform vec3 skySun;
uniform vec3 skySunDir;
uniform float skyTwilight;
uniform float skySunVis;
uniform float glassShops;
#ifdef USE_MAP
flat varying vec2 vGlass;
#else
${SHEET_VERTEX_PARS}#endif
${STREET_GLSL}
${LIFE_GLSL}

/** What a pane lets through: every glass a little green, coated glass the hue of its paint. */
vec3 glassHue(vec3 paint) { return mix(vec3(0.86, 0.9, 0.88), paint / max(max(paint.r, max(paint.g, paint.b)), 0.004), 0.34) * 0.96; }

/** The sky dome's colours (src/sky.js) without its stars and discs. full: with its clouds. */
vec3 glassSky(vec3 d, bool full) {
  float h = max(d.y, 0.0);
  vec3 c = mix(skyHorizon, skyZenith, sqrt(h));
  if (skyTwilight > 0.01) {
    float az = dot(normalize(skySunDir.xz + 1e-5), normalize(d.xz + 1e-5)) * 0.5 + 0.5;
    c = mix(c, skyGlow, clamp(skyTwilight * az * az * az * exp(-h * 6.0), 0.0, 0.9));
  }
  if (full) c = cloudsLit(c, cloudAt(d, 1.0), d, skyHorizon, skyZenith, skySun, skyGlow, skySunDir, skyTwilight, skySunVis);
  return c;
}

/**
 * What a pane mirrors in direction R (wall axes, R.z > 0) from the point p: sky over the roofs of the
 * houses across the street, 25 m away, so that it slides from pane to pane as one walks past.
 * axes: the wall's, in the world; L: the way to the sun in them.
 */
vec3 glassMirror(vec3 R, vec2 p, mat3 axes, vec3 L, float seed, bool upright, bool full, float blur) {
  vec3 w = axes * R;
  vec3 c = glassSky(w, full);
  #if NUM_HEMI_LIGHTS > 0
    vec3 amb = (hemisphereLights[0].skyColor + hemisphereLights[0].groundColor) * 0.5 * RECIPROCAL_PI;
  #else
    vec3 amb = skyHorizon * 0.5;
  #endif
  if (upright && full) {
    #if NUM_DIR_LIGHTS > 0
      vec3 key = directionalLights[0].color * RECIPROCAL_PI;
    #else
      vec3 key = vec3(0.0);
    #endif
    c = glassStreet(c, R, p, L, amb, key, skyHorizon, seed, blur);
  } else if (upright) {
    float far = 25.0 / max(R.z, 0.1);
    vec2 q = p + R.xy * far;
    float soft = 0.3 + far * blur;
    float top = 13.0, tone = 0.5;
    vec3 lit = amb;
    #if NUM_DIR_LIGHTS > 0
      lit += directionalLights[0].color * max(-L.z, 0.0) * RECIPROCAL_PI;
    #endif
    vec3 house = mix(vec3(0.26, 0.15, 0.11), vec3(0.42, 0.37, 0.3), tone) * lit;
    house = mix(vec3(0.24) * lit, house, smoothstep(-0.4, 0.4, q.y));
    house = mix(skyHorizon * 0.8, house, exp(-far / 260.0));
    c = mix(house, c, smoothstep(-soft, soft, q.y - top));
  } else {
    c = mix(amb * 0.3, c, smoothstep(-0.05, 0.05, w.y));
  }
  return c;
}
`;

// Light through things on plain materials: the cloth of awnings, sign boards that are lit, coloured tubes, lamp glass;
// and what stands under the lamps of an open parking level.
// All by the material's name (building-surface.js RULES), without a texture read but one of the shadow map, on the
// underside of awnings in the sun.
const through = /* glsl */ `
  #ifndef USE_MAP
  if (surfK == ${SURFACE_KIND.indoor}) totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.97, 0.9) * ((surfN.y > 0.5 ? 0.34 : surfN.y < -0.5 ? 0.2 : 0.27) * (1.0 - 0.25 * lookState.x));
  else if (surfK == ${SURFACE_KIND.indoorlamp}) totalEmissiveRadiance += diffuseColor.rgb * 1.9;
  if (surfK >= ${SURFACE_KIND.cloth} && surfK <= ${SURFACE_KIND.signlit}) {
    vec3 own = max(diffuseColor.rgb, vec3(1e-3));
    float run = surfHash(vec2(floor(surfSeed * 255.0 + 0.5), floor(dot(own, vec3(37.0, 91.0, 57.0))))); // one board or awning from the next
    if (surfK == ${SURFACE_KIND.cloth}) {
      vec3 deep = own * sqrt(own / max(own.r, max(own.g, own.b)));                 // the colour is fuller for having come through
      #if NUM_HEMI_LIGHTS > 0 // the sky through it, most from under it: dark cloth in the shade is still cloth, not a hole
        totalEmissiveRadiance += mix(own, deep, 0.5) * hemisphereLights[0].skyColor * (RECIPROCAL_PI * (surfN.y < -0.05 ? 0.62 : 0.25));
      #endif
      #if NUM_DIR_LIGHTS > 0
      if (surfN.y < -0.05 && surfL.z < 0.0 && SURF_LEVEL > 0) { // from under it: the sun on its back
        float open = 1.0;
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          vec3 at = vDirectionalShadowCoord[0].xyz / vDirectionalShadowCoord[0].w;   // half a metre nearer to the sun: beyond the cloth itself
          open = max(at.x, at.y) < 1.0 && min(at.x, at.y) > 0.0 ? texture(directionalShadowMap[0], vec3(at.xy, at.z - 0.5 * lookSunSoft.x)) : 1.0;
        #endif
        totalEmissiveRadiance += deep * directionalLights[0].color * (RECIPROCAL_PI * 0.62 * open * -surfL.z);
      }
      #endif
      if (glassShops > 0.0) { // after dark: the lamps under it, a warm place every metre and a half
        float u = (fract(surfP.x / 1.5) - 0.5) * 1.5, hot = exp(-3.0 * u * u);
        float side = surfN.y < -0.05 ? 0.75 : surfN.y > 0.05 ? 0.3 : 0.42;
        totalEmissiveRadiance += deep * mix(vec3(1.0, 0.5, 0.2), vec3(1.0, 0.85, 0.64), hot) * (glassShops * side * (0.2 + 0.8 * hot));
      }
    } else if (surfK == ${SURFACE_KIND.sign}) {
      if (glassShops > 0.0) {
        if (surfN.y < -0.5) { // a strip of light in the foot of some boards
          if (run < 0.6) totalEmissiveRadiance += glassShops * (run < 0.12 ? vec3(0.5, 3.4, 4.6) : run < 0.22 ? vec3(4.6, 0.7, 1.7) : vec3(4.2, 3.1, 1.9));
        } else if (abs(surfN.y) < 0.3 && run > 0.45) { // and some are boxes with tubes behind a coloured face
          float u = (fract(surfP.x / 0.62) - 0.5) * 0.62, hot = mix(0.62, exp(-22.0 * u * u), 1.0 - smoothstep(0.1, 0.3, surfF.x));
          totalEmissiveRadiance += sqrt(own) * own * mix(vec3(1.0, 0.78, 0.56), vec3(1.15, 1.08, 0.98), hot) * (glassShops * (0.9 + 0.7 * hot) * (1.0 - 0.75 * dot(own, vec3(0.333)))); // (a pale face is as bright as a dark one, not a white hole)
        }
      }
    } else if (surfK == ${SURFACE_KIND.signlit}) { // its own colour, a pale one held back so that the words on it stay readable
      totalEmissiveRadiance += own * mix(vec3(1.0, 0.86, 0.7), vec3(1.0), 0.6) * (glassShops * 1.2 * (1.0 - 0.6 * dot(own, vec3(0.333))));
    } else if (surfK == ${SURFACE_KIND.neon}) { // a glass tube: on by day too, though hardly seen then
      vec3 tone = own / max(own.r, max(own.g, own.b)); tone *= tone;
      float to = abs(dot(surfV, vec3(0.0, 0.0, 1.0)));
      totalEmissiveRadiance += mix(tone, vec3(1.0), 0.28 * to) * mix(1.1, 7.5, lookState.x);
    } else if (lookState.x > 0.0) { // frosted lamp glass: brightest where one looks straight in
      float to = clamp(-surfV.z, 0.0, 1.0);
      totalEmissiveRadiance += own * mix(vec3(0.8, 0.42, 0.16), vec3(1.5, 1.32, 1.05), to * to) * (0.95 * lookState.x);
    }
  }
  #endif
`;

const after = /* glsl */ `
  const int glassLevel = GLASS_LEVEL;
  if (GLASS_LEVEL > 0 && surfW.x > 0.004) {
    const bool life = GLASS_LEVEL > 2;                        // what src/glass-life.js adds: high and ultra
    vec4 made = vec4(0.0), one = vec4(0.5);            // what the glass is like (KINDS there), and this pane's own numbers
    float dull = 1.0;
    float dist = length(vViewPosition);
    float near = 1.0 - (glassLevel > 1 ? smoothstep(60.0, 85.0, dist) : smoothstep(30.0, 45.0, dist));
    bool full = GLASS_LEVEL > 1 && near > 0.0;
    float px = max(surfF.x, surfF.y);
    // the light outside, as an upright white surface here sends it back: shadows and all
    vec3 paint = max(diffuseColor.rgb, vec3(1e-3));
    vec3 sunOn = reflectedLight.directDiffuse / paint, skyOn = reflectedLight.indirectDiffuse / paint;
    vec3 V = vec3(surfV.xy, min(surfV.z, -0.004));
    mat3 axes = mat3(surfT, surfB, surfN);
    vec3 behind, film = vec3(0.0);
    float f0 = 0.09, side = 0.0, real = 0.0;            // real: how much of a room that is really there is seen
    vec3 hue = vec3(0.0);
    vec2 tilt = vec2(0.0), at = surfP;
    #ifdef USE_MAP
      GlassAt a;
      a.band = int(atlasBand + 0.5);
      a.bay = surfDim.x; a.storey = surfDim.y;
      a.key = vGlass.x; a.home = vGlass.y;
      a.p = vec2(vMapUv.x * surfDim.x, (1.0 - surfCell.y) * surfDim.y);
      a.V = V; a.px = px; a.eye = dist; a.built = glassInsideInfo.z; a.at = cameraPosition + axes * surfV * dist; a.T = surfT.xz;
      vec4 row2 = texelFetch(glassTable, ivec2(2, a.band), 0), row3 = texelFetch(glassTable, ivec2(3, a.band), 0);
      vec3 old = row2.rgb * vColor.rgb, frame = row3.rgb * vColor.rgb;
      vec4 row = texelFetch(glassTable, ivec2(1, a.band), 0);
      f0 = row.y;
      float blades = 0.0;
      if (abs(row.z) > 0.5 && dist > 90.0) {
        // 0.44 m deep, a third of a bay to the side per storey
        float third = a.bay / 3.0, len = length(vec2(third, a.storey));
        float across = (V.x * a.storey - sign(row.z) * V.y * third) / len;
        blades = min(0.44 * abs(across) / -V.z * abs(row.z) * len / (third * a.storey), 0.95) * smoothstep(90.0, 150.0, dist);
      }
      behind = mix(old, paint, smoothstep(0.9, 1.0, surfW.x)) * (sunOn + skyOn); // as painted
      hue = old;
      if (near > 0.0 || px < 0.6) {
        GlassPane w = glassFind(a, vec4(0.0));
        // shops and lobbies keep their lights on by day; after dark the lit quads do it
        vec3 works = vec3(1.0, 0.86, 0.68) * 0.3 * (1.0 - smoothstep(0.08, 0.3, lookState.x));
        if (!(full && near >= 1.0) && w.kind.x > 0.5 && w.kind.x != ${CHURCH}.0 && w.kind.x != ${PARK}.0) behind = mix(behind, glassAfar(a, w, skyOn, sunOn, works), 1.0 - smoothstep(0.35, 0.6, px));
        glassReal(a, w);
        real = a.real.a;
        if (real > 0.0 && !(full && near >= 1.0)) behind = mix(behind, a.real.rgb, real * (1.0 - smoothstep(0.35, 0.6, px)) * max(near, 1.0 - smoothstep(0.08, 0.3, lookState.x))); // (at night a far window is the lit quad's alone)
        side = w.side * near;
        at = surfP + (w.at - a.p);
        float hot = sunOn.r + sunOn.g > 0.004 ? glassSun(w.at, w.kind.y, w.rect, surfL) : 0.0;
        if (GLASS_LEVEL > 1 && full && w.kind.x > 0.5) {
          vec3 room = glassBehind(a, w, surfL, skyOn, sunOn, vec3(0.0), works);
          behind = mix(behind, room, near);
        }
        // no two panes stand quite alike, and none is quite flat
        vec2 mid = (w.at - 0.5 * (w.rect.xy + w.rect.zw)) / max(w.rect.zw - w.rect.xy, 0.1);
        vec4 h = glassHash(vec3(floor(a.p.x / a.bay), w.number + 5.0, a.key));
        tilt = ((h.xy - 0.5) * 0.034 + (h.zw - 0.5) * 0.024 * mid) * (1.0 - smoothstep(0.1, 0.5, px));
        f0 *= 0.8 + 0.4 * h.w;
        // dust, thicker along the edges: it is what shows the shadow of the head on the glass
        float rim = glassLevel > 1 ? 1.0 - textureLod(surfMask, atlasUv + (w.at - a.p) / vec2(surfDim.x, -surfDim.y * ${ATLAS_BANDS.toFixed(1)}), 3.6).r : 0.3;
        film = (skyOn + sunOn * hot) * (0.012 + 0.07 * rim * rim) * near;
        if (GLASS_LEVEL > 2) {
          vec2 q = w.at - w.rect.xy, size = w.rect.zw - w.rect.xy, e = min(q, size - q);
          made = lifeKind(vec4(row.w, row2.w, fract(row3.w), step(1.5, row3.w)), surfSeed); one = h;
          tilt += lifeTilt(at, mid, made, h, px);
          film += (skyOn + sunOn * hot) * (LIFE_DUST * made.y * lifeDust(q, size, h, px) * near);
          if (made.w > 0.5) { vec2 seal = lifeSeal(min(e.x, e.y), px); behind = behind * seal.x + (skyOn + sunOn * hot) * (0.3 * seal.y); }
        }
        if (f0 > 0.0) behind *= glassHue(hue); // (not where an opening has no glass)
        // the sides of the reveal: the frame's own colour, in its own light
        if (side > 0.0) {
          vec3 N = vec3(w.face, 0.0);
          vec3 on = skyOn * (0.62 + 0.3 * N.y) * (1.0 - 0.5 * w.deep);
          #if NUM_DIR_LIGHTS > 0
            float z = w.deep * w.kind.y;
            vec2 sp = a.p + V.xy * (z / -V.z);
            on += directionalLights[0].color * RECIPROCAL_PI * max(dot(N, surfL), 0.0) * glassSun(sp, z, w.rect, surfL) * step(0.004, sunOn.r + sunOn.g);
          #endif
          behind = mix(behind, frame * on, side);
        }
      }
      // take the painted glass out of this pixel, keep the frame and the wall
      vec3 rest = clamp((paint - surfW.x * old) / paint, 0.0, 1.0) * (1.0 - smoothstep(0.93, 1.0, surfW.x));
    #else
      // glass without paint: its own colour, and a sheet that is never quite flat
      behind = paint * (sunOn + skyOn) * 0.75;
      vec3 rest = vec3(0.0);
      int room = int(vSheet.z + 0.5);
      f0 = surfK == ${SURFACE_KIND.mirror} ? 0.8 : 0.1;    // polished metal
      if (surfK == ${SURFACE_KIND.glass} && abs(surfN.y) < 0.3) {
        // a pane without paint: src/glass-sheets.js
        vec2 size = vSheet.x < 0.05 ? vec2(4.0, 3.4) : vSheet.xy, q = vSheet.x < 0.05 ? mod(surfP, size) : vSheetAt * size;
        vec4 h = glassHash(vec3(vSheet.w, floor(vSheet.xy * 3.0) + 0.5));
        f0 = 0.13 * (0.8 + 0.4 * h.w);
        if (room == ${SHEET.blind}) { // slats, pulled down for good
          float rib = fract(surfP.y / 0.05);
          behind *= 1.0 - (0.3 * smoothstep(0.55, 1.0, rib) + 0.1 * rib) * (1.0 - smoothstep(0.012, 0.04, px));
        } else if (room == ${SHEET.frost}) { // ground or printed: light, but nothing to be seen through it
          if (GLASS_LEVEL > 2) { behind = paint * (skyOn + sunOn * 0.7) * 0.85 + vec3(1.0, 0.9, 0.74) * (0.06 * glassShops); f0 = 0.05; dull = 0.3; }
        } else if (room > 0) {
          GlassAt a; a.V = V; a.px = px; a.eye = dist; a.at = cameraPosition + axes * surfV * dist; a.T = surfT.xz;
          a.built = glassInsideInfo.z + (room == ${SHEET.lobby} ? glassInsideInfo.w : 0.0); // (no lit quads there: see below)
          GlassPane w = glassSheet(a, size, q, surfP, room, vSheet.w, surfSeed * 97.0);
          vec3 works = vec3(1.0, 0.86, 0.68) * 0.3 * (1.0 - smoothstep(0.08, 0.3, lookState.x));
          if (room == ${SHEET.lobby}) works = max(works, vec3(0.8, 0.74, 0.62) * glassShops);  // no lit quads there: src/citylights-windows.js
          vec3 body = behind * 0.3;                                       // what the glass itself sends back
          if (!(full && near >= 1.0)) behind = mix(vec3(0.03) * skyOn + works * (room == ${SHEET.shop} || room == ${SHEET.lobby} ? 0.25 : 0.0), glassAfar(a, w, skyOn, sunOn, works), 1.0 - smoothstep(0.35, 0.6, px));
          glassReal(a, w);
          real = a.real.a;
          if (real > 0.0 && !(full && near >= 1.0)) behind = mix(behind, a.real.rgb, real * (1.0 - smoothstep(0.35, 0.6, px)) * max(near, 1.0 - smoothstep(0.08, 0.3, lookState.x)));
          if (GLASS_LEVEL > 1 && full) behind = mix(behind, glassBehind(a, w, surfL, skyOn, sunOn, vec3(0.0), works), near);
          behind = behind * glassHue(paint) + body;
          if (vSheet.x > 0.05) { // the bead of rubber that holds it
            vec2 e = max(min(q, size - q), 0.0); film = (skyOn + sunOn) * 0.035 * exp(-min(e.x, e.y) * 16.0) * near; // (at an edge seen from far off q lies metres outside: exp() of that is infinite, times near = 0 a black pixel)
            behind *= 1.0 - 0.75 * clamp(0.5 - (min(e.x, e.y) - 0.014) / max(px, 0.002), 0.0, 1.0) * (1.0 - smoothstep(0.02, 0.06, px));
          }
        }
        tilt = ((h.xy - 0.5) * 0.03 + (h.zw - 0.5) * 0.022 * (q / size - 0.5)) * (1.0 - smoothstep(0.1, 0.5, px));
        if (GLASS_LEVEL > 2) {
          made = lifeKind(LIFE_SHEET[clamp(room, 0, 7)], surfSeed); one = h; hue = paint;
          tilt += lifeTilt(surfP, clamp(q / size, 0.0, 1.0) - 0.5, made, h, px);
          film += (skyOn + sunOn) * (LIFE_DUST * made.y * lifeDust(q, size, h, px) * near);
          vec2 e = min(q, size - q);
          if (made.w > 0.5 && vSheet.x > 0.05) { vec2 seal = lifeSeal(min(e.x, e.y) - 0.012, px); behind = behind * seal.x + (skyOn + sunOn) * (0.3 * seal.y); }
        }
      } else if (full) {
        tilt = 0.006 * vec2(sin(surfP.x * 1.9 + surfP.y * 0.6 + surfSeed * 40.0), sin(surfP.y * 1.3 - surfP.x * 0.5));
        if (life && surfK == ${SURFACE_KIND.glass}) film += (skyOn + sunOn) * (LIFE_DUST * near * (0.35 + 1.3 * smoothstep(0.4, 0.75, textureLod(surfNoise, surfP * 0.3, clamp(log2(px * 77.0), 0.0, 6.0)).g))); // a roof of glass: nobody gets up there with a cloth
      }
    #endif
    vec3 n = normalize(vec3(tilt, 1.0));
    float c = clamp(-dot(V, n), 0.0, 1.0), g = 1.0 - c;
    float fresnel = f0 + (0.94 - f0) * g * g * g * g * g;
    vec3 R = V + 2.0 * c * n;
    R.z = abs(R.z);
    vec3 mirror = vec3(0.0);
    // two panes, not quite parallel: everything twice. (In a loop, and not written twice: the mirror is a good part of what the driver has to compile)
    int panes = GLASS_LEVEL > 2 && full && surfK != ${SURFACE_KIND.mirror} && made.w > 0.5 && px < 0.03 ? 2 : 1;
    for (int k = 0; k < panes; k++) {
      vec3 R_ = R; vec2 at_ = at;
      if (k > 0) { R_ = reflect(V, normalize(vec3(tilt + (one.zw - 0.5) * 0.02, 1.0))); R_.z = abs(R_.z); at_ += V.xy * (0.03 / -V.z); }
      vec3 seen = glassMirror(R_, at_, axes, surfL, surfSeed, abs(surfN.y) < 0.3, full, min(surfF.x, surfF.y) / dist * 2.0);
      mirror = k > 0 ? mix(mirror, seen, LIFE_SECOND * (1.0 - smoothstep(0.015, 0.03, px))) : seen;
    }
    if (GLASS_LEVEL > 2 && full && surfK != ${SURFACE_KIND.mirror}) {
      #ifndef NO_LAMP_MAP
        if (lookState.x > 0.05 && abs(surfN.y) < 0.3) mirror += lifeLamps(cameraPosition + axes * surfV * dist, axes * R) * near;
      #endif
    }
    if (made.z > 0.0) mirror *= mix(vec3(1.0), hue / max(max(hue.r, max(hue.g, hue.b)), 0.004), made.z); // a coat has its colour
    if (surfK == ${SURFACE_KIND.mirror} && surfN.y < -0.5) { // over one's head it shows roofs and planting, dim and wavering
      vec2 sheet = surfP / vec2(1.72, 3.44), seam = min(fract(sheet), 1.0 - fract(sheet)) * vec2(1.72, 3.44);
      vec4 far = textureLod(surfNoise, (surfP + 0.3 * sin(surfP.yx * 1.3)) * vec2(0.02, 0.035), 3.0);
      mirror = skyHorizon * mix(vec3(0.135, 0.12, 0.1), vec3(0.085, 0.088, 0.066), smoothstep(0.35, 0.65, far.g)) * (0.9 + 0.2 * surfHash(floor(sheet)));
      mirror *= 1.0 - 0.5 * clamp(0.5 - (min(seam.x, seam.y) - 0.012) / max(px, 0.004), 0.0, 1.0) * (1.0 - smoothstep(0.1, 0.4, px));
    }
    if (surfK == ${SURFACE_KIND.mirror} && surfN.y > -0.5) { // upright it is brushed, not silvered: a step darker than the
      float j = abs(fract((surfP.y - 21.2) / 4.18 + 0.5) - 0.5) * 4.18; // sky it stands before, with a joint at every slab, or the storeys are lost in the clouds
      mirror *= vec3(0.42, 0.46, 0.51) * (1.0 - 0.7 * clamp(0.5 - (j - 0.09) / max(px, 0.004), 0.0, 1.0));
    }
    float glint = max(dot(axes * R, skySunDir), 0.0);
    if (glint > 0.9 && sunOn.r > 0.0) {
      float g8 = glint * glint; g8 *= g8; g8 *= g8;
      float g64 = g8 * g8; g64 *= g64; g64 *= g64;
      float g1024 = g64 * g64; g1024 *= g1024; g1024 *= g1024; g1024 *= g1024;
      mirror += skySun * skySunVis * (0.35 * g64 + 14.0 * g1024 + (life ? lifeFlash(one, skySunDir.y, g64) : 0.0)) * min(1.0, sunOn.r * 8.0);
    }
    if (f0 > 0.07) fresnel *= 1.0 - (1.0 - 0.07 / f0) * (1.0 - g) * real; // looked at straight, a pane before a real room is as clear as a shop's
    if (f0 < 0.0) { fresnel = 0.0; film = vec3(0.0); } // an opening without glass
    fresnel *= (1.0 - side) * dull;
    vec3 pane = mix(behind, mirror, fresnel) + film * (1.0 - side);
    #ifdef USE_MAP
      if (blades > 0.0) {
        vec3 on = skyOn * 0.8;
        #if NUM_DIR_LIGHTS > 0
          on += directionalLights[0].color * RECIPROCAL_PI * max(-sign(V.x) * surfL.x, 0.0) * clamp(surfL.z * 2.0, 0.0, 1.0) * step(0.004, sunOn.r + sunOn.g);
        #endif
        pane = mix(pane, vec3(0.262, 0.080, 0.048) * on, blades); // cds_louvre
      }
    #endif
    reflectedLight.directDiffuse *= rest;
    reflectedLight.indirectDiffuse *= rest;
    totalEmissiveRadiance += pane * surfW.x;
  }
${through}
`;

const vertex = /* glsl */ `
#ifdef USE_MAP
  {
    float seed = floor(surf.y + 0.5);
    float down = uv.y * ${ATLAS_BANDS.toFixed(1)} - surf.x;            // the storey's floor, from any of its corners
    float ground = position.y - (1.0 - down) * wallDim.y * 128.0;
    vGlass = vec2(glassKey(dot(vSurfT.xz, position.xz) - uv.x * wallDim.x * 128.0, ground, seed), 1.0 - mod(seed, 2.0));
  }
#else
${SHEET_VERTEX(SURFACE_KIND.glass)}
#endif
`;
const vertexPars = /* glsl */ `
#ifdef USE_MAP
flat varying vec2 vGlass; // number of this storey of the wall, 1 = people live here
${GLASS_KEY}#else
${SHEET_VERTEX_PARS}#endif
`;

Object.assign(surfaceHooks, {
  key: `glass-10`,
  vertexPars, vertex, pars, after,
  glass: '',
  prepare(material) { if (material.map) fillTable(material.map); },
});
Object.assign(surfaceHooks.uniforms, glassUniforms);
