// Glass without paint: the panes the generator lays as quads of a plain material (glass_dark, warren_glass, ...), about
// 6,000 of them: whole shopfronts, curtain walls, landmarks. The painted storeys know from the atlas where their panes
// are; a plain quad IS a pane, and all its shader needs to know is where on it a pixel lies, how large it is and what
// kind of room belongs behind it. That fits into the vertex attribute `surf` they have anyway (src/building-surface.js),
// because a pane needs no wall direction (its normal gives it) and no building number:
//   surf.x  the kind of surface: glass, as before
//   surf.y  room * 32 + a number of its own, 0..31
//   surf.zw 16 bits: 1 right edge, 1 upper edge, 7 width, 7 height (sizes on a logarithmic scale, 0: not a rectangle)
// No new attribute, no new draw call. Runs in tools/bake_world.mjs as well as in the browser.
import { ATLAS_BANDS } from './images.js';

const LEAST = 0.2, STEP = Math.log2(1.052);  // m; a step of size is 5 %: rooms are at most 2.5 % too wide or narrow
const sizeCode = (m) => Math.max(1, Math.min(127, Math.round(Math.log2(Math.max(m, LEAST) / LEAST) / STEP) + 1));
export const SHEET = Object.freeze({ plain: 0, frost: 1, shop: 2, lobby: 3, bays: 4, office: 5, home: 6, blind: 7 }); // the numbers of src/building-glass.js

/** Fronts of shops whose glass is a plain material: by the map's id, since no table says so. The rest are halls and offices. */
const SHOPS = new Set(['way/109337434', 'way/1119478975', 'way/1119478976', 'way/408045323', 'way/29588471', 'way/29580235', 'way/212272917', 'way/29613388']);
export const isShopfront = (osm) => SHOPS.has(osm);
/** Colleges with single sashes in a brick or stone front down to the ground: rooms behind those, no hall. */
const SASHES = new Set(['way/822626746', 'way/277435862']);
/** Garages for cars: the strips of glass in their roller doors, wide and low, show the service bays, the glass beside them the desk where one waits. */
const BAYS = new Set(['way/29827118', 'way/29941560', 'way/29904687']);
/** Ways in that are no hall to sit and read in: the desks of an office (the Case building's). */
const DESKS = new Set(['way/29904697']);
/** That as bits of sheetRoom()'s use. */
export const frontUse = (osm) => (isShopfront(osm) ? 2 : SASHES.has(osm) ? 4 : BAYS.has(osm) ? 8 : DESKS.has(osm) ? 16 : 0);

/** What lies behind a pane. foot, top: heights; use: 1 homes (else an institution), 2 shops below, 4 single windows below, 8 roller doors, 16 desks below. */
export function sheetRoom(name, w, h, foot, top, use) {
  if (/blind/.test(name)) return SHEET.blind;
  if (/frosted/.test(name)) return SHEET.frost;
  if (use & 8 && h < 0.72 && w > 2.4) return SHEET.bays;
  if (/spandrel|_paint$|^wall_glass$/.test(name) || h < 0.42 || w < 0.16) return SHEET.plain;
  const street = foot < 1.6 && (h > 1.5 || w > 2.4) || foot < 4.2 && top < 5.6;
  if (/^(warren_glass)$/.test(name)) return SHEET.home;
  if (/^(af_|morse_booth_|lmb_)/.test(name)) return SHEET.lobby;
  if (street && use & 24) return SHEET.office;
  if (street && use & 4 && w < 2.4 && h < 3) return SHEET.office;
  if (street) return use & 2 ? SHEET.shop : use & 1 && w < 2.4 ? SHEET.home : SHEET.lobby;
  return use & 1 ? SHEET.home : SHEET.office;
}

/** A pane's own number, 0..31, from where its middle lies: along its wall, u = x nz - z nx, and up. */
export function paneNumber(u, y, nx, nz) {
  let r = Math.imul(Math.round(u * 4), 73856093) ^ Math.imul(Math.round(y * 4), 19349663) ^ Math.imul(Math.round(Math.atan2(nx, nz) * 8), 83492791);
  r = Math.imul(r ^ (r >>> 15), 2246822519);
  return (r ^ (r >>> 13)) & 31;
}

/** The lit windows (src/citylights-windows.js) know a building, not a material: these have their own rooms. */
const NAMES = { 'relation/20512578': 'warren_glass', 'way/102385045': 'af_glass', 'way/825285416': 'morse_booth_glass' };
/** A hall behind such glass: one room, lit as a whole. Panes the generator took for lit panels (leaning glass) are among them. */
export const isHall = (osm) => /^(af_|morse_booth_)/.test(NAMES[osm] ?? '');
export const litRoom = (osm, w, h, foot, home) => sheetRoom(NAMES[osm] ?? '', w, h, foot, foot + h, (home ? 1 : 0) + frontUse(osm));

/**
 * Write surf of all panes in one range of vertices.
 * @param surf   the attribute's array; P, N, I: positions, normals, index of the geometry
 * @param first, count   the vertices of one source material, name its name
 * @param useAt  (x, z) -> use of the building there (sheetRoom)
 * @param halls  the box of every pane with a hall behind it is added here, six numbers in 1/16 m (hallFinder), or null
 */
export function packSheets(surf, P, N, I, panes, useAt, halls = null) {
  const whose = new Int32Array(P.length / 3).fill(-1); // vertex -> pane material
  panes.forEach(([first, count], k) => whose.fill(k, first, first + count));
  const face = new Map(), of = new Map(); // a face: the vertices of triangles that share some
  for (let t = 0; t < I.length; t += 3) {
    if (whose[I[t]] < 0) continue;
    let f = of.get(I[t]) ?? of.get(I[t + 1]) ?? of.get(I[t + 2]);
    if (!f) face.set((f = new Set()), whose[I[t]]);
    for (let i = t; i < t + 3; i++) { f.add(I[i]); of.set(I[i], f); }
  }
  for (const [f, k] of face) {
    const vs = [...f], a = vs[0], nx = N[a * 3], ny = N[a * 3 + 1], nz = N[a * 3 + 2], l = Math.hypot(nx, nz);
    let u0 = Infinity, u1 = -Infinity, y0 = Infinity, y1 = -Infinity, x = 0, z = 0;
    const at = (v) => (P[v * 3] * nz - P[v * 3 + 2] * nx) / (l || 1);
    for (const v of vs) {
      const u = at(v), y = P[v * 3 + 1];
      u0 = Math.min(u0, u); u1 = Math.max(u1, u); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      x += P[v * 3] / vs.length; z += P[v * 3 + 2] / vs.length;
    }
    const w = u1 - u0, h = y1 - y0, upright = l > 0.9;
    const room = upright ? sheetRoom(panes[k][2], w, h, y0, y1, useAt(x - nx * 0.3, z - nz * 0.3)) : SHEET.plain;
    const edge = (q, lo, hi) => Math.min(q - lo, hi - q) < 0.02;
    const square = upright && vs.length === 4 && vs.every((v) => edge(at(v), u0, u1) && edge(P[v * 3 + 1], y0, y1));
    const size = square ? sizeCode(w) * 128 + sizeCode(h) : 0;
    const r = paneNumber((u0 + u1) / 2, (y0 + y1) / 2, nx, nz);
    if (halls && room === SHEET.lobby) for (let c = 0; c < 3; c++) { const q = vs.map((v) => P[v * 3 + c] * 16); halls.push(Math.floor(Math.min(...q)), Math.ceil(Math.max(...q))); }
    for (const v of vs) {
      const bits = size + (square && at(v) - u0 > w / 2 ? 32768 : 0) + (square && P[v * 3 + 1] - y0 > h / 2 ? 16384 : 0);
      surf[v * 4 + 1] = room * 32 + r; surf[v * 4 + 2] = bits >> 8; surf[v * 4 + 3] = bits & 255;
    }
  }
}

/** (x, y, z) -> is there a pane with a hall behind it, whose lamps the walls' shader keeps on? halls: as packSheets() left them. */
export function hallFinder(halls) {
  const cells = new Map(), key = (i, k) => i * 65536 + k, SLACK = 4; // 1/16 m
  for (let n = 0; n < halls.length; n += 6) {
    for (let i = (halls[n] - SLACK) >> 6; i <= (halls[n + 1] + SLACK) >> 6; i++) for (let k = (halls[n + 4] - SLACK) >> 6; k <= (halls[n + 5] + SLACK) >> 6; k++) {
      const c = cells.get(key(i, k)); if (c) c.push(n); else cells.set(key(i, k), [n]);
    }
  }
  return (...p) => {
    const q = p.map((v) => v * 16);
    return cells.get(key(Math.floor(q[0]) >> 6, Math.floor(q[2]) >> 6))?.some((n) => q.every((v, c) => v > halls[n + c * 2] - SLACK && v < halls[n + c * 2 + 1] + SLACK)) ?? false;
  };
}

/** One number for all panes of a front, 0..1, by the way it looks; T: along it (x, z). */
const WAY = `
float glassWay(vec2 T) { return fract(dot(floor(T * 20.0 + 0.5), vec2(0.137, 0.391)) + 0.5); }
`;
export const SHEET_VERTEX_PARS = /* glsl */ `
varying vec2 vSheetAt;          // 0..1 across the pane and up it
flat varying vec4 vSheet;       // width, height (m; 0: not a rectangle), room, a number of its own
${WAY}`;
export const SHEET_WAY = WAY;
export const SHEET_VERTEX = (glass) => /* glsl */ `
  vSheetAt = vec2(0.0); vSheet = vec4(0.0);
  if (int(surf.x + 0.5) == ${glass}) {
    float bits = surf.z * 256.0 + surf.w, code = mod(bits, 16384.0), wide = floor(code / 128.0), high = code - wide * 128.0;
    vSheetAt = vec2(step(32767.5, bits), step(16383.5, mod(bits, 32768.0)));
    vSheet = vec4(code < 0.5 ? vec2(0.0) : ${LEAST.toFixed(2)} * exp2((vec2(wide, high) - 1.0) * ${STEP.toFixed(8)}), floor(surf.y / 32.0), mod(surf.y, 32.0));
    vec2 out_ = vSurfN.xz;
    vSurfT.xyz = dot(out_, out_) > 0.01 ? normalize(vec3(out_.y, 0.0, -out_.x)) : vec3(1.0, 0.0, 0.0);
    vSurfN.w = glassWay(vSurfT.xz); // the street it looks at: one for a whole front
  }
`;

/** GLSL, walls and lit windows: the room behind a pane that has no paint. After GLASS_GLSL's structs. */
/** Row of a lit quad on such a pane: this and its room. */
export const SHEET_BAND = ATLAS_BANDS;
export const SHEET_GLSL = /* glsl */ `
const int SHEET_BAND = ${ATLAS_BANDS};
/**
 * a and w for a pane without paint. size: its width and height; q: where on it (metres from its lower left corner);
 * wall: the same place along the wall and above the ground; room, own: vSheet.zw; way: a number for the wall's direction.
 */
GlassPane glassSheet(inout GlassAt a, vec2 size, vec2 q, vec2 wall, int room, float own, float way) {
  GlassPane w;
  float foot = wall.y - q.y, ground = step(foot, 1.6), low = foot - 0.85, high = foot + size.y + 0.5;
  if (ground > 0.5) { low = min(foot, 0.0); high = max(foot + size.y + 0.35, 3.1); }
  else if (size.y > 2.2) { low = foot - 0.08; high = foot + size.y + 0.35; }
  else if (foot < 4.2 && (room == ${SHEET.shop} || room == ${SHEET.lobby})) { low = 0.0; high = foot + size.y + 0.35; ground = 1.0; } // the light over a door
  if (size.y > 5.0 && room != ${SHEET.shop} && room != ${SHEET.lobby}) { // a sheet over several storeys
    float n = floor(size.y / 3.7 + 0.5), up = min(floor(q.y / size.y * n), n - 1.0), each = size.y / n;
    low = foot + up * each + 0.1; high = low + each - 0.35; own += up * 5.0;
    q.y -= up * each; foot += up * each; size.y = each;
  }
  a.band = SHEET_BAND; a.home = room == ${SHEET.home} ? 1.0 : 0.0;
  a.storey = high - low + 0.3;
  float left = 0.0, number = 0.0, far = room == ${SHEET.shop} ? 7.5 : room == ${SHEET.lobby} ? 8.5 : room == ${SHEET.home} ? 4.6 : 6.5;
  bool run = room == ${SHEET.shop} || room == ${SHEET.lobby} || size.x > 2.7;
  vec2 lite = size;
  if (run) { // rooms go on behind the mullions: they are cut along the wall, not by the pane
    float n = max(1.0, floor(size.x / 1.6 + 0.5)); lite.x = size.x / n;
    number = min(floor(q.x / lite.x), n - 1.0); left = wall.x - (q.x - number * lite.x);
    a.bay = room == ${SHEET.shop} ? 7.0 : room == ${SHEET.lobby} ? 43.2 : 4.8;
    a.p = vec2(wall.x, wall.y - low);
    a.key = way + (ground > 0.5 ? 0.0 : own + 1.0);
  } else {
    a.bay = max(3.4, size.x + 0.7); left = 0.5 * (a.bay - size.x);
    a.p = vec2(left + q.x, wall.y - low);
    a.key = way + own + 41.0;
  }
  if (room == ${SHEET.bays}) { low = 0.0; high = 4.3; a.storey = 4.6; a.bay = 24.0; a.p.y = wall.y; a.key = way; left = wall.x - (q.x - number * lite.x); } // rows of one door: one hall behind them all
  w.kind = vec4(room == ${SHEET.bays} ? 7.0 : float(room), 0.03, 1.0, far); // 7: PARK of src/building-glass.js
  w.rect = vec4(left, foot - low, left + lite.x, foot - low + lite.y);
  w.at = clamp(a.p, w.rect.xy, w.rect.zw);
  w.number = number + own * 3.0; w.side = 0.0; w.deep = 0.0; w.face = vec2(0.0);
  return w;
}
`;
