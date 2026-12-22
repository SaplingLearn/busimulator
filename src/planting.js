// Hedges, front gardens and their edge stones as flat-coloured shapes, seen from any distance. Baked by
// `npm run streets` from the parts of tools/streets/parts that have a far() (tools/streets/far.mjs writes the
// file and describes it). Their leaves are in the street's close tier and lie on top of these shapes; what of
// it stops the player is in the close tier's list of solids.
//
//   await createPlanting(ctx) -> { batch, stats() } or null     one ChunkedBatch, one draw call, no shadow cast
import * as THREE from 'three';
import { ChunkedBatch } from './chunks.js';

export const PLANTING = { far: 320 }; // m: a hedge is two pixels high there
const KIND = 'planting';

/** The parts for a ChunkedBatch from the bytes of public/models/planting-far.bin (unzipped). Pure. */
export function parsePlanting(bytes, far = PLANTING.far) {
  if (String.fromCharCode(...bytes.subarray(0, 4)) !== 'PLN1') return null;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), hl = dv.getUint32(4, true), H = JSON.parse(new TextDecoder().decode(bytes.subarray(8, 8 + hl)));
  const pos = 8 + hl, attr = pos + H.quads * 24, c = new THREE.Color(); let s = 0;
  return H.cells.map(([i, j, n]) => { // one part for each 60 m square: small enough to be left out behind houses
    const P = new Float32Array(n * 12), N = new Float32Array(n * 12), C = new Float32Array(n * 12), I = new Uint32Array(n * 6);
    for (let k = 0; k < n; k++, s++) {
      const p = pos + s * 24, a = attr + s * 8;
      c.setRGB(bytes[a + 4] / 255, bytes[a + 5] / 255, bytes[a + 6] / 255, THREE.SRGBColorSpace);
      for (let v = 0; v < 4; v++) {
        const o = k * 12 + v * 3;
        P[o] = dv.getUint16(p + v * 6, true) * H.unit - H.pad + i * H.cell; P[o + 1] = dv.getInt16(p + v * 6 + 2, true) * H.unit; P[o + 2] = dv.getUint16(p + v * 6 + 4, true) * H.unit - H.pad + j * H.cell;
        for (let e = 0; e < 3; e++) N[o + e] = dv.getInt8(a + e) / 127;
        C[o] = c.r; C[o + 1] = c.g; C[o + 2] = c.b;
      }
      const b = k * 4; I.set([b, b + 1, b + 2, b, b + 2, b + 3], k * 6);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(P, 3)); geometry.setAttribute('normal', new THREE.BufferAttribute(N, 3)); geometry.setAttribute('color', new THREE.BufferAttribute(C, 3));
    geometry.setIndex(new THREE.BufferAttribute(I, 1));
    return { geometry, kind: KIND, far, cell: [i, j] };
  });
}

export async function createPlanting(ctx) {
  let parts = null;
  try {
    const res = await fetch(`${import.meta.env?.BASE_URL ?? '/'}models/planting-far.bin`);
    if (res.ok) {
      let b = new Uint8Array(await res.arrayBuffer());
      if (b[0] === 0x1f && b[1] === 0x8b) b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
      parts = parsePlanting(b); // a dev server answers a missing file with index.html: no 'PLN1'
    }
  } catch (err) { console.warn('[planting] unreadable, drawing without it:', err); }
  if (!parts?.length) { console.info('[planting] no public/models/planting-far.bin: npm run streets'); return null; }
  const batch = new ChunkedBatch(parts, new THREE.MeshLambertMaterial({ vertexColors: true }), 'planting');
  batch.castShadow = false; batch.receiveShadow = true;
  ctx.scene.add(batch);
  ctx.culling?.manage?.(batch);
  const triangles = parts.reduce((t, p) => t + p.geometry.index.count / 3, 0);
  return { batch, stats: () => `planting ${triangles.toLocaleString()} tris in ${parts.length} cells` };
}
