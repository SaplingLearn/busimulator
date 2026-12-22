// The vertices of every tree from what each tree is (src/trees-landscape.js trees_landscape_plan): the
// same as ground.js buildTrees() makes one tree at a time. No three.js here: src/world-worker.js runs
// it, because 3,900 trees are 1.2 MB to download as vertices and 60 KB as a plan.

export const TL_FORM = { round: 0, vase: 1, column: 2, small: 3 };

/** The unit canopy (radius 1, centred) bent into a form. Writes out.x/y/z (before radius). */
export function trees_landscape_canopyVertex(form, x, y, z, sy, out) {
  if (form === TL_FORM.vase) {
    // narrow where the limbs leave the trunk, widest at the top: the elm / zelkova type
    const s = 0.55 + 0.6 * (y + 1) / 2;
    out.x = x * s; out.y = y * sy; out.z = z * s;
  } else if (form === TL_FORM.column) {
    out.x = x * 0.5; out.y = y * sy; out.z = z * 0.5;
  } else if (form === TL_FORM.small) {
    out.x = x * 1.05; out.y = y * sy; out.z = z * 1.05;
  } else {
    out.x = x; out.y = y * sy; out.z = z;
  }
  return out;
}

/**
 * @param plan   the tree plan's arrays
 * @param order  tree numbers, cell by cell; cells: how many trees each cell has
 * @param units  { trunk, canopy, far, trunkNormal, canopyNormal, farNormal }: triangle lists, xyz
 * @param trunkColor [r, g, b] linear
 * @returns {{ position: Float32Array, normal: Int16Array, color: Float32Array }}  per cell trunks, canopies,
 *          far canopies; normal has four numbers a vertex
 */
export function mergeTrees(plan, order, cells, units, trunkColor) {
  const parts = [[units.trunk, units.trunkNormal, true], [units.canopy, units.canopyNormal, false], [units.far, units.farNormal, false]];
  const total = order.length * parts.reduce((s, p) => s + p[0].length / 3, 0);
  const position = new Float32Array(total * 3), normal = new Int16Array(total * 4), color = new Float32Array(total * 3);
  const bent = { x: 0, y: 0, z: 0 };
  let v = 0;
  for (let c = 0, first = 0; c < cells.length; first += cells[c], c++) {
    for (const [unit, unitNormal, trunk] of parts) {
      for (let k = first; k < first + cells[c]; k++) {
        const i = order[k], half = plan.yaw[i] / 2, qy = Math.sin(half), qw = Math.cos(half);
        const cos = 1 - qy * (qy + qy), sin = qw * (qy + qy);
        const radius = plan.radius[i], sy = plan.sy[i];
        const sx = trunk ? plan.girth[i] : radius, h = trunk ? plan.trunkH[i] + radius * Math.min(sy, 1.2) * 0.4 : radius;
        const y0 = trunk ? 0 : plan.trunkH[i] + radius * sy * 0.8; // trees_landscape_canopyY
        const e0 = cos * sx, e2 = -sin * sx, e8 = sin * sx, e10 = cos * sx, x0 = plan.x[i], z0 = plan.z[i];
        const r = trunk ? trunkColor[0] : plan.color[i * 3], g = trunk ? trunkColor[1] : plan.color[i * 3 + 1], b = trunk ? trunkColor[2] : plan.color[i * 3 + 2];
        for (let u = 0; u < unit.length; u += 3, v++) {
          let x = unit[u], y = unit[u + 1], z = unit[u + 2];
          if (!trunk) { trees_landscape_canopyVertex(plan.form[i], x, y, z, sy, bent); x = bent.x; y = bent.y; z = bent.z; }
          position[v * 3] = e0 * x + e8 * z + x0; position[v * 3 + 1] = h * y + y0; position[v * 3 + 2] = e2 * x + e10 * z + z0;
          const nx = unitNormal[u] / sx, ny = unitNormal[u + 1] / h, nz = unitNormal[u + 2] / sx;
          const L = 32767 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
          normal[v * 4] = Math.round((cos * nx + sin * nz) * L); normal[v * 4 + 1] = Math.round(ny * L); normal[v * 4 + 2] = Math.round((cos * nz - sin * nx) * L);
          color[v * 3] = r; color[v * 3 + 1] = g; color[v * 3 + 2] = b;
        }
      }
    }
  }
  return { position, normal, color };
}
