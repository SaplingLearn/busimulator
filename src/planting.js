// Hedges, front gardens and their edge stones as flat-coloured shapes, seen from any distance. Baked by
// `npm run streets` from the parts of tools/streets/parts that have a far() (tools/streets/far.mjs writes the
// file and describes it). Their leaves are in the street's close tier and lie on top of these shapes; what of
// it stops the player is in the close tier's list of solids.
//
//   await createPlanting(ctx) -> { batch, stats() } or null     one ChunkedBatch, one draw call, no shadow cast
import * as THREE from 'three';
import { ChunkedBatch } from './chunks.js';
import { leafy } from './foliage.js';
import { LAWN_GLSL, lookUniforms } from './look.js';

/** 0..1, the same for the same place: how light the plants are there, so that no lawn and no hedge is one flat tone. */
const patchy = (x, z) => { const q = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return q - Math.floor(q); };
const BRIGHT = 0.3; // greens above it are lawn, not leaves
/** The lawn of a front garden, with the blades and patches of the ground's own: the two lie side by side. */
function lawns(material) {
  const before = material.onBeforeCompile, had = material.customProgramCacheKey();
  material.onBeforeCompile = (sh, r) => {
    before.call(material, sh, r);
    Object.assign(sh.uniforms, { lookGrain: lookUniforms.lookGrain, lookMarks: lookUniforms.lookMarks });
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_lambert_pars_fragment>', () => `#include <lights_lambert_pars_fragment>\nuniform sampler2D lookGrain, lookMarks;\n${LAWN_GLSL}`).replace('#include <normal_fragment_maps>', () => /* glsl */ `#include <normal_fragment_maps>
bool lawn = diffuseColor.g > ${BRIGHT.toFixed(2)} && diffuseColor.g > diffuseColor.r * 1.12 && diffuseColor.g > diffuseColor.b * 1.25;`)
      // (after the leaves: a dark blade is no leaf)
      .replace('#include <emissivemap_fragment>', () => /* glsl */ `#include <emissivemap_fragment>
if (lawn) {
  vec2 E = lookFromEye(vViewPosition).xz, lean;
  diffuseColor.rgb = lookLawn(diffuseColor.rgb, cameraPosition.xz + E, dFdx(E), dFdy(E), lean);
  normal = normalize(normal - (viewMatrix * vec4(lean.x, 0.0, lean.y, 0.0)).xyz);
}`);
  };
  material.customProgramCacheKey = () => `lawns/${had}`;
  return material;
}
export const PLANTING = { far: 320 }; // m: a hedge is two pixels high there
const KIND = 'planting';

/** The parts for a ChunkedBatch from the bytes of public/models/planting-far.bin (unzipped). Pure. */
export function parsePlanting(bytes, far = PLANTING.far) {
  if (String.fromCharCode(...bytes.subarray(0, 4)) !== 'PLN1') return null;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), hl = dv.getUint32(4, true), H = JSON.parse(new TextDecoder().decode(bytes.subarray(8, 8 + hl)));
  const pos = 8 + hl, attr = pos + H.quads * 24, c = new THREE.Color(); let s = 0;
  return H.cells.map(([i, j, n]) => { // one part for each 60 m square: small enough to be left out behind houses
    const P = new Float32Array(n * 12), N = new Float32Array(n * 12), C = new Float32Array(n * 12), I = [];
    for (let k = 0; k < n; k++, s++) {
      const p = pos + s * 24, a = attr + s * 8;
      c.setRGB(bytes[a + 4] / 255, bytes[a + 5] / 255, bytes[a + 6] / 255, THREE.SRGBColorSpace);
      for (let v = 0; v < 4; v++) {
        const o = k * 12 + v * 3;
        P[o] = dv.getUint16(p + v * 6, true) * H.unit - H.pad + i * H.cell; P[o + 1] = dv.getInt16(p + v * 6 + 2, true) * H.unit; P[o + 2] = dv.getUint16(p + v * 6 + 4, true) * H.unit - H.pad + j * H.cell;
        for (let e = 0; e < 3; e++) N[o + e] = dv.getInt8(a + e) / 127;
        const t = c.g > BRIGHT ? 1 : 0.88 + 0.24 * patchy(Math.round(P[o] * 4), Math.round(P[o + 2] * 4)); C[o] = c.r * t; C[o + 1] = c.g * t; C[o + 2] = c.b * t;
      }
      const b = k * 4, o = k * 12 + 6; I.push(b, b + 1, b + 2);
      if (P[o] !== P[o + 3] || P[o + 1] !== P[o + 4] || P[o + 2] !== P[o + 5]) I.push(b, b + 2, b + 3); // a blade repeats its tip: one triangle
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(P, 3)); geometry.setAttribute('normal', new THREE.BufferAttribute(N, 3)); geometry.setAttribute('color', new THREE.BufferAttribute(C, 3));
    geometry.setIndex(new THREE.Uint32BufferAttribute(I, 1));
    return { geometry, kind: KIND, far, cell: [i, j] };
  });
}

export async function createPlanting(ctx, file = 'planting-far.bin') {
  let parts = null;
  try {
    const res = await fetch(`${import.meta.env?.BASE_URL ?? '/'}models/${file}`);
    if (res.ok) {
      let b = new Uint8Array(await res.arrayBuffer());
      if (b[0] === 0x1f && b[1] === 0x8b) b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
      parts = parsePlanting(b); // a dev server answers a missing file with index.html: no 'PLN1'
    }
  } catch (err) { console.warn('[planting] unreadable, drawing without it:', err); }
  if (!parts?.length) { console.info(`[planting] no public/models/${file}: npm run streets`); return null; }
  const batch = new ChunkedBatch(parts, lawns(leafy(new THREE.MeshLambertMaterial({ vertexColors: true }), { mulch: true, bright: BRIGHT, cards: true })), 'planting', { small: true });
  batch.castShadow = false; batch.receiveShadow = true;
  ctx.scene.add(batch);
  ctx.culling?.manage?.(batch);
  const triangles = parts.reduce((t, p) => t + p.geometry.index.count / 3, 0);
  return { batch, stats: () => `planting ${triangles.toLocaleString()} tris in ${parts.length} cells` };
}
