// How trees are drawn: one Lambert material for bark, leaf cards and the far pictures, and the depth
// material of the shadow pass. All level-of-detail choices that must not jump are made here, in the
// vertex shader, from the distance q = metres / tree radius:
//
//   cards     the first n(q) of them are drawn; the last ones shrink away, the rest grow to make up
//   bark      the same with branches and twigs (the thinnest go first)
//   picture   from Q.picture on: one square with a picture of this very tree, baked at load from
//             the direction it is seen from (src/trees/forest.js), dithered in over a short stretch
//
// The shadow is that picture too, seen from the sun: two triangles, the true outline, the gaps of
// light between the leaves. Wind is a sum of two sines in the vertex shader.
import * as THREE from 'three';
import { FORK, HEAD } from './stand.js';
import { snowy } from '../snow.js';
import { SLIM, meltBeforeLens } from '../lens-way.js';

export const Q = {
  full: 2.8,          // cards: all of them up to here
  power: 0.85, least: 0.26, // then (full / q) ^ power, never under this share
  grow: 0.42,         // cards that stay grow by n ^ -grow
  bark: 0.85, barkPower: 1.25, barkLeast: 0.1,
  coarse: 4,         // bark: the coarse tubes from here
  picture: 11, blend: 1.4, // the picture takes over from q = picture to picture + blend
};
export const cardShare = (q) => Math.min(1, Math.max(Q.least, (Q.full / Math.max(q, 0.01)) ** Q.power));
export const barkShare = (q) => Math.min(1, Math.max(Q.barkLeast, (Q.bark / Math.max(q, 0.01)) ** Q.barkPower));

/** How much of the sun reaches a place in a crown: less the more leaves stand between. p: place in a ball for a crown; both shaders. */
const SUNLIT = /* glsl */`
float sunlit(vec3 p, vec3 sun) {
  float b = dot(p, sun), through = max(0.0, sqrt(max(b * b + 1.0 - dot(p, p), 0.0)) - b);
  vec3 w = p * 5.2; // whole boughs in light or in shade
  float bough = sin(w.x + 1.3 * sin(w.y * 1.1 + 0.7)) * sin(w.y * 1.2 + sin(w.z * 0.9)) * sin(w.z + 1.1 * sin(w.x * 0.8));
  return clamp(exp(-1.15 * through) * (1.0 + 0.7 * bough) + 0.12 * bough, 0.03, 1.0);
}`;
const CROWN = [1.15, 0.9]; // that ball: its middle over the foot and its radius, in the tree's radii

/** Views in the picture atlas: rows of [elevation in degrees, how many directions round]. */
export const VIEWS = [[3, 8], [30, 5], [57, 5], [82, 3]];
export const VIEW_COUNT = VIEWS.reduce((n, v) => n + v[1], 0);

const F = (x) => (Number.isInteger(x) ? `${x}.0` : String(x));

export const PARS = /* glsl */`
attribute vec3 aOff;
attribute vec4 aK;            // rank, style, sway, shade
uniform highp sampler2D uTree;
uniform float uTime, uLod;
const float LEAF = 16.0, PICTURE = 32.0;
float cardShare(float q) { return clamp(pow(${F(Q.full)} / max(q, 0.01), ${F(Q.power)}), ${F(Q.least)}, 1.0); }
float barkShare(float q) { return clamp(pow(${F(Q.bark)} / max(q, 0.01), ${F(Q.barkPower)}), ${F(Q.barkLeast)}, 1.0); }
/** How much bigger (over 1) or smaller a piece of this rank is drawn at q. */
float pieceScale(float q, float girth) {
  if (aK.y < LEAF) {
    float n = barkShare(q);
    return girth * (n >= 1.0 ? 1.0 : smoothstep(0.0, 0.1 * n + 0.01, n * 1.02 - aK.x));
  }
  float n = cardShare(q);
  return pow(n, -${F(Q.grow)}) * (n >= 1.0 ? 1.0 : smoothstep(0.0, 0.14 * n, n * 1.02 - aK.x));
}
`;

const PICTURE_VERT = /* glsl */`
  uniform vec2 uAtlas;        // pictures across and down
  varying vec2 vPic;
  /** Turns the unit square into a picture facing the direction toward the viewer (world). */
  void placePicture(mat3 bm, vec3 toEye, float variant, out vec3 p, out vec3 r, out vec3 u, out vec3 v) {
    v = normalize(vec3(dot(bm[0], toEye) / dot(bm[0], bm[0]), dot(bm[1], toEye) / dot(bm[1], bm[1]), dot(bm[2], toEye) / dot(bm[2], bm[2])));
    v.y = clamp(v.y, -0.3, 0.996); v = normalize(v);
    r = normalize(vec3(v.z, 0.0, -v.x)); u = cross(v, r);
    float el = degrees(asin(v.y)), az = atan(v.x, v.z) / 6.2831853, first, n;
${(() => { let s = '', at = 0; VIEWS.forEach(([e, n], i) => { const lim = i + 1 < VIEWS.length ? (e + VIEWS[i + 1][0]) / 2 : 91; s += `    ${i ? 'else ' : ''}if (el < ${F(lim)}) { first = ${F(at)}; n = ${F(n)}; }\n`; at += n; }); return s; })()}
    float k = variant * ${F(VIEW_COUNT)} + first + mod(floor(az * n + 0.5) + n, n);
    vec2 cell = vec2(mod(k, uAtlas.x), floor(k / uAtlas.x));
    vPic = (cell + 0.5 + aOff.xy * 0.49) / uAtlas;
    p = position + (r * aOff.x + u * aOff.y) * aOff.z;
  }
`;

const READ_PICTURE = /* glsl */`
uniform sampler2D uPictures;
varying vec2 vPic;
`;

/** Uniforms shared by the two materials; `forest.js` fills them. */
export function treeUniforms() {
  return {
    uTree: { value: null }, uTime: { value: 0 }, uLod: { value: 1 }, uAtlas: { value: new THREE.Vector2(32, 32) },
    uLeaves: { value: null }, uPictures: { value: null }, uLampOn: { value: 0 },
  };
}

export function treeMaterial(U) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, alphaToCoverage: true });
  m.defines = { NO_LAMP_MAP: 1 }; // (its lantern: setLamps)
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${PARS}${PICTURE_VERT}${SUNLIT}
        varying vec4 vLeaf;                       // uv, style, shade
        varying vec4 vMore;                       // bark colour (picture) or second colour (spray in flower), dither fade
        varying vec3 vR, vUp;                     // the picture's axes in view space; bark: local place
        varying vec4 vLamp;                       // light of the nearest lantern; w: share of the sun (the picture's is worked out for each pixel)`)
      // the instance colour is the leaf colour: bark keeps its own
      .replace('#include <color_vertex>', '')
      .replace('#include <beginnormal_vertex>', /* glsl */`
        int treeId = int(getIndirectIndex(gl_DrawID) + 0.5) * 4;
        ivec2 at = ivec2(treeId % 1024, treeId / 1024);
        vec4 tree = texelFetch(uTree, at, 0), lamp = texelFetch(uTree, at + ivec2(1, 0), 0), head = texelFetch(uTree, at + ivec2(2, 0), 0); // radius, girth, variant, seed; lantern x y z, 1 white 2 warm 0 none; a lantern in this crown: x y z, room it needs (0 none)
        mat3 bm3 = mat3(batchingMatrix);
        vec3 foot = batchingMatrix[3].xyz;
        vec3 heart = foot + vec3(0.0, tree.x * 0.8, 0.0);
        float q = distance(cameraPosition, heart) / (tree.x * uLod);
        float into = clamp((q - ${F(Q.picture)}) / ${F(Q.blend)}, 0.0, 1.0);
        vec3 picR, picU, picV, placed = position;
        vec3 leafColor = getBatchingColor(getIndirectIndex(gl_DrawID)).rgb;
        vLeaf = vec4(uv, aK.y, aK.w);
        vMore = vec4(color.rgb, into);
        vColor = vec4(1.0);
        if (aK.y >= PICTURE) {
          placePicture(bm3, cameraPosition - heart, tree.z, placed, picR, picU, picV);
          vColor.rgb = leafColor;
          vR = normalize(mat3(viewMatrix) * (bm3 * picR)); vUp = normalize(mat3(viewMatrix) * (bm3 * picU));
        } else {
          vPic = vec2(0.0); vR = position; vUp = vec3(0.0);
          vMore.w = -into;
          if (aK.y > LEAF) vColor.rgb = leafColor; // in flower: the second colour goes along in vMore
          else if (aK.y == LEAF) vColor.rgb = leafColor * color.rgb * 1.594;
          else vColor.rgb = color.rgb;
          float size = pieceScale(q, tree.y), cutUp = 0.0;
          if (head.w > 0.0 && aK.x > 0.0) { // pruned round the lantern and its arm, more below it than above, and open to the side away from the trunk
            vec3 post3 = texelFetch(uTree, at + ivec2(3, 0), 0).xyz; vec2 post = post3.xy, arm = post - head.xz; // z: the middle of the post's banners, 0 without
            vec3 c = (batchingMatrix * vec4(position - aOff, 1.0)).xyz, d = c - head.xyz;
            vec2 open = normalize(head.xz - foot.xz + vec2(0.0001, 0.0)); d.xz -= open * max(dot(d.xz, open), 0.0);
            d.xz -= arm * clamp(dot(d.xz, arm) / max(dot(arm, arm), 0.0001), 0.0, 1.0);
            if (d.y < 0.0) d.y *= 0.5;
            float room = length(d) - head.w;
            if (post3.z > 0.0) { // ... and round its banners, so that they can be read along the street
              vec3 b = c - vec3(post.x, post3.z, post.y); vec2 across = normalize(arm + vec2(0.0001, 0.0));
              b.xz -= open * max(dot(b.xz, open), 0.0); b.xz = vec2(dot(b.xz, across), 0.4 * dot(b.xz, vec2(-across.y, across.x)));
              room = min(room, length(b) - 1.35);
            }
            float reach = length(aOff) * length(bm3[0]);
            if (aK.y >= LEAF) { float most = room / (reach * 0.8); size = most < 0.3 ? 0.0 : min(size, most); }
            else size *= smoothstep(0.0, 0.3, room);
          }
          if (aK.y >= LEAF) size *= smoothstep(0.5, 1.9, distance(cameraPosition, (batchingMatrix * vec4(position - aOff, 1.0)).xyz)); // no spray in the camera's face
          if (tree.w > 1.5) { // pruned to let people pass (stand.js pruning): over 4 not in a pit, there only wood; 4 to 5 not at the fork
            vec3 c = (batchingMatrix * vec4(position - aOff, 1.0)).xyz - foot; bool leaf = aK.y >= LEAF, wood = !leaf && aK.x > 0.0;
            if (tree.w < 3.5 ? wood || leaf : wood && (tree.w > 5.5 || length(c.xz) > ${F(FORK)})) {
              if (c.y < ${F(HEAD)}) { size = 0.0; cutUp = (${F(HEAD)} - c.y) / length(bm3[1]); } // the limb ends in a point at that height
              else if (wood) cutUp = max(0.0, ${F(HEAD)} - c.y - (bm3 * aOff).y * size) / length(bm3[1]); // nor does the underside of a thick one hang lower
            }
          }
          placed += aOff * (size - 1.0); placed.y += cutUp;
        }
        #include <beginnormal_vertex>`)
      .replace('#include <begin_vertex>', /* glsl */`
        vec3 transformed = placed;
        {
          float t = uTime, s = tree.w * 6.2831853;
          vec2 wind = vec2(sin(t * 0.9 + foot.x * 0.11 + s * 0.3) + 0.5 * sin(t * 2.1 + s), 0.6 * cos(t * 0.75 + foot.z * 0.13 + s * 0.3));
          if (aK.y < PICTURE) {
            transformed.xz += wind * aK.z * 0.12;
            if (aK.y >= LEAF) transformed += aOff.yzx * 0.05 * sin(t * (2.3 + aK.x * 1.9) + aK.x * 71.0 + s);
          }
        }`)
      .replace('#include <shadowmap_vertex>', /* glsl */`
        #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
          // the tree's own shadow falls from its middle: what faces the sun must not catch it
          worldPosition.xyz += transformNormalByInverseViewMatrix(directionalLights[0].direction, viewMatrix) * (aK.y >= LEAF ? tree.x * 0.42 : tree.y * 0.05);
        #endif
        #include <shadowmap_vertex>
        {
          vec3 wp = (batchingMatrix * vec4(transformed, 1.0)).xyz, d = lamp.xyz - wp;
          float dd = dot(d, d);
          vec3 wn = normalize(bm3 * (aK.y >= PICTURE ? vec3(0.0, -0.6, 0.0) + picV * 0.4 : normal));
          vLamp.rgb = (lamp.w > 1.5 ? vec3(1.0, 0.74, 0.44) : vec3(0.95, 0.94, 0.9)) * (min(lamp.w, 1.0) * 1.2) * (0.35 + 0.65 * max(dot(wn, d) * inversesqrt(dd), 0.0)) / (1.0 + dd * 0.11);
          vLamp.w = 1.0;
          #if NUM_DIR_LIGHTS > 0
            if (aK.y >= LEAF && aK.y < PICTURE) vLamp.w = sunlit(((wp - foot) / tree.x - vec3(0.0, ${F(CROWN[0])}, 0.0)) / ${F(CROWN[1])} + (tree.w - floor(tree.w)) * 0.001, transformNormalByInverseViewMatrix(directionalLights[0].direction, viewMatrix));
          #endif
        }`);
    // directionalLights is a fragment-side struct in the Lambert shader: declare what the vertex needs
    sh.vertexShader = sh.vertexShader.replace('void main() {', /* glsl */`
      #if NUM_DIR_LIGHTS > 0
        struct DirectionalLight { vec3 direction; vec3 color; };
        uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
      #endif
      void main() {`);

    meltBeforeLens(sh, { wide: SLIM, only: 'vLeaf.z < 16.0' }); // wood only: leaves are small, and a crown with a hole in it looks odd
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', /* glsl */`#include <common>
        ${READ_PICTURE}
        uniform sampler2D uLeaves;
        uniform float uLampOn;
        varying vec4 vLeaf, vMore;
        varying vec3 vR, vUp;
        varying vec4 vLamp;
        ${SUNLIT}
        float sunny = 1.0, glow = 0.0; // share of the sun on this leaf; 1: near enough to see it shine through
        float leafy = 0.0, petal = 0.0, pale = 0.0; // 1: leaf, 0: bark; 1: no green in it; 1: a petal, white to pink
        vec3 tilt = vec3(0.0);
        float hash2(vec2 p) { p = fract(p * vec2(0.1031, 0.11369)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
        float noise2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
        /** Height of the bark, 0..1, at (ribs round the trunk, metres up); w: a second colour's share. */
        float barkHeight(vec2 p, int style, out float w) {
          w = 0.0;
          if (style == 1) { float x = p.x + 0.9 * noise2(vec2(p.x * 0.7, p.y * 4.0)) + 0.35 * noise2(p * vec2(1.3, 13.0)); float r = abs(fract(x) - 0.5) * 2.0, c = noise2(vec2(floor(x + 0.5) * 7.0 + 0.5 * fract(x + 0.5), p.y * 6.0 + 0.8 * noise2(p * vec2(2.0, 9.0)))); return smoothstep(0.1, 0.75, r) * (0.42 + 0.58 * smoothstep(0.2, 0.4, c)) * (0.8 + 0.2 * noise2(vec2(p.x, p.y * 30.0))); } // (a ridge breaks off every hand or two)
          if (style == 2) { float x = p.x * 0.8 + 0.7 * noise2(vec2(p.x * 0.6, p.y * 2.2)); float r = abs(fract(x) - 0.5) * 2.0, c = noise2(vec2(floor(x) * 7.0 + 0.9 * fract(x), p.y * 3.5 + 0.7 * noise2(p * vec2(2.0, 7.0)))); return smoothstep(0.06, 0.3, r) * smoothstep(0.09, 0.2, abs(c - 0.5) + 0.12) * (0.8 + 0.2 * c); }
          if (style == 3 || style == 6) { float a = noise2(p * vec2(0.9, 9.0)), b = noise2(p * vec2(1.7, 17.0) + 7.0); w = smoothstep(0.56, 0.6, a * 0.65 + b * 0.35); return 0.75 + 0.25 * step(0.45, b) - 0.35 * w; }
          if (style == 4) { float r = noise2(vec2(p.x * 0.9, p.y * 60.0)); return 1.0 - 0.45 * smoothstep(0.7, 0.82, r) * smoothstep(0.36, 0.46, noise2(p * vec2(0.8, 20.0))); }
          if (style == 0) return 0.72 + 0.28 * noise2(p * vec2(0.8, 5.0)) - 0.12 * smoothstep(0.55, 0.8, noise2(p * vec2(2.2, 6.0))) - 0.2 * smoothstep(0.75, 0.9, noise2(p * vec2(0.5, 2.0)));
          return 0.92 + 0.08 * noise2(p * vec2(1.0, 60.0));
        }`)
      .replace('#include <map_fragment>', /* glsl */`
        // screen-door between the cards and the picture: a pixel is one or the other
        float door = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        if (vMore.w > 0.0 ? door >= vMore.w : door < -vMore.w) discard;
        if (vLeaf.z >= 31.0) {
          vec4 pic = texture2D(uPictures, vPic);
          if (vMore.w <= 0.0 || pic.a < 0.06) discard;
          leafy = smoothstep(0.42, 0.5, pic.r);
          vec3 c = mix(vMore.rgb * pic.r * 2.5, vColor.rgb * max(pic.r - 0.5, 0.0) * 3.8, leafy);
          petal = smoothstep(0.9, 1.1, vColor.b * 1.4 / max(vColor.g, 0.001));
          pale = petal * smoothstep(0.25, 0.35, vColor.b);
          diffuseColor = vec4(c, pic.a);
          tilt = vec3(pic.gb * 2.0 - 1.0, 0.0);
          #if NUM_DIR_LIGHTS > 0
            vec3 pv = normalize(cross(vR, vUp)), up = vec3(viewMatrix[1].xyz);
            vec3 inBall = vR * vLeaf.x + vUp * vLeaf.y; inBall += up * (0.98 - ${F(CROWN[0])}); inBall += pv * sqrt(max(0.0, 0.62 - dot(inBall, inBall))); inBall /= ${F(CROWN[1])};
            // (in the world's axes, as in the vertex shader: the same boughs are light)
            float s = sunlit(inBall * mat3(viewMatrix), directionalLights[0].direction * mat3(viewMatrix));
            sunny = mix(1.0, 0.24 + s * 0.98, leafy);
          #endif
        } else if (vLeaf.z >= 15.0) {
          vec4 t = texture2D(uLeaves, vLeaf.xy);
          // small in the distance the leaves blur together: keep the share that is covered
          vec2 px = vLeaf.xy * float(textureSize(uLeaves, 0).x);
          float mip = max(0.0, 0.5 * log2(max(dot(dFdx(px), dFdx(px)), dot(dFdy(px), dFdy(px)))));
          float soft = min(1.0, t.a * (1.0 + mip * 0.3)), a = t.a * (1.0 + mip * 0.22);
          a = clamp((a - 0.5) / max(fwidth(a), 0.0001) + 0.5, 0.0, 1.0);
          a = mix(a, max(a, soft), smoothstep(0.3, 1.5, mip)); // needles, leaflets and bare twigs must not vanish
          // a spray seen from its edge is a dark stick, and before that a comb of leaves drawn out long: let it go, leaf by leaf
          float facing = abs(dot(normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))), normalize(vViewPosition)));
          float rank = (t.r - 0.49) * 2.6; // 0..1: how far up in the spray this leaf lies (leaves.js: the upper ones are the lighter)
          bool loose = vLeaf.y > 0.75 && (vLeaf.x < 0.5 || vLeaf.x > 0.75); // bare twigs or blossom: no such order
          float fine = 0.5 * log2(max(min(dot(dFdx(px), dFdx(px)), dot(dFdy(px), dFdy(px))), 0.0001)), afar = loose ? 1.0 : smoothstep(2.2, 3.4, fine); // (some 7 to 14 m)
          a *= mix(smoothstep(-0.12, 0.12, rank - 1.0 + 1.25 * smoothstep(0.09, 0.42, facing)), smoothstep(0.1, 0.16, facing), afar); // (a wider band would be a film, half see-through)
          if (a < 0.02) discard;
          leafy = 1.0;
          vec3 tone = vColor.rgb;
          if (vLeaf.z > 16.5) { float two = clamp((t.b - 0.62) * 2.8, 0.0, 1.0); tone = mix(tone, vMore.rgb, two); t.b = mix(t.b, 0.5, two); } // (leaves.js SECOND)
          petal = smoothstep(0.9, 1.1, tone.b * 1.4 / max(tone.g, 0.001)); pale = petal * smoothstep(0.25, 0.35, tone.b);
          diffuseColor = vec4(tone * t.r * 1.85 * vLeaf.w, a);
          // the upper leaves of a spray catch the sun, the more of them the less stands before it
          glow = 1.0; sunny = loose ? 0.5 + 0.7 * vLamp.w : 0.22 + 1.2 * smoothstep(-0.16, 0.16, rank - (1.0 - vLamp.w) * 1.05 + 0.02);
          tilt = vec3(t.gb * 2.0 - 1.0, 1.0);
        } else {
          float w, h = barkHeight(vLeaf.xy, int(vLeaf.z + 0.5), w);
          float px = fwidth(vLeaf.x), clear = 1.0 - smoothstep(0.35, 1.1, px); // ribs too fine to see: their mean
          h = mix(0.72, h, clear); bool patchy = vLeaf.z > 5.5; w = mix(patchy || abs(vLeaf.z - 3.0) < 0.5 ? 0.25 : 0.0, w, clear);
          vec3 c = mix(vColor.rgb, vColor.rgb * (patchy ? vec3(0.62, 0.66, 0.52) : vec3(1.25, 0.88, 0.6)), w);
          diffuseColor = vec4(c * vLeaf.w * (0.62 + 0.62 * h), 1.0);
          tilt = vec3(dFdx(h), dFdy(h), 0.0) * clear;
        }`)
      .replace('#include <color_fragment>', '')
      .replace('#include <normal_fragment_begin>', /* glsl */`
        float faceDirection = 1.0;
        vec3 normal = normalize(vNormal), dx = dFdx(vViewPosition), dy = dFdy(vViewPosition); // (here, for all pixels: inside the branch of only some of a block of four they are undefined, and came out as no number at all)
        if (vLeaf.z >= 31.0) normal = normalize(vR * tilt.x + vUp * tilt.y + cross(vR, vUp) * sqrt(max(0.02, 1.0 - dot(tilt.xy, tilt.xy))));
        else if (leafy > 0.5) {
          // each leaf lies a little differently
          normal = normalize(normal + vec3(tilt.x, tilt.y * 0.8, 0.0) * 0.7);
        } else if (dot(tilt, tilt) > 0.0) {
          vec3 a = cross(dy, normal), b = cross(normal, dx);
          float det = dot(dx, a);
          normal = normalize(abs(det) * normal - 0.018 * sign(det) * (tilt.x * a + tilt.y * b));
        }
        vec3 nonPerturbedNormal = normal;`)
      .replace('#include <lights_lambert_pars_fragment>', THREE.ShaderChunk.lights_lambert_pars_fragment.replace(
        'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );\n\tvec3 irradiance = dotNL * directLight.color;', /* glsl */`
        float dotNL = dot( geometryNormal, directLight.direction );
        vec3 irradiance;
        if (leafy > 0.0) {
          // leaves scatter: the light wraps round, and against the sun it comes through, yellower (petals and twigs: as they are)
          float front = saturate((dotNL + 0.35 + 0.25 * pale) / (1.35 + 0.25 * pale));
          float against = pow(saturate(0.5 - 0.5 * dot(geometryViewDir, directLight.direction)), 3.0);
          vec3 through = mix(vec3(1.25, 1.2, 0.35), vec3(1.05, 1.0, 1.0), petal) * (0.18 * saturate(0.35 - dotNL) + 0.75 * against + 0.3 * saturate(-dotNL - 0.1) * glow);
          irradiance = mix(vec3(saturate(dotNL)), front * sunny + through * mix(1.15, sunny, 0.5), leafy) * directLight.color;
        } else irradiance = saturate(dotNL) * directLight.color;`))
      .replace('#include <aomap_fragment>', /* glsl */`
        reflectedLight.indirectDiffuse *= mix(1.0, mix(1.12, 1.35, pale), leafy);
        totalEmissiveRadiance += diffuseColor.rgb * vLamp.rgb * uLampOn;`);
    if (!sh.fragmentShader.includes('float against')) console.warn('[trees] the Lambert light chunk has changed: no light through the leaves');
  };
  m.customProgramCacheKey = () => 'trees';
  return snowy(m, 'trees');
}

/** The shadow pass: only the picture quads are drawn, turned to the light. */
export function treeDepthMaterial(U) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.BasicDepthPacking, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${PARS}${PICTURE_VERT}\nvarying vec2 vFleck;`)
      .replace('#include <begin_vertex>', /* glsl */`
        int treeId = int(getIndirectIndex(gl_DrawID) + 0.5) * 4;
        vec4 tree = texelFetch(uTree, ivec2(treeId % 1024, treeId / 1024), 0);
        vec3 toLight = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]), r, u, v, transformed;
        placePicture(mat3(batchingMatrix), toLight, tree.z, transformed, r, u, v);
        vFleck = aOff.xy * tree.x * 2.0 + tree.w * 57.0; // a fleck in every half metre`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${READ_PICTURE}\nvarying vec2 vFleck;`)
      .replace('#include <alphatest_fragment>', /* glsl */`
        // crowns are drawn with fewer leaves than they have but in big sprays: let sun flecks through
        vec4 pic = texture2D(uPictures, vPic);
        vec2 at = vFleck, cell = floor(at), f = fract(at); float open = 0.0;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          vec2 c = cell + vec2(x, y), h = fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453);
          vec2 d = vec2(x, y) + h - f; open = max(open, step(length(d), (0.1 + 0.36 * h.x * h.y) * (0.75 + 0.25 * sin(atan(d.y, d.x) * 2.0 + h.x * 40.0))));
        }
        if (pic.a < 0.45 || (open > 0.5 && pic.r > 0.47)) discard;`);
  };
  m.customProgramCacheKey = () => 'trees-depth';
  return m;
}
