// UNFINISHED, used by nothing yet: what makes a pane a piece of glass. Its tint, its waves, dust and rain marks, the seal round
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
const FLASH = 5.0, FEW = 9; // the low sun in one pane out of FEW
// ------------------------------------------------------------------------------------------------
const v4 = (k) => `vec4(${[k.old, k.dirt, k.coat, k.two].map((v) => v.toFixed(3)).join(', ')})`;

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
/** The low sun: one pane in ${FEW} stands so that it flashes. */
float lifeFlash(vec4 h, float height, float lobe) { return ${FLASH.toFixed(1)} * lobe * step(${(1 - 1 / FEW).toFixed(4)}, fract(h.z * 7.3 + h.x)) * (1.0 - smoothstep(0.2, 0.42, height)); }
`;
