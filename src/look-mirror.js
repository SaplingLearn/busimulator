// Mirror images: wet paving and the river show what the LAST frame saw. A ray is followed across that frame's
// picture until it passes behind what the depth shows there; the colour at that place is what the mirror shows.
// So a mirror costs only the pixels that are one, there is no second drawing of the town, and lit windows, cars,
// people and signals all stand in it. What the picture did not show (above its edge, behind the eye) is not there:
// lookSky() stands in for it, and for the river the picture of the far side (src/streets/skyline.js). Only a wall or a crown that
// the picture's upper edge cuts off is taken to go on above it as it is at the edge.
//
// After a leap, or a turn to the other side, the last frame is of another place: src/picture.js before() leaves it out then.
//
// The frame is read while the next one is drawn. That is allowed because the scene is drawn into multisampled
// buffers and only copied into this texture afterwards (samples > 0: src/picture.js checks it).
import * as THREE from 'three';

const keep = (v) => { v.clone = () => v; return v; };
export const mirrorUniforms = {
  lookPrev: { value: null }, lookSoft: { value: null }, lookPrevDepth: { value: null },
  lookPrevMat: { value: keep(new THREE.Matrix4()) },
  lookPrevInfo: { value: keep(new THREE.Vector4()) }, // 1 / distance = x - y * depth; z: there is such a frame
};
const STEPS = 26;
export const MIRROR_GLSL = /* glsl */ `
uniform sampler2D lookPrev, lookSoft;
uniform highp sampler2D lookPrevDepth;
uniform mat4 lookPrevMat;
uniform vec4 lookPrevInfo;
float lookGuess = 0.0; // metres to what lookMirror() last took for granted above the picture's edge; 0: it was seen
/** What stands along r from p (world, metres), up to far. rgb light, a how sure; open: 1 the ray ended in the sky, 0 it left the picture.
 *  rough 0 sharp .. 1 a blur. */
vec4 lookMirror(vec3 p, vec3 r, float far, float rough, float jitter, out float open) {
  open = 1.0; lookGuess = 0.0;
  if (lookPrevInfo.z < 0.5) return vec4(0.0);
  vec4 a = lookPrevMat * vec4(p, 1.0), b = lookPrevMat * vec4(p + r * far, 1.0);
  if (a.w < 0.3) return vec4(0.0);
  if (b.w < 0.3) { float k = 0.98 * (a.w - 0.3) / (a.w - b.w); b = mix(a, b, k); far *= k; } // toward the eye: to just before it
  vec3 A = vec3(a.xy / a.w * 0.5 + 0.5, 1.0 / a.w), B = vec3(b.xy / b.w * 0.5 + 0.5, 1.0 / b.w), D = B - A; // all three run straight across the picture
  vec2 room = mix(-A.xy, 1.0 - A.xy, step(0.0, D.xy)) / (D.xy + (step(0.0, D.xy) * 2.0 - 1.0) * 1e-6);
  float reach = min(1.0, min(room.x, room.y)), was = 0.0;
  if (reach <= 0.0) { open = 0.0; return vec4(0.0); } // the place itself was not in that picture
  if (reach < 1.0) open = 0.0;
  // the angle of a pixel: the ground a pixel further on is farther away than the ray that has just left it, by that much times the distance
  float grain = 2.2 / (length(vec3(lookPrevMat[0][1], lookPrevMat[1][1], lookPrevMat[2][1])) * float(textureSize(lookPrevDepth, 0).y));
  for (int i = 0; i < ${STEPS}; i++) {
    float u = (float(i) + 0.3 + 0.4 * jitter) / ${STEPS}.0, t = reach * u * mix(u, 1.0, 0.45);
    vec3 q = A + D * t;
    float s = lookPrevInfo.x - lookPrevInfo.y * textureLod(lookPrevDepth, q.xy, 0.0).r;
    // How high what the picture shows there stands. The wet itself, seen flat from afar, is never its own mirror image.
    float high = cameraPosition.y + (p.y + r.y * far * t * B.z / q.z - cameraPosition.y) * q.z / max(s, 1e-5);
    if (q.z < s * 0.997 && s > 0.0003 && high > p.y + 0.1 + grain / s) { // the ray is behind something
      float lo = was, hi = t;
      for (int k = 0; k < 7; k++) {
        float m = 0.5 * (lo + hi); vec3 c = A + D * m;
        if (c.z < (lookPrevInfo.x - lookPrevInfo.y * textureLod(lookPrevDepth, c.xy, 0.0).r) * 0.997) hi = m; else lo = m;
      }
      q = A + D * hi; s = lookPrevInfo.x - lookPrevInfo.y * textureLod(lookPrevDepth, q.xy, 0.0).r;
      if (1.0 / q.z - 1.0 / s < 0.6 + 0.14 / s) { // on it, not far behind it
        vec2 e = smoothstep(vec2(0.0), vec2(0.12, 0.1), q.xy) * smoothstep(0.0, 0.12, 1.0 - q.x); // what stands half out of the picture fades
        vec3 c = mix(textureLod(lookPrev, q.xy, 0.0).rgb, textureLod(lookSoft, q.xy, 0.0).rgb, rough);
        return vec4(min(c, vec3(10.0)), e.x * e.y);
      }
    }
    was = t;
  }
  if (D.y > 0.0 && D.z < 0.0 && reach < 1.0) { // out over the upper edge: what stands there goes on above it, at the distance it has there
    vec3 q0 = A + D * reach;
    float s = lookPrevInfo.x - lookPrevInfo.y * textureLod(lookPrevDepth, vec2(q0.x, 0.985), 0.0).r, t = (s - A.z) / D.z;
    float high = cameraPosition.y + (p.y + r.y * far * reach * B.z / q0.z - cameraPosition.y) * q0.z / max(s, 1e-5); // (the ground and the water themselves do not go on)
    if (s > 0.0003 && t > reach && t < 1.0 && high > p.y + 0.4 + 2.0 * grain / s) {
      vec3 q = A + D * t; float n = lookPrevInfo.x - lookPrevInfo.y * textureLod(lookPrevDepth, vec2(q.x, 0.985), 0.0).r;
      float same = smoothstep(0.35, 0.1, abs(n / s - 1.0)), beside = smoothstep(0.0, 0.12, q.x) * smoothstep(0.0, 0.12, 1.0 - q.x);
      lookGuess = 1.0 / s;
      return vec4(min(textureLod(lookSoft, vec2(q.x, 0.975), 0.0).rgb, vec3(10.0)), same * beside * smoothstep(2.2, 1.2, q.y));
    }
  }
  return vec4(0.0);
}
`;
