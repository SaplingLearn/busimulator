// Draws the props listed in props-data.js. Each model's per-material primitives are merged into
// one flat-shaded draw call with the same helper the buildings use. Entries with a `shape` (and
// the fence runs) are built in code by props-art.js into one chunked batch.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { toWorld } from './frame.js';
import { mergeBuildings } from './buildings.js';
import { PROPS, bearingToRotationY } from './props-data.js';
import { breathe, inSteps } from './baked.js';
import { artSteps } from './props-art.js';

/** @returns {Promise<{ group: THREE.Group, stats: { props: number, drawCalls: number, triangles: number } }>} */
export async function loadProps() {
  const group = new THREE.Group();
  group.name = 'props';
  const stats = { props: 0, drawCalls: 0, triangles: 0 };
  const loader = new GLTFLoader();
  await Promise.all(PROPS.filter((p) => p.model).map(async (prop) => {
    let gltf;
    try {
      gltf = await loader.loadAsync(prop.model);
    } catch (err) {
      console.warn(`[props] ${prop.id} failed to load:`, err);
      return;
    }
    const [x, z] = toWorld(prop.lnglat[0], prop.lnglat[1]);
    gltf.scene.position.set(x, 0, z);
    gltf.scene.rotation.y = bearingToRotationY(prop.bearing);
    gltf.scene.traverse(({ material: m }) => { // the blocks of stone are jointed like the buildings' (building-surface.js)
      if (m?.name.startsWith('granite')) m.name = `blk_${m.name}`;
    });
    await breathe();
    const merged = mergeBuildings(gltf.scene); // bakes the placement into the vertices
    merged.group.name = prop.id;
    group.add(merged.group);
    stats.props++;
    stats.drawCalls += merged.stats.drawCalls;
    stats.triangles += merged.stats.triangles;
  }));
  await breathe();
  const art = await inSteps(artSteps(PROPS));
  if (art.batch) {
    group.add(art.batch);
    stats.props += art.count;
    stats.drawCalls += 1;
    stats.triangles += art.triangles;
  }
  return { group, stats };
}
