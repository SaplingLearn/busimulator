// Weeds: in the open joint behind the kerb stone (baystate.md section 2), at the foot of walls, along the fences of the
// railway. Low rosettes and tufts, a taller one now and then. Ivy ON walls is not here: no source says on which walls,
// and the wall's windows are not known to the bake. Ground ivy is in front_gardens.
import { leaf, tuft } from '../plants.mjs';
import { frontage } from '../frontage.mjs';
import { rand } from '../site.mjs';

export const id = 'ivy_weeds';
export const order = 80;
export const loose = 3; // gives way where something else lies or a cell is full (tidy in bake.mjs)
export const budget = 700;
export const materials = {
  ivy_weeds_green: { color: 0x64824a, kind: 'leaf', vary: 0.18 },
  ivy_weeds_pale: { color: 0x93a263, kind: 'leaf', vary: 0.16 },
  ivy_weeds_dry: { color: 0xb09a62, kind: 'leaf', vary: 0.16 },
};
const M = ['ivy_weeds_green', 'ivy_weeds_pale'], DRY = ['ivy_weeds_pale', 'ivy_weeds_dry'];
/** A weed of height h: a rosette of leaves, the taller ones with stalks [14 to 20]. */
function weed(o, v, h) {
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + rand('weed', v, i), t = 0.4 + 0.5 * rand('weed', v, i, 't'), s = 0.05 + 0.04 * rand('weed', v, i, 's'); leaf(o, M[i % 2], [Math.cos(a) * s * 0.7, 0.02 + 0.02 * t, Math.sin(a) * s * 0.7], [-Math.cos(a) * t * 0.6, 1, -Math.sin(a) * t * 0.6], s, -a, 0.4); }
  if (h > 0.12) tuft(o, v & 1 ? DRY : M, v, h, 0.03);
}
export function build(S, out) {
  const at = (x, z, big) => { if (S.buildingAt(x, z)) return; const q = S.rand(id, x, z, 'v'), v = Math.floor(q * 5), h = big ? 0.12 + 0.24 * q * q : 0.05 + 0.07 * q; out.stand(x, z, Math.floor(q * 97) % 12 * Math.PI / 6, (o) => (q < 0.45 && !big ? tuft(o, q < 0.15 ? DRY : M, v, h, 0.025) : weed(o, v, h))); };
  for (const kerb of S.kerbs) { // the joint behind the kerb stone
    if (kerb.layer !== 0 || kerb.length < 6 || kerb.kind !== 'street') continue;
    S.along(kerb, 0.9, ({ x, z, nx, nz, gap }) => {
      // in stretches, not evenly
      if (gap || S.rand(id, Math.round(x / 9), Math.round(z / 9)) > (kerb.avenue ? 0.35 : 0.6) || S.rand(id, x, z) > 0.2) return;
      const px = x + nx * 0.165, pz = z + nz * 0.165; if (S.zone(x, z) === 'far' || S.y(px, pz) !== 0 || S.surface(px, pz) !== 'sidewalk' || !S.free(px, pz, 0.05)) return;
      at(px, pz, false);
    }, 0.4);
  }
  const F = frontage(S);
  for (const w of S.walls) { // the foot of walls
    if (S.zone((w.ax + w.bx) / 2, (w.az + w.bz) / 2) === 'far') continue;
    S.along(w, 1.3, ({ x, z, nx, nz }) => {
      if (S.rand(id, x, z, 'w') > 0.22) return;
      const px = x + nx * 0.06, pz = z + nz * 0.06; if (S.y(px, pz) !== 0 || F.blocked(px + nx * 0.12, pz + nz * 0.12, 0.1) || S.buildingAt(px + nx * 0.05, pz + nz * 0.05)) return;
      if (F.doors.some((d) => Math.abs(d.x - x) + Math.abs(d.z - z) < d.w / 2 + 0.8)) return;
      at(px, pz, S.rand(id, x, z, 'b') < 0.3);
    }, 0.6);
  }
  for (const w of S.transit.walls ?? []) { // the railway's fences, on the walk's side
    const L = Math.hypot(w.bx - w.ax, w.bz - w.az); if (L < 3) continue; const nx = -(w.bz - w.az) / L, nz = (w.bx - w.ax) / L;
    for (let t = 0.5; t < L; t += 1.4) for (const s of [-1, 1]) {
      const x = w.ax + ((w.bx - w.ax) * t) / L + nx * s * 0.12, z = w.az + ((w.bz - w.az) * t) / L + nz * s * 0.12;
      if (S.rand(id, x, z, 'f') > 0.3 || !['base', 'grass', 'sidewalk'].includes(S.surface(x, z)) || S.y(x, z) !== 0) continue;
      at(x, z, true);
    }
  }
}
