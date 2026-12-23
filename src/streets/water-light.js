// Where the water is, and the net of light its ripples draw on what lies under it and on what stands over it.
import * as THREE from 'three';

/** Metres to the bank over the whole water, 0 on land: BANK_CELL m a pixel, up to BANK_FAR. The shallows and the
 *  light that the water throws on what stands over it go by it. box: west and north edge, 1 / width, 1 / depth. */
export const BANK_FAR = 12, BANK_CELL = 2;
export const bankUniforms = { uBankMap: { value: null }, uBankBox: { value: new THREE.Vector4(0, 0, 1e-6, 1e-6) }, uWaterT: { value: 0 } };
export const CAUSTIC_GLSL = /* glsl */ `
uniform sampler2D uBankMap; uniform vec4 uBankBox;
float bankAt(vec2 p) { vec2 u = (p - uBankBox.xy) * uBankBox.zw; return any(lessThan(u, vec2(0.0))) || any(greaterThan(u, vec2(1.0))) ? 0.0 : textureLod(uBankMap, u, 0.0).r * ${BANK_FAR.toFixed(1)}; }
/** The level of the marks that suits a pixel's width in p. */
float causticLod(vec2 p) { return max(0.0, log2(max(length(fwidth(p)), 1e-5) * 0.052 * 1024.0)); }
/** The net of light that ripples draw: bright threads where two moving nets of cells meet. About 0..2, average near 0.35. */
float caustic(sampler2D marks, vec2 p, float t, float soft) {
  vec2 w = vec2(textureLod(marks, p * 0.05 + t * 0.011, 1.0).b, textureLod(marks, p.yx * 0.05 - t * 0.009, 1.0).b) - 0.5;
  float a = textureLod(marks, (p + w * 1.3 + vec2(t * 0.11, t * 0.05)) * 0.052, soft).g, b = textureLod(marks, (p.yx * 1.13 - w * 1.1 + vec2(-t * 0.07, t * 0.10)) * 0.047 + 0.4, soft).g;
  float n = min(1.0 - a, 1.0) * 0.5 + min(1.0 - b, 1.0) * 0.5;
  return pow(clamp(n, 0.0, 1.0), 3.0) * 2.6;
}
`;
