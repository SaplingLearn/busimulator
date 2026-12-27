// GLSL that draws a furnished room of src/room-kits.js behind a pane. Part of GLASS_GLSL (src/building-glass.js), so the
// walls draw it by day and the lit windows add the light of its lamps to the very same room at night.
//
// The things of a room are flat pictures standing one behind the other, listed from the back wall to the glass. The ray of
// the pixel is held against each, the nearest first, until nothing shows through any more: no sorting, soft edges, and no
// more than one look into a small table for the things the ray passes by. People and plants turn to the viewer, so nobody is ever a line.
import { BOX, FLAT, HEAD, KIT_NAMES, LOT_NAMES, PER, TURNS } from './room-kits.js';
import { SHEET } from './room-sheet.js';

/** Ceiling of a ground floor behind glass without paint, metres above the street. */
export const FRONT_TOP = 3.95, SLAB = 0.3; // SLAB: the edge of the ceiling, seen where a pane goes on above it

const lot = Object.fromEntries(LOT_NAMES.map((n, i) => [n, i]));
/** @param first  the row of glassTable where the kits begin */
export const roomGlsl = (first) => /* glsl */ `
uniform sampler2D roomSheet;
#define KIT_AT(ROW, I) texelFetch(glassTable, ivec2(I, ${first} + (ROW)), 0)

/** Which kit: kind 0 a shop, 1 a hall, 2 an office, 3 whatever is behind a front of plain glass. roll: 0..1, the room's. */
int roomPick(int kind, bool home, float wide, float roll) {
  int lots = kind == 0 ? (wide < 7.2 ? ${lot.shopNarrow} : ${lot.shopWide}) : kind == 2 ? ${lot.office} : kind == 3 && !home ? ${lot.front} : home ? (wide < 5.6 ? ${lot.homeNarrow} : ${lot.home}) : wide < 8.0 ? ${lot.hallNarrow} : ${lot.hall};
  return int(KIT_AT(${KIT_NAMES.length} + lots, int(roll * 15.999)).x + 0.5);
}
bool roomsReady() { return textureSize(roomSheet, 0).x > 8; }

/** A picture of the sheet. part: its corner and size; q: where in it, y up; per: metres of a pixel there; tiles: it joins up with itself. */
vec4 roomPicture(vec4 part, vec2 q, float per, bool tiles) {
  float fine = max(per * ${SHEET.scale.toFixed(1)}, 0.02), lod = clamp(log2(fine), 0.0, 3.3);
  vec2 rim = 0.5 * exp2(ceil(lod)) / (part.zw * vec2(${SHEET.w.toFixed(1)}, ${SHEET.h.toFixed(1)}));
  q = vec2(tiles ? q.x : clamp(q.x, rim.x, 1.0 - rim.x), clamp(1.0 - q.y, rim.y, 1.0 - rim.y));
  vec4 s = textureLod(roomSheet, part.xy + q * part.zw, lod);
  s.a = clamp((s.a - 0.5) / clamp(fine, 0.12, 1.0) + 0.5, 0.0, 1.0); // a clean edge however near one comes
  return s;
}

/**
 * The room. o: where the ray enters, x from the room's left wall and y from its floor; d: the ray, z INTO the room; wide, high:
 * the room; r: its numbers; win: the pane in the room's axes; day, sun: the light outside, L: the way to the sun; lamp: the
 * electric light; px: a pixel on the glass, eye: how far off the viewer is, metres.
 */
vec3 glassKit(vec3 o, vec3 d, float wide, float high, int kit, vec4 r, vec4 win, vec3 day, vec3 sun, vec3 L, vec3 lamp, float px, float eye) {
  d = mix(d, vec3(1e-4), vec3(lessThan(abs(d), vec3(1e-4))));
  if (fract(r.z * 13.7 + r.x * 5.3) < 0.5) { o.x = wide - o.x; d.x = -d.x; L.x = -L.x; win.xz = wide - win.zx; } // every other room the other way round
  vec4 h0 = KIT_AT(kit, 0), h1 = KIT_AT(kit, 1), h3 = KIT_AT(kit, 3), h4 = KIT_AT(kit, 4), k = fract(r * vec4(17.3, 23.7, 31.1, 41.9));
  vec3 S = vec3(wide, high, h0.x), inv = 1.0 / d, to = (step(0.0, d) * S - o) * inv;
  float t = min(to.x, min(to.y, to.z)), grow = px / max(eye, 0.3), per = px + grow * t, glow = 0.0;
  vec3 n = -sign(d) * (t == to.z ? vec3(0.0, 0.0, 1.0) : t == to.y ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)), p = o + d * t, c;
  lamp *= h3.y < 0.5 ? vec3(1.0, 0.9, 0.76) : h3.y < 1.5 ? vec3(1.0, 0.99, 0.94) : vec3(0.95, 1.02, 1.08);
  #define ROOM_LIGHT(P, UP) (day * (UP) * (0.2 / (1.0 + 0.45 * (P).z * (P).z) + 0.022) + lamp * (0.74 + 0.36 * min((P).y / 3.0, 1.0)))
  bool shines = L.z > 0.02 && sun.r + sun.g > 0.01;

  // the things, from the glass to the back; done as soon as nothing shows through any more
  int many = int(h0.y + 0.5);
  float bare = 1.0, foot = 1.0;                           // how much is still to be seen of what is behind; light left on the floor
  vec3 seenC = vec3(0.0), seat = o - d * eye;              // the viewer
  for (int i = many - 1; i >= 0; i--) {
    int at = ${HEAD} + i * ${PER};
    vec4 A = KIT_AT(kit, at);
    int code = int(A.w + 0.5), type = code & 7;
    if (A.z > 9.0) A.z = high - A.y;                       // a column, up to the ceiling whatever its height
    // is it anywhere near? (its place and height only: most things are passed by with this one look)
    float ti = type == ${FLAT} ? (A.y - o.y) * inv.y : (A.x - o.z) * inv.z;
    vec3 q = o + d * ti, m;
    float top = A.y + A.z;
    bool meets = type == ${FLAT} ? ti > 0.02 && q.z > A.x && q.z < A.x + 2.0
      : type == ${BOX} ? max(q.y, q.y + d.y * inv.z) > A.y && min(q.y, q.y + d.y * inv.z) < top
      : ti > 0.02 && q.y > A.y - (type == ${TURNS} ? 0.4 : 0.0) && q.y < (A.y > 1.6 ? high : top + (type == ${TURNS} ? 0.4 : 0.0));
    bool shade = n.y > 0.0 && A.y < 0.05 && type != ${FLAT} && p.z > A.x - 0.6 && p.z < A.x + (type == ${BOX} ? 1.5 : 0.6);
    if (!meets && !shade) continue;
    vec4 B = KIT_AT(kit, at + 1), E = KIT_AT(kit, at + 3);
    float x0 = B.x * wide + B.y, x1 = min(B.z * wide + B.w, wide);
    if (x1 - x0 < min(E.y, 0.9)) continue;
    float jit = float((code >> 10) & 15) * 0.1, skip = float((code >> 6) & 15) / 15.0, own = float(code >> 14);
    bool edge = E.x < E.y + 0.001;                         // one copy joins the next
    #define ROOM_COPY(X) floor((X - x0 - 0.5 * E.y + 0.5 * E.x) / E.x)
    if (shade) {                                           // it darkens the floor round its foot
      float j = edge ? 0.0 : ROOM_COPY(p.x), s = fract(sin(j * 12.9898 + own * 78.233 + r.y * 50.0) * 43758.55);
      float l = edge ? p.x - x0 : p.x - x0 - j * E.x - (fract(s * 7.7) - 0.5) * 2.0 * jit, w1 = edge ? x1 - x0 : E.y;
      vec2 off = max(vec2(max(-l, l - w1), type == ${BOX} ? max(A.x - p.z, p.z - A.x - E.z) : abs(p.z - A.x) - 0.12), 0.0);
      if (s >= skip && j >= 0.0 && x0 + j * E.x + E.y <= x1 + 0.02) foot *= 1.0 - 0.42 * exp(-dot(off, off) * 26.0);
    }
    if (!meets) continue;
    vec4 s, part;
    if (type == ${BOX}) {
      float tb = glassBox(o, inv, vec3(x0, A.y, A.x), vec3(x1, top, A.x + E.z), m);
      if (tb > 1e8) continue;
      q = o + d * tb;
      part = KIT_AT(kit, at + 2);
      part.x += floor(float(((code >> 3) & 7) + 1) * fract(own * 0.37 + r.z * 7.3)) * (part.z + ${((2 * SHEET.pad) / SHEET.w).toFixed(8)});
      float per1 = px + grow * tb;
      if (m.y != 0.0) s = vec4(roomPicture(part, vec2(0.5, 0.99), per1, false).rgb * 1.08, 1.0);
      else s = vec4(roomPicture(part, vec2(fract((m.z != 0.0 ? q.x - x0 : q.z - A.x) / E.y), (q.y - A.y) / A.z), per1, true).rgb * (m.z != 0.0 ? 1.0 : 0.78), 1.0);
    } else {
      float up = type == ${FLAT} ? (q.z - A.x) / E.z : (q.y - A.y) / A.z;
      bool cord = E.w > 2.0;                               // a lamp hangs from the ceiling, however high that is
      if (type != ${TURNS} && (up < 0.0 || (up > 1.0 && !cord))) continue;
      float j = edge ? floor((q.x - x0) / E.x) : ROOM_COPY(q.x);
      float h = fract(sin(j * 12.9898 + own * 78.233 + r.y * 50.0) * 43758.55);
      if (j < 0.0 || h < skip || (!edge && x0 + j * E.x + E.y > x1 + 0.02) || (edge && q.x > x1)) continue;
      float left = x0 + j * E.x + (edge ? 0.0 : (fract(h * 7.7) - 0.5) * 2.0 * jit), l = q.x - left;
      if (type == ${TURNS}) {
        vec2 mid = vec2(left + 0.5 * E.y, A.x), way = normalize(mid - seat.xz);
        ti = dot(mid - o.xz, way) / max(dot(d.xz, way), 1e-3);
        if (ti <= 0.02) continue;
        q = o + d * ti;
        up = (q.y - A.y) / A.z;
        l = dot(q.xz - mid, vec2(way.y, -way.x)) + 0.5 * E.y;
        if (up < 0.0 || up > 1.0 || q.z < 0.03) continue;
        if (fract(h * 3.3 + r.x) < 0.5) l = E.y - l;       // some turned the other way
      }
      if (l < 0.0 || l > E.y) continue;
      part = KIT_AT(kit, at + 2);
      float n = float(((code >> 3) & 7) + 1);              // its versions take turns: no two alike side by side
      part.x += mod(floor(n * fract(own * 0.61 + r.z * 3.1)) + j, n) * (part.z + ${((2 * SHEET.pad) / SHEET.w).toFixed(8)});
      s = roomPicture(part, vec2(l / E.y, min(up, 1.0)), px + grow * ti, edge);
      if (s.a < 0.01) continue;
      m = vec3(0.0, type == ${FLAT} ? 1.0 : 0.0, 0.0);
    }
    vec3 on = ROOM_LIGHT(q, m.y > 0.5 ? 1.1 : 0.85) * (m.y > 0.5 ? 1.0 : 0.8 + 0.2 * smoothstep(0.0, 0.5, q.y));
    if (shines) on += sun * glassSun(q.xy, q.z, win, L) * (m.y > 0.5 ? max(L.y, 0.0) / L.z : 1.0) * 0.3;
    vec3 seen = s.rgb * on;
    if (E.w > 0.0) seen += (E.w > 1.0 ? s.rgb * s.rgb * smoothstep(0.35, 0.8, s.r) : s.rgb * s.rgb) * E.w * (lamp + day * 0.03); // what shines of its own
    seenC += seen * (s.a * bare);
    bare *= 1.0 - s.a;
    if (bare < 0.004) return seenC;
  }

  // the room itself
  float fine = 1.0 - smoothstep(0.03, 0.12, per);
  if (n.y > 0.0) {                                         // the floor
    int f = int(h0.z + 0.5);
    c = h4.rgb * (0.88 + 0.24 * k.x);
    vec2 q = f == 0 ? vec2(p.x / 1.7 + 0.37 * floor(p.z / 0.15), p.z / 0.15) : f == 2 ? p.xz / 0.9 : f == 3 ? p.xz / 0.32 : p.xz / 0.4;
    float h = fract(sin(dot(floor(q), vec2(12.9898, 78.233))) * 43758.55);
    vec2 e = min(fract(q), 1.0 - fract(q)) * (f == 0 ? vec2(1.7, 0.15) : f == 2 ? vec2(0.9) : f == 3 ? vec2(0.32) : vec2(0.4));
    if (f != 4) c *= (1.0 + (f == 0 ? 0.3 : 0.12) * (h - 0.5) * fine) * (1.0 - 0.3 * fine * (1.0 - smoothstep(0.003, 0.006 + per, min(e.x, e.y))));
    if (f == 3) c *= mix(0.55, mod(floor(q.x) + floor(q.y), 2.0) < 0.5 ? 0.13 : 0.95, 1.0 - smoothstep(0.1, 0.4, per));
  } else if (n.y < 0.0) {                                  // the ceiling and its lamps
    int f = int(h0.w + 0.5);
    c = f == 3 ? vec3(0.1, 0.095, 0.09) : vec3(0.7, 0.69, 0.66);
    float soft = max(per, 0.02);
    vec2 grid = f == 1 ? vec2(3.0, 1.9) : f == 2 ? vec2(2.4, 1.8) : f == 5 ? vec2(3.0, 5.0) : f == 4 ? vec2(3.0, 1.9) : vec2(1.5, 1.7);
    grid = S.xz / max(floor(S.xz / grid), 1.0);            // a whole number of fields from wall to wall: none cuts a lamp
    vec2 q = abs(fract(p.xz / grid) - 0.5) * grid;
    if (f == 1) { q -= vec2(min(1.2, 0.5 * grid.x - 0.2), 0.07); glow = 4.2 * clamp(0.5 - max(q.x, q.y) / soft, 0.0, 1.0); }
    else if (f == 2) { q -= vec2(0.6, 0.3); glow = 2.4 * clamp(0.5 - max(q.x, q.y) / soft, 0.0, 1.0); }
    else if (f == 5) {
      c = vec3(0.4, 0.39, 0.36) * (1.0 - 0.45 * clamp((0.3 - abs(fract(p.x / 6.0 + 0.5) - 0.5) * 6.0) / soft + 0.5, 0.0, 1.0)); // a beam from column to column (KITS.parking: every 6 m)
      q -= vec2(0.62, 0.06); glow = 4.0 * clamp(0.5 - max(q.x, q.y) / soft, 0.0, 1.0);
    } else if (f == 4) glow = 3.6 * clamp(0.5 - (q.y - 0.05) / soft, 0.0, 1.0);
    else glow = 5.0 * clamp(0.5 - (length(q) - 0.085) / soft, 0.0, 1.0);
  } else {                                                 // walls: paint, a skirting board, and what covers the side ones
    c = h1.rgb * (0.86 + 0.24 * vec3(k.y, 0.5 * (k.y + k.z), k.z)); // paint is never quite the same in two rooms
    if (h0.w > 4.5) { if (p.y < 1.0) c = vec3(0.12, 0.23, 0.21); } else if (p.y < 0.1) c *= 0.5;
    else if (high > 3.3) c *= 1.0 - 0.3 * clamp((p.y - high + 0.9) / max(per, 0.01) + 0.5, 0.0, 1.0) + 0.25 * clamp(0.5 - (abs(p.y - high + 0.92) - 0.045) / max(per, 0.01), 0.0, 1.0); // a high wall: a darker frieze over a moulding
    if (n.x != 0.0 && h1.w > 0.0 && p.y < h3.x) c = roomPicture(KIT_AT(kit, 2), vec2(fract((n.x > 0.0 ? p.z : -p.z) / h1.w), p.y / h3.x), per, true).rgb * 0.92;
  }
  vec3 e3 = min(p, S - p);
  c *= 1.0 - 0.34 * exp(-4.5 * max(max(min(e3.x, e3.y), min(max(e3.x, e3.y), e3.z)), 0.0)); // corners get less
  vec3 light = n.y > 0.0 ? day * 1.1 * (0.2 / (1.0 + 0.45 * p.z * p.z) + 0.022) + lamp * 0.92 : ROOM_LIGHT(p, n.y < 0.0 ? 0.75 : 0.85);
  if (shines) light += sun * glassSun(p.xy, p.z, win, L) * max(dot(n, vec3(L.xy, -L.z)), 0.0) / L.z * 0.3; // a patch of sun
  c = c * light * foot + (lamp + day * 0.03) * glow;
  return seenC + c * bare;
}

/**
 * The ground floor behind glass that no atlas band says anything about: rooms side by side along the wall, from one end of
 * the world to the other, so that the wall and its lit quads find the same one. at: along the wall and above the street, world
 * metres; number: the building's (even: people live there). a: how much of it is seen (none above the ceiling).
 */
vec4 roomGround(vec2 at, vec3 V, float number, vec3 L, vec3 day, vec3 sun, vec3 lamp, float px, float eye) {
  float seen = clamp((${FRONT_TOP.toFixed(2)} - at.y) / max(px, 0.004) + 0.5, 0.0, 1.0) * step(-0.6, at.y);
  if (!roomsReady()) return vec4(0.0);
  if (seen < 0.004) { // over the room the edge of its ceiling, then the dark
    float e = at.y - ${FRONT_TOP.toFixed(2)}, slab = clamp((${SLAB.toFixed(2)} - e) / max(px, 0.004) + 0.5, 0.0, 1.0) * step(-0.6, at.y);
    return vec4(vec3(0.62, 0.6, 0.56) * (0.3 * day + 0.75 * lamp) * (1.0 - 0.35 * smoothstep(0.0, 0.03, 0.05 - e)), slab);
  }
  bool home = mod(number, 2.0) < 0.5;
  float wide = !home ? 14.4 : fract(number * 0.137) < 0.5 ? 6.4 : 12.8, along = at.x + number * 3.7, room = floor(along / wide);
  vec4 r = glassHash(vec3(room, 5.1, number));
  vec3 o = vec3(along - room * wide, max(at.y, 0.02), 0.0);
  return vec4(glassKit(o, vec3(V.xy, -V.z), wide, ${FRONT_TOP.toFixed(2)}, roomPick(3, home, wide, r.w), r, vec4(0.0, 0.3, wide, ${FRONT_TOP.toFixed(2)}), day, sun, L, lamp, px, eye), seen);
}
`;
