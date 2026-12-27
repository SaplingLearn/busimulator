// The sheet of painted things that furnish the rooms behind ground-floor windows: what is on it and where.
//
// public/models/rooms.png is painted by tools/bake_rooms.mjs (npm run rooms) from flat shapes; src/room-kits.js says which
// things stand where in which room, and src/building-glass.js draws them. No photographs, no lettering, no brands.
//
// [name, width, height, versions]: metres. Versions lie side by side. Pure: runs under node.
export const SHEET = { w: 2048, h: 1632, scale: 100, pad: 6, url: '/models/rooms.png' };
export const THINGS = [
  // what covers a wall, or repeats along a counter: made to join up with itself
  ['goods', 2.4, 2.1, 2], ['fridge', 2.4, 2.1, 1], ['books', 2.4, 2.1, 2], ['packets', 2.4, 2.1, 1], ['wear', 2.4, 2.1, 2], ['shoes', 2.4, 2.1, 1],
  ['homeware', 2.4, 2.1, 1], ['workshop', 2.4, 2.1, 1], ['cafewall', 2.4, 2.9, 1], ['ovenwall', 2.4, 2.9, 1], ['bottles', 2.4, 2.9, 1],
  ['dining', 2.4, 2.6, 2], ['slats', 2.4, 2.6, 1], ['mirrors', 2.4, 2.4, 1], ['stations', 1.6, 2.4, 1], ['binders', 2.4, 2.1, 1],
  ['counter', 2.4, 1.05, 4], ['settle', 2.4, 1.1, 1], ['gondola', 1.8, 1.4, 2], ['teller', 1.8, 2.3, 1],
  // things on a wall
  ['lifts', 3.2, 2.5, 1], ['mail', 1.6, 1.5, 1], ['art', 1.5, 1.1, 4], ['board', 2.0, 1.2, 2], ['door', 1.0, 2.15, 2],
  // things that stand about: nothing round them
  ['produce', 1.6, 1.0, 1], ['till', 0.55, 0.5, 2], ['machine', 0.95, 0.6, 1], ['cakes', 1.5, 0.42, 1], ['pots', 1.2, 0.7, 2],
  ['set', 1.7, 0.92, 2], ['chairs', 1.7, 0.92, 2], ['stool', 0.42, 0.78, 2], ['sofa', 1.9, 0.82, 3], ['armchair', 0.85, 0.82, 2], ['plant', 1.0, 1.8, 3],
  ['rail', 1.6, 1.55, 3], ['mannequin', 0.72, 1.85, 4], ['piles', 1.5, 0.98, 2], ['pendant', 0.5, 1.1, 3], ['lamp', 0.5, 1.6, 1],
  ['person', 0.78, 1.8, 6], ['keeper', 0.78, 1.8, 4], ['seated', 0.8, 1.32, 4],
  ['treadmill', 0.95, 1.5, 1], ['weights', 1.8, 1.15, 1], ['runner', 0.95, 2.1, 2], ['salon', 0.8, 1.15, 2], ['bike', 1.75, 1.08, 3],
  ['desk', 1.6, 1.25, 2], ['parcel', 0.7, 0.75, 2],
  ['car', 1.86, 1.48, 4], ['column', 0.6, 2.4, 1],
  // seen from above
  ['tabletop', 0.8, 0.8, 2], ['tablelong', 1.6, 0.8, 1], ['rug', 2.4, 1.6, 2],
];

/** name -> { u, v, w, h: the first version in the sheet, pixels; step: from one version to the next; n; width, height: metres } */
export const PLACES = (() => {
  const { w: W, scale, pad } = SHEET, out = {};
  const all = THINGS.map(([name, width, height, n]) => ({ name, width, height, n, w: Math.round(width * scale), h: Math.round(height * scale) }));
  // shelves of the same height, the tallest first; whatever still fits goes on an open one
  const rows = [];
  let y = 0;
  for (const t of [...all].sort((a, b) => b.h - a.h || b.w * b.n - a.w * a.n || (a.name < b.name ? -1 : 1))) {
    const step = t.w + 2 * pad, need = step * t.n;
    if (need > W) throw new Error(`rooms sheet: ${t.name} is wider than the sheet`);
    let row = rows.find((r) => r.x + need <= W && r.h >= t.h + 2 * pad);
    if (!row) { rows.push(row = { x: 0, y, h: t.h + 2 * pad }); y += row.h; }
    out[t.name] = { u: row.x + pad, v: row.y + pad, w: t.w, h: t.h, step, n: t.n, width: t.width, height: t.height };
    row.x += need;
  }
  out.used = y;
  return out;
})();
