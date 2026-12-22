// Views of a thing for tools/shoot.cjs: prints name='view=street&..' arguments for a camera that stands
// in the open, dist metres from (x, z), looking at height y there.
//   node tools/look_at.mjs name:x,z,y,dist[,hour] ...      (used as: node tools/shoot.cjs 4201 out $(node tools/look_at.mjs a:10,20,5,8))
import { createSite } from './streets/site.mjs';
const S = await createSite();
for (const a of process.argv.slice(2)) {
  const [name, v] = a.split(':'), [x, z, y, d, hour = 13, side = 0] = v.split(',').map(Number);
  let best = null;
  for (let k = 0; k < 24; k++) {
    const t = (side * Math.PI) / 180 + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * (Math.PI / 12), cx = x + Math.sin(t) * d, cz = z + Math.cos(t) * d;
    if (!S.collision.isFree(cx, cz, 0.6)) continue;
    let clear = true; for (let s = 1; s < d - 0.8 && clear; s += 0.7) clear = S.collision.isFree(cx + ((x - cx) * s) / d, cz + ((z - cz) * s) / d, 0.15);
    if (clear) { best = [cx, cz]; break; }
  }
  if (!best) { console.error(`${name}: no open place ${d} m from it`); continue; }
  const [lng, lat] = S.fromWorld(...best), yaw = (Math.atan2(-(x - best[0]), -(z - best[1])) * 180) / Math.PI, pitch = (Math.atan2(y - 1.65, d) * 180) / Math.PI;
  console.log(`${name}=view=street&lng=${lng.toFixed(7)}&lat=${lat.toFixed(7)}&yaw=${yaw.toFixed(1)}&eye=1.65&pitch=${pitch.toFixed(1)}&hour=${hour}`);
}
