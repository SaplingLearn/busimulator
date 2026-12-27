// What stands behind the panes of shops and halls, what a window looks like from afar, and the street that glass
// mirrors. GLSL for src/building-glass.js, which puts it together; it goes into the walls' shader and, for the rooms,
// into the lit windows' too, so a shop is the same shop by day and by night.
//
// Nothing here is surveyed. A room is a box; what fills it is painted on its walls, two boxes stand in it, and flat
// cut-outs stand on a few planes between the pane and the back wall: they slide against each other as one walks past,
// which is what makes a window read as deep, and cost one division and a few comparisons each. Boards, packets and
// posters are blank: no letters.

/** Shared by walls and lit windows. Needs glassHash, glassBox, glassShelves, glassSun of building-glass.js before it. */
export const ROOMS_GLSL = /* glsl */ `
/** Colours a shop paints its back wall in. */
vec3 glassTone(float h) {
  int i = int(h * 8.0);
  return i == 0 ? vec3(0.05, 0.16, 0.17) : i == 1 ? vec3(0.30, 0.075, 0.05) : i == 2 ? vec3(0.44, 0.27, 0.07) : i == 3 ? vec3(0.055, 0.09, 0.2)
    : i == 4 ? vec3(0.075, 0.16, 0.085) : i == 5 ? vec3(0.07, 0.07, 0.075) : i == 6 ? vec3(0.5, 0.46, 0.39) : vec3(0.36, 0.2, 0.12);
}
/** The cloth of a coat, the cover of a book: navy, wine, cream, olive, slate, mustard, charcoal, rust, sage, sand. */
const vec3 GOODS[10] = vec3[10](vec3(0.06, 0.09, 0.2), vec3(0.28, 0.05, 0.07), vec3(0.62, 0.56, 0.45), vec3(0.16, 0.17, 0.07), vec3(0.2, 0.27, 0.33),
  vec3(0.5, 0.33, 0.08), vec3(0.08, 0.08, 0.085), vec3(0.42, 0.17, 0.07), vec3(0.27, 0.34, 0.25), vec3(0.42, 0.35, 0.26));
vec3 glassGoods(float h) { return GOODS[int(fract(h * 5.0) * 9.99)]; }
/** Rounded box, cut out: 1 inside. */
float glassCut(vec2 p, vec2 half_, float r, float w) {
  vec2 q = abs(p) - half_ + r;
  return clamp(0.5 - (length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r) / w, 0.0, 1.0);
}
float glassRand(float a, float b) { return fract(sin(a * 12.9898 + b * 78.233) * 43758.55); }

/** A potted plant: q from the foot of its pot, metres; tall: height over all. Colour, cover. */
vec4 glassPlant(vec2 q, float tall, float h, float w) {
  float pot = glassCut(q - vec2(0.0, tall * 0.14), vec2(tall * 0.13, tall * 0.14), 0.02, w), leaf = 0.0;
  vec2 c = q - vec2(0.0, tall * 0.26);
  float a = atan(c.x, max(c.y, 0.001)), l = length(c), n = 7.0;
  float k = floor(a * n / 3.1416 + 0.5) * 3.1416 / n, reach = tall * (0.52 + 0.22 * glassRand(k, h));
  float off = abs(a - k) * l, wide = tall * 0.055 * (1.0 - l / reach) * (0.4 + 3.0 * l / reach) + 0.004;
  if (c.y > -0.02 * tall && l < reach) leaf = clamp(0.5 - (off - wide) / w, 0.0, 1.0);
  vec3 green = mix(vec3(0.05, 0.15, 0.04), vec3(0.16, 0.3, 0.08), glassRand(k, h + 3.0));
  return vec4(mix(h < 0.5 ? vec3(0.42, 0.2, 0.12) : vec3(0.6, 0.58, 0.54), green, leaf * (1.0 - pot)), max(pot, leaf));
}

/** How daylight falls off behind a pane: strong on what stands right behind it. */
float glassIn(float z) { return 0.44 / (1.0 + 1.25 * z * z) + 0.022; }

/**
 * A shop. Arguments as glassRoom(). Five trades by r.w: 0 shelves and stacks, 1 a cafe, 2 clothes, 3 a counter with
 * chairs to wait in, 4 a dining room with a bar.
 */
vec3 glassStore(vec3 o, vec3 d, vec3 S, vec4 r, vec4 win, vec3 day, vec3 sun, vec3 L, vec3 lamp, float px) {
  d = mix(d, vec3(1e-4), vec3(lessThan(abs(d), vec3(1e-4))));
  vec3 inv = 1.0 / d, to = (step(0.0, d) * S - o) * inv, m, lo, hi;
  float t = min(to.x, min(to.y, to.z)), glow = 0.0, tb;
  vec3 n = -sign(d) * (t == to.z ? vec3(0.0, 0.0, 1.0) : t == to.y ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0));
  vec4 k = fract(r * vec4(17.3, 23.7, 31.1, 41.9));
  int sort = int(r.w * 5.0), hit = 0;
  vec3 tone = glassTone(k.x), pale = mix(vec3(0.62, 0.58, 0.5), vec3(0.56, 0.6, 0.6), k.y);

  // two pieces of furniture, by trade
  if (sort == 1) { lo = vec3(S.x * 0.22, 0.0, S.z - 2.3); hi = vec3(S.x * 0.86, 1.08, S.z - 1.6); }
  else if (sort == 3) { lo = vec3(S.x * (0.3 + 0.2 * k.z), 0.0, 3.4); hi = lo + vec3(2.3, 1.1, 0.7); }
  else if (sort == 4) { lo = vec3(S.x * 0.1, 0.0, S.z - 1.9); hi = vec3(S.x * 0.72, 1.12, S.z - 1.3); }
  else { lo = vec3(S.x * (0.12 + 0.1 * k.z), 0.0, 2.6); hi = lo + vec3(1.9, sort == 0 ? 1.4 : 0.85, 0.8); }
  tb = glassBox(o, inv, lo, hi, m); if (tb < t) { t = tb; n = m; hit = 1; }
  if (sort == 1 || sort == 4) { lo = vec3(lo.x + 0.3, hi.y, lo.z + 0.1); hi = lo + (sort == 1 ? vec3(1.7, 0.36, 0.5) : vec3(0.5, 0.3, 0.4)); }
  else { lo = vec3(S.x * (0.58 + 0.08 * k.w), 0.0, sort == 0 ? 2.6 : 4.4); hi = lo + vec3(sort == 3 ? 0.9 : 1.8, sort == 0 ? 1.4 : 0.9, 0.8); }
  tb = glassBox(o, inv, lo, hi, m); if (tb < t) { t = tb; n = m; hit = 2; }

  vec3 p = o + d * t, c;
  float per = px * (1.0 + 0.35 * t), seen = 1.0 - smoothstep(0.05, 0.16, per), along = n.x != 0.0 ? p.z : p.x;
  if (hit > 0) {
    if (sort == 0) c = n.y > 0.0 ? pale * 0.8 : glassShelves(vec2(along, p.y), r.y + float(hit) * 0.3, per) * 1.25;
    else if (sort == 1 && hit == 2) { // cakes under a lit hood
      float g = glassRand(floor(p.x / 0.16), floor(p.y / 0.18));
      c = fract(p.x / 0.16) < 0.75 && fract(p.y / 0.18) < 0.6 ? mix(vec3(0.62, 0.36, 0.15), vec3(0.72, 0.6, 0.45), g) : vec3(0.35);
      glow = 0.5 * c.r;
    } else if (sort == 2) c = n.y > 0.0 ? glassGoods(floor(p.x / 0.36) * 0.17 + floor(p.z / 0.4) * 0.31 + r.y) : vec3(0.42, 0.3, 0.19);
    else {
      vec3 front = k.y < 0.5 ? vec3(0.32, 0.2, 0.11) : tone * 1.3;
      c = n.y > 0.0 ? vec3(0.62, 0.6, 0.55) : front * (1.0 - 0.35 * seen * step(fract(along / 0.16), 0.1)) * (p.y > 1.0 ? 1.5 : 1.0);
      if (hit == 2) c = sort == 3 ? tone * 1.4 : vec3(0.08);
    }
  } else if (n.y > 0.0) {
    vec2 q = k.y < 0.55 ? vec2(p.x / 1.7 + 0.37 * floor(p.z / 0.17), p.z / 0.17) : p.xz / 0.6;
    float h = glassRand(floor(q.x), floor(q.y));
    c = (k.y < 0.55 ? vec3(0.34, 0.21, 0.12) : k.y < 0.8 ? vec3(0.36, 0.35, 0.33) : vec3(0.52, 0.5, 0.46)) * (1.0 + 0.3 * (h - 0.5) * seen);
  } else if (n.y < 0.0) { // a dark ceiling with rows of spots, or a pale one with tubes
    bool dark = k.z < 0.6;
    c = dark ? vec3(0.08, 0.08, 0.085) : vec3(0.66, 0.65, 0.62);
    vec2 q = (fract(p.xz / vec2(1.15, 1.7) + 0.25) - 0.5) * vec2(1.15, 1.7);
    float e = dark ? length(q) - 0.075 : max(abs(q.x) - 0.5, abs(q.y) - 0.05);
    glow = (dark ? 6.0 : 3.2) * clamp(0.5 - e / max(per, 0.02), 0.0, 1.0);
  } else if (n.z != 0.0) { // the back wall
    c = p.y < 1.05 && sort != 2 ? tone * 0.7 : tone;
    float u = p.x / S.x;
    if (sort == 0) { if (p.y < 2.25) c = glassShelves(p.xy, r.x, per) * 1.1; }
    else if (sort == 1) {
      if (p.y < 2.0 && p.y > 0.9) c = mix(vec3(0.72, 0.7, 0.65), tone, 0.15) * (1.0 - 0.2 * seen * step(0.92, max(fract(p.x / 0.2), fract(p.y / 0.1))));
      float w = 0.9 + 0.5 * k.w, i = floor((p.x - S.x * 0.24) / w), x = p.x - S.x * 0.24 - (i + 0.5) * w; // three or four slates, chalk in blocks
      if (i > -0.5 && i < 2.5 + k.z * 2.0 && glassCut(vec2(x, p.y - 2.45), vec2(w * 0.46, 0.3), 0.01, per) > 0.5) {
        c = vec3(0.035, 0.04, 0.04);
        if (abs(x) < w * 0.38 && abs(p.y - 2.43) < 0.23) {
          float line = floor(p.y / 0.085), h = glassRand(line, i + r.x * 9.0);
          if (x < w * (0.38 - 0.4 * h) && fract(p.y / 0.085) > 0.45 && h > 0.15) c += 0.42 * seen * (h > 0.8 ? vec3(0.9, 0.5, 0.15) : vec3(0.75, 0.74, 0.7));
          else c += 0.05 * (1.0 - seen);
        }
      }
    } else if (sort == 2) { // coats on a rail, a shelf with folded things over it
      if (abs(p.y - 1.2) < 0.45 && fract(u * 2.0 + k.z) > 0.18) {
        float i = floor(p.x / 0.1), h = glassRand(i, r.y * 7.0);
        c = mix(glassGoods(floor(p.x / 0.9) * 0.23 + r.y), glassGoods(h), 0.35 * seen) * (0.45 + 0.75 * mix(0.6, sin(3.1416 * fract(p.x / 0.1)), seen)) * step(0.0, p.y - 0.78 - 0.18 * mix(0.5, h, seen));
      }
      if (abs(p.y - 1.9) < 0.12) c = p.y < 1.81 ? vec3(0.5, 0.36, 0.22) : glassGoods(glassRand(floor(p.x / 0.32), r.z * 5.0)) * step(0.1, fract(p.x / 0.32));
    } else if (sort == 3) { // blank pictures in flat colours
      float h = glassRand(floor(p.x / 2.1), r.x * 9.0);
      vec2 q = vec2((fract(p.x / 2.1) - 0.5) * 2.1, p.y - 1.7), z = vec2(0.35 + 0.5 * h, 0.3 + 0.3 * fract(h * 7.0));
      if (h > 0.3 && glassCut(q, z, 0.0, per) > 0.5) c = max(abs(q.x) - z.x, abs(q.y) - z.y) > -0.04 ? vec3(0.06) : mix(glassGoods(h), vec3(0.75, 0.72, 0.64), step(0.12 * sin(q.x * 7.0 + h * 9.0) - 0.1, q.y));
    } else if (p.y > 1.15 && p.y < 2.5 && u > 0.12 && u < 0.7) { // bottles before a lit wall
      float i = floor(p.x / 0.1), row = floor(p.y / 0.42), h = glassRand(i, row), v = fract(p.y / 0.42), x = abs(fract(p.x / 0.1) - 0.5);
      bool glass = v > 0.06 && v < 0.42 + 0.3 * h && x < (v < 0.45 ? 0.36 : 0.14);
      c = v < 0.06 ? vec3(0.2, 0.12, 0.07) : glass && seen > 0.3 ? mix(vec3(0.12, 0.2, 0.08), vec3(0.46, 0.2, 0.05), step(0.5, h)) : vec3(0.62, 0.46, 0.28);
      glow = 0.5 * c.r;
    }
    if (p.y > 2.85) c = p.y < 2.95 ? vec3(0.05) : mix(c, vec3(0.4, 0.37, 0.32), 0.35) * 0.7; // a ledge, the wall over it in the shade of the lamps
    if (abs(u - 0.93) < 0.45 / S.x && p.y < 2.1) c = vec3(0.13, 0.12, 0.11); // the door to the back
  } else { // side walls
    c = pale;
    if (sort == 0 && p.y < 2.1) c = glassShelves(vec2(p.z, p.y), r.z, per) * 1.1;
    else if (sort == 2 && abs(p.y - 1.2) < 0.45 && p.z > 1.0) c = mix(glassGoods(floor(p.z / 0.9) * 0.23 + r.w), glassGoods(glassRand(floor(p.z / 0.1), r.w * 9.0)), 0.5 * seen) * (0.5 + 0.6 * mix(0.6, sin(3.1416 * fract(p.z / 0.1)), seen));
    else {
      vec2 q = vec2((fract(p.z / 2.6) - 0.5) * 2.6, p.y - 1.7);
      if (glassRand(floor(p.z / 2.6), r.z * 5.0 + n.x) > 0.45 && glassCut(q, vec2(0.36, 0.5), 0.0, per) > 0.5) c = max(abs(q.x) - 0.32, abs(q.y) - 0.46) > 0.0 ? vec3(0.07) : glassGoods(glassRand(floor(p.z / 2.6), r.y * 9.0));
      else if (p.y < 1.0) c = mix(pale, tone, 0.7);
    }
  }

  vec3 e = min(p, S - p);
  float close = max(min(e.x, e.y), min(max(e.x, e.y), e.z));
  c *= 1.0 - 0.4 * exp(-4.0 * max(close, 0.0));
  lamp *= mix(vec3(1.06, 0.92, 0.74), vec3(0.98, 1.0, 1.04), k.w > 0.7 ? 1.0 : 0.0);
  float pool = n.y == 0.0 ? 0.66 + 0.55 * exp(-7.0 * pow(fract(along / 1.15 + 0.25) - 0.5, 2.0) - 1.6 * (S.y - p.y)) : n.y > 0.0 ? 0.95 : 0.4;
  vec3 light = day * (n.y < 0.0 ? 0.7 : 1.0) * glassIn(p.z) + lamp * pool;
  if (L.z > 0.02 && sun.r + sun.g > 0.01) light += sun * glassSun(p.xy, p.z, win, L) * max(dot(n, vec3(L.xy, -L.z)), 0.0) / L.z * 0.4;
  c = c * light + (lamp + day * 0.03) * glow;

  // cut-outs between the pane and the back wall, the far ones first
  float s = (2.0 - o.z) * inv.z;
  if (s < t && (sort == 1 || sort == 4)) { // tables with two chairs, a lamp hanging over each
    vec2 q = (o + d * s).xy; float gap = 1.75, i = floor(q.x / gap), h = glassRand(i, r.x * 5.0), w = px * (1.0 + 0.35 * s); q.x -= (i + 0.5) * gap;
    vec3 on = day * glassIn(2.0) + lamp * 0.75;
    float a = max(glassCut(q - vec2(0.0, 0.74), vec2(0.36, 0.022), 0.0, w), glassCut(q - vec2(0.0, 0.37), vec2(0.03, 0.37), 0.0, w));
    q.x = abs(q.x) - 0.52;
    float chair = max(glassCut(q - vec2(0.12, 0.66), vec2(0.025, 0.24), 0.02, w), max(glassCut(q - vec2(-0.03, 0.44), vec2(0.17, 0.025), 0.02, w), glassCut(vec2(abs(q.x + 0.03) - 0.14, q.y - 0.22), vec2(0.014, 0.22), 0.0, w)));
    c = mix(c, (h < 0.5 ? vec3(0.08) : vec3(0.4, 0.24, 0.12)) * on, chair);
    c = mix(c, vec3(0.5, 0.36, 0.22) * on, a);
    q.x = (o + d * s).x - (i + 0.5) * gap; q.y -= S.y - 0.85;
    c = mix(c, vec3(0.02), glassCut(q - vec2(0.0, 0.5), vec2(0.004), 0.0, w) + 0.6 * step(0.1, q.y) * clamp(0.5 - (abs(q.x) - 0.006) / w, 0.0, 1.0));
    float shade = clamp(0.5 - (abs(q.x) - 0.15 + 0.5 * q.y) / w, 0.0, 1.0) * clamp(0.5 - (abs(q.y) - 0.1) / w, 0.0, 1.0);
    c = mix(c, tone * on * 1.4 + (lamp * 2.0 + day * 0.03) * smoothstep(-0.04, -0.1, q.y), shade);
  }
  s = (0.62 - o.z) * inv.z;
  if (s < t && o.x + d.x * s > 0.0 && o.x + d.x * s < S.x) { // what the shop puts in its window
    vec2 q = (o + d * s).xy; float w = px * (1.0 + 0.35 * s), gap = sort == 2 ? 1.25 : sort == 0 ? 0.9 : 1.9;
    float i = floor(q.x / gap), h = glassRand(i, r.y * 11.0); q.x -= (i + 0.35 + 0.3 * h) * gap;
    vec3 on = day * glassIn(0.6) + lamp * 0.85;
    if (L.z > 0.02) on += sun * 0.45 * glassSun(q + vec2((i + 0.35 + 0.3 * h) * gap, 0.0), 0.62, win, L);
    float base = win.y; vec4 a = vec4(0.0);
    if (sort == 2) { // figures without faces in coats, on a low plinth
      q.y -= base + 0.12;
      float body = max(glassCut(q - vec2(0.0, 1.12), vec2(0.2 - 0.05 * smoothstep(1.3, 0.9, q.y), 0.31), 0.09, w), glassCut(q - vec2(0.0, 0.66), vec2(0.13 + 0.1 * step(0.5, h) * smoothstep(0.95, 0.4, q.y), 0.3), 0.03, w));
      float bare = max(glassCut(q - vec2(0.0, 1.6), vec2(0.085, 0.115), 0.085, w), max(glassCut(q - vec2(0.0, 1.45), vec2(0.04, 0.06), 0.0, w), glassCut(vec2(abs(q.x) - 0.07, q.y - 0.2), vec2(0.045, 0.2), 0.03, w)));
      a = vec4(mix(vec3(0.62, 0.58, 0.52), q.y > 0.9 ? glassGoods(h) : glassGoods(h * 3.7 + 0.2) * 0.7, body), max(body, bare) * step(0.25, h));
      q.y += 0.12;
      float plinth = clamp(0.5 - (q.y - 0.12) / w, 0.0, 1.0); a = mix(a, vec4(pale, 1.0), plinth);
    } else if (sort == 0) { // stacks on a step
      q.y -= base;
      float top = 0.3 + 0.5 * h, u = floor(q.y / 0.14);
      a = q.y < 0.22 ? vec4(tone * 1.2, 1.0) : vec4(glassGoods(glassRand(u, i + r.x)) * (fract(q.y / 0.14) < 0.12 ? 0.5 : 1.0), clamp(0.5 - (q.y - 0.22 - top) / w, 0.0, 1.0) * clamp(0.5 - (abs(q.x) - 0.2 - 0.06 * glassRand(u, h)) / w, 0.0, 1.0));
    } else if (h > 0.35) a = glassPlant(q - vec2(0.0, base), 0.75 + 0.7 * fract(h * 7.0), fract(h * 13.0), w);
    c = mix(c, a.rgb * on, a.a);
  }
  return c;
}

/** The hall of a public building: lifts, a corridor, wooden panels, a desk, columns, somewhere to sit. Arguments as glassRoom(). */
vec3 glassHall(vec3 o, vec3 d, vec3 S, vec4 r, vec4 win, vec3 day, vec3 sun, vec3 L, vec3 lamp, float px) {
  d = mix(d, vec3(1e-4), vec3(lessThan(abs(d), vec3(1e-4))));
  vec3 inv = 1.0 / d, to = (step(0.0, d) * S - o) * inv, m;
  float t = min(to.x, min(to.y, to.z)), glow = 0.0, tb;
  vec3 n = -sign(d) * (t == to.z ? vec3(0.0, 0.0, 1.0) : t == to.y ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0));
  vec4 k = fract(r * vec4(17.3, 23.7, 31.1, 41.9));
  vec3 tone = glassTone(k.x), c;
  int hit = 0;
  // a column in every bay of 5.4 m, and a desk in every third
  float bay = 5.4, at = floor((o.x + d.x * (3.2 - o.z) * inv.z) / bay), x0 = (at + 0.5) * bay;
  tb = glassBox(o, inv, vec3(x0 - 0.24, 0.0, 3.0), vec3(x0 + 0.24, S.y, 3.48), m); if (tb < t) { t = tb; n = m; hit = 1; }
  float desk = floor((o.x + d.x * (S.z * 0.6 - o.z) * inv.z) / (bay * 3.0));
  x0 = (desk + 0.3 + 0.4 * k.y) * bay * 3.0;
  tb = glassBox(o, inv, vec3(x0 - 1.7, 0.0, S.z * 0.6), vec3(x0 + 1.7, 1.08, S.z * 0.6 + 0.8), m); if (tb < t) { t = tb; n = m; hit = 2; }
  vec3 p = o + d * t;
  float per = px * (1.0 + 0.35 * t), seen = 1.0 - smoothstep(0.05, 0.16, per), along = n.x != 0.0 ? p.z : p.x;
  if (hit == 1) c = vec3(0.56, 0.54, 0.5);
  else if (hit == 2) c = n.y > 0.0 ? vec3(0.66, 0.64, 0.6) : p.y < 0.1 ? vec3(0.05) : mix(vec3(0.38, 0.23, 0.12), tone, step(0.6, k.z)) * (1.0 - 0.3 * seen * step(fract(along / 0.22), 0.07));
  else if (n.y > 0.0) {
    vec2 q = p.xz / 0.9; float h = glassRand(floor(q.x), floor(q.y));
    c = (k.y < 0.5 ? vec3(0.4, 0.39, 0.36) : vec3(0.26, 0.26, 0.27)) * (1.0 + 0.14 * (h - 0.5) * seen) * (1.0 - 0.25 * seen * step(0.985, max(fract(q.x), fract(q.y))));
    if (p.z < 1.7) c = vec3(0.07, 0.075, 0.08); // the mat inside the doors
  } else if (n.y < 0.0) {
    c = vec3(0.6, 0.59, 0.56);
    vec2 q = abs(fract(p.xz / vec2(2.7, 2.1) + vec2(0.0, 0.3)) - 0.5) * vec2(2.7, 2.1) - vec2(0.95, 0.05);
    glow = 4.0 * clamp(0.5 - max(q.x, q.y) / max(per, 0.02), 0.0, 1.0);
  } else {
    float i = floor(along / 2.7), h = glassRand(i, r.x * 9.0), x = (fract(along / 2.7) - 0.5) * 2.7;
    c = mix(vec3(0.55, 0.52, 0.46), vec3(0.46, 0.48, 0.48), k.w);
    if (h < 0.22) { // a lift
      if (abs(x) < 0.72 && p.y < 2.3) c = abs(x) < 0.6 && p.y < 2.16 ? vec3(0.36, 0.37, 0.38) * (0.75 + 0.35 * p.y / 2.2) * (abs(x) < 0.012 + per * 0.3 ? 0.3 : 1.0) : vec3(0.13);
      if (abs(x) < 0.16 && abs(p.y - 2.45) < 0.05) { c = vec3(0.6, 0.3, 0.1); glow = 1.2; }
    } else if (h < 0.42) { // a corridor, lit at its end
      if (abs(x) < 1.05 && p.y < 2.5) { vec2 q = vec2(x, p.y - 1.2) / vec2(1.05, 1.3); float e = max(abs(q.x), abs(q.y)); c = e < 0.4 ? vec3(0.62, 0.56, 0.44) : vec3(0.24, 0.22, 0.2) * (0.5 + 0.6 * (1.0 - e)); if (e < 0.4) glow = 0.35; }
    } else if (h < 0.66) c = mix(vec3(0.36, 0.22, 0.12), vec3(0.24, 0.14, 0.08), seen * step(fract(along / 0.15), 0.22)); // laths
    else if (h < 0.8) { // a board with blank sheets
      vec2 q = vec2(x, p.y - 1.6);
      if (glassCut(q, vec2(0.95, 0.55), 0.0, per) > 0.5) {
        vec2 f = fract(q / vec2(0.36, 0.4) + 0.5) - 0.5; float g = glassRand(floor(q.x / 0.36 + 0.5) + i * 7.0, floor(q.y / 0.4 + 0.5));
        c = max(abs(f.x) - 0.36, abs(f.y) - 0.38) < 0.0 && g > 0.25 ? mix(vec3(0.72), glassGoods(g) * 1.4, step(0.6, g)) : vec3(0.3, 0.19, 0.1);
      }
    } else c = tone * 1.15;
    if (p.y < 0.12) c *= 0.4;
    if (S.y > 5.5 && p.y > 3.1) { // a tall hall: galleries above, each a dark edge, a rail and a paler wall behind
      float v = mod(p.y - 3.1, 3.6), g = glassRand(floor(along / 4.05), floor((p.y - 3.1) / 3.6) + r.y * 9.0);
      c = v < 0.45 ? vec3(0.62, 0.6, 0.56) : v < 1.4 ? mix(vec3(0.3, 0.29, 0.28), vec3(0.12), seen * step(fract(along / 0.3), 0.12)) : g < 0.3 ? tone : g < 0.5 ? vec3(0.3, 0.19, 0.11) : vec3(0.4, 0.38, 0.35);
    }
  }
  vec3 e = min(p, S - p);
  float close = max(min(e.x, e.y), min(max(e.x, e.y), e.z));
  c *= 1.0 - 0.36 * exp(-3.6 * max(close, 0.0));
  float pool = n.y > 0.0 ? 0.9 : n.y < 0.0 ? 0.5 : 0.5 + 0.55 * p.y / S.y;
  vec3 light = day * (n.y < 0.0 ? 0.7 : 1.0) * glassIn(p.z) + lamp * pool;
  if (L.z > 0.02 && sun.r + sun.g > 0.01) light += sun * glassSun(p.xy, p.z, win, L) * max(dot(n, vec3(L.xy, -L.z)), 0.0) / L.z * 0.4;
  c = c * light + (lamp + day * 0.03) * glow;

  float s = (1.9 - o.z) * inv.z;
  if (s < t) { // a bench or two chairs, a plant beside them
    vec2 q = (o + d * s).xy; float w = px * (1.0 + 0.35 * s), i = floor(q.x / 4.1), h = glassRand(i, r.z * 7.0); q.x -= (i + 0.3 + 0.4 * h) * 4.1;
    vec3 on = day * glassIn(1.9) + lamp * 0.8;
    if (h > 0.3) {
      vec3 cloth = h > 0.65 ? tone * 1.5 + 0.03 : glassGoods(h) * 0.9;
      float sofa = max(glassCut(q - vec2(0.0, 0.34), vec2(0.95, 0.13), 0.05, w), max(glassCut(q - vec2(0.0, 0.6), vec2(0.88, 0.2), 0.05, w), glassCut(vec2(abs(q.x) - 0.94, q.y - 0.44), vec2(0.08, 0.22), 0.04, w)));
      c = mix(c, cloth * on * (q.y > 0.47 ? 0.75 : 1.0) * (1.0 - 0.4 * seen * clamp(0.5 - (abs(q.x) - 0.006) / w, 0.0, 1.0)), sofa);
      c = mix(c, vec3(0.05) * on, glassCut(vec2(abs(q.x) - 0.85, q.y - 0.1), vec2(0.02, 0.11), 0.0, w));
      vec4 a = glassPlant(q - vec2(1.45, 0.0), 1.3 + 0.6 * h, fract(h * 5.0), w);
      c = mix(c, a.rgb * on, a.a);
    }
  }
  return c;
}

/**
 * What stands on the sill of a home or an office, close behind the pane, before the room c. q: metres on the pane's own
 * plane, 14 cm in; on: the light there. A pot, books, a lamp, a screen seen from behind.
 */
vec3 glassSill(vec3 c, vec2 q, vec4 rect, vec4 s, bool home, vec3 on, float w) {
  float h = fract(s.w * 17.0 + s.y * 5.0);
  if (h > (home ? 0.55 : 0.4)) return c;
  float x = mix(rect.x + 0.2, rect.z - 0.2, fract(h * 9.0)); q -= vec2(x, rect.y);
  h = fract(h * 23.0);
  if (home) {
    if (h < 0.6) { vec4 a = glassPlant(q, 0.32 + 0.24 * fract(h * 7.0), fract(h * 5.0), w); return mix(c, a.rgb * on, a.a); }
    if (h < 0.8) { float i = floor(q.x / 0.045), g = glassRand(i, h); return mix(c, glassGoods(g) * on, step(abs(q.x), 0.16) * clamp(0.5 - (q.y - 0.17 - 0.07 * g) / w, 0.0, 1.0)); }
    float a = max(glassCut(q - vec2(0.0, 0.1), vec2(0.045, 0.1), 0.04, w), clamp(0.5 - (abs(q.x) - 0.13 + 0.3 * (q.y - 0.28)) / w, 0.0, 1.0) * clamp(0.5 - (abs(q.y - 0.28) - 0.09) / w, 0.0, 1.0));
    return mix(c, (q.y > 0.19 ? vec3(0.66, 0.6, 0.48) : glassGoods(h * 3.0)) * on, a);
  }
  if (h < 0.55) return mix(c, vec3(0.045, 0.048, 0.052) * on, max(glassCut(q - vec2(0.0, 0.29), vec2(0.27, 0.16), 0.01, w), glassCut(q - vec2(0.0, 0.07), vec2(0.03, 0.08), 0.0, w)));
  if (h < 0.75) { vec4 a = glassPlant(q, 0.36, h, w); return mix(c, a.rgb * on, a.a); }
  return mix(c, mix(vec3(0.6, 0.58, 0.52), glassGoods(h * 3.0), step(0.5, fract(q.y / 0.12))) * on, glassCut(q - vec2(0.0, 0.12), vec2(0.17, 0.12), 0.0, w));
}
`;

/** For the walls only: a window from afar, the street in the glass. After ROOMS_GLSL; needs lookState and surfNoise. */
export const STREET_GLSL = /* glsl */ `
/**
 * A pane from so far that its room is no longer drawn: the dark behind it and, by the same numbers as glassBehind(), its
 * blind. No two windows of a wall are alike from there either. Where a pixel covers more than a pane it becomes the average.
 */
vec3 glassAfar(GlassAt a, GlassPane w, vec3 day, vec3 sun, vec3 works) {
  int kind = int(w.kind.x + 0.5);
  if (kind == 1) kind = a.home > 0.5 ? 6 : 5;
  if (kind == 2 || kind == 3) {
    vec4 r = glassHash(vec3(floor(a.p.x / a.bay / max(w.kind.z, 1.0)), 3.7 + w.kind.x, a.key));
    float top = max(a.storey - 0.3, w.rect.w), into = max(-a.V.z, 0.12), seen = 1.0 - smoothstep(0.08, 0.3, a.px);
    vec3 tone = glassTone(fract(r.x * 17.3));
    vec3 all = mix(tone, vec3(0.3, 0.26, 0.2), 0.5) * (day * 0.11 + works * 0.8);               // the room as one colour
    if (seen <= 0.0) return all;
    vec2 q = a.p + a.V.xy * (5.5 / into);                                                       // its back wall, no sides: the cheapest room there is
    vec3 c;
    if (q.y < 0.0) c = vec3(0.34, 0.27, 0.2) * (day * glassIn(5.5 * a.p.y / max(a.p.y - q.y, 0.01)) + works * 0.8);
    else if (q.y > top) c = vec3(0.16) * works + works * 3.0 * step(fract(3.3 * (top - a.p.y) / max(q.y - a.p.y, 0.01)), 0.13);
    else if (kind == 2) {
      vec2 g = q / vec2(0.55, 0.42); float h = glassRand(floor(g.x + 0.37 * floor(g.y)) + r.y * 7.0, floor(g.y)), up = fract(g.y);
      vec3 goods = mix(glassGoods(h * 3.1), vec3(0.42, 0.37, 0.3), 0.5);                        // on boards, with the dark of the shelf over them
      goods *= mix(0.72, up < 0.1 ? 0.55 : up < 0.45 + 0.4 * fract(h * 7.3) ? 1.0 : 0.3, 1.0 - smoothstep(0.03, 0.1, a.px));
      c = q.y > 2.1 ? tone : q.y < 0.9 && r.w > 0.4 ? vec3(0.3, 0.2, 0.12) : goods;
      c *= day * glassIn(4.0) + works * (0.8 + 0.3 * q.y / top);
    } else {
      float h = glassRand(floor(q.x / 2.7), r.x * 9.0);
      c = h < 0.3 ? (q.y < 2.3 ? vec3(0.1) : vec3(0.5, 0.47, 0.42)) : h < 0.6 ? vec3(0.34, 0.21, 0.12) : h < 0.85 ? vec3(0.5, 0.47, 0.42) : tone;
      if (q.y > 3.3) c = mod(q.y - 3.3, 3.6) < 0.45 ? vec3(0.3) : vec3(0.44, 0.42, 0.38);
      c *= (day * glassIn(4.0) + works * (0.7 + 0.4 * q.y / top)) * (q.y < 1.1 && fract(q.x / 8.1) < 0.35 ? 0.5 : 1.0);
    }
    return mix(all, c, seen);
  }
  vec3 dark = vec3(0.4, 0.36, 0.3) * day * 0.085;
  if (kind != 5 && kind != 6) return dark * 0.7;
  float room = floor(a.p.x / a.bay / max(w.kind.z, 1.0)), seen = 1.0 - smoothstep(0.12, 0.4, a.px);
  vec4 r = glassHash(vec3(room, 3.7 + w.kind.x, a.key)), s = glassHash(vec3(floor(a.p.x / a.bay) * 4.0 + w.number, 11.0, a.key + 0.5));
  float drop = s.x < 0.34 ? 0.0 : s.x < 0.9 ? 0.12 + 0.62 * s.x * s.y : 0.985, high = w.rect.w - w.rect.y;
  float cover = clamp((a.p.y - w.rect.w + high * drop) / max(a.px, 0.01) + 0.5, 0.0, 1.0) * step(0.001, drop);
  if (kind == 6 && s.z < 0.5) cover = max(cover, step(min(a.p.x - w.rect.x, w.rect.z - a.p.x), (w.rect.z - w.rect.x) * (0.13 + 0.17 * s.w)));
  vec3 cloth = mix(vec3(0.68, 0.64, 0.55), vec3(0.62, 0.64, 0.64), step(0.5, r.z));
  return mix(dark * (0.6 + 0.8 * mix(0.5, r.x, seen)), cloth * (day * 0.6 + sun * 0.45), mix(0.3, cover, seen));
}

/**
 * The street in the glass, c the sky there. R: the mirrored ray (wall axes, z out), p: where it starts (metres along the
 * wall, height); L: the way to the sun; amb, sunC: the light of the sky and of the sun; blur: pixel per metre of way.
 * Ours, not the real other side: houses 25 m away, trees before them, the pavement and the road. After dark their windows are lit.
 */
vec3 glassStreet(vec3 c, vec3 R, vec2 p, vec3 L, vec3 amb, vec3 sunC, vec3 horizon, float seed, float blur) {
  float inv = 1.0 / max(R.z, 0.08), far = 25.0 * inv;
  vec2 q = p + R.xy * far;
  float soft = 0.25 + far * blur, lot = floor(q.x / 15.0), h = fract(sin(lot * 12.9898 + floor(seed * 255.0) * 7.233) * 43758.55);
  float top = h < 0.12 ? 3.0 : 8.0 + 12.0 * h, tone = fract(h * 7.3), x = q.x - lot * 15.0;
  vec3 lit = amb + sunC * max(-L.z, 0.0);
  if (q.y < top + soft && q.y > -soft) {
    vec3 house = mix(vec3(0.3, 0.15, 0.1), vec3(0.5, 0.45, 0.36), step(0.55, tone)) * (0.8 + 0.5 * fract(h * 31.0)) * lit;
    house *= mix(1.0, 0.72, smoothstep(0.5 + soft, 0.2, min(x, 15.0 - x)));                 // the gap between two houses
    vec2 g = q / vec2(2.7, 3.3) + tone, f = abs(fract(g) - vec2(0.5, 0.55)) - vec2(0.18, 0.27);
    float pane = clamp(0.5 - max(f.x, f.y) * 3.0 / soft, 0.0, 1.0) * step(3.6, q.y) * step(q.y, top - 0.9);
    vec2 id = floor(g);
    float on = step(0.62, fract(sin(id.x * 41.3 + id.y * 17.7 + h * 91.0) * 917.3)) * lookState.x;
    house = mix(house, mix(horizon * 0.42 * (1.0 - lookState.x), vec3(1.0, 0.72, 0.42) * 0.55, on), pane * 0.85);
    house = mix(house, lit * 0.62, 0.7 * clamp(0.5 - (abs(q.y - top + 0.35) - 0.35) / soft, 0.0, 1.0)); // a pale cornice
    house = mix(house, horizon * 0.8, 1.0 - exp(-far / 260.0));
    c = mix(house, c, smoothstep(-soft, soft, q.y - top));
  }
  float way = max(p.y, 0.05) / max(-R.y, 1e-4), out_ = way * R.z;                            // the ground comes before the houses
  if (R.y < 0.0 && out_ < 25.0) {
    float e = 0.15 + way * blur * 2.0, road = smoothstep(4.6 - e, 4.6 + e, out_) * (1.0 - smoothstep(20.0 - e, 20.0 + e, out_));
    c = mix(vec3(0.5, 0.47, 0.43), vec3(0.14, 0.145, 0.155), road) * (amb * 1.1 + sunC * max(L.y, 0.0) * 0.75);
  }
  float t = 9.5 * inv; soft = 0.12 + t * blur;                                             // a row of crowns
  if (soft < 5.0) {
    vec2 a = p + R.xy * t; float i = floor(a.x / 8.5), g = fract(sin(i * 78.233 + 3.1) * 43758.55);
    if (g > 0.3) {
      a -= vec2((i + 0.4 + 0.2 * g) * 8.5, 5.4 + 1.8 * g);
      vec4 ragged = textureLod(surfNoise, a * 0.045 + g, clamp(log2(soft * 12.0), 0.0, 6.0));
      float edge = length(a * vec2(1.0, 1.12)) - 2.5 - 0.7 * g + (ragged.g - 0.5) * 3.2 + (ragged.r - 0.5) * 0.9;
      vec3 leaf = mix(vec3(0.05, 0.1, 0.022), vec3(0.17, 0.26, 0.07), clamp(ragged.r * 0.9 + a.y * 0.16, 0.0, 1.0));
      c = mix(c, leaf * (amb + sunC * (0.35 + 0.65 * max(-L.z, 0.0))), smoothstep(soft + 0.1, -soft - 0.1, edge) * (1.0 - smoothstep(2.0, 5.0, soft)));
      if (a.y < -1.5 && a.y > -5.4 - 1.8 * g) c = mix(c, vec3(0.09, 0.07, 0.055) * lit, clamp(0.5 - (abs(a.x) - 0.15) / soft, 0.0, 1.0));
    }
  }
  return c;
}
`;
