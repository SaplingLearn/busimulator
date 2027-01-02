// Reads public/interiors/*.bin (written by tools/interiors/_format.py; docs/plan-interiors.md, "File
// formats"). No DOM and no three.js: tools/test_interiors.mjs runs it under node.

/** What is behind an opening without a second room: the street, or the building next door. */
export const OUTDOORS = -1, NEXT = -2;
const KINDS = ['open', 'door', 'entry', 'window', 'lift', 'shut'];

async function gunzip(buffer) {
  const head = new Uint8Array(buffer, 0, 2);
  if (head[0] !== 0x1f || head[1] !== 0x8b) return buffer; // a server may have unpacked it already
  return new Response(new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

/** { json, cols: { name: Uint8Array } } of a file. */
export async function unpack(buffer, magic) {
  const raw = await gunzip(buffer);
  const bytes = new Uint8Array(raw);
  if (String.fromCharCode(...bytes.subarray(0, 4)) !== magic) throw new Error(`interiors: not a ${magic} file`);
  const n = new DataView(raw).getUint32(4, true);
  const json = JSON.parse(new TextDecoder().decode(bytes.subarray(8, 8 + n)));
  const cols = {};
  let at = 8 + n;
  for (const [name, size] of json.cols) { cols[name] = bytes.subarray(at, at + size); at += size; }
  return { json, cols };
}

const u16 = (b, n, i) => b[i] | b[n + i] << 8;
const unzig = (x) => (x >> 1) ^ -(x & 1);

/** The quads of a file: { n, pos: 12 metres a quad, mat, tri, shade: 4 a quad, surf (65535: none) }. */
export function decodeQuads(cols, unit) {
  const p = cols.qp, n = cols.qm.length, all = n * 12;
  const pos = new Float32Array(all), shade = new Uint8Array(n * 4);
  const i16 = (x) => x << 16 >> 16;
  const q = new Int32Array(12);
  let lx = 0, ly = 0, lz = 0;
  for (let i = 0; i < n; i++) {
    const g = (k) => unzig(u16(p, all, k * n + i));
    q[0] = lx = i16(lx + g(0)); q[1] = ly = i16(ly + g(1)); q[2] = lz = i16(lz + g(2));
    for (let k = 0; k < 3; k++) {
      q[3 + k] = i16(q[k] + g(3 + k));
      q[6 + k] = i16(q[3 + k] + g(6 + k));
      q[9 + k] = cols.qf[i] ? q[6 + k] : i16(q[k] + q[6 + k] - q[3 + k] + g(9 + k));
    }
    for (let k = 0; k < 12; k++) pos[i * 12 + k] = q[k] * unit;
    for (let k = 0; k < 4; k++) shade[i * 4 + k] = cols.qs[k * n + i];
  }
  const surf = new Uint16Array(n).fill(65535);
  if (cols.qu) for (let i = 0; i < n; i++) surf[i] = u16(cols.qu, n, i);
  let mat = cols.qm;
  if (cols.qh) mat = Uint16Array.from(mat, (m, i) => m | cols.qh[i] << 8); // more than 256 materials
  return { n, pos, mat, tri: cols.qf, shade, surf };
}

/** kit.bin: { mats, parts: Map(name -> { name, mount, near, far, box, solids, lights }), quads }.
 *  near / far: { first, opaque, glass } in quads, the see-through ones last. */
export async function decodeKit(buffer, { faces = true } = {}) {
  const { json, cols } = await unpack(buffer, 'BKT1');
  return { mats: json.mats, names: json.names, parts: partsOf(json.parts), quads: faces ? decodeQuads(cols, json.unit) : null };
}
function partsOf(rows) {
  const parts = new Map();
  for (const [name, mount, a, ao, ag, b, bo, bg, box, solids, lights] of rows) {
    const near = { first: a, opaque: ao, glass: ag };
    parts.set(name, { name, mount: ['floor', 'wall', 'ceiling'][mount], near, far: bo + bg ? { first: b, opaque: bo, glass: bg } : near, box, solids, lights });
  }
  return parts;
}
/** A part that a house names: the kit's, or one that is this house's alone (the leaves of its front doors: `~front|...`). */
export const partOf = (b, kit, name) => b.own?.parts.get(name) ?? kit.parts.get(name);

/** One building. Plan coordinates: x = u, z = -v (model space), y up. faces false: without its faces (`quads` null).
 *  pause(): waited for between the parts of the work, where nobody may notice it. */
export async function decodeBuilding(buffer, { faces = true, pause = null } = {}) {
  const { json: j, cols } = await unpack(buffer, 'BIN1');
  await pause?.();
  // furniture: one a column entry, or `in` of them in an even row up to jx, jy, jz
  const m = j.placed, many = (i) => (cols.in ? u16(cols.in, m, i) : 1);
  let n = 0;
  for (let i = 0; i < m; i++) n += many(i);
  const col = (k) => { const c = cols[k], out = new Float64Array(n); for (let i = 0, o = 0; i < m; i++) { const x = u16(c, m, i); for (let q = many(i); q > 0; q--) out[o++] = x; } return out; };
  const s16 = (x) => (x > 32767 ? x - 65536 : x);
  const place = (k) => {
    const c = cols[`i${k}`], e = cols[`j${k}`], out = new Float64Array(n), rows = e ? e.length / 2 : 0;
    for (let i = 0, o = 0, r = 0; i < m; i++) {
      const a = s16(u16(c, m, i)), q = many(i), z = q > 1 ? s16(u16(e, rows, r++)) : a;
      for (let t = 0; t < q; t++) out[o++] = (q > 1 ? Math.floor(a + (z - a) * t / (q - 1) + 0.5) : a) * j.unit;
    }
    return out;
  };
  const placed = { n, part: col('ii'), x: place('x'), y: place('y'), z: place('z'), turn: col('it').map((x) => x / 65536 * 2 * Math.PI), room: col('ir'), tint: col('ic'), tint2: col('id') };
  await pause?.();
  const pairs = (r) => { const out = []; for (let i = 0; i < r.length; i += 2) out.push([r[i], -r[i + 1]]); return out; }; // plan u, v -> model x, z
  const rect = (r) => ({ x0: r[0], x1: r[2], z0: -r[3], z1: -r[1] });
  // rooms that are another one over again: `like` is that one, `shift` how far it is from there
  const moves = j.moves ?? [], again = new Map((j.like ?? []).map(([i, k, m]) => [i, [k, moves[m - 1]]]));
  let surf = 0;
  const rooms = j.rooms.map(([floor, name, use, y, h, always, ring, floorVoids, ceilVoids, rf, rw, rc], i) => {
    const r = { i, floor, name, use, y, h, always: !!always, ring: pairs(ring), floorVoids: floorVoids.map(rect), ceilVoids: ceilVoids.map(rect), albedo: [rf, rw, rc], surf, ports: [], voids: [], like: again.get(i)?.[0] ?? i, shift: again.get(i)?.[1] ?? null };
    if (r.like === i) surf += 2 + r.ring.length;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of r.ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    r.box = { x0, x1, z0, z1 };
    return r;
  });
  const ports = j.ports.map(([kind, a, b, ...p], i) => {
    const q = pairs(p.slice(0, 8)), o = { i, kind: KINDS[kind], a, b, pa: [q[0], q[1]], pb: [q[2], q[3]], y0: p[8], y1: p[9], light: p[10] ?? 1, door: null }; // light: the share a pane lets by
    o.w = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]);
    const nx = q[0][0] - q[2][0], nz = q[0][1] - q[2][1], g = Math.hypot(nx, nz);
    // the normal towards room a: a's left end and right end as seen from a
    o.n = [-(q[1][1] - q[0][1]) / o.w, (q[1][0] - q[0][0]) / o.w];
    if (g > 1e-3 && nx * o.n[0] + nz * o.n[1] < 0) o.n = [-o.n[0], -o.n[1]];
    // (of a front door the two ends may lie aside of each other, and the outer one is turned with the facade: in its middle, where atEntry() measures from too)
    o.gap = kind === 2 ? Math.abs((nx + q[1][0] - q[3][0]) * o.n[0] + (nz + q[1][1] - q[3][1]) * o.n[1]) / 2 : g;
    rooms[a].ports.push(o);
    if (b >= 0) rooms[b].ports.push(o);
    return o;
  });
  const doors = j.doors.map(([port, state, leaves, face = 0, y0 = null, y1 = null, cover = 0, pad = 0, lift = 0], i) => {
    const d = { i, port: ports[port], state: ['auto', 'open', 'shut'][state], leaves: leaves.map(([part, x, y, z, turn, sign, dx = 0, dz = 0, thick = 0]) => ({ part: j.parts[part], x, y, z, turn, sign, dx, dz, thick })) };
    d.slides = d.leaves[0].part.startsWith('~slide');
    d.front = d.leaves[0].part.startsWith('~front'); // the very leaves that the outside shows while it is shut (tools/bake_front_doors.mjs)
    d.face = face;                                    // m: how far these stand out before the outer end of the hole
    d.hole = y0 === null ? null : [y0, y1];           // from its threshold to its head outdoors; the room's ceiling may hang lower
    d.cover = cover;                                  // and how far before them something of the wall runs across
    d.pad = pad; d.lift = lift;                       // how far beside and over the hole something of them is drawn outdoors
    d.clear = /^~(leaf|front)\|(glass|half|vision)/.test(d.leaves[0].part);
    ports[port].door = d;
    return d;
  });
  // ways into the building next door: the opening's far side is NEXT, `twin` is filled in by whoever has both
  const links = (j.links ?? []).map(([port, ref, x, z]) => (ports[port].link = { port: ports[port], ref, x, z, twin: null }));
  const voids = j.voids.map(([lo, hi, ...r]) => {
    const v = { lo, hi, ...rect(r), y0: rooms[lo].y + rooms[lo].h, y1: rooms[hi].y };
    rooms[lo].voids.push(v); rooms[hi].voids.push(v);
    return v;
  });
  const down = j.down ?? 0; // a house that stands whole on low ground (tools/closeup/land.py DOWN): the file counts from its own ground
  return letDown({
    own: j.own ? { parts: partsOf(j.own), quads: faces ? decodeQuads({ qp: cols.fp, qm: cols.fm, qf: cols.ff, qs: cols.fs, qh: cols.fh }, j.fine) : null } : null,
    down, ref: j.ref, x: j.x, z: j.z, yaw: j.yaw, mats: j.mats, names: j.names, parts: j.parts, tints: j.tints,
    floors: j.floors.map(([k, y, h, label]) => ({ k, y, h, label })),
    rooms, ports, doors, links, voids, moves, runs: j.runs, glass: j.glass, opaque: j.opaque, surfaces: surf,
    walks: j.walks.map(([kind, y0, y1, ring, dir]) => ({ kind: ['flight', 'landing', 'platform'][kind], y0, y1, ring: pairs(ring), dir: dir ? [dir[0], -dir[1]] : null })),
    solids: j.solids.map(([y0, y1, ring]) => ({ y0, y1, ring: pairs(ring) })),
    lamps: j.lamps.map(([room, u, y, v, power]) => ({ room, x: u, y, z: -v, power })),
    lifts: j.lifts.map(([name, cars]) => ({ name, stops: cars.map(([floor, room]) => ({ floor, room })) })),
    extra: j.extra.map(([room, ...v]) => ({ room, o: v.slice(0, 3), s: v.slice(3, 6), t: v.slice(6, 9), n: v.slice(9, 12) })),
    placed,
    quads: faces ? decodeQuads(cols, j.unit) : null,
  });
}
/** Every height of a building by b.down. */
function letDown(b) {
  const d = b.down; if (!d) return b;
  for (const o of [...b.floors, ...b.rooms, ...b.lamps, ...b.doors.flatMap((q) => q.leaves)]) o.y += d;
  for (const o of [...b.ports, ...b.voids, ...b.walks, ...b.solids]) { o.y0 += d; o.y1 += d; }
  for (const q of b.doors) if (q.hole) { q.hole[0] += d; q.hole[1] += d; }
  for (const e of b.extra) e.o[1] += d;
  for (let i = 0; i < b.placed.n; i++) b.placed.y[i] += d;
  if (b.quads) for (let i = 1; i < b.quads.pos.length; i += 3) b.quads.pos[i] += d;
  return b;
}

export function inRing(ring, x, z) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[j];
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c;
  }
  return c;
}
