// A BatchedMesh that leaves out the triangles that certainly face away (src/facing.js).
//
// three.js lists the instances to draw; here each is replaced by the runs of its triangles that can show the
// side the material draws, from where the camera is. For one-sided materials only: a two-sided one, a
// wireframe or a view this does not know is drawn whole. The triangles of every geometry must stand in the
// order of their groups (orderByFacing) and must not be moved by the shader, only by the instance's matrix
// (an instance whose shader does move some is drawn whole: `whole`).
import * as THREE from 'three';
import { atOnce } from './baked.js';
import { MOST_RUNS, groupSteps, orderTriangles, visibleRuns } from './facing.js';

/** Puts the triangles of a geometry in order of the direction they face; returns what packFacing() wants, and their groups. */
export const orderByFacing = (g) => atOnce(orderSteps(g));
/** The same, for inSteps() (src/baked.js). */
export function* orderSteps(g) {
  const index = g.index?.array ?? null, facing = yield* groupSteps(g.attributes.position.array, index), n = facing.group.length;
  if (index) orderTriangles(index, 0, 3, facing.group, 0, n);
  else for (const a of Object.values(g.attributes)) { orderTriangles(a.array, 0, 3 * a.itemSize, facing.group, 0, n); yield; }
  return facing;
}

export class FacedBatch extends THREE.BatchedMesh {
  /** packFacing()'s tables, a part for each geometry. rigid: the instances have matrices (else they are all the identity). */
  useFacing(facing, rigid = false) {
    this.facing = facing;
    this.rigid = rigid;
    if (!facing || this._runs) return;
    // room for several runs an instance (three.js made it for one)
    const n = this.maxInstanceCount, most = n * MOST_RUNS, size = Math.max(1, Math.ceil(Math.sqrt(most)));
    this._multiDrawStarts = new Int32Array(most); this._multiDrawCounts = new Int32Array(most);
    this._indirectTexture.dispose();
    this._indirectTexture = new THREE.DataTexture(new Uint32Array(size * size), size, size, THREE.RedIntegerFormat, THREE.UnsignedIntType);
    this._listed = new Uint32Array(n); this._runs = new Int32Array(MOST_RUNS * 2);
  }

  /** Where it is seen from, for visibleRuns(): x, y, z, w in this.seen. False: everything has to be drawn. */
  _seenFrom(camera, material) {
    const m = this.matrixWorld.elements, e = camera.matrixWorld.elements;
    if (!this.facing || material.side === THREE.DoubleSide || material.wireframe) return false;
    if (m[0] !== 1 || m[5] !== 1 || m[10] !== 1 || m[12] !== 0 || m[13] !== 0 || m[14] !== 0) return false; // moved as a whole: the tables are the world's
    // a place, or a direction (towards the camera, which looks along its -z axis)
    const flat = camera.isOrthographicCamera === true, back = material.side === THREE.BackSide, s = back ? -1 : 1, E = (this.seen ??= new Float64Array(4));
    if (back && !flat) return false;
    E[0] = flat ? e[8] * s : e[12]; E[1] = flat ? e[9] * s : e[13]; E[2] = flat ? e[10] * s : e[14]; E[3] = flat ? 0 : 1;
    return true;
  }

  _updateDrawParameters(camera, geometry, material, format) {
    const F = this.facing;
    if (F) this._visibilityChanged = true; // or three.js would keep the list as it was cut the last time
    super._updateDrawParameters(camera, geometry, material, format);
    if (!this._seenFrom(camera, material)) return;
    const x = this.seen[0], y = this.seen[1], z = this.seen[2], w = this.seen[3];
    const list = this._indirectTexture.image.data, listed = this._listed, runs = this._runs, starts = this._multiDrawStarts, counts = this._multiDrawCounts;
    const bytes = this._multiDrawBytesPerElement * 3, info = this._geometryInfo, inst = this._instanceInfo, n = this._multiDrawCount, M = this._matricesTexture.image.data;
    for (let k = 0; k < n; k++) listed[k] = list[k];
    let o = 0;
    for (let k = 0; k < n; k++) {
      const id = listed[k], part = inst[id].geometryIndex, from = info[part].start / 3;
      let r = 2;
      if (this.whole?.[id]) { runs[0] = 0; runs[1] = info[part].count / 3; }
      else if (!this.rigid) r = visibleRuns(F, part, x, y, z, w, runs, 0);
      else {
        // the eye in the instance's own frame: its matrix turned round, by cofactors
        const i = id * 16, a = M[i], b = M[i + 1], c = M[i + 2], d = M[i + 4], f = M[i + 5], g = M[i + 6], h = M[i + 8], j = M[i + 9], l = M[i + 10];
        const A = f * l - g * j, B = g * h - d * l, C = d * j - f * h, det = a * A + b * B + c * C, X = x - w * M[i + 12], Y = y - w * M[i + 13], Z = z - w * M[i + 14];
        if (det > 1e-6) r = visibleRuns(F, part, (X * A + Y * B + Z * C) / det, (X * (c * j - b * l) + Y * (a * l - c * h) + Z * (b * h - a * j)) / det, (X * (b * g - c * f) + Y * (c * d - a * g) + Z * (a * f - b * d)) / det, w, runs, 0);
        else { runs[0] = 0; runs[1] = info[part].count / 3; } // mirrored, or flat
      }
      for (let q = 0; q < r; q += 2, o++) { starts[o] = (from + runs[q]) * bytes; counts[o] = runs[q + 1] * 3; list[o] = id; }
    }
    this._multiDrawCount = o;
  }
}
