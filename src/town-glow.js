// The light of the city by night: a dim warm band in the sky low over the roofs toward downtown (east, a little north), almost nothing
// behind one's back, nothing by day. Only the sky has it (src/sky.js). Tried and taken back: a lighter horizon all round (KEYS in
// src/daynight.js) and the same light in the water; fog and river got lighter with it, and the dark between the lamps in the river was gone.
//
//   townGlow(d, night)   vec3, to be added to the sky's colour in the direction d (unit length); night 0 to 1: how dark it is
//   glowAt(d, night)     the same in JavaScript, for tools/test_night_sky.mjs
import * as THREE from 'three';
import { toWorld } from './frame.js';

const FROM = [-71.106, 42.3505], TOWN = [-71.0565, 42.3585]; // the middle of the campus; the towers of downtown
const [ax, az] = toWorld(...FROM), [bx, bz] = toWorld(...TOWN), far = Math.sqrt((bx - ax) ** 2 + (bz - az) ** 2);
export const TOWN_WAY = [(bx - ax) / far, (bz - az) / far]; // x, z
export const TOWN_COLOR = 0x5a4436, STRENGTH = 0.32, NARROW = 3, LOW = 5; // LOW: the greater, the closer it keeps to the roofs

const c = new THREE.Color(TOWN_COLOR), n = (v) => v.toFixed(5);
export const TOWN_GLSL = /* glsl */`
vec3 townGlow(vec3 d, float night) {
  float to = 0.5 + 0.5 * dot(normalize(d.xz + vec2(1e-5)), vec2(${n(TOWN_WAY[0])}, ${n(TOWN_WAY[1])}));
  return vec3(${n(c.r)}, ${n(c.g)}, ${n(c.b)}) * (${n(STRENGTH)} * night * pow(to, ${n(NARROW)}) * exp(-abs(d.y + 0.01) * ${n(LOW)}));
}`;
export function glowAt([x, y, z], night) {
  const l = Math.sqrt(x * x + z * z) || 1, k = STRENGTH * night * (0.5 + 0.5 * ((x * TOWN_WAY[0] + z * TOWN_WAY[1]) / l)) ** NARROW * Math.exp(-Math.abs(y + 0.01) * LOW);
  return [c.r * k, c.g * k, c.b * k];
}
