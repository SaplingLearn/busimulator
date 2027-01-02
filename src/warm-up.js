// The first picture's shaders, compiled while its files are still on their way: the driver works on them
// beside the downloads instead of after them. three.js shares a program between materials that ask for
// the same one, so stand-ins of one triangle are enough. They must ask for exactly the same: a stand-in
// that no longer matches costs a program more and saves nothing (renderer.info.programs shows it).
import * as THREE from 'three';
import { ATLAS_BANDS } from './atlas.js';
import { makeMaterial } from './buildings.js';
import { groundMaterials } from './ground.js';
import { streetMaterial } from './street-kerbs.js';

function standIn(material, attributes = {}) {
  const g = new THREE.BufferGeometry();
  for (const [name, k] of Object.entries({ position: 3, normal: 3, color: 3, ...attributes })) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(3 * k), k));
  g.setIndex([0, 1, 2]);
  const mesh = new THREE.BatchedMesh(1, 3, 3, material);
  mesh.addInstance(mesh.addGeometry(g));
  mesh.receiveShadow = true;
  g.dispose();
  return mesh;
}

/** For inSteps() (src/baked.js), a shader a step. @returns {() => void} call it when the real ones have been drawn */
export function* warmSteps(renderer, camera, scene, target) {
  const plain = { side: THREE.FrontSide, transparent: false, opacity: 1, alphaTest: 0, emissive: null };
  const atlas = new THREE.Texture();
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.userData.atlasBands = ATLAS_BANDS;
  const group = new THREE.Group(), ground = groundMaterials();
  group.add(
    standIn(makeMaterial(plain, atlas, true), { uv: 2 }),
    standIn(makeMaterial(plain, null, true)),
    standIn(ground.pave, { ground: 4 }), standIn(ground.road, { ground: 4 }), standIn(ground.paint, { ground: 4, mark: 4 }), standIn(ground.opening), standIn(ground.lowDepth),
    standIn(streetMaterial(), { aStreet: 3 }), // the kerbs
    new THREE.Mesh(new THREE.PlaneGeometry(), ground.plate),
  );
  for (const o of [...group.children, null]) {
    yield;
    const was = renderer.getRenderTarget();
    renderer.setRenderTarget(target); // the program depends on where it draws
    if (o) renderer.compile(o, camera, scene); else renderer.compile(scene, camera);
    renderer.setRenderTarget(was);
  }
  return () => group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); if (o.isBatchedMesh) o.dispose(); });
}
