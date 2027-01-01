// What a person's surface looks like close to, worked out for the pixel instead of being modelled: the face (eyes with lids that
// blink, brows, lips, nostrils, stubble, the hairline on the scalp), skin, strands of hair, and cloth with its folds, seams, hems,
// pockets and weave. src/character.js makes the body and its shader, this file only the paint. Pure strings, no texture.
//
// All of it lies in the BIND pose (vBody.xyz: metres, feet at 0, the face at -z), so it moves with the body and every level of
// detail wears the same face. It fades out with the distance: the weave at 6 m, the folds at 28 m, the face at 34 m.
//
// Per person (vWho): x a number of his own 0..1, y the slot of this triangle, z the kinds of cloth (TOPS + 16 x BOTTOMS), w how he
// wears his hair (STYLE). vAge: x age 0..1, y 0 a woman's .. 1 a man's face, z beard, w has a hat. vExtra: for hair the place across the strands (m),
// along them (0 root .. 1 tip) and how curly; for cloth the axis of the limb.

/** Kinds of cloth above and below; the numbers are written into the shader. */
export const TOPS = { jersey: 0, hoodie: 1, knit: 2, shirt: 3, plaid: 4, denim: 5, quilt: 6, wool: 7, stripes: 8, jacket: 9 };
export const BOTTOMS = { chinos: 0, jeans: 1, joggers: 2, leggings: 3, shorts: 4, cargo: 5, skirt: 6 };
export const STYLE = { none: 0, short: 1, back: 2, long: 3, curly: 4, buzz: 5, bob: 6 };

export const PAINT_PARS = /* glsl */ `
flat varying vec3 vPersonColor; flat varying vec3 vHairC; flat varying vec4 vWho; flat varying vec4 vAge;
varying vec4 vBody; varying vec3 vExtra;
uniform float uTime;
float pSkin = 0.0, pHair = 0.0, pShine = 0.0;
float pH(float n) { return fract(sin(n * 127.1 + vWho.x * 311.7) * 43758.5453); }        // his own
// (the corner is rounded first: reached as i from one cell and as i + 1 from the next, it came out a hair different and the fract below jumped: a dashed line across a shirt)
float pH2(vec2 p) { p = floor(p + 0.5); vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float pN(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f); return mix(mix(pH2(i), pH2(i + vec2(1, 0)), f.x), mix(pH2(i + vec2(0, 1)), pH2(i + vec2(1, 1)), f.x), f.y); }
float pIn(float d, float w) { return smoothstep(-w, w, d); }                                  // 1 inside (d > 0), an edge of 2 w
float pDot(vec2 d, vec2 r) { d /= r; return exp(-dot(d, d)); }
float pLine(float d, float half_, float w) { return 1.0 - smoothstep(half_, half_ + w, abs(d)); }
float pStep(float a, float b, float x) { return clamp((x - a) / (b - a), 0.0, 1.0); }

/** Where the hair ends on the skin, by the angle from the face: the angle from the crown (the tables LINE_* of src/character-head.js). */
float pHairline(float t, float style) {
  float his = 0.10 * (pH(40.0) - 0.45) * smoothstep(1.0, 0.5, t) + 0.030 * sin(t * 13.0 + pH(41.0) * 6.0) - 0.05 * exp(-pow((t - 0.62) / 0.16, 2.0)) * vAge.y * pH(42.0);
  if (style > 2.5 && style < 3.5) return his + mix(mix(mix(0.84, 0.93, pStep(0.0, 0.3, t)), 1.12, pStep(0.3, 0.6, t)), 1.85, pStep(0.6, 1.2, t));
  if (style > 5.5) return his + mix(0.98, 1.9, pStep(0.5, 1.2, t));
  float a = mix(0.93, 0.99, pStep(0.0, 0.6, t));
  a = mix(a, 1.16, pStep(0.6, 0.92, t)); a = mix(a, style > 1.5 && style < 2.5 ? 1.6 : 1.80, pStep(1.0, 1.28, t));
  a = mix(a, 1.45, pStep(1.36, 1.56, t)); a = mix(a, 1.95, pStep(1.74, 2.05, t)); return his + mix(a, 2.2, pStep(2.05, 2.7, t));
}

void pFace(inout vec3 col, float w, float dist) {
  vec3 q = vBody.xyz; float s = q.x < 0.0 ? -1.0 : 1.0, fem = 1.0 - vAge.y, age = vAge.x;
  vec2 f = vec2(abs(q.x), q.y - 1.645);
  float front = smoothstep(-0.03, -0.055, q.z);
  float lum = dot(col, vec3(0.3, 0.6, 0.1)), fair = smoothstep(0.12, 0.5, lum);
  vec3 skin = col, deep = col * mix(vec3(0.62, 0.42, 0.38), vec3(0.74, 0.44, 0.38), fair);
  // blood under the skin: cheeks, nose, ears, the lids; paler round the mouth
  float warm = 0.55 * pDot(f - vec2(0.043, -0.028), vec2(0.020, 0.017)) + 0.45 * pDot(f - vec2(0.0, -0.037), vec2(0.012, 0.012)) + 0.6 * smoothstep(0.070, 0.078, f.x);
  col = mix(col, col * vec3(1.05, 0.80, 0.77), warm * (0.35 + 0.65 * fair) * (0.6 + 0.6 * pH(3.0)) * step(q.y, 1.70));
  col *= 1.0 - 0.10 * smoothstep(-0.075, -0.10, f.y);                                         // under the chin
  // stubble or beard: from the ear down the jaw, round the mouth
  float jaw = smoothstep(-0.052 - 0.012 * (1.0 - smoothstep(0.02, 0.055, f.x)), -0.074, f.y) * smoothstep(0.02, -0.02, q.z); // (not round the nape)
  jaw = max(jaw, smoothstep(0.050, 0.062, f.x) * smoothstep(-0.008, -0.034, f.y) * smoothstep(-0.02, -0.05, q.z)); 
  jaw = max(jaw, front * pDot(f - vec2(0.012, -0.055), vec2(0.019, 0.0062)) * 1.5);
  float whisk = max(vAge.z, vAge.y * smoothstep(0.35, 0.8, pH(5.0)) * 0.34 * smoothstep(-0.03, -0.06, f.y)), rough = dist < 6.0 ? pN(q.xy * vec2(900.0, 420.0)) : 0.5;
  vec3 beardC = vHairC.g > vHairC.r || vHairC.b > vHairC.g ? vec3(0.022, 0.015, 0.011) : vHairC; // nobody dyes his stubble (hair as it grows is never greener than red)
  col = mix(col, beardC * (0.55 + 0.7 * rough), clamp(jaw * whisk * (0.70 + 0.7 * rough), 0.0, 0.95) * smoothstep(1.520, 1.545, q.y));
  if (front > 0.0) {
    // lips
    float hw = 0.0222 * (0.92 + 0.18 * pH(7.0)), xn = f.x / hw, yl = f.y + 0.0685 + (0.0026 * pH(8.0) + 0.0016) * -xn * xn, full = 0.8 + 0.45 * pH(9.0) + 0.12 * fem, rest = max(1.0 - xn * xn, 0.0);
    float up = 0.0060 * full * pow(rest, 0.8) * (1.0 - 0.28 * exp(-xn * xn * 30.0)), low = 0.0078 * full * pow(rest, 0.65);
    float lips = pIn(yl > 0.0 ? up - yl : low + yl, w + 0.0006) * step(xn, 1.0);
    vec3 lip = mix(deep * 1.12, skin * vec3(0.86, 0.56, 0.55), 0.5); lip = mix(lip, vec3(0.36, 0.05, 0.06), fem * step(0.72, pH(10.0)) * 0.55);
    lip *= yl > 0.0 ? 0.84 : 1.04 + 0.16 * pDot(vec2(f.x, yl + low * 0.5), vec2(0.010, 0.0022));
    col = mix(col, lip, lips * 0.88 * front);
    col *= 1.0 - 0.58 * front * pLine(yl, 0.0004 + 0.0004 * rest, w + 0.0006) * smoothstep(1.12, 0.9, xn);
    col *= 1.0 - 0.20 * front * pDot(vec2(f.x, yl + low + 0.0035), vec2(0.014, 0.0028));
    // nose: the nostrils, the crease of the wing, the soft side
    col *= 1.0 - 0.80 * front * pIn(1.0 - length((f - vec2(0.0066, -0.0448)) / vec2(0.0036, 0.0021)), 0.35 + w * 200.0) * step(q.z, -0.085);
    col *= 1.0 - 0.22 * front * pDot(f - vec2(0.0165, -0.040), vec2(0.0028, 0.0065));
    col *= 1.0 - (0.05 + 0.22 * age) * front * pLine(f.x - 0.019 - (-0.045 - f.y) * 0.45, 0.0008, 0.004) * smoothstep(-0.068, -0.058, f.y) * smoothstep(-0.040, -0.048, f.y);
    if (age > 0.45) { // lines of the years
      float ln = pLine(sin((f.y - 0.045) * 620.0 + 0.6 * sin(q.x * 60.0)) - 0.95, 0.1, 0.3) * smoothstep(0.034, 0.042, f.y) * smoothstep(0.075, 0.06, f.y) * smoothstep(0.05, 0.03, f.x);
      ln += pLine(sin(atan(f.y, f.x - 0.038) * 9.0) - 0.9, 0.15, 0.4) * smoothstep(0.047, 0.050, f.x) * smoothstep(0.060, 0.054, f.x) * smoothstep(0.016, 0.006, abs(f.y));
      col *= 1.0 - 0.22 * (age - 0.45) * 2.0 * ln * smoothstep(5.0, 2.5, dist);
    }
    // eyes
    float es = 1.03 + 0.12 * pH(11.0) + 0.06 * fem; vec2 e = (f - vec2(0.031, 0.0)) / es; e.y -= (pH(12.0) - 0.35) * 0.0022 * e.x / 0.0145;
    col *= 1.0 - 0.17 * pDot(e - vec2(-0.004, 0.004), vec2(0.019, 0.012));                      // the socket lies in the shade
    col *= 1.0 - 0.10 * (0.5 + age) * pDot(e - vec2(-0.002, -0.0115), vec2(0.011, 0.0035));
    float beat = uTime * (0.24 + 0.1 * pH(13.0)) + pH(14.0) * 10.0, fb = fract(beat) * 4.0 / (0.24 + 0.1 * pH(13.0)) * 0.25; // s since the last blink
    float shut = smoothstep(0.0, 0.07, fb) * smoothstep(0.20, 0.10, fb), a = e.x / 0.0148, arch = max(1.0 - a * a, 0.0);
    float lidU = (0.0057 + min(w * 0.55, 0.0016)) * pow(arch, 0.66) * (0.92 + 0.14 * pH(15.0)), lidL = -(0.0045 + min(w * 0.3, 0.0010)) * pow(arch, 0.85), top = mix(lidU, lidL + 0.0004, max(shut, 0.05 + 0.14 * age));
    float open = pIn(min(top - e.y, e.y - lidL), w * 0.7 + 0.00025) * step(abs(a), 1.0);
    float look = floor(uTime * 0.7 + pH(16.0) * 7.0); vec2 gaze = vec2((pH2(vec2(look, vWho.x * 91.0)) - 0.5) * 0.0036 * s, (pH2(vec2(look, vWho.x * 57.0)) - 0.6) * 0.0014);
    vec2 ir = e - gaze - vec2(-0.0003, 0.0005); float r = length(ir);
    float hue = pH(17.0); vec3 iris = lum < 0.20 || hue < 0.48 ? mix(vec3(0.045, 0.018, 0.008), vec3(0.13, 0.055, 0.020), pH(18.0)) : hue < 0.68 ? vec3(0.10, 0.20, 0.33) : hue < 0.84 ? vec3(0.10, 0.17, 0.09) : vec3(0.17, 0.12, 0.05);
    iris *= 0.75 + 0.8 * smoothstep(0.004, -0.004, ir.y) * smoothstep(0.0022, 0.005, r);
    vec3 ball = mix(vec3(0.74, 0.70, 0.67), vec3(0.66, 0.46, 0.42), smoothstep(0.55, 1.05, abs(a)) * 0.6) * (0.52 + 0.48 * smoothstep(0.0, 0.0045, top - e.y));
    ball = mix(ball, iris, pIn(0.0061 - r, w * 0.6 + 0.0004)); ball *= 1.0 - 0.55 * pLine(r - 0.0059, 0.0003, 0.0009 + w);
    ball = mix(ball, vec3(0.006), pIn(0.0025 - r, w * 0.6 + 0.0003));
    ball += vec3(0.75, 0.8, 0.85) * pIn(0.0010 - length(vec2(q.x, f.y) - vec2(0.031 * s + 0.0019, 0.0024)), w * 0.6 + 0.0003);
    col = mix(col, ball, open * front); pShine = max(pShine, 0.6 * open * front);
    col = mix(col, vec3(0.022, 0.014, 0.012) + 0.12 * skin, front * pLine(e.y - top - 0.0003, 0.0004 + 0.0006 * fem * smoothstep(-0.6, 0.9, a), w * 0.7 + 0.0004) * smoothstep(1.10, 0.96, abs(a)) * 0.88);
    col *= 1.0 - 0.30 * front * pLine(e.y - lidU - 0.0030 - 0.0008 * age, 0.0002, 0.0011 + w) * smoothstep(1.15, 0.7, abs(a)) * (0.4 + 0.6 * pH(19.0));
    col *= 1.0 - 0.18 * front * pLine(e.y - lidL, 0.0002, 0.0009 + w) * smoothstep(1.05, 0.8, abs(a));
    // brows
    float t = (f.x - 0.0105) / 0.0385, thick = (0.0030 + 0.0017 * vAge.y) * (0.75 + 0.5 * pH(20.0)) * smoothstep(-0.05, 0.12, t) * (1.0 - 0.72 * smoothstep(0.45, 1.0, t));
    float by = f.y - 0.0168 - 0.0045 * pH(21.0) * fem - (0.0052 + 0.002 * fem) * sin(min(t, 1.0) * 2.1), hairs = dist < 5.0 ? pN(vec2((f.x + by * 0.9) * 1100.0, by * 260.0)) : 0.5;
    col = mix(col, vHairC * 0.62 + skin * 0.06, front * step(0.0, t) * step(t, 1.0) * pIn(thick - abs(by), 0.0011 + w) * (0.52 + 0.48 * hairs) * 0.9);
    if (fair > 0.5 && pH(22.0) > 0.8 && dist < 5.0) col *= 1.0 - 0.20 * smoothstep(0.76, 0.86, pN(q.xy * 620.0)) * smoothstep(-0.055, -0.02, f.y) * smoothstep(0.012, -0.005, f.y);
  }
  // the scalp: hair begins softly on the skin, before what stands up from it
  if (vWho.w > 0.5) {
    float t = abs(atan(q.x, -(q.z + 0.002) * 0.78)), ph = acos(clamp((q.y - 1.648) / 0.1185, -1.0, 1.0)), n = dist < 8.0 ? pN(vec2(t * 95.0, ph * 26.0)) : 0.5;
    float on = smoothstep(0.10, -0.07, ph - pHairline(t, vWho.w) + (n - 0.5) * 0.16) * smoothstep(1.55, 1.58, q.y);
    col = mix(col, vHairC * (0.6 + 0.5 * n), on * (vWho.w > 4.5 && vWho.w < 5.5 ? 0.86 : 0.96));
    pHair = on; col *= 1.0 - 0.18 * (1.0 - on) * smoothstep(0.24, 0.02, ph - pHairline(t, vWho.w)) * step(t, 1.4) * (vWho.w > 4.5 && vWho.w < 5.5 ? 0.3 : 1.0);
  }
  if (vAge.w > 0.5) col *= 1.0 - 0.30 * smoothstep(0.022, 0.050, f.y);                        // under a hat
}

/** Hair: strands that differ in tone, a sheen across them, tips that do not end in a line. */
void pStrands(inout vec3 col, inout float h, float dist) {
  float x = vExtra.x, u = vExtra.y, curl = vExtra.z;
  float bend = curl > 0.5 ? 0.0 : 0.0035 * sin(u * 7.0 + x * 40.0 + vWho.x * 20.0);
  vec2 k = curl > 0.5 ? vec2(170.0, 34.0) : vec2(420.0, 2.6), p = vec2((x + bend) * k.x, u * k.y + vWho.x * 40.0);
  float n = pN(p), big = pN(p * vec2(0.22, 0.8) + 7.0), fine = dist < 4.0 ? pN(p * vec2(2.7, 1.3) + 3.0) : 0.5;
  if (u > 0.70 && u < 1.5 && u > 1.0 - 0.27 * (0.25 * n + 0.75 * big) - (dist > 14.0 ? -0.2 : 0.0)) discard;
  float v = (n * 0.5 + big * 0.3 + fine * 0.2), clump = pN(vec2(x * 46.0 + vWho.x * 9.0, u * 1.4));
  col *= 0.50 + 1.0 * v; col *= 0.72 + 0.56 * clump; h += clump * 0.0055; col *= mix(0.80, 1.06, smoothstep(0.0, 0.35, u)); col += col * 0.25 * smoothstep(0.62, 0.8, big) * vec3(1.1, 0.95, 0.8);
  h += (n * 0.0016 + big * 0.0042 + fine * 0.0005) * (curl > 0.5 ? 1.8 : 1.0);
  pHair = 1.0;
}

/** Folds as heights in metres: at the bend of a joint, where cloth hangs from, where it stacks up. */
float pFold(vec2 p, float turn, float stretch) { if (LOOK_LEVEL < 1) return 0.3; /* low: cloth without folds, in their mean tone */ float n = pN(vec2(p.x + p.y * turn, p.y - p.x * turn * 0.3) * vec2(11.0, 11.0 * stretch) + vWho.x * 50.0); n = sin(3.14159 * n); return n * n * (0.4 + 0.6 * n); }

void pCloth(inout vec3 col, inout float h, float w, float dist) {
  float slot = vWho.y; vec3 q = vBody.xyz; if (q.y > 1.39 && slot != 3.0) q.y -= clamp(q.z - 0.03, -0.09, 0.09) * 0.27 * smoothstep(1.40, 1.47, q.y); // (NECKLINE: tilted by settle() in src/character.js)
  vec2 c = q.xz - vExtra.xz; float ang = atan(c.x, -c.y), side = sign(vExtra.x), around = ang * (slot < 2.5 || (slot > 11.5 && slot < 14.5) || slot == 5.0 ? 0.135 : 0.055);
  float topK = mod(vWho.z, 16.0), botK = floor(vWho.z / 16.0), fine = smoothstep(6.5, 3.0, dist), mid = smoothstep(14.0, 8.0, dist);
  bool torso = slot == 2.0 || slot == 14.0 || slot == 12.0, arm = slot == 3.0 || slot == 4.0, legs = slot == 6.0 || slot == 7.0 || slot == 15.0 || (slot == 5.0 && q.y < 1.0);
  bool upper = torso || arm;
  float stiff = upper ? (topK == 6.0 ? 0.25 : topK == 7.0 ? 0.65 : topK == 2.0 ? 0.8 : topK == 3.0 || topK == 4.0 ? 1.15 : 1.0) : botK == 3.0 ? 0.12 : botK == 1.0 ? 0.85 : botK == 6.0 ? 0.4 : 1.0;
  float f = 0.0, line = 0.0, rib = 0.0;
  vec2 s = vec2(around, q.y);
  if (arm) {
    float elbow = exp(-pow((q.y - 1.125) / 0.075, 2.0)), cuff = exp(-pow((q.y - 0.945) / 0.045, 2.0)), pit = smoothstep(1.27, 1.38, q.y);
    f = 0.0065 * elbow * pFold(s * vec2(1.0, 1.0), 0.8 * side, 2.6) + 0.005 * cuff * pFold(s, 0.12, 4.0) + 0.0055 * pit * pFold(s, -1.5 * side, 1.2) + 0.0018 * pFold(s, 0.9, 1.0);
    if (slot == 4.0 && q.y < 0.965) { rib = topK == 1.0 || topK == 2.0 || topK == 9.0 ? 1.0 : 0.0; line = max(line, pLine(q.y - 0.956, 0.0007, 0.0012 + w)); }
    if (slot == 3.0 && (topK < 0.5 || topK > 7.5) && q.y < 1.262 && q.y > 1.23) line = max(line, 0.7 * pLine(q.y - 1.246, 0.0006, 0.0012 + w)); // the hem of a short sleeve
  } else if (torso) {
    float cs = smoothstep(-0.05, 0.05, q.x), waist = exp(-pow((q.y - 1.04) / 0.085, 2.0)), pit = smoothstep(1.20, 1.36, q.y) * smoothstep(0.07, 0.15, abs(q.x)), hang = smoothstep(1.30, 1.0, q.y);
    f = 0.0075 * waist * mix(pFold(s, -0.35, 2.6), pFold(s, 0.35, 2.6), cs) + 0.007 * pit * pFold(s, 1.3 * sign(q.x), 1.1) + 0.0050 * hang * pFold(s * vec2(1.4, 0.45), 0.15, 0.5) + 0.0016 * pFold(s * 1.7, 0.7, 1.0);
    line = max(line, 0.8 * pLine(q.y - 0.925, 0.0006, 0.0012 + w) * step(topK, 0.5) + 0.6 * pLine(abs(ang) - 1.571, 0.004, 0.008) * mid * step(q.y, 1.36));
    if (topK == 1.0) { // hoodie: ribbed hem, the pocket, the cords
      rib = smoothstep(0.960, 0.944, q.y); line = max(line, pLine(q.y - 0.953, 0.0008, 0.0015 + w));
      if (q.z < 0.0) { float px = 0.118 - max(q.y - 1.04, 0.0) * 0.5, e1 = pLine(abs(q.x) - px, 0.0007, 0.0014 + w) * step(0.975, q.y) * step(q.y, 1.145), e2 = pLine(q.y - 1.145, 0.0007, 0.0014 + w) * step(abs(q.x), px); line = max(line, max(e1, e2)); h += 0.0022 * smoothstep(px, px - 0.012, abs(q.x)) * smoothstep(0.968, 0.980, q.y) * smoothstep(1.150, 1.140, q.y);
        float cord = pLine(abs(q.x) - 0.036 - 0.004 * sin(q.y * 40.0), 0.0022, 0.0012 + w) * step(1.30 + 0.03 * sign(q.x), q.y) * step(q.y, 1.46); col = mix(col, vec3(0.62, 0.60, 0.56), cord * 0.9); h += cord * 0.003; }
    } else if (topK == 2.0) { rib = smoothstep(0.958, 0.95, q.y) + smoothstep(1.445, 1.452, q.y); line = max(line, 0.6 * pLine(q.y - 0.954, 0.0008, 0.0015 + w)); }
    else if (topK == 0.0 || topK == 8.0) line = max(line, 0.8 * pLine(q.y - 1.462, 0.0006, 0.0012 + w));
    if (q.z < 0.0 && (topK == 3.0 || topK == 4.0 || topK == 5.0 || topK == 7.0) && (slot != 14.0 || q.y > 0.98)) { // buttons; a breast pocket
      float by = mod(q.y - 0.02, 0.085) - 0.0425; float b = pIn(0.0052 - length(vec2(q.x, by)), 0.0006 + w) * step(0.95, q.y) * step(q.y, 1.44); col = mix(col, topK == 7.0 ? vec3(0.03, 0.025, 0.02) : vec3(0.62, 0.60, 0.55), b * 0.9 * mid); h += b * 0.0016;
      if (topK != 7.0) { vec2 pk = abs(vec2(q.x + 0.082, q.y - 1.265)) - vec2(0.048, 0.055); float bx = max(pk.x, pk.y); line = max(line, pLine(bx, 0.0006, 0.0013 + w) * step(topK, 5.5)); }
    }
  } else if (legs) {
    float knee = exp(-pow((q.y - 0.51) / 0.075, 2.0)), stack = smoothstep(0.24, 0.07, q.y), hip = smoothstep(0.72, 0.90, q.y), in_ = smoothstep(0.03, -0.03, (abs(q.x) - abs(vExtra.x)));
    f = 0.0065 * knee * pFold(s, 0.55 * side, 2.8) + 0.0085 * stack * pFold(s, 0.18, 4.2) + 0.0032 * hip * pFold(s, (1.2 + in_) * side, 1.5) + 0.0024 * pFold(s * vec2(1.3, 0.5), 0.2, 0.6);
    if (botK < 5.5 && botK != 3.0) line = max(line, 0.8 * pLine(abs(ang) - 1.571, 0.009, 0.012) * mid);
    if (botK == 4.0) line = max(line, step(0.598, q.y) * pLine(q.y - 0.622, 0.0007, 0.0013 + w)); else if (botK != 3.0) line = max(line, 0.9 * pLine(q.y - 0.068, 0.0007, 0.0013 + w));
    if (botK == 2.0) rib = smoothstep(0.125, 0.118, q.y);
    if (botK < 5.5 && botK != 3.0) { float px = abs(q.x) - 0.085; line = max(line, q.z < 0.0 ? pLine(px - (0.93 - q.y) * 0.75, 0.0007, 0.0014 + w) * step(0.865, q.y) * step(q.y, 0.95) : 0.0); }
    if (botK == 1.0 || botK == 0.0 || botK == 5.0) if (q.z > 0.0) { vec2 pk = abs(vec2(abs(q.x) - 0.088, q.y - 0.845 - 0.012 * smoothstep(0.03, 0.0, abs(abs(q.x) - 0.088)) * step(q.y, 0.83) * -1.0)) - vec2(0.048, 0.055); line = max(line, pLine(max(pk.x, pk.y), 0.0008, 0.0014 + w)); }
    if (botK == 5.0) { vec2 pk = abs(vec2(abs(ang) - 1.571, (q.y - 0.62) * 8.0)) - vec2(0.62, 0.62); float b = max(pk.x, pk.y); line = max(line, pLine(b, 0.012, 0.03)); h += 0.004 * smoothstep(0.03, -0.03, b); }
    if (botK == 1.0) { // denim, worn pale over the thighs and the knees
      float worn = q.z < 0.02 ? smoothstep(0.045, 0.0, abs(abs(q.x) - 0.095)) * (0.8 * exp(-pow((q.y - 0.70) / 0.12, 2.0)) + 0.5 * knee) : 0.0;
      col = mix(col, col * 1.45 + 0.035, worn * (0.35 + 0.65 * pH(30.0)) * (0.7 + 0.6 * pN(s * 60.0)));
      col *= 1.0 + fine * 0.22 * (pN(vec2(around * 900.0, q.y * 260.0)) - 0.5) + fine * 0.10 * sin((around + q.y) * 3800.0) * step(dist, 2.5);
      col = mix(col, vec3(0.42, 0.24, 0.10), 0.5 * fine * line * step(0.4, fract(q.y * 220.0 + around * 220.0)) * smoothstep(2.6, 1.4, dist));
    }
  } else { h += 0.0; if (slot == 5.0) f = 0.0075 * pFold(vec2(around * 1.5, q.y * 0.35), 0.05, 0.4); }
  if (upper) {
    if (topK == 2.0) { col *= 1.0 + mid * 0.14 * (pN(vec2(around * 330.0, q.y * 330.0)) - 0.5); h += fine * 0.0006 * abs(sin(around * 620.0)) * (0.5 + 0.5 * sin(q.y * 900.0 + 3.0 * abs(sin(around * 620.0)))); }
    if (topK == 4.0) { // a checked shirt
      vec2 g = fract(vec2(around, q.y) / 0.062); float a = smoothstep(0.46, 0.5, abs(g.x - 0.5) * 2.0), b = smoothstep(0.46, 0.5, abs(g.y - 0.5) * 2.0), th = pLine(g.x - 0.5, 0.02, 0.02) + pLine(g.y - 0.5, 0.02, 0.02), far_ = smoothstep(26.0, 12.0, dist);
      col *= mix(0.78, mix(0.42, 1.25, 0.5 * (a + b)), far_); col = mix(col, vec3(0.55, 0.50, 0.42), 0.55 * min(th, 1.0) * mid);
    }
    if (topK == 8.0) { float st = smoothstep(0.42, 0.5, abs(fract(q.y / 0.036) - 0.5) * 2.0 * 0.62); col = mix(col, dot(col, vec3(0.33)) > 0.3 ? vec3(0.030, 0.045, 0.10) : vec3(0.68, 0.66, 0.60), mix(0.35, st, smoothstep(24.0, 10.0, dist)) * step(q.y, 1.40)); }
    if (topK == 6.0) { float r = fract((q.y - 0.9) / 0.076), b = sqrt(max(1.0 - pow(2.0 * r - 1.0, 2.0), 0.0)); h += 0.013 * b * smoothstep(0.905, 0.94, q.y); col *= 0.80 + 0.22 * b; f *= 1.0 + 1.5 * (1.0 - b); f += 0.006 * (1.0 - b) * pFold(s * vec2(3.2, 1.0), 0.0, 1.0); pShine = 0.10; }
    if (topK == 5.0) { col *= 1.0 + fine * 0.22 * (pN(vec2(around * 900.0, q.y * 260.0)) - 0.5); if (torso) line = max(line, pLine(q.y - 1.325, 0.0008, 0.0014 + w)); }
    if (topK == 7.0) col *= 1.0 + fine * 0.18 * (pN(vec2(around, q.y) * 520.0) - 0.5);
  }
  if (rib > 0.0) { float r = abs(sin(ang * (torso ? 105.0 : 42.0))); h += rib * mid * 0.0011 * r; col *= 1.0 - rib * mid * 0.22 * (1.0 - r); f *= 1.0 - 0.6 * rib; }
  f *= stiff * 0.72; h += f; h -= 0.0010 * line; col *= 1.0 - 0.36 * line * mid;
  col *= 0.90 + min(f * 30.0, 0.16);                                                              // the bottom of a fold is darker
  col *= 1.0 + 0.10 * (pN(q.xy * 7.0 + vWho.x * 9.0) - 0.5);
}

void pShoes(inout vec3 col, inout float h, float w, float dist) {
  vec3 q = vBody.xyz; float x = q.x - vExtra.x, near = smoothstep(9.0, 4.0, dist);
  if (vWho.y == 9.0) { col *= 0.86 + 0.14 * step(0.012, q.y) - 0.10 * near * pLine(q.y - 0.010, 0.0008, 0.001 + w); return; }
  float lace = step(abs(x), 0.017) * step(-0.112, q.z) * step(q.z, -0.022), k = fract((q.z + 0.112) / 0.0165);
  float bar = lace * pLine(k - 0.5, 0.17, 0.08) * near; col = mix(col, dot(col, vec3(0.33)) > 0.35 ? col * 0.72 : mix(col * 1.5 + 0.02, vec3(0.6), 0.4), bar); h += bar * 0.002;
  float edge = max(pLine(abs(x) - 0.021, 0.0007, 0.001 + w) * step(-0.118, q.z) * step(q.z, 0.0), pLine(q.z + 0.128 + x * x * 9.0, 0.0008, 0.0012 + w));
  edge = max(edge, pLine(q.z - 0.035, 0.0008, 0.0012 + w) * step(q.y, 0.09)); col *= 1.0 - 0.28 * edge * near; h -= edge * 0.001;
  col *= 0.94 + 0.08 * smoothstep(0.02, 0.07, q.y);
}
`;

/** Goes in after the normal is known: colour, relief, then the normal turned by the relief. */
export const PAINT_MAIN = /* glsl */ `
{
  float slot = vWho.y, dist = length(vViewPosition), w = max(fwidth(vBody.x) + fwidth(vBody.y), 0.0) * 0.5, h = 0.0;
  vec3 col = diffuseColor.rgb;
  if (slot < 0.5 || slot == 20.0 || slot == 21.0) { pSkin = 1.0; col *= mix(vec3(1.0), vec3(0.93, 0.85, 0.79), smoothstep(0.25, 0.75, col.g)); col *= vec3(1.0 + 0.10 * (pH(1.0) - 0.5), 1.0 + 0.06 * (pH(2.0) - 0.5), 1.0 + 0.10 * (pH(4.0) - 0.5));
    if (vBody.y > 1.49) { if (dist < 34.0) pFace(col, w, dist); pSkin -= pHair; } else if (dist < 6.0) { col *= 0.96 + 0.08 * pN(vBody.xy * 160.0 + vBody.z * 90.0); if (vBody.y < 0.87 && vBody.y > 0.68) col = mix(col, col * vec3(1.02, 0.80, 0.76), 0.5 * smoothstep(0.735, 0.715, vBody.y) + 0.35 * pDot(vec2(vBody.y - 0.796, 0.0), vec2(0.010, 1.0))); } }
  else if (slot == 1.0 || slot == 22.0) { pHair = 1.0; if (dist < 30.0) pStrands(col, h, dist); }
  else if (slot == 8.0 || slot == 9.0) { if (dist < 12.0) pShoes(col, h, w, dist); pShine = 0.06; }
  else if (dist < 28.0 && slot < 15.5 && slot != 10.0 && slot != 11.0 && slot != 13.0) pCloth(col, h, w, dist);
  else if (slot == 13.0) { h += 0.0; col *= 0.94 + 0.10 * pN(vec2(vBody.y * 30.0, vBody.x * 30.0)); if (dist < 28.0) h = 0.005 * pFold(vec2(vBody.x + vBody.z, vBody.y), 0.7, 1.4); }
  else if (dist < 7.0 && slot < 11.5) h += 0.0022 * pFold(vBody.xy + vBody.z, 0.4, 1.0);
  col *= mix(1.0, vBody.w, 0.85);                                                                // where the body shades itself
  diffuseColor.rgb = col;
  if (LOOK_LEVEL > 0 && dist < 28.0) {
    h *= smoothstep(28.0, 14.0, dist);
    vec3 P = -vViewPosition, dx = dFdx(P), dy = dFdy(P), r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1), gate = 1.0;
    vec2 dh = vec2(dFdx(h), dFdy(h)); float most = 0.7 * (length(dx) + length(dy)) * 0.5; dh = clamp(dh, -most, most);   // (across an edge the relief jumps)
    normal = normalize(abs(det) * normal - sign(det) * (dh.x * r1 + dh.y * r2));
  }
}
`;

/** After the lights: skin lets light through at the edge of the shadow, hair has its band of light, cloth and hair their rim. */
export const GLOW = /* glsl */ `
{
  vec3 E = normalize((vec4(-vViewPosition, 0.0) * viewMatrix).xyz), n = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
  float edge = pow(1.0 - clamp(dot(n, -E), 0.0, 1.0), 3.0), behind = pow(max(dot(E, skySun), 0.0), 2.0), ndl = dot(n, skySun);
  vec3 cloth = mix(diffuseColor.rgb, vec3(0.5), 0.35 * (1.0 - pSkin) * (1.0 - 0.75 * pHair));
  totalEmissiveRadiance += cloth * edge * (1.0 - 0.55 * pSkin) * (0.16 * lookSky(vec3(n.x, max(n.y, 0.25), n.z)) + skySunC * (0.55 * behind * skySunVis * max(ndl + 0.55, 0.0)));
  if (lookState.x > 0.05 && LOOK_F > 0.5 && edge > 0.03) totalEmissiveRadiance += cloth * edge * 0.6 * (0.55 + 0.45 * n.y) * lookLampLight(cameraPosition + E * length(vViewPosition), vec3(n.x, 0.5, n.z));
  totalEmissiveRadiance += diffuseColor.rgb * (skySunC * skySunVis * 0.085 * smoothstep(0.25, -0.55, ndl) + 0.05 * lookSky(vec3(n.x, 0.35, n.z)));
  if (pSkin > 0.0) totalEmissiveRadiance += pSkin * diffuseColor.rgb * vec3(1.0, 0.42, 0.28) * skySunC * skySunVis * 0.11 * smoothstep(-0.45, 0.05, ndl) * smoothstep(0.55, 0.05, ndl);
  vec3 half_ = normalize(skySun - E); float spec = max(dot(n, half_), 0.0);
  totalEmissiveRadiance += skySunC * skySunVis * step(0.0, ndl) * (pSkin * 0.018 * pow(spec, 22.0) + pShine * 0.12 * pow(spec, 40.0));
  if (pHair > 0.0) { float b = abs(dot(n, half_)); totalEmissiveRadiance += pHair * (diffuseColor.rgb * 0.8 + 0.010) * (skySunC * skySunVis * 0.30 * smoothstep(-0.1, 0.3, ndl) * pow(b, 14.0) + 0.22 * lookSky(vec3(n.x, 0.6, n.z)) * pow(max(n.y, 0.0), 3.0)); }
}`;
/** The same in a room, where the light comes from above. */
export const GLOW_ROOM = /* glsl */ `
{ float ndv = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), edge = pow(1.0 - ndv, 3.0), up = (vec4(normal, 0.0) * viewMatrix).y;
  totalEmissiveRadiance += mix(diffuseColor.rgb, vec3(0.5), 0.35 * (1.0 - pSkin) * (1.0 - 0.75 * pHair)) * edge * 0.1 * vRoomUp;
  totalEmissiveRadiance += vRoomUp * (pSkin * diffuseColor.rgb * vec3(0.10, 0.035, 0.02) * smoothstep(0.7, 0.0, abs(up)) + pHair * (diffuseColor.rgb * 0.3 + 0.004) * pow(max(up, 0.0), 6.0) + pShine * 0.04 * pow(max(up, 0.0), 12.0)); }`;
