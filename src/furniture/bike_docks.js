// Bike-share stations. An item 'dock' is one dock: +z is the side the bike stands on. 'dockpay' the pay post,
// 'dockmap' the map panel, 'dockplate' the plates under one row (it.n docks, each).
import * as K from '../../tools/streets/kit.mjs';
export const id = 'bike_docks';
export const materials = { bike_docks_silver: { color: 0x9ba0a4, kind: 'metal', vary: 0.03 }, bike_docks_plate: { color: 0x3a3d41, kind: 'metal', vary: 0.03 } };
export const PITCH = 0.7625;
export const types = {
  dock: { size: 0.2, solid: [0.12, 0.12, 0.8], mid(o) { K.box(o, 'bike_docks_silver', 0.2, 0.8, 0.2, { bevel: 0 }); }, far(o) { K.box(o, 'bike_docks_silver', 0.2, 0.8, 0.2, { bevel: 0 }); } },
  dockplate: { size: 0, solid: null, each: true, mid(o, v, it) { K.box(o, 'bike_docks_plate', it.n * PITCH, 0.04, 0.91, { bevel: 0 }); } },
  dockpay: { size: 0.3, solid: [0.22, 0.15, 2], mid(o) { K.box(o, 'bike_docks_silver', 0.44, 2, 0.3, { bevel: 0 }); K.box(o, 'bike_docks_silver', 0.07, 1.4, 0.07, { bevel: 0, at: [0, 2, 0] }); }, far(o) { K.box(o, 'bike_docks_silver', 0.44, 2, 0.3, { bevel: 0 }); } },
};
/** Stations of the live list that the city's list lacks (docs/streets/furniture.md section 4). */
const MORE = [[19, -1299, -357], [15, -1162, 457], [15, 987, 466]];
export function stations(P) { const l = (P.R?.docks ?? []).map((d) => ({ x: d.x, z: d.z, n: d.n })); for (const [n, x, z] of MORE) if (!l.some((d) => Math.hypot(d.x - x, d.z - z) < 60)) l.push({ x, z, n }); return l; }
export function place(P) {
  for (const s of stations(P)) {
    let best = null; const n = Math.min(s.n, 27);
    for (let d = 0; d <= 26 && !best; d += 1) for (let k = 0; k < (d ? 16 : 1) && !best; k++) {
      const x = s.x + Math.cos((k * Math.PI) / 8) * d, z = s.z + Math.sin((k * Math.PI) / 8) * d, r = P.street(x, z); if (!r) continue;
      const h = P.headingOf(x - r.x, z - r.z), L = n * PITCH + 1.6, [cx, cz] = P.local(x, z, h, 0.8, 0.5);
      if (P.room(cx, cz, h, L, 1.9, { walkOk: false, apart: 0.2 })) best = { x, z, h };
    }
    P.tally('station', best); if (!best) continue;
    const at = (a, b) => P.local(best.x, best.z, best.h, a, b), id2 = P.items.length;
    P.addBox('dockplate', ...at(0, 0.3), best.h, 0, n * PITCH, 0.91, { n, station: id2 });
    for (let k = 0; k < n; k++) P.add('dock', ...at((k - (n - 1) / 2) * PITCH, 0), best.h, 0, { station: id2 });
    P.add('dockpay', ...at((n / 2) * PITCH + 0.5, 0), best.h, 0, { station: id2 });
  }
}
