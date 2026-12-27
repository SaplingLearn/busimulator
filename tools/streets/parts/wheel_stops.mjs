// Wheel stops at the head of parking bays: a bar of precast concrete 1.75 m long, 0.12 m high, in about half the lots and
// only where a wall, a lawn, a fence or a walk lies ahead of the bay (sizes and share ESTIMATE). Some were pushed askew.
// Too low to stop anybody: no solid.
import { box } from '../kit.mjs';

export const id = 'wheel_stops';
export const order = 71; // after bay_lines
export const budget = 700;
export const materials = { wheel_stops_concrete: { color: 0xb0aca2, kind: 'concrete', vary: 0.12 }, wheel_stops_yellow: { color: 0xc9a94a, kind: 'concrete', vary: 0.12 } };
const HEAD = 2.02; // m from the bay's middle: under the bumper, ahead of the tyres

export function claim(S) {
  const lines = S.claimed('bay_lines');
  for (const q of S.ground.cover?.stalls ?? []) {
    if (S.rand(id, Math.floor(q.x / 55), Math.floor(q.z / 55), 'lot') > 0.52) continue;
    const s = Math.sin(q.h), c = Math.cos(q.h), at = (v) => [q.x + s * v, q.z + c * v], ahead = [3.0, 3.6].some((v) => { const [x, z] = at(v), on = S.surface(x, z); return on === 'building' || on === 'path' || on === 'sidewalk' || on === 'grass' || (on === 'base' && S.cover(x, z) !== 'lot') || !S.collision.isFree(x, z, 0.2); });
    const [bx, bz] = at(HEAD), across = lines.some((l) => Math.hypot(bx - l.x, bz - l.z) < 1.9); // another row's line under it
    if (ahead && !across && S.rand(id, q.x, q.z, 'there') < 0.88) S.claim(id, ...at(HEAD), 0.2, { h: q.h, yellow: S.rand(id, Math.floor(q.x / 55), Math.floor(q.z / 55), 'paint') < 0.25 }, { over: true });
  }
}
export function build(S, out) {
  for (const p of S.claimed(id)) {
    const r = S.rand(id, p.x, p.z, 'turn'), turn = r < 0.12 ? (r / 0.12 - 0.5) * 0.35 : (r - 0.56) * 0.04;
    out.stand(p.x, p.z, p.h + turn, (o) => box(o, p.yellow ? 'wheel_stops_yellow' : 'wheel_stops_concrete', 1.75, 0.12, 0.15, { bevel: 0.025, edges: 'top', open: '-y' }));
  }
}
