// The trees as src/trees/forest.js draws them close up, for the robot: trunks, and the limbs a walker could
// run into. Grown by the same code from the same plan, so there is nothing to keep in step by hand.
//
//   for await (const p of treePieces(THREE, plan, src)) ...   p: { tree, name, tri: Float32Array(9) } metres, world
//     name   'tree' the trunk (and the stakes of a new one), 'tree limb', 'shrub', 'canopy' the leaves of a conifer's skirt
//
// Decided by the owner: a limb is wood at least LIMB thick that hangs lower than HEAD (src/trees/stand.js)
// above the ground. Leaves and thinner twigs brush past.

/** m: thinner wood is a twig. */
export const LIMB = 0.04;

export async function* treePieces(THREE, plan, src) {
  const { growTree, STYLE } = await src('trees/grow.js'), { FORK, HEAD, formOf, pruning, standing } = await src('trees/stand.js'), { dressed } = await src('trees/forest.js');
  const grown = new Map(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), v = new THREE.Vector3(), tri = new Float32Array(9), wood = [0, 0, 0], y = [0, 0, 0];
  for (const tree of plan.trees) {
    const f = formOf(tree), o = standing(tree, f.size), cut = pruning(tree), wide = Math.max(o.wide, o.high);
    let g = grown.get(f.key);
    if (!g) { f.K.bark.rgb ??= new THREE.Color(f.K.bark.hex).toArray(); grown.set(f.key, (g = growTree(f.K, f.size, f.rngSeed, dressed(f.K, 'summer')))); }
    m.compose(p.set(tree.x, tree.y ?? 0, tree.z), q.setFromEuler(e.set(o.rx, o.yaw, o.rz)), s.set(o.sx, o.sy, o.sz));
    const foot = tree.y ?? 0, skirt = !!f.size.skirt, bush = tree.kind === 'shrub';
    for (let i = 0; i < (skirt ? g.index.length : g.fine); i += 3) {
      const a = g.index[i] * 4, leaf = g.k[a + 1] >= STYLE.leaf, limb = !leaf && g.k[a] > 0; // (rank 0: the trunk)
      if (!leaf && i >= g.fine) continue; // (the same bark again, coarser)
      if (g.k[a + 1] >= STYLE.picture) continue;
      for (let k = 0; k < 3; k++) {
        const c = g.index[i + k] * 3, ox = g.off[c], oy = g.off[c + 1], oz = g.off[c + 2];
        let size = leaf ? 1 : o.girth, least = -Infinity;
        // pruned as in src/trees/shade.js: the ring shrinks to a point at head height, and none hangs under it
        if (limb && cut) { v.set(g.pos[c] - ox, g.pos[c + 1] - oy, g.pos[c + 2] - oz).applyMatrix4(m); if (cut !== 4 || Math.hypot(v.x - tree.x, v.z - tree.z) > FORK) { least = foot + HEAD; if (v.y < least) size = 0; } }
        v.set(g.pos[c] + ox * (size - 1), g.pos[c + 1] + oy * (size - 1), g.pos[c + 2] + oz * (size - 1)).applyMatrix4(m);
        v.y = Math.max(v.y, least); tri[k * 3] = v.x; tri[k * 3 + 1] = v.y; tri[k * 3 + 2] = v.z; y[k] = v.y - foot; wood[k] = 2 * Math.hypot(ox, oy, oz) * size * wide;
      }
      if (Math.min(y[0], y[1], y[2]) >= HEAD - 0.05) continue; // (its axis is over HEAD)
      if (limb && Math.hypot(g.off[g.index[i] * 3], g.off[g.index[i] * 3 + 2]) > 0) { // (no offset: a stake)
        // how thick is what hangs below HEAD? (a limb that is cut tapers to its last point)
        let thick = 0;
        for (let k = 0; k < 3; k++) { const n = (k + 1) % 3; if (y[k] < HEAD) thick = Math.max(thick, wood[k]); if ((y[k] < HEAD) !== (y[n] < HEAD)) thick = Math.max(thick, wood[k] + (wood[n] - wood[k]) * (HEAD - y[k]) / (y[n] - y[k])); }
        if (thick < LIMB) continue;
        yield { tree, name: 'tree limb', tri };
      } else yield { tree, name: leaf ? 'canopy' : bush ? 'shrub' : 'tree', tri };
    }
  }
}
