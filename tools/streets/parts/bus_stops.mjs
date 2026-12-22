// The post at a bus stop from close by: sleeve and foot, the straps of the plate, a rim round the yellow disc, a plain bus in black
// on the plate, a small blank timetable case at reading height. The post and its plates are drawn by src/bus-stops.js.
import { lathe, foot, clamp, box, circle } from '../kit.mjs';
import { BUS_POST as P } from '../../../src/bus-stops.js';
import { stops } from './bus_shelters.mjs';

export const id = 'bus_stops';
export const order = 71;
export const budget = 500;
export const materials = { bus_stops_post: { color: 0x9aa0a2, kind: 'metal', vary: 0.04 }, bus_stops_yellow: { color: 0xe8b32c, kind: 'sheeting', vary: 0.03 }, bus_stops_ink: { color: 0x17181a, kind: 'sheeting', vary: 0 }, bus_stops_white: { color: 0xe9ebe8, kind: 'sheeting', vary: 0.02 } };

export function claim(S) { for (const p of stops(S)) S.claim(id, p.x, p.z, 0.2, { h: p.h }, { over: true }); }
export function build(S, out) {
  for (const p of stops(S)) out.stand(p.x, p.z, p.h, (o) => {
    foot(o, { r: 0.075, bolts: 0, mat: 'bus_stops_post' }); lathe(o, 'bus_stops_post', [[P.r + 0.012, 0.03], [P.r + 0.012, 0.24], [P.r + 0.003, 0.25]], { n: 8, cap: false });
    for (const y of [P.plate.y - 0.16, P.plate.y + 0.16, P.height - 0.03]) clamp(o, P.r, { h: 0.025, n: 8, lug: false, at: [0, y, 0] });
    for (const e of [1, -1]) o.put([e * (P.r + 0.0135), 0, 0], [0, e * Math.PI / 2, 0], () => { // a face of the plate, +z out
      const w = P.plate.w / 2, h = P.plate.h / 2, y = P.plate.y, q = (m, x0, x1, y0, y1, z = 0.001) => o.quad(m, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);
      q('bus_stops_ink', -w, w, y - h, y + h); q('bus_stops_white', -w + 0.008, w - 0.008, y - h + 0.008, y + h - 0.008, 0.002);
      q('bus_stops_ink', -0.105, 0.105, y - 0.07, y + 0.07, 0.0035);                             // the bus, seen from the side
      for (const x of [-0.07, -0.0, 0.07]) q('bus_stops_white', x - 0.026, x + 0.026, y + 0.005, y + 0.05, 0.005);
      for (const x of [-0.062, 0.062]) o.poly('bus_stops_ink', circle(0.024, 8).map(([a, b]) => [x + a, y - 0.075 - b, 0.0045]));
      const n = 12, R = P.disc, c = circle(R, n), i = circle(R - 0.016, n), yy = P.height + 0.12; // the rim of the disc
      for (let k = 0; k < n; k++) { const j = (k + 1) % n; o.quad('bus_stops_ink', [i[k][0], yy - i[k][1], 0.0015], [c[k][0], yy - c[k][1], 0.0015], [c[j][0], yy - c[j][1], 0.0015], [i[j][0], yy - i[j][1], 0.0015]); }
    });
    // the timetable case, to the side people stand on
    box(o, 'signal_black', 0.24, 0.36, 0.03, { bevel: 0.004, open: '', at: [0, 1.28, P.r + 0.018] });
    o.quad('bus_stops_white', [-0.1, 1.31, P.r + 0.035], [0.1, 1.31, P.r + 0.035], [0.1, 1.61, P.r + 0.035], [-0.1, 1.61, P.r + 0.035]);
  });
}

export const solid = (S) => stops(S).map((p) => ({ x: p.x, z: p.z, r: 0.06, top: P.height }));
