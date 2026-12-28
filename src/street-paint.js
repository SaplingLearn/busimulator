// Paint on the street, close up: thermoplastic about 3 mm thick with an edge that catches the light, chipped along it, worn
// through where wheels run and on the stones that stand up, crazed like the asphalt below it, dirty. Part of the shader of
// src/street-surface.js, for the markings only (a program of its own: a sign lets go of the pixels beside it, and
// the ground's shader must not have to).
//
// A vertex of a marking carries `mark`, four numbers (the paint's own age in both kinds as 8 x whole fifteenths on the second):
//   a stripe  [metres across from its middle, half its width + 8 x age, metres along from its middle, half its length + 1024 x UNDER]
//   a sign    [u, v + 8 x age in the sheet of src/road-glyphs.js, 0, -1 - UNDER]
//   a field   [0, 8 x age, 0, 0]: green paint, its pieces join
import * as THREE from 'three';
import { SHEET } from './road-glyphs.js';
import { lookUniforms } from './look.js';

/** What paint lies on, and shows where it has gone. */
export const UNDER = { road: 0, green: 1, seaGreen: 2, blue: 3, track: 4, brick: 5 };
export const UNDER_COLORS = { green: 0x5c9a48, seaGreen: 0x3f7d6c, blue: 0x2b62b8, track: 0x4a4c51, brick: 0x9b5b49 }; // (road: PALETTE.road)
const LONG = 250; // m: beyond this from its middle a line needs no place
const aged = (age) => 8 * Math.round(Math.min(1, Math.max(0, age)) * 15);
export const boxMark = (across, half, along, halfLong, age, under = 0) => [across, half + aged(age), halfLong > LONG ? Math.sign(along) * Math.max(0, Math.abs(along) - halfLong + LONG) : along, Math.min(LONG, halfLong) + 1024 * under];
export const signMark = (u, v, age, under = 0) => [u, v + aged(age), 0, -1 - under];

/** The sheet of signs goes to the shader. */
export function signSheet({ n, m, data }) {
  const t = new THREE.DataTexture(data, n, m, THREE.RGFormat);
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true;
  lookUniforms.lookPaint.value = t;
}

const vec = (hex) => { const c = new THREE.Color(hex); return `vec3(${[c.r, c.g, c.b].map((v) => v.toFixed(5)).join(', ')})`; };
export const paintPars = (asphalt) => /* glsl */ `
uniform sampler2D lookPaint;
varying vec4 vMark;
bool gGone = false; // beside the sign
const vec3 gUnder[6] = vec3[](${[asphalt, UNDER_COLORS.green, UNDER_COLORS.seaGreen, UNDER_COLORS.blue, UNDER_COLORS.track, UNDER_COLORS.brick].map(vec).join(', ')});
`;

/** Before the surfaces, where the slopes on the screen are sure. on: share of paint in the pixel, before wear; rimP: how its edge rises, on the screen. */
export const PAINT_HEAD = /* glsl */ `
  float on = 1.0, age = floor(vMark.y / 8.0) / 15.0, inside = 9.0; vec2 rimP = vec2(0.0); int under = 0;
  vec2 mA = dFdx(vMark.xz), mB = dFdy(vMark.xz), pA = dFdx(vMark.xy), pB = dFdy(vMark.xy);
  vec2 S = vMark.w < 0.0 ? textureGrad(lookPaint, vec2(vMark.x, mod(vMark.y, 8.0)), pA, pB).rg : vec2(1.0);
  vec2 dS = vec2(dFdx(S.r), dFdy(S.r)) * ${(2 * SHEET.reach).toFixed(3)};
`;
/** After what lies under it is worked out as c. A.b tears its edge; wheel, 0..1: tyres run here; torn: a crack; lift, 0..1: stones stand up. */
export const PAINT_BODY = /* glsl */ `
      {
        float shred = A.b, chip = ((0.05 * age * age + 0.016 * wheel) * smoothstep(0.53, 0.72, shred) + 0.003 * shred) * (1.0 - smoothstep(0.03, 0.1, px));
        if (vMark.w < 0.0) {
          float d = (S.r - 0.5) * ${(2 * SHEET.reach).toFixed(3)}, w = clamp(length(dS), 1e-4, 0.08);
          under = int(-vMark.w - 0.5); inside = d - chip;
          on = mix(clamp(0.5 + inside / w, 0.0, 1.0), S.g, smoothstep(0.02, 0.05, px)); gGone = max(on, S.g) < 0.01;
          rimP = sRim(inside, 0.007, 0.003, max(w, 0.002)) * dS;
        } else if (vMark.w > 0.0) {
          under = int(vMark.w / 1024.0);
          vec2 e = vec2(mod(vMark.y, 8.0), mod(vMark.w, 1024.0)) - abs(vMark.xz) - chip, w = max(vec2(length(vec2(mA.x, mB.x)), length(vec2(mA.y, mB.y))), vec2(1e-4));
          vec2 s = clamp(1.0 + e / w, 0.0, 1.0); on = s.x * s.y; inside = min(e.x, e.y); // (a whole edge is the triangle's own: nothing is taken from it)
          vec2 r = vec2(sRim(e.x, 0.007, 0.003, max(w.x, 0.002)), sRim(e.y, 0.007, 0.003, max(w.y, 0.002))) * -sign(vMark.xz);
          rimP = r.x * vec2(mA.x, mB.x) + r.y * vec2(mA.y, mB.y);
        }
        if (under > 0) c *= gUnder[min(under, 5)] / gAsphalt;
        // gone first on the stones that stand up and where wheels run, then here and there in flakes, whole
        float wear = 0.26 + 0.34 * age + 0.26 * wheel + 0.6 * mid + 0.6 * slow + (full ? 0.5 * (lift - 0.38) : 0.55 * grain);
        float gone = (vMark.w < 0.0 ? 0.62 : 0.86) * smoothstep(0.5, 0.86, wear); // (a word is painted again before it cannot be read)
        gone = max(gone, 0.9 * smoothstep(0.0, 0.05, shred - 0.86 + 0.16 * age + 0.1 * wheel + 0.4 * max(mid, 0.0)) * (1.0 - smoothstep(0.02, 0.06, px)));
        vec3 p = tint * (1.0 + 0.1 * mid + 0.05 * grain) * (1.0 - 0.1 * wheel - 0.1 * age * smoothstep(0.45, 0.6, shred)); // grime in its pores, rubber
        p *= 1.0 - 0.55 * torn * smoothstep(0.05, 0.5, age); // what tears the asphalt tears the paint on it, in time
        on *= 1.0 - gone;
        c *= 1.0 - 0.18 * smoothstep(-0.03, 0.0, inside) * step(inside, 0.0) * near_; // dirt lies along its foot
        c = mix(c, p, on);
        smooth_ = max(smooth_, 0.7 * on); // the coat fills the gaps between the stones
        rimP *= 1.0 - gone;
      }
`;
