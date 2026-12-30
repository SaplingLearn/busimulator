// The dark right under the feet of an animal. The shadow map's texels are wider than a bird's leg, so in the sun only its body throws a
// shadow, beside the feet, and it seems to float. People have the same (CONTACT in src/crowd.js), and it is drawn with their material.
import * as THREE from 'three';
import { blobMaterial } from '../character.js';

const MOST = 96, FAR = 45, OPACITY = 0.62, OVER = 0.01; // patches, m from the camera, how dark, m above the ground (and a little more with the distance)
export function createContact(scene) {
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), blobMaterial(OPACITY), MOST), M = mesh.instanceMatrix;
  M.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.renderOrder = -1; mesh.count = 0; mesh.visible = false; mesh.name = 'happenings-contact'; scene.add(mesh);
  const eye = new THREE.Vector3(); let n = 0;
  return {
    mesh,
    begin(camera) { n = 0; eye.copy(camera); },
    /** p: x, y of the ground, z, heading, half width, half length, slope of the ground along x and along z. */
    dark(p) {
      const dx = p[0] - eye.x, dz = p[2] - eye.z, d = Math.sqrt(dx * dx + dz * dz); if (n === MOST || d > FAR || !(p[4] > 0.002)) return;
      const m = M.array, o = n++ * 16, c = Math.cos(p[3]), s = Math.sin(p[3]), w = p[4], l = p[5];
      m[o] = c * w; m[o + 1] = (c * p[6] - s * p[7]) * w; m[o + 2] = -s * w; m[o + 3] = 0; m[o + 4] = 0; m[o + 5] = 1; m[o + 6] = 0; m[o + 7] = 0;
      m[o + 8] = s * l; m[o + 9] = (s * p[6] + c * p[7]) * l; m[o + 10] = c * l; m[o + 11] = 0; m[o + 12] = p[0]; m[o + 13] = p[1] + OVER + d * 0.0008; m[o + 14] = p[2]; m[o + 15] = 1;
    },
    end() { mesh.count = n; mesh.visible = n > 0; if (n) { M.clearUpdateRanges(); M.addUpdateRange(0, n * 16); M.needsUpdate = true; } },
  };
}
