// The street kit: shapes for the parts in tools/streets/parts. docs/streets/KIT.md explains and shows them.
// o is what out.at() / out.stand() hand to their callback. Metres; +x along the kerb, +y up, +z away from
// the road. Materials by name (src/street-materials.js). Each shape says what it costs in triangles.

/** Heights of things that lie in the paving, above it. Two pieces that overlap never share one. */
export const LAY = { sheet: 0.004, ring: 0.007, lid: 0.010, relief: 0.013, most: 0.020 };

const TAU = Math.PI * 2;
/** n points round a circle, counter-clockwise seen from above (from +x towards -z). */
export const circle = (r, n, turn = 0) => Array.from({ length: n }, (_, i) => { const a = turn + (i / n) * TAU; return [r * Math.cos(a), -r * Math.sin(a)]; });

/** A flat ring at height y with a bevelled outer edge down to the paving. 4 n triangles (2 n without edge). */
export function ring(o, mat, r0, r1, { y = LAY.ring, n = 16, edge = 0.004 } = {}) {
  const a = circle(r0, n), b = circle(r1, n), c = circle(r1 + edge, n);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    o.quad(mat, [a[i][0], y, a[i][1]], [b[i][0], y, b[i][1]], [b[j][0], y, b[j][1]], [a[j][0], y, a[j][1]]);
    if (edge) o.quad(mat, [b[i][0], y, b[i][1]], [c[i][0], 0, c[i][1]], [c[j][0], 0, c[j][1]], [b[j][0], y, b[j][1]]);
  }
}
/** A level round plate. n - 2 triangles. uv: metres from its middle, so the shader can draw studs. */
export function disc(o, mat, r, { y = LAY.lid, n = 16 } = {}) {
  o.poly(mat, circle(r, n).map(([x, z]) => [x, y, z]));
}
/** A blank round cover: iron ring, dark gap, lid, two lifting holes. About 84 triangles at n = 16. */
export function lid(o, r = 0.33, { mat = 'cast_iron_lid', rim = 'cast_iron', n = 16, holes = 2 } = {}) {
  ring(o, rim, r, r + 0.045, { n });
  disc(o, 'gap_dark', r, { n, y: LAY.sheet });
  disc(o, mat, r - 0.008, { n });
  for (let k = 0; k < holes; k++) o.put([(k ? -1 : 1) * r * 0.72, 0, 0], null, () => disc(o, 'gap_dark', 0.018, { n: 6, y: LAY.relief }));
}
