// Loading docks and garage mouths where the map has them: a roller door in a steel frame, rubber bumpers and a worn
// concrete apron at a dock, yellow bollards at both ends, a yellow pipe rail beside a dock; over a garage mouth a yellow
// height bar. docs/streets/service.md 2 and 8 (LOOK; sizes ESTIMATE). The door sits on the wall of the building model, nothing
// is cut into it. No numbers, no lettering.
import { bend, box, dome, lathe, level, tube, LAY } from '../kit.mjs';
import { onHojo } from '../../../src/hojo-grounds.js';
import { DATA, inTheWay, wallAt } from '../alleys.mjs';
import { frontage } from '../frontage.mjs';
import { isGarageWay } from '../../../src/questrom-walks.js';

export const id = 'loading_docks';
export const order = 29;
export const budget = 1800;
export const materials = {
  loading_docks_yellow: { color: 0xeab919, kind: 'paint', vary: 0.05 },
  loading_docks_scrape: { color: 0x8c7a42, kind: 'paint', vary: 0.1 },
  loading_docks_grey: { color: 0x9a9d9e, kind: 'metal', vary: 0.05 },
  loading_docks_red: { color: 0x8e3a30, kind: 'paint', vary: 0.05 },
  loading_docks_frame: { color: 0x55585a, kind: 'metal', vary: 0.05 },
  loading_docks_slab: { color: 0xb9b4a9, kind: 'concrete', vary: 0.06 },
};
const places = [];

export function claim(S) {
  places.length = 0;
  for (const [list, dock] of [[DATA.docks, true], [DATA.garages, false]]) for (const d of list) {
    if (onHojo(d.x, d.z, 1.5)) continue; // (its doorways are real: tools/closeup/hojo.py)
    if (!dock && isGarageWay(d.x, d.z)) continue; // (built with the house)
    const w = wallAt(S, d.x, d.z, 4); if (!w || w.L < 3.2) continue;
    const wide = Math.min(dock ? d.w || 3 : 5, w.L - 0.8), c = Math.max(wide / 2 + 0.4, Math.min(w.L - wide / 2 - 0.4, w.along)) - w.along, tx = Math.cos(w.h), tz = -Math.sin(w.h);
    // along the wall towards its end with the larger room: the wall runs either way
    let x = w.x, z = w.z; for (const k of [c, -c]) { const qx = w.x + tx * k, qz = w.z + tz * k; if (S.buildingAt(qx - w.nx * 0.3, qz - w.nz * 0.3) && !S.buildingAt(qx + w.nx * 0.5, qz + w.nz * 0.5)) { x = qx; z = qz; break; } }
    const P = (u, v) => [x + tx * u + w.nx * v, z + tz * u + w.nz * v];
    const out = 0.9 - S.collision.clearance(...P(0, 0.9), 0.5, 2); if (out > 0.02 && out < 0.6) { x += w.nx * out; z += w.nz * out; } // the wall is drawn outside its outline on the map
    if (frontage(S).doors.some((d) => Math.abs((d.x - x) * w.nx + (d.z - z) * w.nz) < 1.2 && Math.abs((d.x - x) * tx + (d.z - z) * tz) < (wide + d.w) / 2 + 0.3)) continue; // the way in stands there
    if (S.y(...P(0, 1)) < -0.001 || S.buildingAt(...P(0, 2)) || S.surface(...P(0, 1.2)) === 'sidewalk' && dock || places.some((q) => Math.hypot(q.x - x, q.z - z) < wide + 1)) continue;
    const door = (a, b) => (S.ground.cover?.openings ?? []).some((o) => Math.abs(o.x - a) < 4 && Math.hypot(o.x - a, o.z - b) < o.r + 0.6);
    const post = (u, v) => { const [a, b] = P(u, v); return !door(a, b) && !inTheWay(S, a, b, 0.12, ['service']) && S.collision.isFree(a, b, 0.2) && S.free(a, b, 0.15) ? [u, v] : null; };
    const posts = [-1, 1].map((k) => post(k * (wide / 2 + 0.3), 0.75)).filter(Boolean);
    const rail = dock ? [-1, 1].map((k) => { const u = k * (wide / 2 + 0.95); return [0.3, 1, 1.8, 2.6].every((v) => post(u, v)) ? u : null; }).find((v) => v !== null) ?? null : null;
    places.push({ x, z, h: w.h, nx: w.nx, nz: w.nz, tx, tz, wide, high: Math.min(dock ? d.h || 3.4 : 2.7, 4.5), dock, colour: d.colour, posts, rail });
    for (const [u, v] of posts) S.claim(id, ...P(u, v), 0.2, {}, { over: true });
    if (dock) S.claim(id, ...P(0, 1), 1, {}, { over: true });
  }
}

export function build(S, out) {
  for (const p of places) {
    const { wide: w, high: H } = p, skin = p.colour === 'red' ? 'loading_docks_red' : 'loading_docks_grey';
    out.stand(p.x, p.z, p.h, (o) => {
      const F = 'loading_docks_frame', n = Math.round(H / 0.2);
      for (let i = 0; i < n; i++) { const y = (H * i) / n, e = (H * (i + 1)) / n; o.quad(skin, [-w / 2, y, 0.045], [w / 2, y, 0.045], [w / 2, e - 0.02, 0.06], [-w / 2, e - 0.02, 0.06]); o.quad('gap_dark', [-w / 2, e - 0.02, 0.06], [w / 2, e - 0.02, 0.06], [w / 2, e, 0.045], [-w / 2, e, 0.045]); }
      for (const k of [1, -1]) box(o, F, 0.12, H + 0.1, 0.11, { bevel: 0.006, open: '-y -z', at: [k * (w / 2 + 0.06), 0, 0.055] });
      box(o, F, w + 0.5, 0.42, 0.34, { bevel: 0.02, open: '-z', at: [0, H, 0.17] }); // the housing of the roll
      if (p.dock) for (const k of [1, -1]) box(o, 'rubber', 0.24, 0.5, 0.1, { bevel: 0.01, open: '-z', at: [k * (w / 2 - 0.25), 0.35, 0.11] });
      else { // the height bar hangs on two short chains of flat steel
        const y = Math.min(H - 0.35, 2.25); tube(o, 'loading_docks_yellow', [[-w / 2, y, 0.42], [w / 2, y, 0.42]], 0.055, { n: 8 });
        for (let i = 1; i < 6; i += 2) tube(o, 'gap_dark', [[-w / 2 + (w * i) / 6, y, 0.42], [-w / 2 + (w * (i + 0.6)) / 6, y, 0.42]], 0.057, { n: 8, caps: '' });
        for (const k of [1, -1]) box(o, F, 0.03, H - y, 0.006, { bevel: 0, at: [k * w * 0.4, y, 0.42] });
      }
    });
    const at = (u, v, fn) => out.stand(p.x + p.tx * u + p.nx * v, p.z + p.tz * u + p.nz * v, p.h, fn);
    for (const [u, v] of p.posts) at(u, v, (o) => {
      const y = 'loading_docks_yellow', a = 0.35 + S.rand(id, p.x, u) * 0.3;
      lathe(o, y, [[0.08, 0, 'loading_docks_scrape'], [0.08, 0.05], [0.08, a, 'loading_docks_scrape'], [0.0805, a + 0.07], [0.08, 0.98], ...dome(0.08, 1.0, 0.06, 3)], { n: 12 });
      lathe(o, 'grout', [[0.17, 0], [0.15, 0.015]], { n: 10 });
    });
    if (p.rail !== null) at(p.rail, 0.3, (o) => {
      const y = 'loading_docks_yellow', L = 2.3;
      tube(o, y, bend([[0, 0, 0], [0, 1.06, 0], [0, 1.06, L], [0, 0, L]], 0.12, 3), 0.028, { n: 8 });
      tube(o, y, [[0, 0.55, 0], [0, 0.55, L]], 0.024, { n: 7, caps: '' }); tube(o, y, [[0, 0, L / 2], [0, 1.06, L / 2]], 0.024, { n: 7, caps: '' });
      for (const z of [0, L / 2, L]) lathe(o, 'loading_docks_frame', [[0.07, 0], [0.07, 0.01]], { n: 8 , at: [0, 0, z] });
    });
    if (p.dock && S.surface(p.x + p.nx, p.z + p.nz) !== 'driveway') out.at(p.x + p.nx * 0.9, p.z + p.nz * 0.9, p.h, (o) => { // the slab before the door
      const m = 'loading_docks_slab', k = 2; for (let i = 0; i < k; i++) level(o, m, (i - 0.5) * (w / 2 + 0.2), 0, w / 2 + 0.18, 1.6, LAY.sheet);
      level(o, 'gap_dark', 0, 0, 0.02, 1.6, LAY.sheet);
    });
  }
}
export const solid = () => places.flatMap((p) => {
  const at = (u, v) => ({ x: p.x + p.tx * u + p.nx * v, z: p.z + p.tz * u + p.nz * v });
  return [...p.posts.map(([u, v]) => ({ ...at(u, v), r: 0.09, top: 1.05 })), ...(p.rail === null ? [] : [{ ...at(p.rail, 1.45), h: p.h, w: 0.06, d: 2.36, top: 1.1 }]), { ...at(0, 0.03), h: p.h, w: p.wide + 0.24, d: 0.18, top: p.high }];
});
