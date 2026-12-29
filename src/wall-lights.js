// Light that lamps outside throw on the buildings' walls at night: the uplights of Marsh Chapel's
// front, what of them reaches the walls round the plaza, and the cool bounce of the street lamps on
// the limestone of CAS and Theology, and the lamps under the overhang of CDS. It is worked out in the buildings' own shader
// (src/building-surface.js), so buttresses, sills and reveals catch it each in its own way, and the
// glass does not: there is no sheet of light in front of the wall. No draw call, nothing by day.
//
// src/citylights.js describes the lights (CHAPEL, WINDOWS.washes) and sets wallLightUniforms.wallLightOn.
import * as THREE from 'three';

const MOST = 6;
export const DOOR_LIGHTS = 6;
export const DOOR_LAMP = 0.9; // how bright the lamp over a front door is
const DOOR_FAR = 60; // m
const FRONT = 0, STREET = 1, POINT = 2, UNDER = 3, AROUND = 4;
/** Per light three vec4: where [x, z, normal x, normal z] (POINT: [x, z, reach, nearest]; AROUND: [x, z, reach, foot]);
 *  shape [half width, top, how far behind the plane it reaches, in front of it]; [colour, kind]. */
export const wallLightUniforms = {
  wallLightOn: { value: 0 },                                    // 0 by day .. 1
  wallLightCount: { value: 0 },
  doorLight: { value: Array.from({ length: DOOR_LIGHTS }, () => new THREE.Vector4()) }, // lamps over the front doors near by: where [x, y, z], how bright
  wallLight: { value: Array.from({ length: MOST * 3 }, () => new THREE.Vector4()) },
};

export const WALL_LIGHT_GLSL = /* glsl */ `
uniform float wallLightOn;
uniform int wallLightCount;
uniform vec4 wallLight[${MOST * 3}];
uniform vec4 doorLight[${DOOR_LIGHTS}];
/** Light on a wall at p (world) with the normal n. */
vec3 wallLights(vec3 p, vec3 n) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < ${MOST}; i++) {
    if (i >= wallLightCount) break;
    vec4 at = wallLight[i * 3], shape = wallLight[i * 3 + 1], col = wallLight[i * 3 + 2];
    int kind = int(col.w + 0.5);
    float h = p.y / shape.y;
    if (h > 1.0) continue;
    vec2 d = p.xz - at.xy;
    if (kind == ${POINT}) {
      float far = length(d), k = max(1.0 - far / at.z, 0.0);
      sum += col.rgb * k * k * smoothstep(at.w, at.w + 5.0, far) * max(-dot(n.xz, d) / max(far, 0.1), 0.0) * (h < 0.45 ? 0.75 + 0.55 * h : (1.0 - h) * 1.82);
      continue;
    }
    if (kind == ${UNDER}) { // an underside, lit from below
      float in_ = -dot(d, at.zw), u = abs(dot(d, vec2(-at.w, at.z)));
      if (u < shape.x && in_ > -0.5 && in_ < shape.z) sum += col.rgb * smoothstep(0.5, 0.9, -n.y);
      continue;
    }
    if (kind == ${AROUND}) { // a tower's own lamps, lit from its foot all round and up to its top
      float far = length(d), v = (p.y - at.w) / (shape.y - at.w);
      if (far < at.z && v > 0.0 && v < 1.0) sum += col.rgb * (1.0 - 0.75 * v) * (0.3 + 0.7 * max(dot(n.xz, d) / max(far, 0.1), 0.0));
      continue;
    }
    float out_ = dot(d, at.zw), u = abs(dot(d, vec2(-at.w, at.z))) / shape.x, facing = dot(n.xz, at.zw);
    float in_ = smoothstep(-shape.z - 0.5, -shape.z, out_) * (1.0 - smoothstep(shape.w, shape.w + 0.5, out_));
    if (kind == ${FRONT}) { // lamps at the foot of the wall: strongest low and in the middle
      float v = pow(1.0 - h, 1.35) * (0.55 + 0.45 * smoothstep(0.0, 0.12, h));
      float mid = 1.0 - smoothstep(0.55, 1.0, u), corner = smoothstep(0.75, 0.95, u) * 0.5 * (1.0 - h);
      float on = clamp(0.25 + 0.75 * facing - 0.35 * n.y, 0.0, 1.0) * step(-0.3, facing);
      sum += col.rgb * (v * (0.35 + 0.65 * mid) + corner) * on * in_ * (1.0 - smoothstep(1.02, 1.2, u));
    } else { // a street's lamps, along a whole front; fades out toward its ends
      float along_ = 1.0 - smoothstep(1.0 - min(12.0 / shape.x, 0.9), 1.0, u);
      sum += col.rgb * max(facing, 0.0) * along_ * in_ * (h < 0.45 ? 0.75 + 0.55 * h : (1.0 - h) * 1.82);
    }
  }
  // the lamp over a front door: on its steps, their rails and the wall round it
  for (int i = 0; i < ${DOOR_LIGHTS}; i++) {
    vec4 at = doorLight[i];
    if (at.w <= 0.0) break;
    vec3 d = at.xyz - p;
    float far = length(d);
    if (far > 8.0) continue;
    float k = 1.0 - far / 8.0, down = clamp(d.y / max(far, 0.05), 0.0, 1.0); // most of it goes down
    sum += vec3(1.0, 0.76, 0.5) * at.w * k * (0.3 + 0.7 * max(dot(n, d) / max(far, 0.05), 0.0)) * (0.35 + 1.5 * down) / (1.0 + 0.12 * far * far);
  }
  return sum * wallLightOn;
}
`;

function put(where, shape, colour, gain, kind) {
  const U = wallLightUniforms, i = U.wallLightCount.value;
  if (i >= MOST) { console.warn('[wall-lights] too many lights'); return; }
  const c = new THREE.Color(colour).multiplyScalar(gain);
  U.wallLight.value[i * 3].set(...where);
  U.wallLight.value[i * 3 + 1].set(...shape);
  U.wallLight.value[i * 3 + 2].set(c.r, c.g, c.b, kind);
  U.wallLightCount.value = i + 1;
}

/** The street front of a building: its walls that face `facing` (x, z) and stand within `deep` m of the foremost.
 *  @returns {{ x, z, nx, nz, half, back }} middle of the front, the way out, half its width, its depth */
export function frontOf(ring, facing, deep = 6) {
  const edges = [];
  let area = 0;
  for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; area += p[0] * q[1] - q[0] * p[1]; }
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length], L = Math.hypot(bx - ax, bz - az);
    if (L < 0.5) continue;
    const s = Math.sign(area), n = [(s * (bz - az)) / L, (-s * (bx - ax)) / L];
    if (n[0] * facing[0] + n[1] * facing[1] >= 0.8) edges.push({ a: ring[i], b: ring[(i + 1) % ring.length], n, L });
  }
  if (!edges.length) return null;
  const long = edges.reduce((m, e) => (e.L > m.L ? e : m)), [nx, nz] = long.n;
  const out = (p) => p[0] * nx + p[1] * nz, along = (p) => -p[0] * nz + p[1] * nx;
  const most = Math.max(...edges.map((e) => Math.max(out(e.a), out(e.b))));
  const ends = edges.filter((e) => Math.min(out(e.a), out(e.b)) > most - deep).flatMap((e) => [e.a, e.b]);
  const u = ends.map(along), lo = Math.min(...u), hi = Math.max(...u), m = (lo + hi) / 2;
  return { x: nx * most - nz * m, z: nz * most + nx * m, nx, nz, half: (hi - lo) / 2, back: most - Math.min(...ends.map(out)) };
}

/** Uplights at the foot of a front: { x, z, nx, nz } its middle and the way out. */
export function addFrontLight({ x, z, nx, nz }, { half, top, colour, gain }) {
  put([x, z, nx, nz], [half, top, 2.2, 1.8], colour, gain, FRONT);
}
/** The bounce of a street's lamps on a front (frontOf()), up to `top` metres. */
export function addStreetLight(front, { top, colour, gain }) {
  put([front.x, front.z, front.nx, front.nz], [front.half + 0.5, top, front.back + 1.5, 2.5], colour, gain, STREET);
}
/** Light on every underside below `top` metres, from a front (frontOf()) to `deep` metres behind it. */
export function addUnderLight(front, { top, deep, colour, gain }) {
  put([front.x, front.z, front.nx, front.nz], [front.half + 0.5, top, deep, 0], colour, gain, UNDER);
}
/** Light from one spot on every wall that faces it, beyond `nearest` metres and up to `reach`. */
export function addPointLight(x, z, { nearest, reach, top, colour, gain }) {
  put([x, z, reach, nearest], [1, top, 0, 0], colour, gain, POINT);
}
/** Light all round a tower at (x, z), on what of it stands within `reach` metres between `foot` and `top`. */
export function addTowerLight({ x, z, reach, foot, top, colour, gain }) {
  put([x, z, reach, foot], [1, top, 0, 0], colour, gain, AROUND);
}

/** The lamps over the front doors nearest to (x, z), brightest first gone: one that is about to give its place to another is dark by then.
 *  doors: { x, y, z, outX, outZ, h, lampAt }, y the threshold, out the way out. */
const nearest = [];
export function lightDoors(doors, x, z, gain) {
  nearest.length = 0;
  for (const d of doors) {
    const m = Math.hypot(d.x - x, d.z - z);
    if (m > DOOR_FAR || nearest.length > DOOR_LIGHTS && m >= nearest[DOOR_LIGHTS].lampAt) continue;
    d.lampAt = m;
    let i = nearest.length; while (i > 0 && nearest[i - 1].lampAt > m) i--;
    nearest.splice(i, 0, d);
    if (nearest.length > DOOR_LIGHTS + 1) nearest.pop();
  }
  const end = nearest.length > DOOR_LIGHTS ? nearest[DOOR_LIGHTS].lampAt : DOOR_FAR;
  for (let i = 0; i < DOOR_LIGHTS; i++) {
    const v = wallLightUniforms.doorLight.value[i], d = nearest[i];
    if (!d) { v.w = 0; continue; }
    v.set(d.x + d.outX * 0.35, d.y + d.h + 0.15, d.z + d.outZ * 0.35, gain * Math.min(1, Math.max(1e-4, (end - d.lampAt) / 6)));
  }
}
