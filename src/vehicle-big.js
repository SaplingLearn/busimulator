// The big vehicles: city bus / shuttle (40 ft), the two halves of the articulated shuttle, the small
// school or shuttle bus, the box truck and the delivery step van. Same skin, levels and materials as
// src/vehicle-bodies.js. Displays are blank; the invented model names and plate numbers: src/car-badges.js.
import { shell, cut, cutSeam, cutPatch, arch, mend, VIEW, rect, circle, inset, mirrorX, inside, probe, flat, box, blob, tube, grid, move, lerp, smooth, turn, faceNormal } from './vehicle-kit.js';
import { MATS as T, CLS, LAMP, VAR, PARTS, DIAL, WHEEL_TILT, seamOf, tint, pane, grille, car, CAB, delivery } from './vehicle-bodies.js';
import { sitter, HEAD_UP } from './vehicle-people.js';

const BIG_HIP = 0.47; // m: a driver's hip over the floor of the cockpit

const as = (m, o) => ({ ...m, ...o });
const own = (hex, cls = 0, o = {}) => ({ c: [16, 8, 0].map((s) => (((hex >> s) & 255) / 255) ** 2.2), cls, paint: 0, lamp: 0, var: 0, ao: 1, ...o });
const DEST = own(0x120d08, CLS.gloss, { lamp: LAMP.display }), ROOFG = own(0xc6c9cb), POD = own(0xb4b7ba), DOOR = own(0x26292c, CLS.gloss);
const ROOM = own(0x9a9c9c, CLS.room, { lamp: LAMP.cabin }), CEIL = own(0xc9cac6, CLS.room, { lamp: LAMP.cabin }), FLOOR = own(0x33363a, CLS.room, { lamp: LAMP.cabin }), SEATB = own(0x28406e, CLS.room, { lamp: LAMP.cabin }), POLE = own(0xd2a52a, CLS.room, { lamp: LAMP.cabin }), GLASSB = as(tint(0.55), { lamp: 12 }), GLASSN = as(T.glass, { lamp: LAMP.cabin });
// (from further off nothing stands behind the panes: a bus's big windows show the pale ceiling above and the seats below)
const VIEW_UP = own(0x4a555a, CLS.gloss, { lamp: LAMP.cabin }), VIEW_LOW = own(0x262d31, CLS.gloss, { lamp: LAMP.cabin });
const LOUV = own(0x2b2d2f, CLS.mesh), BELL = own(0x121314), BELL2 = own(0x1f2022), MARK = own(0xb06414, CLS.lens, { lamp: LAMP.marker }), MARKR = own(0x7a0a0c, CLS.lens, { lamp: LAMP.tail });

const isSide = (f) => f.v[0][3] > 0.6 && f.v[0][6] < 90;
const isFront = (f) => f.v.reduce((a, v) => a - v[5], 0) > 0.3 * f.v.length && f.v[0][6] < 90;
const isRear = (f) => f.v.reduce((a, v) => a + v[5], 0) > 0.3 * f.v.length && f.v[0][6] < 90;

/**
 * A bus-like box. o: len, wid, hei, gc (ground clearance), axles [u...], doors [[u centre, width, leaves]...]
 * (kerb side), front / rear (a real end or a flat one behind bellows), belt / head (window band), skirt,
 * band (coloured sill band), win (windows along the sides), r, tw, body, roof materials.
 */
function hull(o, L) {
  if (L === 2) return farHull(o);
  const near = L === 0, far = L === 2, hl = o.len / 2, hw = o.wid / 2, H = o.hei, r = o.r ?? 0.5, tw = o.tw ?? 0.3, ra = r + 0.08;
  const P = o.body ?? T.paint, out = [], glass = [], fr = o.front !== false, re = o.rear !== false;
  const { belt = 1.22, head = 2.42 } = o, gc = o.gc ?? 0.3, rake = o.rake ?? 0.1;
  const sts = []; const n = far ? 1 : Math.max(2, Math.round(o.len / (near ? 1.0 : 3.2))); for (let k = 0; k <= n; k++) sts.push(lerp(hl - (fr ? 0.301 : 0.02), -hl + (re ? 0.171 : 0.02), k / n)); // (from the end of one corner to the other)
  for (const sd of [1, -1]) {
    let S = shell({
      F: (v) => hl - (fr ? rake * smooth(1.0, H, lerp(gc, H, v)) : 0), R: () => -hl, w: () => hw, y0: () => gc, y1: () => H, bow: [fr ? 0.13 : 0.001, re ? 0.05 : 0.001], corner: [[fr ? 0.72 : 0.99, fr ? 0.17 : 0.004], [re ? 0.86 : 0.99, re ? 0.12 : 0.004]], rr: o.rr ?? 0.13, crown: () => 0.03,
      ins: (e, c, y, v) => 0.03 * smooth(1.2, H, y) * (e === 0 && fr ? c * c : 1),
      n: { f: near ? 4 : 1, c: near ? 5 : far ? 1 : 2, s: sts, v: near ? [0, 0.25, 0.5, 0.75, 1] : [0, 0.5, 1], r: near ? 4 : far ? 0 : 1, lid: [1] },
    }, P, o.roofM ?? ROOFG);
    const side = (p, m, into) => { S = cut(S, VIEW.side, p, m, { pick: isSide, into }); };
    const line = (pts) => { S = cutSeam(S, VIEW.side, pts, 0.017, seamOf, { pick: isSide }); };
    const front = (p, m, into) => { S = cut(S, VIEW.front, p, m, { pick: isFront, into }); };
    const back = (p, m, into) => { S = cut(S, VIEW.front, p, m, { pick: isRear, into }); };
    const all = (y0, y1, m) => { S = cut(S, (v) => [0.5, v[1]], rect(0, y0, 1, y1), m, { pick: (f) => f.v[0][6] < 90 }); };
    if (o.skirt) all(0, o.skirt, T.clad);
    if (o.band) all(o.band[0], o.band[1], T.band);
    // doors first (kerb side), so that the window band stops at them
    const doors = sd > 0 ? o.doors ?? [] : [], ends = [fr ? hl - (o.nose ?? 0.42) : hl - 0.95, -hl + (o.tailSolid ?? 0.75)];
    if (o.win !== false) {
      const spans = []; let a = ends[0]; for (const [u, w] of [...doors].sort((p, q) => q[0] - p[0])) { if (u + w / 2 + 0.06 < a) spans.push([a, u + w / 2 + 0.06]); a = Math.min(a, u - w / 2 - 0.06); } spans.push([a, ends[1]]);
      for (const [s0, s1] of spans) {
        if (s0 - s1 < 0.3) continue;
        if (!far) side(rect(s1, belt, s0, head), T.gloss);
        const k = far ? 1 : Math.max(1, Math.round((s0 - s1) / 1.45));
        for (let i = 0; i < k; i++) { const p = rect(lerp(s1, s0, i / k) + 0.035, belt + 0.035, lerp(s1, s0, (i + 1) / k) - 0.035, head - 0.035); if (!near) { const m = far ? head : lerp(belt, head, 0.42); side(rect(p[0][0], p[0][1], p[1][0], far ? p[2][1] : m), far ? VIEW_UP : VIEW_LOW); if (!far) side(rect(p[0][0], m, p[1][0], p[2][1]), VIEW_UP); }
          else if (o.dest && i % 2 === 0) { side(rect(p[0][0], p[0][1], p[1][0], head - 0.36), GLASSB, glassOf(glass, sd)); side(rect(p[0][0], head - 0.325, p[1][0], p[2][1]), GLASSB, glassOf(glass, sd)); } // the upper part tips open
          else side(p, GLASSB, glassOf(glass, sd)); }
      }
    } else if (o.cabWin && fr) { const p = [[hl - 1.4, 1.35], [hl - 0.5, 1.3], [hl - 0.66, head], [hl - 1.4, head]]; if (!far) side(inset(p, 0.03), T.gloss); if (near) side(p, GLASSB, glassOf(glass, sd)); else side(p, T.glass); }
    for (const [u, w, leaves] of doors) {
      side(rect(u - w / 2 - 0.04, gc + 0.02, u + w / 2 + 0.04, o.doorTop ?? 2.5), DOOR);
      for (let k = 0; k < leaves; k++) { const c = u - w / 2 + (w / leaves) * (k + 0.5), q = w / leaves / 2 - 0.06; for (const [y0, y1] of far ? [[0.5, 2.4]] : [[gc + 0.16, 1.12], [1.2, (o.doorTop ?? 2.5) - 0.07]]) { const p = rect(c - q, y0, c + q, y1); if (near) side(p, GLASSB, glassOf(glass, sd)); else side(p, y1 < 1.3 ? VIEW_LOW : VIEW_UP); } }
      if (near && leaves > 1) S = cut(S, VIEW.side, rect(u - 0.011, gc + 0.03, u + 0.011, 2.5), T.seam, { pick: isSide });
    }
    for (const u of o.axles) if (!far) {
      const m = near ? 14 : 6, low = gc + 0.03, Q = [[], []];
      side(arch(u, r, ra, m), null);
      for (let k = -1; k <= m + 1; k++) { const a = (Math.min(m, Math.max(0, k)) / m) * Math.PI, y = k < 0 || k > m ? low : Math.max(low, r + ra * Math.sin(a)), z = -u - ra * Math.cos(a); Q[0].push([hw - 0.002, y, z]); Q[1].push([hw - tw - 0.15, y, z]); }
      const w = [...grid(Q, T.liner, (a, b) => [0, r - (a[1] + b[1]) / 2, -u - (a[2] + b[2]) / 2]), ...flat(Q[1].map(([x, y, z]) => [x, y, z]), T.well, [1, 0, 0])];
      out.push(...(sd > 0 ? w : mirrorX(w)));
    }
    if (fr) {
      const y1 = o.screenTop ?? H - 0.56, y0 = o.screenBot ?? 1.08, wx = hw * 0.86;
      if (!far) S = cut(S, VIEW.front, [[-0.001, y0 - 0.05], [hw * 1.1, y0 - 0.02], [hw * 1.1, o.dest ? H - 0.1 : y1 + 0.05], [-0.001, o.dest ? H - 0.1 : y1 + 0.05]], T.frit, { pick: (f) => isFront(f) && f.v.some((v) => v[5] < -0.25) });
      const p = [[-0.001, y0], [wx, y0 + 0.02], [wx, y1], [-0.001, y1]]; if (near) front(p, tint(0.3), glassOf(glass, sd)); else front(p, pane(gc + (o.cockpitY ?? 0.35) + BIG_HIP + HEAD_UP, y1, 4)); // (the driver is painted in it)
      if (o.dest) front(rect(-0.001, y1 + 0.08, hw * 0.72, y1 + 0.33), DEST);
      const ly = o.lampY ?? 0.72, lx = hw - 0.42;
      if (near) front(rect(lx - 0.06, ly - 0.11, hw - 0.01, ly + 0.11), T.seam);
      S = cutPatch(S, VIEW.front, rect(lx - 0.05, ly - 0.1, hw - 0.02, ly + 0.1), as(T.headU, { kind: 1 }), { pick: isFront });
      if (o.grille) front(rect(-0.001, 0.72, 0.5, 0.98), grille(0.2, 2));
    }
    if (re) {
      if (o.rearGlass !== false) { if (!far) back(rect(-0.001, 1.6, hw - 0.28, 2.36), T.gloss); back(rect(-0.001, 1.66, hw - 0.34, 2.3), near ? tint(0.5) : GLASSN, near ? glassOf(glass, sd) : undefined); }
      if (o.dest && !far) back(rect(-0.001, 2.45, 0.36, 2.62), DEST);
      if (o.louvre && !far) back(rect(-0.001, 0.86, hw - 0.4, 1.5), LOUV);
      const x0 = hw - 0.3, x1 = hw - 0.1;
      if (near) for (const [y, m] of [[1.15, T.tail], [0.94, sd > 0 ? T.redR : T.redL], [0.75, T.reverse]]) { back(circle((x0 + x1) / 2, y, 0.1, 12), T.trim); back(circle((x0 + x1) / 2, y, 0.085, 12), m); }
      else for (const [y, m] of [[1.15, T.tail], [0.94, sd > 0 ? T.redR : T.redL], [0.75, T.reverse]]) back(circle((x0 + x1) / 2, y, 0.085, 6), m);
      if (o.rearDoors && near) { S = cutSeam(S, VIEW.front, [[0.009, 0.55], [0.009, H - 0.2]], 0.017, seamOf, { pick: isRear }); S = cutSeam(S, VIEW.front, [[-0.001, 0.6], [hw - 0.35, 0.6], [hw - 0.35, H - 0.2], [-0.001, H - 0.2]], 0.017, seamOf, { pick: isRear }); }
    }
    if (near) {
      for (const u of o.seams ?? []) line([[u, gc], [u, H - 0.16]]);
      if (o.dest) for (let u = ends[0] - 1.1; u > -hl + 0.5; u -= 1.27) if (!doors.some(([d, w]) => Math.abs(u - d) < w / 2 + 0.12) && !o.axles.some((a) => Math.abs(u - a) < ra + 0.06)) line([[u, gc], [u, belt - 0.12]]); // the skirt's panels
 line([[-hl + 0.4, belt - 0.12], [hl - 0.4, belt - 0.12]]); if (o.win !== false) line([[-hl + 0.4, head + 0.12], [hl - 0.4, head + 0.12]]); }
    S = mend(S); out.push(...(sd > 0 ? S : mirrorX(S)));
    if (near) { // inside wall below and above the glass
      const x = hw - 0.07, q = (y0, y1, m) => { const z0 = -hl + (fr ? 0.36 + rake : 0.06), f = flat([[x, y0, hl - 0.15], [x, y1, hl - 0.15], [x, y1, z0], [x, y0, z0]], m, [-1, 0, 0]); out.push(...(sd > 0 ? f : mirrorX(f))); };
      if (o.win !== false || o.cabWin) { q(gc + 0.05, belt, o.win === false ? T.room : ROOM); q(head, H - 0.12, o.win === false ? T.ceil : CEIL); const pil = inside(S.filter((f) => f.m === T.gloss || f.m === DOOR), T.trim, 0.05); out.push(...(sd > 0 ? pil : mirrorX(pil))); }
    }
  }
  const zs = [-hl + 0.12, hl - 0.12];
  // floors, clear of the wheels: the middle in one piece, the sides between the axles
  const level = (y, x, z0, z1, m, up) => {
    const xi = hw - tw - 0.16, put = (a, b, c, d) => out.push(...flat(up ? [[a, y, d], [b, y, d], [b, y, c], [a, y, c]] : [[a, y, c], [b, y, c], [b, y, d], [a, y, d]], m, [0, up ? 1 : -1, 0]));
    if (!o.axles.length) return put(-x, x, z0, z1);
    put(-xi, xi, z0, z1); let a = z0;
    for (const z of [...o.axles].map((u) => -u).sort((p, q) => p - q)) { if (z - ra > a + 0.05) for (const s of [-1, 1]) put(Math.min(s * xi, s * x), Math.max(s * xi, s * x), a, z - ra); a = z + ra; }
    if (z1 > a + 0.05) for (const s of [-1, 1]) put(Math.min(s * xi, s * x), Math.max(s * xi, s * x), a, z1);
    return undefined;
  };
  level(gc + 0.02, hw - 0.1, zs[0], zs[1], T.under, false);
  if (near) {
    level(gc + 0.08, hw - 0.07, zs[0] + 0.1, zs[1], o.win === false ? T.carpet : FLOOR, true);
    out.push(...flat([[-hw + 0.07, H - 0.12, zs[0] + 0.1 + (fr ? rake : 0)], [hw - 0.07, H - 0.12, zs[0] + 0.1 + (fr ? rake : 0)], [hw - 0.07, H - 0.12, zs[1]], [-hw + 0.07, H - 0.12, zs[1]]], o.win === false ? T.ceil : CEIL, [0, -1, 0]));
    if (re) out.push(...flat([[-hw + 0.07, gc, zs[1] - 0.1], [-hw + 0.07, 1.62, zs[1] - 0.1], [hw - 0.07, 1.62, zs[1] - 0.1], [hw - 0.07, gc, zs[1] - 0.1]], ROOM, [0, 0, -1]));
    if (o.win !== false) {
      const fl = gc + 0.08; let k = 0;
      for (let u = hl - (fr ? 2.6 : 1.7); u > -hl + 0.8; u -= 0.82, k++) for (const sd of [1, -1]) {
        if (sd > 0 && (o.doors ?? []).some(([d, w]) => Math.abs(u - 0.2 - d) < w / 2 + 0.55)) continue;
        out.push(...box(sd * (hw - 0.52), fl + 0.42, -u, 0.8, 0.07, 0.42, SEATB), ...turn(box(sd * (hw - 0.52), fl + 0.78, -u + 0.22, 0.8, 0.66, 0.06, SEATB), 'x', 0.12, [0, fl + 0.45, -u + 0.2]));
        if (k % 3 === 0) out.push(...tube([[sd * 0.42, fl, -u + 0.25], [sd * 0.42, H - 0.12, -u + 0.25]], 0.018, POLE, 5));
      }
      for (const x of [-0.42, 0.42]) out.push(...tube([[x, H - 0.38, zs[1] - 0.6], [x, H - 0.38, zs[0] + 1.6]], 0.017, POLE, 5));
    }
    if (fr) o.cab = cockpit(out, hl, hw, gc + (o.cockpitY ?? 0.35), H);
  }
  return { out, glass, hl, hw };
}
/** The far version: a prism with its bands, glass and lamps as single quads (about 80 triangles). */
function farHull(o) {
  const hl = o.len / 2, hw = o.wid / 2, H = o.hei, gc = o.gc ?? 0.3, P = o.body ?? T.paint, out = [], fr = o.front !== false, re = o.rear !== false, { belt = 1.22, head = 2.42 } = o;
  // cross-section with the top edges broken, so that the outline is not a crate's
  const sec = [[hw, gc], [hw, H - 0.14], [hw - 0.13, H], [-hw + 0.13, H], [-hw, H - 0.14], [-hw, gc]], zf = -hl + (fr ? 0.06 : 0);
  for (let i = 0; i < 5; i++) { const [a, b] = [sec[i], sec[i + 1]], n = [b[1] - a[1], a[0] - b[0], 0]; out.push(...flat([[a[0], a[1], zf], [b[0], b[1], zf], [b[0], b[1], hl], [a[0], a[1], hl]], i === 2 ? o.roofM ?? ROOFG : P, n)); }
  out.push(...flat([...sec].reverse().map(([x, y]) => [x, y, -hl + (y > 1.2 && fr ? 0.06 : 0)]), P, [0, 0, -1]), ...flat(sec.map(([x, y]) => [x, y, hl]), P, [0, 0, 1]));
  const strip = (s, u0, u1, y0, y1, m, d = 0.012) => { const x = s * (hw + d); out.push(...flat(s > 0 ? [[x, y0, -u0], [x, y0, -u1], [x, y1, -u1], [x, y1, -u0]].reverse() : [[x, y0, -u0], [x, y0, -u1], [x, y1, -u1], [x, y1, -u0]], m, [s, 0, 0])); };
  const end = (e, x0, x1, y0, y1, m, d = 0.012) => { const z = e * (hl + d); out.push(...flat(e < 0 ? [[x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z]] : [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], m, [0, 0, e])); };
  for (const s of [1, -1]) {
    if (o.skirt) strip(s, -hl, hl, gc, o.skirt, T.clad); if (o.band) strip(s, -hl, hl, o.band[0], o.band[1], T.band);
    if (o.win !== false) strip(s, -hl + (o.tailSolid ?? 0.75), hl - (fr ? o.nose ?? 0.42 : 0.95), belt, head, VIEW_UP); else if (o.cabWin) strip(s, hl - 1.35, hl - 0.42, 1.35, head, T.glass);
    if (s > 0) for (const [u, w] of o.doors ?? []) strip(s, u - w / 2, u + w / 2, gc + 0.05, o.doorTop ?? 2.5, DOOR, 0.02);
    if (fr) end(-1, s * hw - s * 0.45, s * hw - s * 0.12, (o.lampY ?? 0.72) - 0.08, (o.lampY ?? 0.72) + 0.08, T.lampHead, 0.02);
    if (re) { end(1, s * hw - s * 0.275, s * hw - s * 0.125, 1.075, 1.225, T.tail, 0.02); end(1, s * hw - s * 0.275, s * hw - s * 0.125, 0.865, 1.015, s > 0 ? T.redR : T.redL, 0.02); }
  }
  for (const f of out) if (faceOff(f)) f.v.reverse();
  if (fr) { end(-1, -hw * 0.9, hw * 0.9, o.screenBot ?? 1.08, o.screenTop ?? H - 0.56, T.glass); if (o.dest) end(-1, -hw * 0.72, hw * 0.72, H - 0.48, H - 0.23, DEST); }
  for (const e of [fr ? -1 : 0, re ? 1 : 0]) if (e) { if (o.skirt) end(e, -hw, hw, gc, o.skirt, T.clad, 0.015); if (o.band) end(e, -hw, hw, o.band[0], o.band[1], T.band); }
  if (re && o.rearGlass !== false) end(1, -hw + 0.34, hw - 0.34, 1.66, 2.3, GLASSN);
  return { out, glass: [], hl, hw };
}
const faceOff = (f) => { const n = faceNormal(f.v), v = f.v[0]; return n[0] * v[3] + n[1] * v[4] + n[2] * v[5] < 0; };
const glassOf = (list, sd) => ({ push: (f) => list.push(...(sd > 0 ? [f] : mirrorX([f]))) });

/** The driver's place in what has no car's front: returns what src/driving.js needs, as `interior` in src/vehicle-bodies.js does. */
function cockpit(out, hl, hw, y, H) {
  const x = -hw * 0.5, z = -hl + 1.35;
  out.push(...box(0, y + 0.3, -hl + 0.42, hw * 1.8, 0.5, 0.34, T.dash), ...blob(x, y + 0.4, z, 0.5, 0.14, 0.48, T.seat, { p: 5 }), ...blob(x, y + 0.85, z + 0.27, 0.48, 0.85, 0.14, T.seat, { p: 4 }));
  const seat = y + BIG_HIP, back = z + 0.2, wy = seat + 0.33, wz = back - 0.52, r = 0.2, own = (m) => as(m, { part: PARTS.wheel }), rim = own(T.trim), hub = own(T.dash), R = []; for (let i = 0; i <= 14; i++) { const a = (i / 14) * 2 * Math.PI; R.push([r * Math.cos(a), r * Math.sin(a), 0]); }
  const tilt = (f) => move(turn(f, 'x', -WHEEL_TILT), x, wy, wz); // (it turns in the player's: PARTS.wheel)
  out.push(...tilt(tube(R, 0.016, rim, 5, false)), ...tilt(blob(0, 0, -0.01, 0.13, 0.12, 0.05, hub, { p: 3, nu: 6, nv: 3 })), ...tilt(box(0, 0, -0.005, 2 * r, 0.03, 0.015, hub)), ...tilt(box(0, -r / 2, -0.005, 0.035, r, 0.015, hub)), ...tube([[x, wy - 0.01, wz - 0.03], [x, y + 0.42, wz - 0.3]], 0.035, T.dash, 5));
  const zf = wz - 0.28, dial = wy + 0.138, q = [[-DIAL.w, -DIAL.h], [DIAL.w, -DIAL.h], [DIAL.w, DIAL.h], [-DIAL.w, DIAL.h]]; // the instruments, over the rim as the driver sees it
  out.push(...box(x, dial - 0.006, zf - 0.035, 2 * DIAL.w + 0.03, 2 * DIAL.h + 0.02, 0.03, T.dash), ...box(x, dial - 0.2, zf - 0.06, 0.26, 0.3, 0.06, T.dash), ...flat(q.map(([a, b]) => [x + a, dial + b, zf - (b / DIAL.h) * 0.018]), { ...T.dash, c: [0, 0, 0], cls: CLS.dial }, [0, 0.2, 1]));
  out.push(...sitter({ x, hip: y + BIG_HIP, z: z + 0.1, v: VAR.driver, cls: CLS.person, wheel: [wy + 0.045, wz - 0.02, r * 0.96] }));
  return { x, seat, back, floor: y, ceil: H - 0.3, wheel: [wy, wz, r], dial: dial - wy };
}

/** Mirrors on arms, wipers, plates, roof hatches: what every bus front has. */
function dress(h, o, L) {
  const { out, hl, hw } = h, H = o.hei, near = L === 0;
  if (L === 2) return;
  if (o.front !== false) {
    for (const s of [-1, 1]) {
      const p = [[s * (hw - 0.1), H - 0.42, -hl + 0.12], [s * (hw + 0.13), H - 0.4, -hl - 0.14], [s * (hw + 0.16), H - 0.55, -hl - 0.2]];
      out.push(...tube(p, 0.02, T.trim, near ? 6 : 3, false), ...blob(s * (hw + 0.17), H - 0.8, -hl - 0.18, 0.21, 0.46, 0.12, T.trim, { p: 5, nu: near ? 10 : 6, nv: near ? 6 : 3 }));
      if (near) out.push(...flat([[-0.08, -0.19], [0.08, -0.19], [0.08, 0.19], [-0.08, 0.19]].map(([a, b]) => [s * (hw + 0.17) + a, H - 0.8 + b, -hl - 0.118]), T.mirror));
    }
    if (near) for (const s of [-1, 1]) { const y = (o.screenBot ?? 1.08); out.push(...tube([[s * 0.12, y - 0.03, -hl - 0.02], [s * 0.42, y + 0.28, -hl + 0.0], [s * 0.62, y + 0.55, -hl + 0.075]], 0.012, T.trim, 4)); }
    if (o.dest) out.push(...grid([[[-hw + 0.12, 0.36, -hl + 0.12], [0, 0.36, -hl - 0.09], [hw - 0.12, 0.36, -hl + 0.12]], [[-hw + 0.1, 0.56, -hl + 0.12], [0, 0.56, -hl - 0.1], [hw - 0.1, 0.56, -hl + 0.12]], [[-hw + 0.1, 0.57, -hl + 0.2], [0, 0.57, -hl + 0.02], [hw - 0.1, 0.57, -hl + 0.2]]], T.clad, () => [0, 0.3, -1]));
    out.push(...plate(-1, hl + (o.dest ? 0.105 : 0.015), o.plateY ?? 0.46));
    if (near && o.dest) { // the bicycle rack, folded up against the front
      const z = -hl - 0.17, bar = (pts, r = 0.013) => out.push(...tube(pts, r, T.satin, 4, false));
      for (const y of [0.72, 1.0]) bar([[-0.78, y, z], [0.78, y, z]]);
      for (const x of [-0.78, -0.28, 0.28, 0.78]) bar([[x, 0.6, z + 0.02], [x, 1.02, z]], x * x > 0.5 ? 0.016 : 0.011);
      for (const x of [-0.35, 0.35]) out.push(...box(x, 0.6, z + 0.07, 0.07, 0.07, 0.16, T.clad));
      for (const x of [-0.55, 0.05]) bar([[x, 0.72, z - 0.03], [x + 0.03, 1.12, z - 0.035], [x + 0.13, 1.14, z - 0.035]], 0.012);
    }
  }
  if (near) {
    for (const [u, w, leaves] of o.doors ?? []) { // the rubber lips where two leaves meet and at their hinges, a bar to hold inside
      const top = (o.doorTop ?? 2.5) - 0.04, y0 = (o.gc ?? 0.3) + 0.05, ym = (top + y0) / 2;
      for (const [x, b] of leaves > 1 ? [[u - 0.022, 0.036], [u + 0.022, 0.036], [u - w / 2, 0.03], [u + w / 2, 0.03]] : [[u - w / 2, 0.03], [u + w / 2, 0.03]]) out.push(...box(hw - 0.004, ym, -x, 0.03, top - y0, b, T.rubber, '-x-y'));
      for (const x of [u - w * 0.2, u + w * 0.2]) out.push(...tube([[hw - 0.12, 0.95, -x], [hw - 0.12, 1.75, -x]], 0.014, POLE, 5, false));
    }
    if (o.dest) for (const s of [-1, 1]) {
      out.push(...box(s * (hw - 0.012), (o.head ?? 2.42) + 0.19, 0, 0.034, 0.018, o.len - 0.9, T.trim, s > 0 ? '-x' : '+x')); // the gutter over the windows
      for (const u of [hl - 0.62, 0, -hl + 0.62]) out.push(...box(s * (hw + 0.004), 0.7, -u, 0.02, 0.04, 0.12, u > -hl + 1 ? MARK : MARKR, s > 0 ? '-x' : '+x'));
    }
  }
  if (o.rear !== false) out.push(...box(0, 0.45, hl + 0.03, hw * 1.9, 0.22, 0.1, T.clad), ...plate(1, hl + 0.085, 0.47));
  if (near) for (const s of [-1, 1]) for (const e of [o.front !== false ? -1 : 0, o.rear !== false ? 1 : 0]) if (e) out.push(...box(s * (hw - 0.18), H + 0.005, e * (hl - 0.22 - (e < 0 ? o.rake ?? 0.1 : 0)), 0.1, 0.04, 0.05, e < 0 ? MARK : MARKR));
}
const plate = (e, z, y) => { const q = (w, h, d, m) => flat([[-w * e, y - h, e * (z + d)], [w * e, y - h, e * (z + d)], [w * e, y + h, e * (z + d)], [-w * e, y + h, e * (z + d)]], m); return [...q(0.17, 0.09, 0, T.plateDark), ...q(0.152, 0.076, 0.004, T.plate)]; };

function busRoof(out, len, wid, H, L) {
  const h = len / 2, near = L === 0, pod = (cy, cz, sx, sy, sz, v) => (near ? blob(0, cy, cz, sx, sy, sz, as(POD, { var: v }), { p: 9, nu: 12, nv: 5 }) : box(0, cy, cz, sx, sy, sz, as(POD, { var: v }), '-y'));
  out.push(...pod(H + 0.18, 0.6, wid - 0.6, 0.42, len - 2.6, VAR.cng), ...pod(H + 0.22, -(h - 3.4), wid - 0.6, 0.5, 2.6, VAR.hybrid), ...pod(H + 0.17, h - 1.3, wid - 0.8, 0.38, 1.6, VAR.hybrid));
  if (near) for (let k = -1; k <= 1; k++) out.push(...box(k * 0.45, H + 0.365, h - 1.3, 0.32, 0.015, 1.2, as(LOUV, { var: VAR.hybrid })), ...box(k * 0.5, H + 0.395, 0.6 - (len - 2.6) / 2 + 1.4, 0.36, 0.015, 1.4, as(LOUV, { var: VAR.cng })));
  if (L < 2) for (const u of [0.25 * len, -0.15 * len]) out.push(...box(0, H + 0.05, -u, 0.75, 0.06, 0.75, POD, '-y'));
}

const wheelsOf = (axles, o, dual = []) => axles.map((u, k) => ({ u, r: o.r ?? 0.5, w: o.tw ?? 0.3, x: o.wid / 2 - (o.tw ?? 0.3) / 2 - 0.04, dual: dual.includes(k) }));
const W = 2.59, BH = 3.1;

function cityBus(L) {
  const len = 12.2, h = len / 2, axles = [h - 2.65, -h + 3.2];
  const o = { len, wid: W, hei: BH, axles, doors: [[h - 1.3, 1.05, 2], [h - 0.66 * len, 1.3, 2]], skirt: 0.62, band: [0.8, 1.06], dest: true, louvre: true };
  const p = hull(o, L); dress(p, o, L); busRoof(p.out, len, W, BH, L);
  if (L === 0) p.out.push(...flat([[1.303, 2.52, -(h - 2.1)], [1.303, 2.52, -(h - 3.0)], [1.303, 2.72, -(h - 3.0)], [1.303, 2.72, -(h - 2.1)]], DEST, [1, 0, 0]));
  return { cab: o.cab && { ...o.cab, step: [1, h - 1.3] }, faces: p.out, glass: p.glass, wheels: wheelsOf(axles, o, [1]), S: { ...o, rim: [8] } };
}
export const ARTIC_L = 11.0, ARTIC_R = 7.3;
function articFront(L) {
  const len = ARTIC_L, h = len / 2, axles = [h - 2.65, -h + 1.7];
  const o = { len, wid: W, hei: BH, axles, rear: false, doors: [[h - 1.3, 1.05, 2], [h - 0.6 * len, 1.3, 2]], skirt: 0.62, band: [0.8, 1.06], dest: true, tailSolid: 0.4 };
  const p = hull(o, L); dress(p, o, L); busRoof(p.out, len, W, BH, L);
  return { faces: p.out, glass: p.glass, wheels: wheelsOf(axles, o, [1]), S: { ...o, rim: [8] } };
}
function articRear(L) {
  const L0 = ARTIC_R, h = L0 / 2, len = L0 - 0.9, ax = -(h - 2.0);
  const o = { len, wid: W, hei: BH, axles: [ax + 0.45], front: false, doors: [[len / 2 - 0.45 * len, 1.3, 2]], skirt: 0.62, band: [0.8, 1.06], dest: true, louvre: true };
  const p = hull(o, L); dress(p, o, L);
  const out = move(p.out, 0, 0, 0.45), glass = move(p.glass, 0, 0, 0.45), ribs = L === 0 ? 11 : L === 1 ? 5 : 1, st = 0.92 / ribs;
  for (let k = 0; k < ribs; k++) { const z = -h - 0.02 + (k + 0.5) * st, w = W - 0.14; out.push(...box(0, BH / 2 + 0.2, z, w, BH - 0.52, st * 0.55, BELL, '-y'), ...(L < 2 ? box(0, BH / 2 + 0.2, z + st / 2, w - 0.12, BH - 0.6, st * 0.6, BELL2, '-y+z-z') : [])); }
  out.push(...box(0, 0.36, -h + 0.45, W - 0.5, 0.2, 0.9, T.under));
  return { faces: out, glass, wheels: wheelsOf([ax], o), S: { ...o, len: L0, rim: [8] } };
}

/** The cab of a truck or small bus with its front bumper at u = front. */
function cabAt(front, L) { const c = car(CAB, L), dz = -(front - CAB.len / 2), b = c.cab; return { cab: b && { ...b, back: b.back + dz, wheel: [b.wheel[0], b.wheel[1] + dz, b.wheel[2]], ...(b.hinge && { hinge: [b.hinge[0], b.hinge[1] + dz], door: [b.door[0] + dz, b.door[1]] }) }, faces: move(c.faces, 0, 0, dz), glass: move(c.glass, 0, 0, dz), wheels: c.wheels.map((w) => ({ ...w, u: w.u + front - CAB.len / 2 })) }; }

function boxTruck(L) {
  const len = 7.6, wid = 2.4, H = 3.3, h = len / 2, near = L === 0, c = cabAt(h, L), out = c.faces, x0 = -h + 0.06, x1 = h - 2.36, mid = -(x0 + x1) / 2, bl = x1 - x0, y0 = 0.98;
  if (L < 2) out.push(...blob(0, (y0 + H) / 2, mid, wid, H - y0, bl, T.white, { p: 60, nu: 8, nv: 3 }).slice(0, 0));
  out.push(...box(0, (y0 + H) / 2, mid, wid, H - y0, bl, T.white));
  out.push(...box(0, 0.72, 0.35, 0.95, 0.36, len - 1.2, T.under));
  const rear = -x0 + 0.004;
  if (L < 2) {
    for (const s of [1, -1]) {
      const X = s * (wid / 2);
      out.push(...box(X, y0 + 0.05, mid, 0.03, 0.12, bl + 0.02, T.alu), ...box(X, H - 0.04, mid, 0.03, 0.1, bl + 0.02, T.alu)); for (const z of [-x1, -x0]) out.push(...box(X, (y0 + H) / 2, z, 0.05, H - y0, 0.06, T.alu));
      if (near) { const n = Math.round(bl / 0.61); for (let k = 1; k < n; k++) out.push(...box(X, (y0 + H) / 2, -x1 + (bl * k) / n, 0.014, H - y0 - 0.2, 0.05, T.whiteRib)); for (let k = 0; k < 8; k++) out.push(...box(X + s * 0.012, y0 + 0.05, -x1 + 0.35 + k * 0.62, 0.012, 0.05, 0.28, k % 2 ? T.plate : T.reflR)); }
      out.push(...flat([[s * 0.95 - 0.09, 0.78, rear + 0.05], [s * 0.95 + 0.09, 0.78, rear + 0.05], [s * 0.95 + 0.09, 0.92, rear + 0.05], [s * 0.95 - 0.09, 0.92, rear + 0.05]], T.tail), ...flat([[s * 0.72 - 0.08, 0.78, rear + 0.05], [s * 0.72 + 0.08, 0.78, rear + 0.05], [s * 0.72 + 0.08, 0.92, rear + 0.05], [s * 0.72 - 0.08, 0.92, rear + 0.05]], s > 0 ? T.redR : T.redL));
      out.push(...flat([[s * 0.86 - 0.3, 0.2, -x0 - 1.2], [s * 0.86 + 0.3, 0.2, -x0 - 1.2], [s * 0.86 + 0.3, 0.95, -x0 - 1.2], [s * 0.86 - 0.3, 0.95, -x0 - 1.2]], T.rubber));
    }
    // rear: a roll-up door in slats, or two leaves; the step bumper
    out.push(...box(0, 0.86, rear, wid - 0.06, 0.2, 0.09, T.clad)); if (near) { for (let k = 1; k < 8; k++) out.push(...box(0, y0 + 0.1 + k * 0.26, rear + 0.004, wid - 0.26, 0.012, 0.006, T.trim)); for (const s of [1, -1]) out.push(...box(s * (wid / 2 - 0.09), (y0 + H) / 2, rear + 0.008, 0.05, H - y0 - 0.1, 0.03, T.alu)); out.push(...box(0, y0 + 0.28, rear + 0.02, 0.22, 0.05, 0.04, T.steel)); }
    if (near) { // hinges, the two latches, and the rails along the sides that keep people from under the wheels
      for (const s of [1, -1]) {
        out.push(...box(s * 0.42, y0 + 0.13, rear + 0.02, 0.16, 0.035, 0.03, T.satin), ...box(s * 0.42 + 0.05, y0 + 0.17, rear + 0.024, 0.03, 0.1, 0.03, T.satin));
        for (const y of [0.5, 0.72]) out.push(...box(s * (wid / 2 - 0.05), y, -0.55, 0.03, 0.07, 2.4, T.alu));
        for (const z of [-1.5, -0.55, 0.45]) out.push(...box(s * (wid / 2 - 0.08), 0.73, z, 0.03, 0.55, 0.05, T.clad));
      }
    }
    out.push(...box(0, 0.5, rear - 0.05, wid - 0.4, 0.09, 0.09, T.clad), ...box(0.75, 0.62, rear - 0.05, 0.07, 0.3, 0.07, T.clad), ...box(-0.75, 0.62, rear - 0.05, 0.07, 0.3, 0.07, T.clad), ...plate(1, rear + 0.05, 0.86));
    for (let k = -2; k <= 2; k++) out.push(...box(k * 0.2, H - 0.05, -x1 - 0.012, 0.07, 0.035, 0.02, MARK)); out.push(...blob(-0.9, 0.66, -x1 + 0.9, 0.5, 0.44, 0.9, T.alu, { p: 3, nu: near ? 10 : 6, nv: near ? 6 : 3 }));
    out.push(...delivery(h, near));
  } else for (const s of [1, -1]) out.push(...flat([[s * 0.95 - 0.12, 0.78, rear + 0.02], [s * 0.95 + 0.12, 0.78, rear + 0.02], [s * 0.95 + 0.12, 0.94, rear + 0.02], [s * 0.95 - 0.12, 0.94, rear + 0.02]], T.tail));
  return { cab: c.cab, faces: out, glass: c.glass, wheels: [...c.wheels, { u: -h + 1.75, r: 0.4, w: 0.25, x: wid / 2 - 0.2, dual: true }], S: { len, wid, hei: H, rim: [7] } };
}
/** The small bus on a van front: school or shuttle, by its paint. */
function miniBus(L) {
  const len = 7.5, h = len / 2, c = cabAt(h, L), bl = len - 2.1, o = { len: bl, wid: 2.35, hei: 2.9, axles: [], front: false, r: 0.4, tw: 0.26, doors: [[bl / 2 - 0.62, 0.8, 2]], belt: 1.5, head: 2.35, doorTop: 2.45, gc: 0.45, rr: 0.16, skirt: 0.56, roofM: T.paint, tailSolid: 0.35, rearDoors: true }, ax = -h + 1.95;
  o.axles = [ax + 1.05]; const p = hull(o, L); dress(p, o, L);
  const out = [...c.faces, ...move(p.out, 0, 0, 1.05)], glass = [...c.glass, ...move(p.glass, 0, 0, 1.05)], z0 = 1.05 - bl / 2;
  out.push(...flat([[1.1, 0.5, z0 - 0.002], [-1.1, 0.5, z0 - 0.002], [-1.1, 2.75, z0 - 0.002], [1.1, 2.75, z0 - 0.002]], T.paint));
  if (L < 2) for (const s of [1, -1]) for (const y of [0.98, 1.36]) out.push(...box(s * 1.18, y, 1.05, 0.02, 0.045, bl - 0.4, T.trim));
  return { cab: c.cab, faces: out, glass, wheels: [...c.wheels, ...wheelsOf([ax], o, [0])], S: { len, wid: 2.35, hei: 2.9, rim: [7] } };
}
/** The parcel step van: a tall box with a snub front, a sliding door each side. */
function stepVan(L) {
  const len = 7.0, h = len / 2, o = { len, wid: 2.25, hei: 2.95, axles: [h - 1.15, -h + 1.9], win: false, cabWin: true, body: T.paint, roofM: own(0xd2d4d4), skirt: 0.5, belt: 1.3, head: 2.2, screenBot: 1.4, screenTop: 2.3, rake: 0.34, r: 0.41, tw: 0.27, gc: 0.42, rearGlass: false, rearDoors: true, grille: true, lampY: 0.86, seams: [h - 1.5, h - 2.3], rr: 0.09, cockpitY: 0.45, plateY: 0.6 };
  const p = hull(o, L), out = p.out; dress(p, o, L); if (L < 2) p.out.push(...delivery(h, L === 0)); if (L === 0) p.out.push(...flat([[-1.05, 0.5, -h + 2.2], [1.05, 0.5, -h + 2.2], [1.05, 2.8, -h + 2.2], [-1.05, 2.8, -h + 2.2]].reverse(), T.room, [0, 0, -1]));
  const hw = o.wid / 2;
  if (L < 2) for (const s of [1, -1]) { // rub rails along the box, a sliding door's rail and handle, the step under it
    for (const [y, a, b] of [[0.96, -h + 2.32, h - 0.15], [0.68, -h + 2.32, h - 2.42]]) out.push(...box(s * (hw + 0.004), y, (a + b) / 2, 0.02, 0.06, b - a, T.alu, s > 0 ? '-x-y' : '+x-y'));
    if (L === 0) {
      out.push(...box(s * (hw - 0.012), 2.56, -h + 1.75, 0.034, 0.05, 2.2, T.alu, s > 0 ? '-x' : '+x'), ...box(s * (hw + 0.012), 1.2, -h + 1.42, 0.03, 0.05, 0.16, T.trim), ...box(s * (hw - 0.02), 0.44, -h + 1.72 + 0.35, 0.1, 0.05, 0.62, T.steel));
      for (const y of [0.85, 1.55, 2.4]) out.push(...box(s * (hw - 0.33), y, h + 0.012, 0.13, 0.05, 0.02, T.satin)); // the rear doors' hinges
      out.push(...box(s * 0.07, 1.25, h + 0.016, 0.03, 0.2, 0.03, T.satin));
      for (const z of [-h + 2.9, h - 0.3]) out.push(...box(s * (hw + 0.004), 0.55, z, 0.02, 0.04, 0.12, z < 0 ? MARK : MARKR, s > 0 ? '-x' : '+x'));
    }
  }
  return { cab: o.cab && { ...o.cab, step: [-1, h - 1.75] }, faces: p.out, glass: p.glass, wheels: wheelsOf(o.axles, o, [1]), S: { ...o, rim: [7] } };
}

/** name -> { type (traffic-sim TYPES index), share, build(level), paint: a fixed colour or null } */
export const BIG = {
  boxtruck: { type: 5, share: 10, len: 7.6, wid: 2.4, hei: 3.3, build: boxTruck },
  stepvan: { type: 5, share: 7, len: 7.0, wid: 2.25, hei: 2.95, build: stepVan, paints: [0xe6e6e2, 0x4a3a2c, 0xe6e6e2, 0x8c9094] },
  minibus: { type: 5, share: 4, len: 7.5, wid: 2.35, hei: 2.9, build: miniBus, paints: [0xe8a012, 0xe8e8e4, 0xe8a012] },
  bus: { type: 6, share: 1, len: 12.2, wid: W, hei: BH, build: cityBus },
  articF: { type: -1, share: 0, len: ARTIC_L, wid: W, hei: BH, build: articFront },
  articR: { type: 7, share: 1, len: ARTIC_R, wid: W, hei: BH, build: articRear },
};
