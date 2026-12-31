// What the things of an event are made of: flat-coloured boxes, tubes, balls and sheets, some with a picture on, and ready
// tables, canopies, boards and chairs. An event calls these in its props(kit, day); src/happenings/index.js draws them,
// all events together in one batch. No material, no texture, no draw call of anybody's own.
//
// A thing stands at x, z (metres of the world), turned by h like a person: its front, local -z, looks along
// (-sin h, -cos h), its right is +x; y up from the ground (or from `y`, which is given above the ground).
//
//   kit.put({ x, z, h?, y?, solid?, small?, moves?, key? }, (p) => { ...parts... }) -> its number, for out.prop() in step()
//     solid   what of it is in the way: { r } a disc round x, z, or { w, d } a box; list of either with x, z in its own frame
//     small   drawn only near (45 m): what lies on a table
//     moves   step() moves it (out.prop); it never stands in anybody's way
//     far     drawn up to so many metres; else 210, or 45 when small
//     fine    beyond so many metres it is drawn as make() makes it with p.simple = true
//     on      () -> is it there now? asked every picture; only for what is not solid
//     faces   it turns its front to the camera (the sign over somebody's head)
//     key     things with the same key are the same shape: made once
//   p.box(w, h, d, x, y0, z, color, { ry, rx, rz, pic, on, glow })   standing on y0; pic: a picture on its side `on` ('front', 'back', 'top', 'both')
//   p.tube(r0, r1, h, n, x, y0, z, color, { open, rx, rz, glow })    upright, r0 below, r1 above
//   p.ball(r, x, y, z, color, { sx, sy, sz, n, glow })
//   p.sheet([a, b, c, d], color, { pic, glow, one })                  four corners, against the clock from outside; seen from both sides
//   p.pole([x, y, z], [x, y, z], r, color)                             a thin bar
//   glow 0..1: shines of itself as it gets dark (clock.night); it lights nothing round it
import * as THREE from 'three';

const _c = new THREE.Color(), _m = new THREE.Matrix4(), _e = new THREE.Euler();

let hexOf = -1; // the colour _c has
export class Parts {
  constructor(lay, event) { this.lay = lay; this.event = event; this.simple = false; this.pos = []; this.nor = []; this.col = []; this.uv = []; }
  tri(a, b, c, color, glow, uvs) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-10) return;
    nx /= l; ny /= l; nz /= l; if (color !== hexOf) { _c.setHex(color); hexOf = color; }
    const [pu, pv] = this.lay.plain;
    for (let i = 0; i < 3; i++) { const p = i === 0 ? a : i === 1 ? b : c; this.pos.push(p[0], p[1], p[2]); this.nor.push(nx, ny, nz); this.col.push(_c.r, _c.g, _c.b, 1 - glow); this.uv.push(uvs ? uvs[i][0] : pu, uvs ? uvs[i][1] : pv); };
  }
  /** a lower left, b lower right, c upper right, d upper left, as seen from outside. */
  quad(a, b, c, d, color, { pic, glow = 0 } = {}) {
    if (!pic) { this.tri(a, b, c, color, glow); this.tri(a, c, d, color, glow); return; }
    const [u0, v0, u1, v1] = this.lay.uv(this.event, pic), A = [u0, v0], B = [u1, v0], C = [u1, v1], D = [u0, v1];
    this.tri(a, b, c, 0xffffff, glow, [A, B, C]); this.tri(a, c, d, 0xffffff, glow, [A, C, D]);
  }
  sheet([a, b, c, d], color, o = {}) { this.quad(a, b, c, d, color, o); if (!o.one) this.quad(b, a, d, c, o.back ?? color, o.both ? o : { glow: o.glow }); }
  box(w, h, d, x, y0, z, color, { rx = 0, ry = 0, rz = 0, pic, on = 'front', glow = 0, under = y0 > 0.3 } = {}) {
    _m.makeRotationFromEuler(_e.set(rx, ry, rz, 'YXZ'));
    const E = _m.elements, X = w / 2, Z = d / 2, t = (a, b, c) => { b -= h / 2; return [x + E[0] * a + E[4] * b + E[8] * c, y0 + h / 2 + E[1] * a + E[5] * b + E[9] * c, z + E[2] * a + E[6] * b + E[10] * c]; };
    const o = (side) => ({ glow, pic: on === side || (on === 'both' && side !== 'top') ? pic : undefined });
    this.quad(t(X, 0, -Z), t(-X, 0, -Z), t(-X, h, -Z), t(X, h, -Z), color, o('front'));
    this.quad(t(-X, 0, Z), t(X, 0, Z), t(X, h, Z), t(-X, h, Z), color, o('back'));
    this.quad(t(X, 0, Z), t(X, 0, -Z), t(X, h, -Z), t(X, h, Z), color, { glow });
    this.quad(t(-X, 0, -Z), t(-X, 0, Z), t(-X, h, Z), t(-X, h, -Z), color, { glow });
    this.quad(t(X, h, -Z), t(-X, h, -Z), t(-X, h, Z), t(X, h, Z), color, o('top')); // (read by who stands before it: its foot at the front)
    if (under) this.quad(t(-X, 0, -Z), t(X, 0, -Z), t(X, 0, Z), t(-X, 0, Z), color, { glow });
  }
  tube(r0, r1, h, n, x, y0, z, color, { open = false, rx = 0, rz = 0, glow = 0 } = {}) {
    _m.makeRotationFromEuler(_e.set(rx, 0, rz)); const E = _m.elements, t = (a, b, c) => [x + E[0] * a + E[4] * b + E[8] * c, y0 + E[1] * a + E[5] * b + E[9] * c, z + E[2] * a + E[6] * b + E[10] * c];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
      this.quad(t(cb * r0, 0, sb * r0), t(ca * r0, 0, sa * r0), t(ca * r1, h, sa * r1), t(cb * r1, h, sb * r1), color, { glow });
      if (!open && r1 > 1e-3) this.tri(t(0, h, 0), t(cb * r1, h, sb * r1), t(ca * r1, h, sa * r1), color, glow);
    }
  }
  ball(r, x, y, z, color, { sx = 1, sy = 1, sz = 1, n = 6, glow = 0 } = {}) {
    const m = Math.max(3, n >> 1), t = (i, j) => { const a = (i / n) * Math.PI * 2, b = (j / m) * Math.PI; return [x + r * sx * Math.sin(b) * Math.cos(a), y + r * sy * Math.cos(b), z + r * sz * Math.sin(b) * Math.sin(a)]; };
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) this.quad(t(i + 1, j + 1), t(i, j + 1), t(i, j), t(i + 1, j), color, { glow });
  }
  pole([ax, ay, az], [bx, by, bz], r, color, { glow = 0 } = {}) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, L = Math.hypot(dx, dy, dz), flat = Math.hypot(dx, dz);
    const s = flat > 1e-5 ? [dz / flat, 0, -dx / flat] : [1, 0, 0], u = [(dy * s[2] - dz * s[1]) / L, (dz * s[0] - dx * s[2]) / L, (dx * s[1] - dy * s[0]) / L];
    const at = (p, i, j) => [p[0] + (s[0] * i + u[0] * j) * r, p[1] + (s[1] * i + u[1] * j) * r, p[2] + (s[2] * i + u[2] * j) * r], A = [ax, ay, az], B = [bx, by, bz], ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let k = 0; k < 4; k++) { const [i, j] = ring[k], [m, n] = ring[(k + 1) % 4]; this.quad(at(A, i, j), at(A, m, n), at(B, m, n), at(B, i, j), color, { glow }); }
    for (const [p, back] of [[A, 1], [B, 0]]) { const q = ring.map(([i, j]) => at(p, i, j)); if (back) this.quad(q[3], q[2], q[1], q[0], color, { glow }); else this.quad(q[0], q[1], q[2], q[3], color, { glow }); }
  }
  get triangles() { return this.pos.length / 9; }
}

/** Collects the things of one event on one day. */
export function createKit(day = 0) {
  const things = [];
  const kit = {
    day, things,
    put(at, make) { things.push({ x: at.x, z: at.z, h: at.h ?? 0, y: at.y ?? 0, solid: at.solid ?? null, small: !!at.small, far: at.far ?? null, fine: at.fine ?? 0, moves: !!at.moves, lies: !!at.lies, hangs: !!at.hangs, faces: !!at.faces, on: at.on ?? null, key: at.key ?? null, make }); return things.length - 1; },
    /** A point of a thing's own frame in the world: `right` of it, `ahead` of it. */
    from: (at, right, ahead) => [at.x + Math.cos(at.h ?? 0) * right - Math.sin(at.h ?? 0) * ahead, at.z - Math.sin(at.h ?? 0) * right - Math.cos(at.h ?? 0) * ahead],

    /** A folding table with a cloth to the ground in front: 0.74 m high. cloth: colour, or null: bare. pic: on the cloth. */
    table(at, { w = 1.83, d = 0.76, cloth = 0x2d6b70, pic = null, key } = {}) {
      return kit.put({ solid: { w, d }, key: key ?? (pic ? null : `table/${w}/${d}/${cloth}`), ...at }, (p) => {
        const X = w / 2, Z = d / 2, H = 0.74;
        p.box(w, 0.035, d, 0, H - 0.04, 0, 0xe4e2da);
        for (const sx of [-1, 1]) { for (const sz of [-1, 1]) p.pole([sx * (X - 0.12), 0, sz * (Z - 0.1)], [sx * (X - 0.12), H - 0.04, sz * (Z - 0.1)], 0.014, 0x5d6166); p.pole([sx * (X - 0.12), 0.2, -(Z - 0.1)], [sx * (X - 0.12), 0.2, Z - 0.1], 0.011, 0x5d6166); }
        if (cloth === null) return;
        const e = 0.014, x = X + e, z = Z + e, y = H + 0.004, foot = 0.05, fl = 0.035; // (it falls a little outwards)
        p.quad([x, y, -z], [-x, y, -z], [-x, y, z], [x, y, z], cloth);
        const side = darker(cloth, 0.9);
        p.quad([x + fl, foot, -z - fl], [-x - fl, foot, -z - fl], [-x, y, -z], [x, y, -z], cloth, pic ? { pic } : {});
        p.quad([-x - fl, foot, -z - fl], [x + fl, foot, -z - fl], [x, y, -z], [-x, y, -z], side); // (from behind)
        for (const s of [1, -1]) { const q = [[s * (x + fl), foot, s * z], [s * (x + fl), foot, -s * z], [s * x, y, -s * z], [s * x, y, s * z]]; p.quad(...q, side); p.quad(q[1], q[0], q[3], q[2], side); }
        p.quad([-x, 0.5, z + 0.01], [x, 0.5, z + 0.01], [x, y, z], [-x, y, z], cloth); // behind it hangs short
      });
    },
    /** A pop-up canopy on four legs: roof edge at 2.15 m, its top at 3 m. light: no weights at its feet, a plain edge: a third of the triangles, for a row of them. */
    canopy(at, { size = 2.9, color = 0xf2efe6, trim = color, light = false } = {}) {
      const s = size / 2 - 0.06;
      return kit.put({ solid: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => ({ x: x * s, z: z * s, r: 0.06 })), key: `canopy/${size}/${color}/${trim}${light ? '/light' : ''}`, ...at }, (p) => {
        const R = size / 2 + 0.04, lo = 2.15, eave = 2.4, top = [0, 3.02, 0];
        for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.pole([x * s, 0, z * s], [x * s, eave, z * s], 0.02, 0xc9cbcc); if (light) continue; p.box(0.16, 0.02, 0.16, x * s, 0, z * s, 0x8f9598); p.box(0.2, 0.16, 0.2, x * s, 0.02, z * s, 0x3c3f45, { ry: 0.4 }); }
        for (let k = 0; k < 4; k++) {
          const a = k * Math.PI / 2, c = Math.round(Math.cos(a)), n = Math.round(Math.sin(a)), t = (x, y, z) => [x * c + z * n, y, -x * n + z * c];
          const A = t(R, eave, -R), B = t(-R, eave, -R);
          p.tri(A, B, top, color, 0); p.tri(B, A, top, darker(color, 0.82), 0);
          if (light) p.sheet([t(R, lo + 0.06, -R), t(-R, lo + 0.06, -R), B, A], trim, { back: darker(trim, 0.85) });
          else for (let i = 0; i < 6; i++) { // the valance, in scallops
            const x0 = R - (2 * R * i) / 6, x1 = R - (2 * R * (i + 1)) / 6, col = i % 2 ? trim : color;
            p.sheet([t(x0 - 0.05, lo + 0.03, -R), t(x1 + 0.05, lo + 0.03, -R), t(x1, eave, -R), t(x0, eave, -R)], col, { back: darker(col, 0.85) });
          }
        }
      });
    },
    /** A board that stands on the ground by itself, both faces printed: an A of two boards. pic: 3 to 4 high. */
    aboard(at, { w = 0.6, h = 0.95, pic, frame = 0x5d4836 } = {}) {
      return kit.put({ solid: { w, d: 0.5 }, ...at }, (p) => {
        for (const s of [1, -1]) {
          const f = (x, y, out) => [x * s, y, -s * (0.24 * (1 - y / h) + out)];
          p.quad(f(w / 2, 0.03, 0.02), f(-w / 2, 0.03, 0.02), f(-w / 2, h, 0.02), f(w / 2, h, 0.02), frame); p.quad(f(-w / 2, 0.03, -0.005), f(w / 2, 0.03, -0.005), f(w / 2, h, -0.005), f(-w / 2, h, -0.005), darker(frame, 0.7));
          p.quad(f(w / 2 - 0.035, 0.11, 0.024), f(-w / 2 + 0.035, 0.11, 0.024), f(-w / 2 + 0.035, h - 0.04, 0.024), f(w / 2 - 0.035, h - 0.04, 0.024), 0xffffff, { pic });
          p.quad(f(w / 2, h, 0.02), f(-w / 2, h, 0.02), f(-w / 2, h, -0.02), f(w / 2, h, -0.02), frame);
        }
      });
    },
    /** A folded poster board on a table (three leaves), or any board standing on y. */
    poster(at, { w = 0.62, h = 0.55, pic, back = 0xd9d4c6 } = {}) {
      return kit.put({ y: 0.746, ...at }, (p) => {
        const X = w / 2, lean = 0.05, s = 0.17, z1 = -0.12; // (the wings come forward)
        p.quad([X, 0, 0], [-X, 0, 0], [-X, h, lean], [X, h, lean], 0xffffff, { pic }); p.quad([-X, 0, 0.006], [X, 0, 0.006], [X, h, lean + 0.006], [-X, h, lean + 0.006], back);
        for (const k of [1, -1]) { const a = [k * X, 0, 0], b = [k * (X + s), 0, z1], c = [k * (X + s), h, z1 + lean], d = [k * X, h, lean]; p.sheet(k > 0 ? [b, a, d, c] : [a, b, c, d], back); }
      });
    },
    /** A sheet of paper folded to a tent, or a sign on a stick: a small written one for a table. */
    card(at, { w = 0.3, h = 0.2, pic } = {}) {
      return kit.put({ y: 0.746, small: true, ...at }, (p) => { p.quad([w / 2, 0, -0.05], [-w / 2, 0, -0.05], [-w / 2, h, 0], [w / 2, h, 0], 0xffffff, { pic }); p.quad([-w / 2, 0, 0.05], [w / 2, 0, 0.05], [w / 2, h, 0], [-w / 2, h, 0], 0xf2efe6); });
    },
    /** A stack of flyers, a little untidy. */
    flyers(at, { pic, color = 0xf2efe6, n = 3 } = {}) {
      return kit.put({ y: 0.746, small: true, ...at }, (p) => { for (let i = 0; i < n; i++) p.box(0.15, 0.012, 0.21, 0.006 * (i % 2), i * 0.012, 0, i % 2 ? darker(color, 0.93) : color, { ry: ((i * 37) % 11 - 5) * 0.025, pic: i === n - 1 ? pic : undefined, on: 'top' }); });
    },
    /** A bowl of sweets. */
    sweets(at, { bowl = 0x86a8cc, colors = [0xd94c5c, 0xf0b81c, 0x3f9a6a, 0xe2762f, 0x9a6fc0] } = {}) {
      return kit.put({ y: 0.746, small: true, key: `sweets/${bowl}`, ...at }, (p) => {
        p.tube(0.07, 0.14, 0.085, 9, 0, 0, 0, bowl, { open: true }); p.tube(0.128, 0.128, 0.01, 9, 0, 0.055, 0, 0x8a5838);
        for (let i = 0; i < 11; i++) { const a = i * 2.4, r = 0.032 * Math.sqrt(i); p.ball(0.026, Math.cos(a) * r, 0.085 - r * 0.15, Math.sin(a) * r, colors[i % colors.length], { n: 4, sx: 1.25 }); }
      });
    },
    /** A folding chair; it faces like a person who sits on it (pose 'sit' with its origin 0.24 m ahead of the middle). */
    chair(at, { color = 0x3c3f45 } = {}) {
      return kit.put({ solid: { w: 0.46, d: 0.46 }, key: `chair/${color}`, ...at }, (p) => {
        p.box(0.42, 0.03, 0.4, 0, 0.42, 0, color); p.box(0.42, 0.2, 0.025, 0, 0.62, 0.21, color, { rx: -0.12 });
        for (const s of [1, -1]) { p.pole([s * 0.21, 0, -0.2], [s * 0.21, 0.84, 0.23], 0.012, 0x9ea3a6); p.pole([s * 0.19, 0, 0.22], [s * 0.19, 0.44, -0.16], 0.012, 0x9ea3a6); }
      });
    },
    /** Cardboard box, its lid open; tape round it. */
    carton(at, { w = 0.45, h = 0.32, d = 0.35, color = 0xb08a5c } = {}) {
      return kit.put({ solid: { w, d }, key: `carton/${w}/${h}/${d}`, ...at }, (p) => { p.box(w, h, d, 0, 0, 0, color); p.box(w + 0.004, h + 0.003, 0.06, 0, 0, 0, 0xcdb48a); });
    },
  };
  return kit;
}
/** The colour, k times as bright. */
export const darker = (hex, k) => (Math.min(255, Math.round(((hex >> 16) & 255) * k)) << 16) | (Math.min(255, Math.round(((hex >> 8) & 255) * k)) << 8) | Math.min(255, Math.round((hex & 255) * k));

/** What of a thing is in the way, as [x, z, r] or [x, z, h, halfDepth, halfWidth] in the world. */
export function solidsOf(t) {
  const c = Math.cos(t.h), s = Math.sin(t.h);
  return (Array.isArray(t.solid) ? t.solid : t.solid ? [t.solid] : []).map((q) => {
    const a = q.x ?? 0, b = q.z ?? 0, x = t.x + c * a + s * b, z = t.z - s * a + c * b;
    return q.r ? [x, z, q.r] : [x, z, t.h, q.d / 2, q.w / 2];
  });
}
/** The same as round posts, for people to walk round: a box becomes a row of discs. */
export function postsOf(t) {
  return solidsOf(t).flatMap((q) => {
    if (q.length === 3) return [q];
    const [x, z, h, hd, hw] = q, long = hw >= hd, L = Math.max(hd, hw), r = Math.min(hd, hw), n = Math.max(1, Math.ceil((L - r) / (r * 0.8)) + 1), out = [];
    for (let i = 0; i < n; i++) { const a = n < 2 ? 0 : (-1 + (2 * i) / (n - 1)) * (L - r); out.push(long ? [x + Math.cos(h) * a, z - Math.sin(h) * a, r] : [x - Math.sin(h) * a, z - Math.cos(h) * a, r]); }
    return out;
  });
}
