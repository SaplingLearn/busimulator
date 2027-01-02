// What is printed on the trolleys and at their stops, and which train carries what. The pictures: src/trolley-ads.js. The
// shapes stay in src/transit.js, which asks this file where a panel hangs and gives every vertex a print code:
//
//   aPrint = (u, v, code) on the trains' two batches
//     1 the car's skin, 2 its windows from afar: a wrapped car shows its picture there; u along the whole car, v up it
//     3, 4 a panel on the train's right, left side; 5, 6 its frame. Folded away on a car without one
//     7 where to; 8 the car's number, white; 9 the same, dark; 16 the same, white, on glass (nothing round the figures)
//     10, 12, 14 the short boards beside the long one, on the train's right; 11, 13, 15 on its left: what they show follows from the long one
//   and the batch's colour per section = (how light it is, what it carries, 16 numbers x 2 directions)
//     what it carries: 0 nothing; right + 16 * left panel (1..4 kings, 5..7 queens); 256 + wrap
//
// No draw call of its own on the trains; the stops' prints are one mesh, drawn only near a stop.
import * as THREE from 'three';
import { DEST, KINGS, MAP, MINUTES, NUMBERS, POSTERS, QUEENS, SHEET, SHORTS, WHO, WRAPS, cell, trolleySheet, uvOf } from './trolley-ads.js';
import { stopTimes, SERVICE } from './transit-schedule.js';

/** Shares of the cars. ESTIMATES (refs/survey/trolley-look.md): most cars in the photographs of 2011 to 2026 carry boards. */
export const SHARE = { wrap: 0.1, panels: 0.7, bare: 0.12 }; // bare: of the sides of a car with boards, how many are empty
/** Boards stand so far out of the side, their rim is so wide. Places and sizes: BOARDS in src/trolley-body.js. */
export const PANEL = { out: 0.022, rim: 0.035 };
/** Where the picture of a wrapped car lies: from the skirt to the gutter. */
export const WRAP_Y = [0.45, 3.07];
export const MAX_NUMBERS = 8;

const hash = (a, b) => { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 77, 0xc2b2ae35); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
/**
 * What a train carries: sections = [{ car: 0 | 1 }], front to back. The same train, the same looks, on every machine.
 * @returns { carries: Float32Array, who: Float32Array } per section
 */
export function trainLook(n, dir, sections) {
  const seed = n * 2 + (dir > 0 ? 1 : 0), carries = new Float32Array(sections.length), who = new Float32Array(sections.length);
  sections.forEach(({ car }, k) => {
    const h = hash(seed, car), number = Math.floor(hash(seed, car + 40) * MAX_NUMBERS) + car * MAX_NUMBERS;
    who[k] = (dir > 0 ? 0 : 1) + 2 * number;
    if (h < SHARE.wrap) { carries[k] = 256 + Math.floor(hash(seed, car + 10) * WRAPS.length); return; }
    if (h > SHARE.wrap + SHARE.panels) return;
    const [first, count] = car ? [1, KINGS.length] : [1 + KINGS.length, QUEENS.length];
    const pick = (side) => (hash(seed, 100 + k * 2 + side) < SHARE.bare ? 0 : first + Math.floor(hash(seed, 200 + car * 2 + side) * count + k) % count);
    carries[k] = pick(0) + 16 * pick(1);
  });
  return { carries, who };
}
/** The looks of the trains on the line, by the schedule's id ('out-12'); made once for each train. */
export function createLooks(sections) {
  const known = new Map();
  return (id) => {
    let look = known.get(id);
    if (!look) {
      const cut = id.indexOf('-');
      if (known.size > 60) known.delete(known.keys().next().value);
      known.set(id, (look = trainLook(Number(id.slice(cut + 1)), id.startsWith('out') ? 1 : -1, sections)));
    }
    return look;
  };
}

const f = (v) => v.toFixed(6), at = (r) => { const [u0, v0, u1, v1] = uvOf(cell(r, 0)); return `vec4(${f(u0)}, ${f(v0)}, ${f(u1 - u0)}, ${f(v1 - v0)})`; };
const fields = [...KINGS, ...QUEENS, ...WRAPS, ...SHORTS].map((q) => { const [u0, v0, u1, v1] = uvOf(q); return new THREE.Vector4(u0, v0, u1 - u0, v1 - v0); });
const FIRST_WRAP = KINGS.length + QUEENS.length, FIRST_SHORT = FIRST_WRAP + WRAPS.length;
let blank;
/** The sheet, or one grey pixel where there is nothing to paint on. */
export const sheetOr = () => trolleySheet() ?? (blank ??= new THREE.DataTexture(new Uint8Array([40, 40, 44, 255]), 1, 1));

const VERTEX_HEAD = `
attribute vec3 aPrint;
uniform vec4 uPrints[${fields.length}];
varying vec3 vPrint; // where in the sheet; how much of it is seen (below 0: only as a stencil)
varying vec2 vPrintLit; // how light the section is, what the print gives off
float printGone;`;
const VERTEX = `
printGone = 0.0; vPrint = vec3(0.0); vPrintLit = vec2(1.0, 0.0);
#ifdef USE_BATCHING_COLOR
{
  vec3 look = getBatchingColor(getIndirectIndex(gl_DrawID)).rgb; float p = aPrint.z, off = step(1.01, look.r), kind = floor(look.b * 0.5);
  float tone = look.r * (0.95 + 0.05 * fract(kind * 0.37 + 0.2)); // no two cars were washed the same day
  #ifdef USE_COLOR
  vColor.rgb = color.rgb * tone;
  #else
  vColor.rgb = vec3(tone);
  #endif
  vPrintLit.x = tone;
  vec4 F = vec4(0.0);
  if (p > 0.5 && p < 2.5) { if (look.g > 255.5) { F = uPrints[${FIRST_WRAP} + int(look.g - 255.5)]; vPrint.z = p < 1.5 ? 1.0 : 0.82; } }
  else if (p > 2.5 && p < 6.5) {
    float n = mod(p, 2.0) > 0.5 ? mod(look.g, 16.0) : floor(look.g / 16.0);
    if (look.g > 255.5 || n < 0.5) printGone = 1.0; else if (p < 4.5) { F = uPrints[int(n - 0.5)]; vPrint.z = 1.0; }
  } else if (p > 6.5 && p < 7.5) { F = ${at(DEST)}; F.x += mod(look.b, 2.0) * ${f(DEST.dx / SHEET.w)}; vPrint.z = 1.0 - off; vPrintLit.y = (1.0 - off) * 0.8; }
  else if (p > 9.5 && p < 15.5) {
    float q = floor(p - 9.5), n = mod(q, 2.0) < 0.5 ? mod(look.g, 16.0) : floor(look.g / 16.0);
    if (look.g > 255.5 || n < 0.5) printGone = 1.0; else { F = uPrints[${FIRST_SHORT} + int(mod(n + floor(q * 0.5), ${SHORTS.length}.0) + 0.5)]; vPrint.z = 1.0; }
  } else if (p > 7.5) { F = ${at(NUMBERS)}; F.x += kind * ${f(NUMBERS.dx / SHEET.w)}; vPrint.z = p < 8.5 ? -1.0 : p < 9.5 ? -2.0 : -3.0; }
  vPrint.xy = F.xy + aPrint.xy * F.zw;
}
#endif`;
const FRAGMENT_HEAD = `
uniform sampler2D uPrintSheet;
varying vec3 vPrint; varying vec2 vPrintLit;
vec3 printed;`;
const FRAGMENT = `
printed = texture2D(uPrintSheet, vPrint.xy).rgb;
if (vPrint.z > 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, printed * vPrintLit.x, vPrint.z);
else if (vPrint.z < -2.5) { if (printed.r < 0.3) discard; diffuseColor.rgb = vec3(0.8) * vPrintLit.x; }
else if (vPrint.z < 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(vPrint.z < -1.5 ? 0.03 : 0.8) * vPrintLit.x, printed.r);`;
/** Into a material's onBeforeCompile, before its other changes: the prints of a trains' batch. */
export function printsInto(sh) {
  sh.uniforms.uPrints = { value: fields }; sh.uniforms.uPrintSheet = { value: sheetOr() };
  sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>${VERTEX_HEAD}`).replace('#include <color_vertex>', `#include <color_vertex>${VERTEX}`)
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nif (printGone > 0.5) transformed = vec3(0.0, 1.0, 0.0);');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>${FRAGMENT_HEAD}`).replace('#include <color_fragment>', `#include <color_fragment>${FRAGMENT}`)
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += printed * vPrintLit.y;');
}

// ---- the stops --------------------------------------------------------------------------------
const NEAR = 260; // m from a stop: farther off nobody reads them, and the mesh is not drawn
/** Collects what is printed at the stops; mesh() makes one mesh of it, update() draws it near a stop and keeps the minutes. */
export function createStopPrints() {
  const pos = [], nor = [], uv = [], glow = [], clocks = [], stops = []; let mesh = null;
  const uniforms = { uNight: { value: 0 } };
  /** corners a b along the foot, c d back along the head; toward: [x, z] of who reads it; light: [by day, at night]. */
  function face([a, b, c, d], toward, field, light) {
    const nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const q = nx * toward[0] + nz * toward[1] > 0 ? [a, b, c, d] : [b, a, d, c], l = Math.hypot(...toward), [u0, v0, u1, v1] = uvOf(field), first = uv.length / 2;
    for (const [k, u, v] of [[0, u0, v0], [1, u1, v0], [2, u1, v1], [0, u0, v0], [2, u1, v1], [3, u0, v1]]) { pos.push(...q[k]); nor.push(toward[0] / l, 0, toward[1] / l); uv.push(u, v); glow.push(...light); }
    return first;
  }
  const api = {
    faces: 0,
    stop: (x, z) => stops.push(x, z),
    /** A poster of its own kind for every case; the two sides differ. */
    poster(corners, toward, screen) { face(corners, toward, POSTERS[(api.faces * 3 + (api.faces >> 2)) % POSTERS.length], screen ? [0.45, 0.9] : [0.04, 0.55]); api.faces++; },
    map: (corners, toward) => face(corners, toward, MAP, [0, 0.12]),
    arrivals(who, minutes, toward, stop, dir) { face(who, toward, cell(WHO, dir > 0 ? 0 : 1), [0.9, 0.9]); clocks.push({ at: face(minutes, toward, cell(MINUTES, 0), [0.9, 0.9]), stop, dir, arrive: 0, shown: 0 }); },
    mesh() {
      const g = new THREE.BufferGeometry(), set = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
      set('position', pos, 3); set('normal', nor, 3); set('uv', uv, 2); set('aGlow', glow, 2);
      g.attributes.uv.setUsage(THREE.DynamicDrawUsage); // the minutes change: update()
      const m = new THREE.MeshLambertMaterial({ map: sheetOr() });
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uNight = uniforms.uNight;
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aGlow; uniform float uNight; varying float vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = mix(aGlow.x, aGlow.y, uNight);');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vGlow;');
      };
      m.customProgramCacheKey = () => 'transit-prints';
      mesh = new THREE.Mesh(g, m); mesh.name = 'transit-prints'; mesh.matrixAutoUpdate = false; mesh.userData.noShadow = true; mesh.receiveShadow = true;
      const times = stopTimes();
      for (const c of clocks) { const T = c.dir > 0 ? times.outbound : times.inbound, e = T.stops.find((s) => s.id === c.stop); c.arrive = e.phase + e.arrive; }
      return mesh;
    },
    update(t, ctx) {
      uniforms.uNight.value = ctx?.clock?.night ?? 0;
      const cam = ctx?.camera?.position; let near = !cam;
      for (let i = 0; i < stops.length && !near; i += 2) near = (stops[i] - cam.x) ** 2 + (stops[i + 1] - cam.z) ** 2 < NEAR * NEAR;
      mesh.visible = near; if (!near) return;
      for (let i = 0; i < clocks.length; i++) {
        const c = clocks[i], H = SERVICE.headway, left = (((c.arrive - t) % H) + H) % H, shown = left > H - SERVICE.dwell || left < 30 ? 0 : Math.min(MINUTES.n - 1, Math.ceil(left / 60));
        if (shown === c.shown) continue;
        const a = mesh.geometry.attributes.uv, move = ((shown - c.shown) * MINUTES.dx) / SHEET.w; c.shown = shown;
        for (let k = 0; k < 6; k++) a.setX(c.at + k, a.getX(c.at + k) + move);
        a.needsUpdate = true;
      }
    },
    get clocks() { return clocks; },
  };
  return api;
}
