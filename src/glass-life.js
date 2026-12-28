// What makes a pane a piece of glass (src/building-glass.js puts it to work): its tint, its waves, dust and rain marks, the seal round
// double glazing and its second reflection, papers and stickers on it, the street's lamps in it at night. High and ultra only
// (surfLevel 3 of src/building-surface.js: low is 1, medium 2); shading alone, no triangle and no draw call. Each thing fades out
// before it is finer than a pixel.
//
// KINDS says what a storey's glass is like, by its band; glass without paint goes by its room (SHEET_KINDS). What no source
// settles is not made up: how strongly a coated front is tinted follows the colour its glass is painted in, so none is called bronze.

// ---- Tunables ----------------------------------------------------------------------------------
/**
 * old: share of the houses with old sashes, single and wavy; dirt: 1 a window nobody washes often; coat: how far what it
 * mirrors takes the colour of the glass; two: 1 double glazing. (An old sash is never double.)
 */
const K = (old, dirt, coat, two) => Object.freeze({ old, dirt, coat, two });
export const KINDS = Object.freeze({
  sash: K(0.55, 1, 0, 1), old: K(1, 1.15, 0, 0), flat: K(0, 0.8, 0.1, 1), curtain: K(0, 0.55, 0.45, 1), blue: K(0, 0.55, 0.7, 1),
  shop: K(0, 0.3, 0, 0), hall: K(0, 0.35, 0.1, 1), leaded: K(1, 1.2, 0, 0), open: K(0, 0, 0, 0),
});
/** By number in tools/make_building_models.py (B_...); the rest are `flat`. */
const OF = {
  sash: [0, 1, 3, 12, 22, 23, 47, 48, 49], old: [2, 10, 25, 34], curtain: [5, 8, 11, 14, 18, 19, 20, 27, 28, 29, 35, 36, 37], blue: [31],
  shop: [9, 46, 59], hall: [4, 6, 13, 38, 50, 51, 53], leaded: [15, 39, 40, 41, 42], open: [17],
};
const names = new Map(Object.entries(OF).flatMap(([name, bands]) => bands.map((b) => [b, name])));
export const lifeOf = (band) => KINDS[names.get(band) ?? 'flat'];
/** By room (SHEET in src/glass-sheets.js): 2 shop, 3 lobby, 4 the bays of a garage, 5 office, 6 home, 7 blind; 0 plain. */
export const SHEET_KINDS = Object.freeze([KINDS.flat, KINDS.flat, KINDS.shop, KINDS.hall, K(0, 2, 0, 0), KINDS.curtain, KINDS.flat, KINDS.flat]);

/** The only words on any glass. Never a name. */
export const WORDS = Object.freeze(['PULL', 'PUSH', 'OPEN', 'HOURS']);
const LETTERS = { // 3 x 5, from the top
  E: '111 100 110 100 111', H: '101 101 111 101 101', L: '100 100 100 100 111', N: '111 101 101 101 101', O: '111 101 101 101 111',
  P: '111 101 111 100 100', R: '110 101 110 101 101', S: '111 100 111 001 111', U: '101 101 101 101 111',
};
export const LONGEST = 5;
/** A letter as 15 bits: bit row * 3 + column, row 0 on top. */
export const letterBits = (c) => [...(LETTERS[c]?.replaceAll(' ', '') ?? '')].reduce((n, v, i) => n | (v === '1' ? 1 << i : 0), 0);
export const wordBits = () => WORDS.flatMap((w) => Array.from({ length: LONGEST }, (_, i) => letterBits(w[i])));

const TILT = 0.012;      // the slope of the waves in old glass
const HEAD = 5.5;        // m: height of the street's lamps, as they stand in the glass
const LAMP = 3.2;        // how bright
const SECOND = 0.4;      // share of the reflection that comes from the inner one of two panes
const DUST = 0.06;       // light that dust sends back at its thickest
const FLASH = 5.0, FEW = 9; // the low sun in one pane out of FEW
// ------------------------------------------------------------------------------------------------
const v4 = (k) => `vec4(${[k.old, k.dirt, k.coat, k.two].map((v) => v.toFixed(3)).join(', ')})`;

/** For the walls and the lit windows: what is stuck on the inner side of a pane at the street, so that it stops the room's light too. */
export const NOTICE_GLSL = /* glsl */ `
const int LIFE_WORDS[${WORDS.length * LONGEST}] = int[${WORDS.length * LONGEST}](${wordBits().join(', ')});
/** c: where in the word, in dots (a letter is 3 x 5, one between two); wide: dots a pixel covers. */
float lifeWord(vec2 c, int word, float wide) {
  if (c.x < 0.0 || c.y < 0.0 || c.y >= 5.0 || c.x >= ${(LONGEST * 4).toFixed(1)}) return 0.0;
  int i = int(c.x) / 4, col = int(c.x) - i * 4, bits = LIFE_WORDS[word * ${LONGEST} + i];
  if (bits == 0) return 0.0;
  float on = col < 3 ? float((bits >> ((4 - int(c.y)) * 3 + col)) & 1) : 0.0;
  return mix(on, 0.5, smoothstep(0.4, 1.1, wide));
}
/** q: metres from the pane's lower left corner; foot: of that corner above the walk; h: the pane's own numbers. Colour, and how much of it covers. */
vec4 lifeNotice(vec2 q, vec2 size, float foot, vec4 h, bool shop, float px) {
  vec4 c = vec4(0.0);
  if (px > 0.05) return c;
  float seen = 1.0 - smoothstep(0.03, 0.05, px), up = q.y + foot;
  if (size.x > 0.55 && size.x < 1.25 && size.y > 1.75 && size.y < 2.75 && foot < 0.45) { // a leaf of a door
    if (h.x > 0.6) return c;
    vec2 o = vec2(q.x - (h.y < 0.5 ? 0.19 : size.x - 0.19), up - 1.16), e = abs(o) - vec2(0.085, 0.034);
    float on = clamp(0.5 - max(e.x, e.y) / px, 0.0, 1.0);
    if (on <= 0.0) return c;
    vec3 plate = h.w < 0.5 ? vec3(0.03, 0.035, 0.04) : vec3(0.74, 0.74, 0.71);
    return vec4(mix(plate, h.w < 0.5 ? vec3(0.78) : vec3(0.05), lifeWord((o + vec2(0.06, 0.02)) / 0.008, h.z < 0.5 ? 0 : 1, px / 0.008)), on * seen);
  }
  if (size.x < 0.7 || foot > 1.25 || foot + size.y < 1.9) return c;
  if (h.x < (shop ? 0.3 : 0.1)) { // a paper: a word and the hours of seven days, too small to be read
    vec2 o = vec2(q.x - mix(0.24, size.x - 0.24, step(0.5, h.y)), up - 1.5 - 0.1 * h.z);
    o += vec2(-o.y, o.x) * ((h.w - 0.5) * 0.07);
    vec2 e = abs(o) - vec2(0.108, 0.14);
    c.a = clamp(0.5 - max(e.x, e.y) / px, 0.0, 1.0) * seen;
    if (c.a <= 0.0) return c;
    int word = h.z < 0.55 ? 3 : 2;
    float ink = lifeWord((o - vec2(word == 3 ? -0.0855 : -0.0675, 0.062)) / 0.009, word, px / 0.009), row = (0.045 - o.y) / 0.024;
    if (row > 0.0 && row < 7.0 && abs(o.x) < 0.085) ink = max(ink, (o.x < -0.02 || o.x > 0.015 ? 0.7 : 0.0) * mix(step(abs(fract(row) - 0.5), 0.2), 0.4, smoothstep(0.004, 0.012, px)));
    c.rgb = mix(h.z < 0.3 ? vec3(0.76, 0.68, 0.44) : vec3(0.78, 0.77, 0.73), vec3(0.06, 0.07, 0.1), ink);
  } else if (h.y < (shop ? 0.3 : 0.12)) { // a round sticker or two low in the corner
    vec2 o = vec2(q.x - (h.z < 0.5 ? 0.14 : size.x - 0.14), up - 1.3);
    if (h.w < 0.4) o.y = abs(o.y + 0.055) - 0.055;
    float r = length(o);
    c.a = clamp(0.5 - (r - 0.046) / px, 0.0, 1.0) * seen;
    c.rgb = r > 0.037 ? vec3(0.76) : 0.34 + 0.26 * cos(6.283 * (h.w * 3.0 + vec3(0.0, 0.33, 0.62)));
  }
  return c;
}
`;

/** For the walls: needs surfNoise and the lamp map of src/look.js. */
export const LIFE_GLSL = /* glsl */ `
/** What the glass without paint is like, by its room: share of old sashes, dirt, coat, double. */
const vec4 LIFE_SHEET[8] = vec4[8](${SHEET_KINDS.map(v4).join(', ')});
/** kind.x from a share of the houses to yes or no for this one. */
vec4 lifeKind(vec4 kind, float house) {
  float old = step(fract(house * 53.7 + 0.21), kind.x - 0.001);
  return vec4(old, kind.yz, kind.w * (1.0 - old));
}
/** How much further a pane is out of plane: waves in old glass, and the two of a sealed unit bulge. mid: -0.5 .. 0.5 across the pane. */
vec2 lifeTilt(vec2 p, vec2 mid, vec4 kind, vec4 h, float px) {
  vec2 t = mid * ((h.y - 0.4) * 0.018 * kind.w * (1.0 - smoothstep(0.1, 0.5, px)));
  if (kind.x > 0.5) t += vec2(sin(p.x * 7.0 + 2.5 * sin(p.y * 5.0 + h.y * 6.3) + h.x * 6.3), sin(p.y * 9.0 + 3.0 * sin(p.x * 4.0 + h.x * 6.3))) * (${TILT} * (1.0 - smoothstep(0.03, 0.12, px)));
  return t;
}
/** Dust and the marks of rain, 0 .. 1: low on the pane, in its corners, and in streaks down from its head. q: metres from its lower left corner. */
float lifeDust(vec2 q, vec2 size, vec4 h, float px) {
  vec2 e = clamp(min(q, size - q), 0.0, 40.0), low = clamp(q, 0.0, 40.0);
  float corner = exp(-5.0 * length(e)), foot = exp(-3.2 * low.y);
  vec4 n = textureLod(surfNoise, vec2(q.x * 0.5, q.y * 0.035) + h.xy * 7.0, clamp(log2(px * 128.0), 0.0, 6.0));
  float streak = smoothstep(0.53, 0.78, n.r) * (0.35 + 0.65 * smoothstep(0.35, 0.7, n.g));
  return clamp(0.75 * corner + foot * (0.35 + 0.5 * n.g) + 0.5 * streak * (0.4 + 0.6 * exp(-0.8 * low.y)), 0.0, 1.0);
}
/** The dark seal of a sealed unit and the bright spacer in it: x what is left of the room there, y the metal. e: metres from the pane's edge. */
vec2 lifeSeal(float e, float px) {
  float seen = 1.0 - smoothstep(0.015, 0.045, px), w = max(px, 0.0015);
  float seal = clamp(0.5 - (e - 0.017) / w, 0.0, 1.0), bar = clamp(0.5 - (abs(e - 0.013) - 0.0035) / w, 0.0, 1.0);
  return vec2(1.0 - 0.85 * seal * seen, bar * seen);
}
/** The street's lamps as a pane mirrors them, soft: their heads, and the light they throw on the ground. p, R: in the world. */
vec3 lifeLamps(vec3 p, vec3 R) {
  float run = length(R.xz);
  if (run < 0.15) return vec3(0.0);
  vec2 way = R.xz / run; float climb = R.y / run;
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 2; i++) {
    float t = i == 0 ? 4.5 : 11.0, y = (p.y + climb * t - ${HEAD.toFixed(1)}) / (0.7 + 0.05 * t);
    vec4 c = textureLod(lookLamps, lookAt(p.xz + way * t), 0.0);
    sum += c.rgb * c.rgb * (smoothstep(c.a, c.a + 0.05, lookState.x) * exp(-y * y) * ${LAMP.toFixed(1)});
  }
  float t = p.y / max(-climb, 1e-3);
  if (climb < 0.0 && t > 0.0 && t < 25.0) {
    vec4 c = textureLod(lookLamps, lookAt(p.xz + way * t), 0.0);
    sum += c.rgb * c.rgb * (smoothstep(c.a, c.a + 0.05, lookState.x) * 0.25);
  }
  return sum;
}
const float LIFE_SECOND = ${SECOND.toFixed(2)}, LIFE_DUST = ${DUST.toFixed(3)};
/** The low sun: one pane in ${FEW} stands so that it flashes. */
float lifeFlash(vec4 h, float height, float lobe) { return ${FLASH.toFixed(1)} * lobe * step(${(1 - 1 / FEW).toFixed(4)}, fract(h.z * 7.3 + h.x)) * (1.0 - smoothstep(0.2, 0.42, height)); }
`;
