// Two small maps of the campus for the look test, worked out at load from the data the game has:
//   lookField  1 m a pixel: r metres to the nearest carriageway (below 0 on it), g metres to a building.
//              The kerb line and the gutter come from r, the shade beside walls from g.
//   lookLamps  2 m a pixel: the light of every street and path lamp on the ground. One texture read in
//              place of 1,000 lights or of light discs laid over the paving.
import * as THREE from 'three';
import { FANCY, LAMP_MAX, lookUniforms } from './look.js';
import { toWorld } from './frame.js';

const REACH = 12;
export function bakeFields(data, footprints, heads) {
  if (!FANCY) return;
  const { minX, maxX, minZ, maxZ } = data.bounds, w = Math.ceil(maxX - minX), h = Math.ceil(maxZ - minZ);
  const road = new Float32Array(w * h).fill(REACH), wall = new Float32Array(w * h).fill(REACH * 2);
  const seg = (out, ax, az, bx, bz, half, reach) => {
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9, m = half + reach;
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - m - minX)), x1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx) + m - minX));
    const z0 = Math.max(0, Math.floor(Math.min(az, bz) - m - minZ)), z1 = Math.min(h - 1, Math.ceil(Math.max(az, bz) + m - minZ));
    for (let r = z0; r <= z1; r++) for (let c = x0; c <= x1; c++) {
      const px = c + 0.5 + minX - ax, pz = r + 0.5 + minZ - az, t = Math.max(0, Math.min(1, (px * dx + pz * dz) / L2));
      const d = Math.sqrt((px - t * dx) ** 2 + (pz - t * dz) ** 2) - half, i = r * w + c;
      if (d < out[i]) out[i] = d;
    }
  };
  for (const r of data.roads) {
    if ((r.l ?? 0) !== 0 || r.k === 'service') continue;
    for (let i = 0; i + 3 < r.pts.length; i += 2) seg(road, r.pts[i], r.pts[i + 1], r.pts[i + 2], r.pts[i + 3], r.w / 2, REACH);
  }
  for (const f of footprints) for (const ring of f.rings) {
    const p = ring.map(([lng, lat]) => toWorld(lng, lat));
    for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; seg(wall, a[0], a[1], b[0], b[1], 0, REACH); }
  }
  const px = new Uint16Array(w * h * 2), half = THREE.DataUtils.toHalfFloat;
  for (let i = 0; i < w * h; i++) { px[i * 2] = half(road[i]); px[i * 2 + 1] = half(wall[i]); }
  const field = new THREE.DataTexture(px, w, h, THREE.RGFormat, THREE.HalfFloatType);
  field.magFilter = field.minFilter = THREE.LinearFilter; field.needsUpdate = true;
  lookUniforms.lookField.value = field;
  lookUniforms.lookBox.value.set(minX, minZ, 1 / w, 1 / h);

  const S = 2, lw = Math.ceil(w / S), lh = Math.ceil(h / S), sum = new Float32Array(lw * lh * 3), c = new THREE.Color();
  for (const L of heads) {
    if (!L.pool) continue;
    const path = L.y < 4.5, y = Math.max(2.2, L.y), top = path ? 3.0 : 3.4, far = path ? 16 : 30;
    c.setHex(path ? 0xffcf98 : 0xf6f1e8);
    const x0 = Math.max(0, Math.floor((L.x - far - minX) / S)), x1 = Math.min(lw - 1, Math.ceil((L.x + far - minX) / S));
    const z0 = Math.max(0, Math.floor((L.z - far - minZ) / S)), z1 = Math.min(lh - 1, Math.ceil((L.z + far - minZ) / S));
    for (let r = z0; r <= z1; r++) for (let q = x0; q <= x1; q++) {
      const d2 = ((q + 0.5) * S + minX - L.x) ** 2 + ((r + 0.5) * S + minZ - L.z) ** 2;
      if (d2 > far * far) continue;
      const e = top * y ** 3 / (y * y + d2) ** 1.5 * (1 - d2 / (far * far)), i = (r * lw + q) * 3;
      sum[i] += c.r * e; sum[i + 1] += c.g * e; sum[i + 2] += c.b * e;
    }
  }
  const lp = new Uint8Array(lw * lh * 4);
  for (let i = 0; i < lw * lh; i++) for (let k = 0; k < 3; k++) lp[i * 4 + k] = Math.min(255, Math.round(255 * Math.sqrt(sum[i * 3 + k] / LAMP_MAX)));
  const lamps = new THREE.DataTexture(lp, lw, lh, THREE.RGBAFormat);
  lamps.magFilter = lamps.minFilter = THREE.LinearFilter; lamps.needsUpdate = true;
  lookUniforms.lookLamps.value = lamps;
}
