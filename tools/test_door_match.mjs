// A front door is one door: the leaves that turn (those of the inside) are the leaves that the outside shows while it is shut. For every
// front door of every house: the same number of leaves, each of the same place, size, colours, glass, handles and hinge; the same picture
// straight on; they turn the right way round their own hinge and touch neither the frame nor each other. 10 s.
//
//   node tools/test_door_match.mjs            [--list: every door that is not right, by what is wrong]   [--dir <another public/interiors>]
import fs from 'node:fs';
import { decodeBuilding, decodeKit, partOf } from '../src/interiors-data.js';
import { leafPose, lineOut } from '../src/door-swing.js';
import { doorsAt, facadeDoors } from './front_faces.mjs';
import { folded, leavesOf, picture } from './bake_front_doors.mjs';

const arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const LIST = process.argv.includes('--list'), DIR = arg('--dir') ?? new URL('../public/interiors', import.meta.url).pathname;
const read = (f) => { const b = fs.readFileSync(`${DIR}/${f}`); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const index = JSON.parse(fs.readFileSync(`${DIR}/index.json`, 'utf8')), kit = await decodeKit(read('kit.bin'));
const t0 = Date.now();

const byRef = Map.groupBy(doorsAt(facadeDoors(new Set(index.buildings.map((b) => b[0])))), (d) => d.ref), pairs = [], alone = [];
for (const [ref, , doors] of index.buildings) for (const e of doors) {
  const d = (byRef.get(ref) ?? []).find((d) => { const s = (e[0] - d.x) * d.nz - (e[2] - d.z) * d.nx, o = (e[0] - d.x) * d.nx + (e[2] - d.z) * d.nz; return Math.abs(o) < 0.3 && Math.abs(s) < Math.max(0.3, d.w / 2 - 0.3); });
  if (d) pairs.push({ ref, e, d }); else alone.push(`${ref} door ${e[7]}`);
}

const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), srgb = (v) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
const rgb = (h) => [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255));
const glassy = (m) => /glass|pane(?!l)/.test(m.name), far = (a, b) => Math.max(...a.map((v, i) => Math.abs(srgb(v) - srgb(b[i]))));
const mid = (f, k) => f.p.reduce((a, p) => a + p[k], 0) / f.p.length;
/** The colour most of a leaf has, and how much of it is glass. */
function looks(faces, s0, s1, y0, y1) {
  const v = picture(faces, s0, s1, y0, y1, 60), by = new Map(); let glass = 0, n = 0;
  for (let i = 0; i < v.face.length; i++) {
    const f = faces[v.face[i]]; n++;
    if (!f) continue;
    if (glassy(f.m) || f.m.textured) { glass++; continue; }
    const k = f.m.color.join(); by.set(k, (by.get(k) ?? 0) + 1);
  }
  const top = [...by].sort((a, b) => b[1] - a[1])[0];
  return { color: top?.[0].split(',').map(Number) ?? null, share: (top?.[1] ?? 0) / n, glass: glass / n, all: [...by].filter(([, c]) => c > n * 0.03).map(([k]) => k.split(',').map(Number)) };
}

/** Where a leaf's outer face is: the plane that most of its frame lies in. */
function plane(faces) {
  const by = new Map();
  for (const f of faces) if (f.n[2] > 0.95 && !glassy(f.m)) { const k = Math.round(f.p[0][2] * 250); by.set(k, (by.get(k) ?? 0) + f.area); }
  const k = [...by].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
  return Math.max(...faces.filter((f) => f.n[2] > 0.95 && Math.round(f.p[0][2] * 250) === k).map((f) => f.p[0][2]));
}

/** Is a point of the leaf's plane on this face? */
const over = (f, x, y) => { let l = 0, r = 0; f.p.forEach((a, i) => { const b = f.p[(i + 1) % f.p.length], s = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]); if (s > 1e-7) l++; else if (s < -1e-7) r++; }); return !l || !r; };

/** How much of the glass one sees in a leaf from outside has something solid straight behind it in the same leaf. */
function opaqueBehind(faces) {
  const flat = faces.filter((f) => Math.abs(f.n[2]) > 0.5), panes = flat.filter((f) => glassy(f.m) && f.area > 0.002), solid = flat.filter((f) => !glassy(f.m));
  let all = 0, shut = 0;
  for (const f of panes) { const xs = f.p.map((v) => v[0]), ys = f.p.map((v) => v[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0;
    for (let i = 0; i < 7; i++) for (let j = 0; j < 9; j++) { const x = x0 + w * (i + 0.47) / 7, y = y0 + h * (j + 0.53) / 9; if (!over(f, x, y)) continue; const at = mid(f, 2), on = solid.filter((g) => over(g, x, y)); if (on.some((g) => mid(g, 2) > at)) continue; all += w * h; if (on.length) shut += w * h; } }
  return all ? shut / all : 0;
}

/** A slit of a millimetre between two pieces of a leaf, through which the room shines: where, or null. */
function slit(faces) {
  const flat = faces.filter((f) => Math.abs(f.n[2]) > 0.4 && f.area > 0.002).map((f) => ({ p: f.p, x0: Math.min(...f.p.map((v) => v[0])), x1: Math.max(...f.p.map((v) => v[0])), y0: Math.min(...f.p.map((v) => v[1])), y1: Math.max(...f.p.map((v) => v[1])) }));
  const any = (x, y) => flat.some((f) => over(f, x, y));
  for (const f of flat) { const x = (f.x0 + f.x1) / 2 + 0.0013, y = (f.y0 + f.y1) / 2 + 0.0013;
    if (!any(x, f.y1 + 0.0005) && any(x, f.y1 + 0.0022)) return `over ${f.y1.toFixed(3)}`;
    if (!any(f.x1 + 0.0005, y) && any(f.x1 + 0.0022, y)) return `beside ${f.x1.toFixed(3)}`; }
  return null;
}

const wrong = new Map(), say = (what, p, more = '') => { if (!wrong.has(what)) wrong.set(what, []); wrong.get(what).push(`${p.ref} door ${p.e[7]} (#${p.d.i})${more && `: ${more}`}`); };
// where a leaf's edge and its jamb are one face outdoors, a strip of some centimetres goes along with the leaf (m2)
const TIGHT = { 'relation/20512578': 0.26, 'way/29787983': 0.14, 'way/29939094': 0.14, 'way/468538536': 0.25 };
const bad = new Set(), known = new Map(), none = new Set();
for (const p of pairs) {
  const { ref, e, d } = p, before = [...wrong.values()].reduce((a, l) => a + l.length, 0);
  if (!known.has(ref)) known.set(ref, await decodeBuilding(read(`${ref.replace('/', '-')}.bin`)));
  const b = known.get(ref), o = b.ports[e[7]], door = o.door, L = leavesOf(d);
  if (!L) { none.add(`${ref} door ${e[7]}`); continue; }
  const c = Math.cos(b.yaw), n = Math.sin(b.yaw);
  const toDoor = (x, y, z) => { const X = b.x + x * c + z * n - d.x, Z = b.z - x * n + z * c - d.z; return [X * d.nz - Z * d.nx, y, X * d.nx + Z * d.nz]; };
  // the leaves of the inside, in the door's own measures
  const facesOf = (l, open, away) => {
    const part = partOf(b, kit, l.part), own = b.own?.parts.has(l.part), Q = own ? b.own.quads : kit.quads, M = own ? b.mats : kit.mats, N = own ? b.names : kit.names, q = leafPose(l, door, open, away, {});
    return Array.from({ length: part.near.opaque + part.near.glass }, (_, i) => {
      const k = part.near.first + i, P = [0, 1, 2, 3].map((j) => { const x = Q.pos[k * 12 + j * 3], y = Q.pos[k * 12 + j * 3 + 1], z = Q.pos[k * 12 + j * 3 + 2]; return toDoor(q.x + x * q.c + z * q.s, q.y + y, q.z - x * q.s + z * q.c); });
      if (Q.tri[k]) P.pop();
      const a = [0, 0, 0]; P.forEach(([ax, ay, az], j) => { const [bx, by, bz] = P[(j + 1) % P.length]; a[0] += (ay - by) * (az + bz); a[1] += (az - bz) * (ax + bx); a[2] += (ax - bx) * (ay + by); });
      const g = Math.hypot(...a) || 1;
      return { p: P, n: a.map((v) => v / g), area: g / 2, m: { name: M[Q.mat[k]][1] === 19 ? 'glass' : N[Q.mat[k]], color: rgb(M[Q.mat[k]][0]), textured: false } };
    });
  };
  const inner = door.leaves.map((l) => { const faces = facesOf(l, 0, 1), xs = faces.flatMap((f) => f.p.map((q) => q[0])); return { l, faces, lo: Math.min(...xs), hi: Math.max(...xs), hinge: toDoor(l.x, l.y, l.z) }; }).sort((a, b) => a.lo - b.lo);
  const [m0] = toDoor((o.pb[0][0] + o.pb[1][0]) / 2, 0, (o.pb[0][1] + o.pb[1][1]) / 2), outer = L.groups ? L.leaves.filter((l) => (l.s0 + l.s1) / 2 > m0 - o.w / 2 && (l.s0 + l.s1) / 2 < m0 + o.w / 2) : L.leaves;
  const near = d.faces.filter((f) => mid(f, 2) < L.face + 0.12 && !(L.cover && Math.max(...f.p.map((p) => Math.abs(p[0]))) > d.w / 2 + 0.1 && f.p[0][2] > L.face + 0.004)); // (a surround that hangs over the door stays where it is)
  const whole = L.groups && door.leaves.length !== outer.length || L.groups && o.w > L.w - 0.4 ? L.leaves : outer;
  if (inner.length !== whole.length) say('number of leaves', p, `${whole.length} outside, ${inner.length} inside`);
  for (let i = 0; i < Math.min(inner.length, whole.length); i++) {
    const a = whole[i], q = inner[i], face = plane(q.faces), y0 = d.y0 + 0.032, y1 = L.top - 0.006;
    const [A, B] = [looks(near, a.s0 + 0.004, a.s1 - 0.004, y0, y1), looks(q.faces, a.s0 + 0.004, a.s1 - 0.004, y0, y1)];
    if (Math.abs(q.lo - a.s0) > 0.045 || Math.abs(q.hi - a.s1) > 0.045) say('width or place of a leaf', p, `${a.s0.toFixed(2)}..${a.s1.toFixed(2)} outside, ${q.lo.toFixed(2)}..${q.hi.toFixed(2)} inside`);
    const top = Math.max(...q.faces.filter((f) => f.area > 0.002 || f.n[2] > 0.9).flatMap((f) => f.p.map((v) => v[1]))); if (Math.abs(top - L.top) > 0.06) say('height of a leaf', p, `${L.top.toFixed(2)} and ${top.toFixed(2)}`);
    if (A.color && A.share > 0.05 && !B.all.some((c) => far(A.color, c) < 12)) say('colour', p, `${A.color.map(Math.round)} and ${B.color?.map(Math.round)}`);
    if (Math.abs(A.glass - B.glass) > 0.05) say('share of glass', p, `${A.glass.toFixed(2)} and ${B.glass.toFixed(2)}`);
    const at = a.hinge === 'L' ? a.s0 : a.s1; if (Math.abs(q.hinge[0] - at) > 0.04) say('hinge', p, `${at.toFixed(2)} and ${q.hinge[0].toFixed(2)}`);
    // where it stands, how it looks, point by point
    const [u, v] = [picture(near, a.s0 + 0.004, a.s1 - 0.004, y0, y1, 60), picture(q.faces, a.s0 + 0.004, a.s1 - 0.004, y0, y1, 60)]; const why = new Map(), how = new Map(), k2 = (f, g, d) => `${f.m.name} -> ${g?.m.name ?? 'nothing'} ${d.toFixed(2)}`; let off = 0, other = 0, grip = 0, held = 0, lost = '';
    for (let k = 0; k < u.at.length; k++) { const f = near[u.face[k]], g = q.faces[v.face[k]], y = (Math.floor(k / u.W) + 0.5) / 60 + y0; if (!f) continue; if (u.at[k] > L.face + 0.03 && k % u.W > 1 && k % u.W < u.W - 2 && y > d.y0 + 0.7 && y < d.y0 + 1.6 && f.area < 0.12) { grip++; if (g && v.at[k] > Math.min(face, L.face) + 0.015 && far(f.m.color, g.m.color) < 12) held++; else lost = `${held} of ${grip}, ${(a.s0 + (k % u.W) / 60).toFixed(2)} ${y.toFixed(2)}: ${f.m.name} at ${u.at[k].toFixed(2)}, ${g?.m.name} at ${v.at[k].toFixed(2)}`; } if (!g || Math.abs(u.at[k] - v.at[k]) > (glassy(g.m) ? 0.15 : u.at[k] < L.face - 0.02 ? 0.055 : 0.012)) off++, why.set(k2(f, g, u.at[k] - v.at[k]), (why.get(k2(f, g, u.at[k] - v.at[k])) ?? 0) + 1); // (a pane of the whole front that runs on behind the leaf comes forward into it, and so does what lies deeper than a leaf is thick)
      if (!g || (glassy(f.m) || f.m.textured) !== glassy(g.m) || !glassy(g.m) && far(f.m.color, g.m.color) > 6) { other++; const q = k2(f, g, 0); how.set(q, (how.get(q) ?? 0) + 1); } }
    if (off / u.at.length > 0.05) say('stands farther in or out', p, `${Math.round(100 * off / u.at.length)} % of it, ${[...why].sort((a, b) => b[1] - a[1])[0][0]}`);
    if (grip > 2 && held < grip * 0.4) say('handle', p, lost);
    if (other / u.at.length > 0.05) say('another picture', p, `${Math.round(100 * other / u.at.length)} %, ${[...how].sort((a, b) => b[1] - a[1])[0][0]}`);
    // shut one looks through its panes into the house (src/glass-inside.js), so there is nothing behind them in the leaf that turns either
    const clear = opaqueBehind(q.faces); if (clear > 0.1) say('something solid behind a pane', p, `${Math.round(100 * clear)} % of the glass`);
    const gap = slit(q.faces.slice()); if (gap) say('a slit in a leaf', p, gap);
    // it turns on its hinge: inwards and outwards, and through nothing
    for (const away of [1, -1]) {
      const open = facesOf(q.l, 1, away), body = open.filter((f) => f.area > 0.01).flatMap((f) => f.p).filter((v) => v[2] > L.face - 0.3 && v[2] < L.face + 0.045).map((v) => v[0]), lo = Math.min(...body), hi = Math.max(...body); // (only so far as the frame reaches: a handle in the room meets nothing)
      const deep = open.flatMap((f) => f.p.map((v) => v[2])), w = a.s1 - a.s0;
      if (away > 0 ? Math.min(...deep) > L.face - w * 0.8 : Math.max(...deep) < L.face + w * 0.8) say('turns the wrong way', p);
      if (lo < a.s0 - 0.08 && a.hinge === 'L' || hi > a.s1 + 0.08 && a.hinge === 'R') // (a closer or a push bar on that side lies in a pocket of the jamb: nobody sees it)
        say('stands in its frame when open', p, `${away > 0 ? 'inwards' : 'outwards'} ${(a.hinge === 'L' ? a.s0 - lo : hi - a.s1).toFixed(3)} m: ${open.filter((f) => f.area > 0.01 && f.p.some((v) => v[2] > L.face - 0.3 && v[2] < L.face + 0.045 && (v[0] === lo || v[0] === hi))).map((f) => `${f.m.name} ${f.area.toFixed(2)} ${f.p.map((v) => v.map((x) => x.toFixed(2))).join(' ')}`)[0]}`);
    }
  }
  for (const [x, z] of door.front ? o.pb : []) if (Math.abs(toDoor(x, 0, z)[2] + door.face - L.face) > 0.008) { say('place of the hole', p, `${(toDoor(x, 0, z)[2] + door.face).toFixed(3)} and ${L.face.toFixed(3)}`); break; }
  // the lining of the hole: the colour of the frame it goes on from
  if (L.frame) {
    const C = rgb(L.frame), side = b.runs.concat(b.glass).flatMap(([first, count, a, r]) => (a === o.a && r === o.a ? Array.from({ length: count }, (_, i) => first + i) : [])).filter((k) => {
      const Q = b.quads.pos, x = (Q[k * 12] + Q[k * 12 + 6]) / 2, y = Q[k * 12 + 1], z = (Q[k * 12 + 2] + Q[k * 12 + 8]) / 2, [s, , out] = toDoor(x, y, z);
      return Math.abs(Math.abs(s - m0) - o.w / 2) < 0.004 && out < 0.05 && out > -o.gap && Math.abs(Q[k * 12 + 1] - Q[k * 12 + 7]) > 1.2;
    });
    if (side.length && side.every((k) => far(C, rgb(b.mats[b.quads.mat[k]][0])) > 12)) say('colour of the frame', p);
  }
  // while it opens the walls' shader folds away what is drawn of it outdoors (surfGate in src/building-surface.js): all of the leaves, and nothing of the frame
  if (door.front) {
    const r = folded(d.faces, { m: m0, w: o.w, y0: door.hole[0], y1: door.hole[1], face: L.face, cover: door.cover, pad: door.pad, lift: door.lift });
    if (r.bent > (TIGHT[p.ref] ?? 0.1)) say('the frame bends with it', p, `${r.bent.toFixed(2)} m2, ${r.what}`);
    if (r.stays > 0.08) say('something of the shut one stays', p, `${r.stays.toFixed(2)} m2, ${r.what}`);
    // the edge of the doorway lies before the eye wherever that is, and at the leaves' faces as soon as there is room for it
    for (let away = -0.002; away < 1; away += 0.01) if (away - lineOut(L.face, away) < 0.0009 || away > 0.7 && lineOut(L.face, away) !== L.face) { say('the doorway behind the eye', p, `${away.toFixed(2)} m`); break; }
  }
  if ([...wrong.values()].reduce((a, l) => a + l.length, 0) > before) bad.add(p);
}
console.log(`${pairs.length + alone.length} front doors of ${index.buildings.length} houses: ${pairs.length} are drawn outdoors, ${alone.length} are of the inside alone; ${pairs.reduce((a, p) => a + known.get(p.ref).ports[p.e[7]].door.leaves.length, 0)} leaves`);
// known: the outside door of this row house stands 1.95 m lower than facades.json says, so there is nothing at that height to hold it against
const KNOWN = ['way/29786804 door 0'];
for (const p of none) if (KNOWN.includes(p)) console.log(`not compared: ${p}`); else { bad.add(p); wrong.set('nothing drawn outdoors', [...(wrong.get('nothing drawn outdoors') ?? []), p]); }
for (const [what, list] of [...wrong].sort((a, b) => b[1].length - a[1].length)) {
  console.log(`FAIL: ${what}: ${new Set(list.map((x) => x.split(' (')[0])).size} doors`);
  for (const x of LIST ? list : list.slice(0, 3)) console.log(`    ${x}`);
}
const held = pairs.length - [...none].filter((p) => KNOWN.includes(p)).length;
console.log(`${held - bad.size} of ${held} doors are one door, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
process.exit(bad.size ? 1 : 0);
