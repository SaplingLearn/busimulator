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
// The rooms are ours, not surveyed: ordinary homes, offices, shops and lobbies, picked by a hash.
//
// ?glass=0 turns it off, 1 is the cheap path of the low preset (reveal and reflection, no room by
// day), 2 the full one. It follows surfLevel (?surface= and the quality preset) otherwise.

import * as THREE from 'three';
import { ATLAS_BANDS } from './atlas.js';
import { FANCY } from './look.js';
import { surfaceHooks, surfaceRects, surfaceUniforms } from './building-surface.js';

// ---- which band has which glass ----------------------------------------------------------------
// room: what is behind the panes. deep: how far the glass lies behind the wall's face (m). bays: how
// many bays share a room. far: depth of the room (m). f0: how much the glass reflects square on
// (float glass about 0.09 for two panes, coated curtain walls more).
const PLAIN = 0, ROOM = 1, SHOP = 2, LOBBY = 3, CHURCH = 4, OFFICE = 5, HOME = 6; // ROOM: a home or an office, by building
const MASONRY = { room: ROOM, deep: 0.11, bays: 1, far: 4.6, f0: 0.09 };
const CURTAIN = { room: OFFICE, deep: 0.03, bays: 3, far: 7, f0: 0.15 };
const SHOPS = { room: SHOP, deep: 0.05, bays: 2, far: 9, f0: 0.08 };
const HALL = { room: LOBBY, deep: 0.05, bays: 9, far: 9, f0: 0.09 };
const LEADED = { room: CHURCH, deep: 0.14, bays: 1, far: 8, f0: 0.05 };
const BANDS = { // by number in tools/make_building_models.py (B_...); the rest are MASONRY
  4: { ...HALL, deep: 0.1, bays: 1, far: 5 },   // LIME_GROUND: a glazed door
  5: CURTAIN, 6: HALL, 8: { ...CURTAIN, deep: 0.05 }, 9: SHOPS,
  11: { ...CURTAIN, deep: 0.05 }, 13: { ...HALL, bays: 2, deep: 0.1 }, 14: CURTAIN, 15: { ...MASONRY, far: 6 },
  17: { ...MASONRY, room: PLAIN }, 18: CURTAIN, 19: { ...CURTAIN, deep: 0.1 }, 23: { ...MASONRY, room: LOBBY, far: 7 },
  25: { ...MASONRY, room: OFFICE, far: 6 }, 27: { ...CURTAIN, deep: 0.08 }, 28: { ...MASONRY, room: OFFICE, far: 6 },
  30: { ...MASONRY, room: OFFICE, far: 6 }, 31: CURTAIN, 32: { ...MASONRY, room: OFFICE, far: 6 }, 33: { ...MASONRY, room: OFFICE, far: 7 },
  35: CURTAIN, 37: CURTAIN, 38: { ...HALL, deep: 0.03 }, 39: LEADED, 40: LEADED, 42: LEADED, 46: HALL,
  47: { ...MASONRY, room: OFFICE, bays: 2, far: 7 }, 48: { ...MASONRY, room: OFFICE, bays: 2, far: 7, deep: 0.16 },
  49: { ...MASONRY, room: OFFICE, far: 7, deep: 0.16 }, 50: { ...HALL, bays: 1, deep: 0.16 },
  51: { ...HALL, deep: 0.08 }, 53: HALL, 54: { ...MASONRY, room: OFFICE, far: 6 },
  59: { ...SHOPS, far: 11 }, 60: { ...MASONRY, room: OFFICE, deep: 0.09, bays: 2, far: 8 }, 61: { ...MASONRY, room: OFFICE, deep: 0.09, bays: 2, far: 8 },
};
const MAX_PANES = 4;
const TABLE_W = 4 + MAX_PANES;
/** Rows of glassTable for a lit pane on glass without paint: the quad is the pane. */
export const GLASS_ROW = { window: ATLAS_BANDS, shop: ATLAS_BANDS + 1, hall: ATLAS_BANDS + 2 };
const UNPAINTED = [{ ...MASONRY, deep: 0.03 }, { ...SHOPS, deep: 0.03 }, { ...HALL, bays: 1, deep: 0.03, far: 5 }];
const TABLE_H = ATLAS_BANDS + UNPAINTED.length;
/** 'shop' or '' : what stands behind the panes of an atlas band. */
export const glassRow = (band) => (BANDS[band]?.room === SHOP ? 'shop' : '');

const table = new THREE.DataTexture(new Float32Array(TABLE_W * TABLE_H * 4), TABLE_W, TABLE_H, THREE.RGBAFormat, THREE.FloatType);
table.minFilter = table.magFilter = THREE.NearestFilter;

// ---- uniforms -----------------------------------------------------------------------------------
let forced = null; // ?glass=
try {
  const q = new URLSearchParams(globalThis.location?.search ?? '').get('glass');
  if (q !== null && q !== '') forced = Math.max(0, Math.min(2, Number(q) || 0));
} catch { /* no location under node */ }

const colour = (hex) => ({ value: new THREE.Color(hex) });
export const glassUniforms = {
  glassTable: { value: table },
  glassForce: { value: forced ?? -1 },        // -1: as surfLevel
  surfLevel: surfaceUniforms.surfLevel,
  // the sky's own (src/sky.js), once bindGlassSky() has been called
  skyZenith: colour(0x6fa8dc), skyHorizon: colour(0xdcebf5), skyGlow: colour(0xff8a3c), skySun: colour(0xfff3dc),
  skySunDir: { value: new THREE.Vector3(0.4, 0.8, 0.4) }, skyTwilight: { value: 0 }, skySunVis: { value: 1 },
};
/** Share the sky dome's uniforms, before the first frame. @param U  uniforms of src/sky.js createSky() */
export function bindGlassSky(U) {
  Object.assign(glassUniforms, {
    skyZenith: U.zenith, skyHorizon: U.horizon, skyGlow: U.glowColor, skySun: U.sunColor,
    skySunDir: U.sunDir, skyTwilight: U.twilight, skySunVis: U.sunVis,
  });
  Object.assign(surfaceHooks.uniforms, glassUniforms);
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

/** Average colour (linear) of the painted glass and of the frame round it, per band. */
function paintOf(map, b) {
  const img = map?.image, mask = surfaceUniforms.surfMask.value?.image;
  const glass = [0, 0, 0, 0], frame = [0, 0, 0, 0];
  if (img?.data && mask?.data && img.width === mask.width && img.height === mask.height) {
    const w = img.width, bh = img.height / ATLAS_BANDS, c = new THREE.Color();
    for (let y = 1; y < bh; y += 3) {
      for (let x = 0; x < w; x += 3) {
        const i = ((b * bh + y) * w + x) * 4;
        const to = mask.data[i] > 250 ? glass : mask.data[i + 1] > 250 ? frame : null;
        if (!to) continue;
        c.setRGB(img.data[i] / 255, img.data[i + 1] / 255, img.data[i + 2] / 255, THREE.SRGBColorSpace);
        to[0] += c.r; to[1] += c.g; to[2] += c.b; to[3]++;
      }
    }
  }
  const mean = (a, d) => (a[3] ? a.slice(0, 3).map((v) => v / a[3]) : d);
  return [mean(glass, [0.012, 0.018, 0.028]), mean(frame, [0.1, 0.1, 0.1])];
}

function fillTable(map) {
  const [cw, ch] = surfaceRects.cell, D = table.image.data;
  for (let b = 0; b < TABLE_H; b++) {
    const painted = b < ATLAS_BANDS, k = painted ? BANDS[b] ?? MASONRY : UNPAINTED[b - ATLAS_BANDS];
    const panes = painted ? panesOf(b) : [], [glass, frame] = paintOf(painted ? map : null, b);
    const at = (t) => (b * TABLE_W + t) * 4;
    D.set([k.room, k.deep, k.bays, k.far], at(0));
    D.set([panes.length, k.f0, 0, 0], at(1));
    D.set([...glass, 0], at(2));
    D.set([...frame, 0], at(3));
    panes.forEach((p, i) => D.set([p[0] / cw, 1 - p[3] / ch, p[2] / cw, 1 - p[1] / ch], at(4 + i)));
  }
  table.needsUpdate = true;
}

// ---- GLSL shared by the walls and the lit windows ------------------------------------------------
// Wall axes: x along the wall (to the right seen from outside), y up, z out of it. Metres; x from the
// start of the wall (atlas u = 0), y from the floor of the storey.
export const GLASS_GLSL = /* glsl */ `
uniform highp sampler2D glassTable;
uniform int glassForce;

/** One place: which storey of which wall, and where on it. */
struct GlassAt { int band; float bay, storey, key, home; vec2 p; vec3 V; float px; };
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

/** Ray against a box: distance or 1e9; n: the side it meets. */
float glassBox(vec3 o, vec3 inv, vec3 lo, vec3 hi, out vec3 n) {
  vec3 a = (lo - o) * inv, b = (hi - o) * inv, m = min(a, b), M = max(a, b);
  float t = max(max(m.x, m.y), m.z);
  n = -sign(inv) * step(m.yzx, m.xyz) * step(m.zxy, m.xyz);
  return t > 0.0 && t < min(min(M.x, M.y), M.z) ? t : 1e9;
}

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
  bool goods = false;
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
  } else if (kind == ${SHOP}) {
    // goods on shelves, a cafe with a counter, or a plain bright room with things on rails
    float sort = r.w < 0.45 ? 0.0 : r.w < 0.8 ? 1.0 : 2.0;
    wall = mix(vec3(0.7, 0.66, 0.58), 0.5 + 0.17 * cos(6.283 * (r.x + vec3(0.0, 0.12, 0.3))), 0.6);
    if (sort < 0.5) { if (p.y < 2.0 && n.y == 0.0) wall = glassShelves(vec2(along, p.y), r.x, per); }
    else if (sort < 1.5) {
      if (p.y < 1.15) wall = vec3(0.33, 0.22, 0.13) * (1.0 - 0.3 * step(fract(along / 0.14), 0.1) * (1.0 - smoothstep(0.02, 0.06, per)));
      else if (n.z != 0.0) { // boards over the counter, a shelf of cups
        vec2 q = abs(vec2(fract(p.x / 1.5) * 1.5 - 0.75, p.y - 2.25)) - vec2(0.62, 0.34);
        if (max(q.x, q.y) < 0.0) wall = vec3(0.05, 0.055, 0.05) + 0.22 * step(0.62, fract(p.y / 0.13)) * step(q.x, -0.1) * (1.0 - smoothstep(0.03, 0.08, per));
      }
    } else if (n.y == 0.0 && abs(p.y - 1.25) < 0.5) {
      float h = fract(sin(floor(along / 0.09) * 12.9898 + r.x * 90.0) * 43758.55);
      float rack = step(0.25, fract(along / 2.2)), seen = 1.0 - smoothstep(0.04, 0.12, per);
      wall = mix(wall, 0.24 + 0.14 * cos(6.283 * (floor(along / 2.2) * 0.37 + r.y + vec3(0.0, 0.2, 0.4))) + 0.16 * (mix(0.5, h, seen) - 0.5), rack);
    }
    floorC = mix(vec3(0.36, 0.26, 0.17), vec3(0.4, 0.39, 0.37), step(0.5, k.y));
    if (n.y < 0.0) {
      vec2 q = (fract(p.xz / vec2(1.5, 1.9) + 0.25) - 0.5) * vec2(1.5, 1.9);
      glow = 5.0 * clamp(0.5 - (length(q) - 0.11) / max(per, 0.02), 0.0, 1.0);
    }
    aLo = vec3(S.x * 0.12 + S.x * 0.35 * k.z, 0.0, 2.2 + 1.2 * k.w); aHi = aLo + vec3(1.8, 1.25, 0.7);
    aC = vec3(0.42, 0.32, 0.22);
    bLo = vec3(S.x * (0.62 + 0.15 * k.x), 0.0, 4.2); bHi = bLo + vec3(1.0, 1.4, 0.6);
    bC = vec3(0.5, 0.46, 0.4);
    if (sort > 0.5 && sort < 1.5) { // the counter, a table by the window
      aLo = vec3(S.x * 0.2, 0.0, S.z * 0.72); aHi = vec3(S.x * 0.95, 1.05, S.z * 0.72 + 0.7);
      bLo = vec3(S.x * (0.15 + 0.5 * k.x), 0.0, 1.1); bHi = bLo + vec3(0.75, 0.75, 0.75);
      bC = vec3(0.3, 0.2, 0.12);
    }
    goods = sort < 0.5;
    lampAt = vec3(0.0);
  } else {
    wall = mix(vec3(0.63, 0.6, 0.55), vec3(0.42, 0.29, 0.18) * (0.75 + 0.5 * step(0.2, fract(along / 0.17))), n.z != 0.0 ? 1.0 - smoothstep(0.04, 0.12, per) : 0.0);
    floorC = mix(vec3(0.3, 0.29, 0.27), vec3(0.42, 0.39, 0.34), step(0.5, step(0.5, fract(p.x / 1.2)) + step(0.5, fract(p.z / 1.2)) - 1.0));
    if (n.y < 0.0) {
      float q = abs(fract(p.z / 1.9 + 0.3) - 0.5) * 1.9 - 0.07;
      glow = 3.4 * clamp(0.5 - q / max(per, 0.02), 0.0, 1.0);
    }
    aLo = vec3(S.x * 0.5 - 1.4 + k.x, 0.0, S.z * 0.62); aHi = aLo + vec3(2.8, 1.08, 0.8);
    aC = vec3(0.5, 0.45, 0.38);
    bLo = vec3(S.x * (r.y < 0.5 ? 0.1 : 0.8), 0.0, 2.4); bHi = bLo + vec3(0.5, S.y, 0.5);  // a column
    bC = vec3(0.6, 0.58, 0.54);
    lampAt = vec3(0.0);
  }
  vec3 c = n.y > 0.0 ? floorC : n.y < 0.0 ? vec3(0.74, 0.73, 0.7) : wall;

  // two masses of furniture
  float tb = glassBox(o, inv, aLo, aHi, m);
  if (tb < t) { t = tb; n = m; c = aC; glow = 0.0; if (goods && m.z != 0.0) c = glassShelves((o + d * t).xy, r.y, per); }
  tb = glassBox(o, inv, bLo, bHi, m);
  if (tb < t) { t = tb; n = m; c = bC; glow = 0.0; if (kind == ${HOME} && k.y < 0.55 && m.x != 0.0) c = glassShelves((o + d * t).zy, r.z, per) * 0.8; }
  p = o + d * t;

  // corners get less light
  vec3 e = min(p, S - p);
  float near = max(min(e.x, e.y), min(max(e.x, e.y), e.z));
  c *= 1.0 - 0.32 * exp(-4.5 * max(near, 0.0));
  // daylight falls off quickly behind a window
  vec3 light = day * (n.y > 0.0 ? 1.1 : n.y < 0.0 ? 0.75 : 0.85) * (0.2 / (1.0 + 0.45 * p.z * p.z) + 0.022);
  if (L.z > 0.02 && sun.r + sun.g > 0.01) { // a patch of sun
    light += sun * glassSun(p.xy, p.z, win, L) * max(dot(n, vec3(L.xy, -L.z)), 0.0) / L.z * 0.3;
  }
  if (kind == ${HOME}) {
    vec3 q = lampAt - p;
    light += lamp * (0.34 + 1.5 / (1.0 + 0.8 * dot(q, q)));
    // the lamp itself: a shade
    vec3 h = lampAt - o;
    float at = dot(h, d);
    if (at < t) glow = 3.2 * clamp(0.5 - (length((h - d * at) * vec3(1.0, 1.25, 1.0)) - 0.17 - 0.06 * k.w) / max(per, 0.015), 0.0, 1.0);
  } else {
    light += lamp * (n.y > 0.0 ? 0.95 : n.y < 0.0 ? 0.7 : 0.72 + 0.4 * p.y / S.y);
  }
  return c * light + (lamp + day * 0.03) * glow;
}

/**
 * What is behind a pane: the room, and the blind or the curtains that hang in front of it.
 * day, sun: the sky's and the sun's light outside, as an upright white surface sends it back; lamp: the
 * light of the room's lamps, works: more of it that shops and halls keep on by day.
 */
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
  float bays = max(w.kind.z, 1.0), room = floor(a.p.x / a.bay / bays), storey = a.storey;
  vec4 r = glassHash(vec3(room, 3.7, 0.0) + vec3(0.0, w.kind.x, a.key));
  vec4 s = glassHash(vec3(floor(a.p.x / a.bay) * 4.0 + w.number, 11.0, a.key + 0.5));
  vec3 d = vec3(a.V.xy, -a.V.z);
  if (kind == ${SHOP} || kind == ${LOBBY}) lamp += works; // by day too

  // blinds and curtains, 7 cm behind the glass
  vec2 q = w.at + d.xy * (0.07 / max(d.z, 0.05));
  vec2 size = w.rect.zw - w.rect.xy;
  vec3 cloth = vec3(0.0);
  float cover = 0.0;
  if (kind == ${HOME} || kind == ${OFFICE}) {
    float drop = s.x < 0.34 ? 0.0 : s.x < 0.9 ? 0.12 + 0.62 * s.x * s.y : 0.985;
    float foot = w.rect.w - size.y * drop, slats = step(0.5, r.w);
    float edge = clamp((q.y - foot) / max(a.px, 0.002) + 0.5, 0.0, 1.0) * step(0.001, drop);
    float seen = 1.0 - smoothstep(0.012, 0.04, a.px);
    float rib = fract(q.y / 0.05);
    cloth = mix(vec3(0.68, 0.64, 0.55), vec3(0.62, 0.64, 0.64), step(0.5, r.z)) * (1.0 - slats * seen * (0.34 * smoothstep(0.55, 1.0, rib) + 0.1 * rib));
    cloth *= 1.0 - 0.45 * seen * step(abs(q.y - foot - 0.012), 0.012);
    cover = edge;
    if (kind == ${HOME} && s.z < 0.5) { // curtains drawn back to the sides
      float wide = size.x * (0.13 + 0.17 * s.w), in0 = min(q.x - w.rect.x, w.rect.z - q.x) + 0.02 * sin(q.y * 2.1 + s.w * 9.0);
      float c1 = clamp((wide - in0) / max(a.px, 0.002) + 0.5, 0.0, 1.0);
      float fold = 0.8 + 0.2 * sin(q.x * 74.0 + 1.4 * sin(q.y * 1.7) + s.w * 20.0) * (1.0 - smoothstep(0.02, 0.05, a.px));
      cloth = mix(cloth, (0.5 + 0.2 * cos(6.283 * (r.y + vec3(0.0, 0.09, 0.22)))) * fold, c1);
      cover = max(cover, c1);
    }
  }
  vec3 seenC = vec3(0.0);
  if (cover < 0.995) {
    float ground = min(0.02, w.rect.y), left = room * bays * a.bay;
    float ceiling = max(storey - 0.3, w.rect.w + 0.03);
    vec3 S = vec3(bays * a.bay, ceiling - ground, w.kind.w * (0.8 + 0.45 * r.y));
    vec4 win = w.rect - vec4(left, ground, left, ground);
    seenC = glassRoom(vec3(w.at - vec2(left, ground), 0.0), d, S, kind, r, win, day, sun, L, lamp, a.px);
  }
  if (cover > 0.005) {
    float hot = glassSun(q, w.kind.y + 0.07, w.rect, L);
    // outside light on the cloth, and the room's lamps through it
    vec3 lit = (day * 0.34 + sun * hot * 0.5) + lamp * (0.62 + 0.3 * (q.y - w.rect.y) / size.y);
    seenC = mix(seenC, cloth * lit, cover);
  }
  return seenC;
}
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
uniform vec3 skyZenith;
uniform vec3 skyHorizon;
uniform vec3 skyGlow;
uniform vec3 skySun;
uniform vec3 skySunDir;
uniform float skyTwilight;
uniform float skySunVis;
#ifdef USE_MAP
flat varying vec2 vGlass;
#endif

/** The sky dome's colours (src/sky.js) without its stars and discs, with a few soft clouds. */
vec3 glassSky(vec3 d, bool full) {
${FANCY ? '  if (lookSkyMix.z < 0.004) return lookSky(d, 2.5);' : ''}
  float h = max(d.y, 0.0);
  vec3 c = mix(skyHorizon, skyZenith, sqrt(h));
  if (full) {
    float puff = textureLod(surfNoise, d.xz / (h + 0.22) * 0.09, 2.0).g;
    c = mix(c, mix(skyHorizon, vec3(dot(skyHorizon, vec3(0.34))), 0.5) * 1.08, 0.5 * smoothstep(0.5, 0.72, puff) * smoothstep(0.03, 0.25, h));
  }
  if (skyTwilight > 0.01) {
    float az = dot(normalize(skySunDir.xz + 1e-5), normalize(d.xz + 1e-5)) * 0.5 + 0.5;
    c = mix(c, skyGlow, clamp(skyTwilight * az * az * az * exp(-h * 6.0), 0.0, 0.9));
  }
  return c${FANCY ? ' * lookSkyMix.z + lookSky(d, 2.5)' : ''};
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
  if (upright) {
    float far = 25.0 / max(R.z, 0.1);
    vec2 q = p + R.xy * far;
    float soft = 0.3 + far * blur;
    float top = 13.0, tone = 0.5;
    if (full) {
      float h = surfHash(vec2(floor(q.x / 15.0), floor(seed * 255.0)));
      top = h < 0.12 ? 3.0 : 8.0 + 12.0 * h;
      tone = 0.25 + 0.5 * fract(h * 7.3);
    }
    vec3 lit = amb;
    #if NUM_DIR_LIGHTS > 0
      lit += directionalLights[0].color * max(-L.z, 0.0) * RECIPROCAL_PI;
    #endif
    vec3 house = mix(vec3(0.26, 0.15, 0.11), vec3(0.42, 0.37, 0.3), tone) * lit;
    if (full) {
      vec2 f = abs(fract(q / vec2(2.9, 3.3) + tone) - vec2(0.5, 0.55)) - vec2(0.17, 0.26);
      house *= 1.0 - 0.6 * clamp(0.5 - max(f.x, f.y) * 3.3 / soft, 0.0, 1.0) * step(3.6, q.y);
    }
    house = mix(vec3(0.24) * lit, house, smoothstep(-0.4, 0.4, q.y));
    house = mix(skyHorizon * 0.8, house, exp(-far / 260.0));
    c = mix(house, c, smoothstep(-soft, soft, q.y - top));
  } else {
    c = mix(amb * 0.3, c, smoothstep(-0.05, 0.05, w.y));
  }
  return c;
}
`;

const after = /* glsl */ `
  int glassLevel = glassForce < 0 ? surfLevel : glassForce;
  if (glassLevel > 0 && surfW.x > 0.004) {
    float dist = length(vViewPosition);
    float near = 1.0 - (glassLevel > 1 ? smoothstep(60.0, 85.0, dist) : smoothstep(30.0, 45.0, dist));
    bool full = glassLevel > 1 && near > 0.0;
    float px = max(surfF.x, surfF.y);
    // the light outside, as an upright white surface here sends it back: shadows and all
    vec3 paint = max(diffuseColor.rgb, vec3(1e-3));
    vec3 sunOn = reflectedLight.directDiffuse / paint, skyOn = reflectedLight.indirectDiffuse / paint;
    vec3 V = vec3(surfV.xy, min(surfV.z, -0.004));
    mat3 axes = mat3(surfT, surfB, surfN);
    vec3 behind, film = vec3(0.0);
    float f0 = 0.09, side = 0.0;
    vec2 tilt = vec2(0.0), at = surfP;
    #ifdef USE_MAP
      GlassAt a;
      a.band = int(atlasBand + 0.5);
      a.bay = surfDim.x; a.storey = surfDim.y;
      a.key = vGlass.x; a.home = vGlass.y;
      a.p = vec2(vMapUv.x * surfDim.x, (1.0 - surfCell.y) * surfDim.y);
      a.V = V; a.px = px;
      vec3 old = texelFetch(glassTable, ivec2(2, a.band), 0).rgb * vColor.rgb;
      vec3 frame = texelFetch(glassTable, ivec2(3, a.band), 0).rgb * vColor.rgb;
      f0 = texelFetch(glassTable, ivec2(1, a.band), 0).y;
      behind = mix(old, paint, smoothstep(0.9, 1.0, surfW.x)) * (sunOn + skyOn); // as painted
      if (near > 0.0) {
        GlassPane w = glassFind(a, vec4(0.0));
        side = w.side * near;
        at = surfP + (w.at - a.p);
        float hot = sunOn.r + sunOn.g > 0.004 ? glassSun(w.at, w.kind.y, w.rect, surfL) : 0.0;
        if (full && w.kind.x > 0.5) {
          // shops and lobbies keep their lights on by day; after dark the lit quads do it
          vec3 works = vec3(1.0, 0.86, 0.68) * 0.17 * smoothstep(0.12, 0.3, skyOn.g);
          vec3 room = glassBehind(a, w, surfL, skyOn, sunOn, vec3(0.0), works) * vec3(0.8, 0.84, 0.82);
          behind = mix(behind, room, near);
        } else behind *= mix(0.8, 1.0, hot);
        // no two panes stand quite alike, and none is quite flat
        vec2 mid = (w.at - 0.5 * (w.rect.xy + w.rect.zw)) / max(w.rect.zw - w.rect.xy, 0.1);
        vec4 h = glassHash(vec3(floor(a.p.x / a.bay), w.number + 5.0, a.key));
        tilt = ((h.xy - 0.5) * 0.028 + (h.zw - 0.5) * 0.02 * mid) * (1.0 - smoothstep(0.1, 0.5, px));
        // dust, thicker along the edges: it is what shows the shadow of the head on the glass
        float rim = glassLevel > 1 ? 1.0 - textureLod(surfMask, atlasUv + (w.at - a.p) / vec2(surfDim.x, -surfDim.y * ${ATLAS_BANDS.toFixed(1)}), 3.6).r : 0.3;
        film = (skyOn + sunOn * hot) * (0.012 + 0.07 * rim * rim) * near;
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
      f0 = 0.1;
      if (full) tilt = 0.006 * vec2(sin(surfP.x * 1.9 + surfP.y * 0.6 + surfSeed * 40.0), sin(surfP.y * 1.3 - surfP.x * 0.5));
    #endif
    vec3 n = normalize(vec3(tilt, 1.0));
    float c = clamp(-dot(V, n), 0.0, 1.0), g = 1.0 - c;
    float fresnel = f0 + (0.94 - f0) * g * g * g * g * g;
    vec3 R = V + 2.0 * c * n;
    R.z = abs(R.z);
    vec3 mirror = glassMirror(R, at, axes, surfL, surfSeed, abs(surfN.y) < 0.3, full, min(surfF.x, surfF.y) / dist * 2.0);
    float glint = max(dot(axes * R, skySunDir), 0.0);
    if (glint > 0.9 && sunOn.r > 0.0) {
      float g8 = glint * glint; g8 *= g8; g8 *= g8;
      float g64 = g8 * g8; g64 *= g64; g64 *= g64;
      float g1024 = g64 * g64; g1024 *= g1024; g1024 *= g1024; g1024 *= g1024;
      mirror += skySun * skySunVis * (0.35 * g64 + 14.0 * g1024) * min(1.0, sunOn.r * 8.0);
    }
    fresnel *= 1.0 - side;
    vec3 pane = mix(behind, mirror, fresnel) + film * (1.0 - side);
    reflectedLight.directDiffuse *= rest;
    reflectedLight.indirectDiffuse *= rest;
    totalEmissiveRadiance += pane * surfW.x;
  }
`;

const vertex = /* glsl */ `
#ifdef USE_MAP
  {
    float seed = floor(surf.y + 0.5);
    float down = uv.y * ${ATLAS_BANDS.toFixed(1)} - surf.x;            // the storey's floor, from any of its corners
    float ground = position.y - (1.0 - down) * wallDim.y * 128.0;
    vGlass = vec2(glassKey(dot(vSurfT.xz, position.xz) - uv.x * wallDim.x * 128.0, ground, seed), 1.0 - mod(seed, 2.0));
  }
#endif
`;
const vertexPars = /* glsl */ `
#ifdef USE_MAP
flat varying vec2 vGlass; // number of this storey of the wall, 1 = people live here
${GLASS_KEY}#endif
`;

Object.assign(surfaceHooks, {
  key: `glass-1`,
  vertexPars, vertex, pars, after,
  glass: '',
  prepare(material) { if (material.map) fillTable(material.map); },
});
Object.assign(surfaceHooks.uniforms, glassUniforms);
