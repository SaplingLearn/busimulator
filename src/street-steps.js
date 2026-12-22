// The campus stairs under a walker's feet. The ground of the campus is flat, so a flight cannot climb:
// each tread is a low wedge, `rise` high at its nose and level with the paving at its back, between two
// low side walls. From below one sees real risers, from above real noses. The pieces come from the
// part that draws them (tools/streets/parts/steps_rails.mjs, in the head of streets-close.bin), so what
// is seen and what is stood on are the same. Pure: no three.js, the bake and the robot read it too.
//
//   floor = stepFloor(pieces)      pieces: [{ x, z (middle of the lowest edge), h (+z is up the flight), n, tread, rise, w, side, wall }]
//   floor(x, z)                    metres above the paving, 0 beside the stairs

export const BACK = 0.012; // m: how much of a tread is left at its back
const CELL = 8;

export function stepFloor(pieces) {
  const cells = new Map();
  for (const p of pieces ?? []) {
    const q = { ...p, C: Math.cos(p.h), S: Math.sin(p.h), L: p.n * p.tread, half: p.w / 2 }, r = q.half + p.side;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [a, b] of [[-r, 0], [r, 0], [-r, q.L], [r, q.L]]) { const x = p.x + a * q.C + b * q.S, z = p.z - a * q.S + b * q.C; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) { const k = i * 100003 + j, l = cells.get(k); if (l) l.push(q); else cells.set(k, [q]); }
  }
  return (x, z) => {
    const list = cells.get(Math.floor(x / CELL) * 100003 + Math.floor(z / CELL));
    if (list) for (let i = 0; i < list.length; i++) {
      const q = list[i], dx = x - q.x, dz = z - q.z, v = dx * q.S + dz * q.C;
      if (v < 0 || v >= q.L) continue;
      const u = Math.abs(dx * q.C - dz * q.S);
      if (u < q.half) { const f = (v / q.tread) % 1; return q.rise + (BACK - q.rise) * f; }
      if (u < q.half + q.side) return q.wall;
    }
    return 0;
  };
}
