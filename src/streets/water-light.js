// Where the water is, and the net of light its ripples draw on what lies under it and on what stands over it.
import * as THREE from 'three';

/** How high the water lies: the Charles below the low ground beside it (src/land-river.js), the Muddy River and the pond below streets that are
 *  drawn at the avenue's level; the two are apart at WATER_PART (z). refs/survey/river-slope.md */
export const WATER_LOW = -3.8, WATER_HIGH = -1.05, WATER_PART = -107;

/** The banks, BANK_CELL m a pixel. Red: metres from the water's edge (where the bank goes under), above 0 on the water, below 0 on the
 *  bank, from BANK_LOW to BANK_FAR: the shallows and the line of the shore go by it. Green: metres from the top of the bank, 0 on land: the
 *  light that the water throws on what stands over it goes by that. box: west and north edge, 1 / width, 1 / depth. */
export const BANK_FAR = 12, BANK_LOW = -3, BANK_CELL = 2;
export const bankUniforms = { uBankMap: { value: null }, uBankBox: { value: new THREE.Vector4(0, 0, 1e-6, 1e-6) }, uWaterT: { value: 0 } };
export const CAUSTIC_GLSL = /* glsl */ `
uniform sampler2D uBankMap; uniform vec4 uBankBox;
vec2 bankMap(vec2 p) { vec2 u = (p - uBankBox.xy) * uBankBox.zw; return any(lessThan(u, vec2(0.0))) || any(greaterThan(u, vec2(1.0))) ? vec2(0.0) : textureLod(uBankMap, u, 0.0).rg; }
float shoreAt(vec2 p) { return bankMap(p).r * ${(BANK_FAR - BANK_LOW).toFixed(1)} + ${BANK_LOW.toFixed(1)}; }
float bankAt(vec2 p) { return bankMap(p).g * ${BANK_FAR.toFixed(1)}; }
/** The level of the marks that suits a pixel's width in p. */
float causticLod(vec2 p) { return max(0.0, log2(max(length(fwidth(p)), 1e-5) * 0.052 * 1024.0)); }
/** The net of light that ripples draw: bright threads where two moving nets of cells meet. About 0..2, average near 0.35. */
float caustic(sampler2D marks, vec2 p, float t, float soft) {
  vec2 w = vec2(textureLod(marks, p * 0.05 + t * 0.011, 1.0).b, textureLod(marks, p.yx * 0.05 - t * 0.009, 1.0).b) - 0.5;
  float a = textureLod(marks, (p + w * 1.3 + vec2(t * 0.11, t * 0.05)) * 0.052, soft).g, b = textureLod(marks, (p.yx * 1.13 - w * 1.1 + vec2(-t * 0.07, t * 0.10)) * 0.047 + 0.4, soft).g;
  float n = min(1.0 - a, 1.0) * 0.5 + min(1.0 - b, 1.0) * 0.5;
  return pow(clamp(n, 0.0, 1.0), 3.0) * 2.6;
}
/** The same as it falls on the bed under a hand or two of water: the threads themselves too, not only where they meet. About 0..3, average near 0.35. */
float causticBed(sampler2D marks, vec2 p, float t) {
  vec2 w = vec2(textureLod(marks, p * 0.05 + t * 0.011, 1.0).b, textureLod(marks, p.yx * 0.05 - t * 0.009, 1.0).b) - 0.5;
  float a = 1.0 - texture2D(marks, (p + w * 2.2 + vec2(t * 0.11, t * 0.05)) * 0.052).g, b = 1.0 - texture2D(marks, (p.yx * 1.13 - w * 1.9 + vec2(-t * 0.07, t * 0.10)) * 0.047 + 0.4).g;
  return 0.8 * (a * a * a + b * b * b) + 2.0 * a * b * (a + b) * 0.5;
}
`;
