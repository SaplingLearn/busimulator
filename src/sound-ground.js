// What is underfoot outdoors, and what stands near by that can be heard: trees (their leaves, the birds in them) and the river. Pure.
import { areaIndex } from './ground-paving.js';
import { onBrick } from './questrom-walks.js';

const CELL = 18, LEAVES = 14; // m; trees in the nine cells round one that make it full of leaves
export function createSoundGround({ data, trees = [], surface = null }) {
  const A = data?.areas ?? {}, K = data?.cover?.areas ?? {}, green = areaIndex([A.grass ?? [], A.wood ?? [], A.pitch ?? [], A.yard ?? [], K.lawn ?? [], K.wood ?? []]), gravel = areaIndex([K.gravel ?? []]), brick = areaIndex([K.brick ?? []]), water = areaIndex([A.water ?? []]);
  const ways = []; for (const p of data?.paths ?? []) for (let i = 0; i + 3 < p.pts.length; i += 2) ways.push(p.pts[i], p.pts[i + 1], p.pts[i + 2], p.pts[i + 3], (p.w ?? 2) / 2);
  const W = Float32Array.from(ways), bank = [];
  for (const [r] of A.water ?? []) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const l = Math.hypot(r[i] - r[j], r[i + 1] - r[j + 1]), m = Math.max(1, Math.round(l / 12)); for (let q = 0; q < m; q++) bank.push(r[j] + ((r[i] - r[j]) * q) / m, r[j + 1] + ((r[i + 1] - r[j + 1]) * q) / m); }
  const B = Float32Array.from(bank); let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const t of trees) { x0 = Math.min(x0, t.x); x1 = Math.max(x1, t.x); z0 = Math.min(z0, t.z); z1 = Math.max(z1, t.z); }
  const nx = trees.length ? Math.ceil((x1 - x0) / CELL) + 1 : 0, nz = trees.length ? Math.ceil((z1 - z0) / CELL) + 1 : 0, many = new Uint16Array(nx * nz); for (const t of trees) many[Math.floor((t.z - z0) / CELL) * nx + Math.floor((t.x - x0) / CELL)]++;
  const onWay = (x, z) => { for (let i = 0; i < W.length; i += 5) { const ax = W[i], az = W[i + 1], ex = W[i + 2] - ax, ez = W[i + 3] - az, h = W[i + 4], dx = x - ax, dz = z - az; if (Math.abs(dx) > Math.abs(ex) + h || Math.abs(dz) > Math.abs(ez) + h) continue; const L = ex * ex + ez * ez, u = L ? Math.min(1, Math.max(0, (dx * ex + dz * ez) / L)) : 0, a = dx - ex * u, b = dz - ez * u; if (a * a + b * b < h * h) return true; } return false; };
  return {
    /** pave, brick, grass or gravel. Asked at each step only. */
    under(x, z) { if (surface && surface.surfaceY(x, z) < -0.04) return 'pave'; if (onBrick(x, z) || brick(x, z)) return 'brick'; if (green(x, z)) return onWay(x, z) ? 'pave' : 'grass'; return gravel(x, z) ? 'gravel' : 'pave'; },
    /** 0 no tree about .. 1 under many. */
    leaves(x, z) { const i = Math.floor((x - x0) / CELL), j = Math.floor((z - z0) / CELL); let n = 0; for (let b = j - 1; b < j + 2; b++) for (let a = i - 1; a < i + 2; a++) if (a >= 0 && b >= 0 && a < nx && b < nz) n += many[b * nx + a] * (a === i && b === j ? 2 : 1); return Math.min(1, n / LEAVES); },
    overWater: (x, z) => water(x, z),
    /** The nearest point of a bank: out.x, .z, .d. */
    river(x, z, out) { let d = Infinity, k = -1; for (let i = 0; i < B.length; i += 2) { const q = (B[i] - x) ** 2 + (B[i + 1] - z) ** 2; if (q < d) { d = q; k = i; } } out.d = Math.sqrt(d); if (k >= 0) { out.x = B[k]; out.z = B[k + 1]; } return out; },
  };
}
