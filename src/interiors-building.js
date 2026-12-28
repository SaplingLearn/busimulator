// One building's inside on the graphics card, and what of it the camera sees.
//
// Everything opaque is one multi-draw call: the rooms' own faces ("runs" of the file, drawn with the
// identity matrix) and the furniture and door leaves (parts of the kit, a matrix each). Whatever is
// see-through is a second one. Each frame look() walks from the camera's room through the openings,
// narrowing the view at each, and lists only the rooms that show.

import * as THREE from 'three';
import { inRing } from './interiors-data.js';
import { createWorld } from './interiors-world.js';
import { LAPTOP, places } from './inside-places.js';
import { bakeMap, createLight, encode, soft } from './interiors-light.js';
import { createInteriorMaterial, materialTexture } from './interiors-material.js';

/** How finely it is drawn. far (m): beyond this a part is drawn in its simple form; tiny (of the distance): smaller furniture is left out;
 *  rooms: how many openings deep one sees; glass: with what is see-through; fronts: with the leaves of the front doors. */
export const FINE = { far: 12, tiny: 0.004, rooms: 14, glass: true, fronts: true };
/** The same through a pane, from the street (src/glass-inside.js). */
export const PANES = { far: 4, tiny: 0.012, rooms: 2, glass: true, fronts: false }; // (the outdoors has a leaf of its own there)
const DOOR_TURN = 88 * Math.PI / 180;
const FULL = [-1, -1, 1, 1];
export const DIM = 0.45;          // a window that lets less light by (coloured, painted over) shows nothing of the outdoors

class Batch extends THREE.BatchedMesh { // the draw list is written by look()
  onBeforeRender() {}
  onBeforeShadow() {}
}


const THIN = 0.06; // m: furniture narrower than this throws no shadow (a texel of the shadow map is 0.13 m)
const WALL = 0.12; // m: how thick a wall is to the sun
const LID = 0.32;  // m: how far a ceiling reaches over the wall, or the soft edge of the light runs along the top of the wall
const OVER = 0.8;  // m: the soft sun (src/look.js) asks up to 0.7 m along a wall, so also above the ceiling: where nothing is built there, a second one is
export class Inside {
  constructor(data, kit, uniforms, empty = false) { // empty: no people
    this.empty = empty; this.places = [];
    this.data = data; this.kit = kit;
    this.ref = data.ref;
    this.cos = Math.cos(data.yaw); this.sin = Math.sin(data.yaw);
    this.matrix = new THREE.Matrix4().makeRotationY(data.yaw).setPosition(data.x, 0, data.z);
    this.world = null; this.ready = false; this.time = 0;
    this.uniforms = { ...uniforms, tMats: { value: null }, tInst: { value: null }, tLight: { value: null } };
    for (const d of data.doors) { d.open = d.state === 'open' ? 1 : 0; d.want = d.open; d.hold = 0; }
    this.group = new THREE.Group();
    this.group.matrixAutoUpdate = false;
    this.group.matrix.copy(this.matrix);
    this.passed = [];               // of the last look(): ways into the next building that show, each with its part of the picture
    this.out = this.through = null; // and the parts of the picture that the outdoors shows in, and that one looks in through
    this.parts = []; this.used = 0; this.cam = [0, 0, 0]; this.clip = new Float64Array(12); this.late = []; this.nLate = 0; this.end = -1; // room to work in
    this.numbers = { rooms: 0, tris: 0, draws: 0 };
  }

  toLocal(x, z) { const dx = x - this.data.x, dz = z - this.data.z; return [dx * this.cos - dz * this.sin, dx * this.sin + dz * this.cos]; }
  toWorld(x, z) { return [this.data.x + x * this.cos + z * this.sin, this.data.z - x * this.sin + z * this.cos]; }

  /** Build it in pieces: call next() until done. */
  * build() {
    const { data: b, kit } = this;
    this.world = createWorld(b, kit);
    yield;
    const light = this.light = createLight(b, kit);
    yield;
    const map = yield* bakeMap(b, light);
    yield;
    this.places = this.empty ? [] : yield* places(b, this.world, kit); // where people can be (src/interiors-people.js)

    // ---- which quads: the building's own, then the parts it uses, near and far
    const own = b.quads, runs = [], sheets = [];
    const used = new Map();
    let total = own.n;
    const need = (name) => {
      if (used.has(name)) return used.get(name);
      const p = kit.parts.get(name);
      if (!p) { console.warn(`interiors: ${this.ref} needs ${name}, which the kit does not have`); used.set(name, null); return null; }
      const put = (r) => { const at = { first: total, opaque: r.opaque, glass: r.glass, from: r.first }; total += r.opaque + r.glass; return at; };
      const near = put(p.near), u = { part: p, near, far: p.far === p.near ? near : put(p.far), r: 0, c: [0, 0, 0] };
      const [x0, x1, y0, y1, z0, z1] = p.box;
      u.c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
      u.r = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2;
      used.set(name, u);
      return u;
    };
    const P = b.placed;
    this.items = []; // { u, id, room, x, y, z (its middle), r }
    for (let i = 0; i < P.n; i++) {
      const u = need(b.parts[P.part[i]]);
      if (!u) continue;
      const c = Math.cos(P.turn[i]), s = Math.sin(P.turn[i]);
      this.items.push({ u, id: this.items.length + 1, room: P.room[i], ox: P.x[i], oy: P.y[i], oz: P.z[i], c, s, tint: P.tint[i], tint2: P.tint2[i], x: P.x[i] + u.c[0] * c + u.c[2] * s, y: P.y[i] + u.c[1], z: P.z[i] - u.c[0] * s + u.c[2] * c, door: null });
    }
    for (const p of this.places) { // a laptop for whoever may have one with him: shown while he has
      const u = p.prop && p.does.some((d) => d === 'sitLaptop' || d === 'sitLap') ? need(LAPTOP) : null;
      if (!u) continue;
      const q = p.prop, c = -Math.cos(q.turn), s = -Math.sin(q.turn);
      this.items.push(p.item = { u, id: this.items.length + 1, room: p.room, ox: q.x, oy: q.y, oz: q.z, c, s, tint: 0, tint2: 0, x: q.x, y: q.y + u.c[1], z: q.z, door: null, off: true, own: true });
    }
    this.leaves = [];
    for (const d of b.doors) for (const l of d.leaves) {
      const u = need(l.part);
      if (!u) continue;
      const o = d.port;
      const it = { u, id: this.items.length + 1 + this.leaves.length, room: o.a, x: (o.pa[0][0] + o.pb[1][0]) / 2, y: (o.y0 + o.y1) / 2, z: (o.pa[0][1] + o.pb[1][1]) / 2, door: d, leaf: l, at: -1, tint: 0, tint2: 0 };
      this.leaves.push(it);
    }
    const pos = new Float32Array(total * 12), nrm = new Int8Array(total * 16), aM = new Uint8Array(total * 16), aL = new Uint8Array(total * 16);
    const shift = b.mats.length;
    const n = [0, 0, 0];
    /** Copy quad i of `q` to place k; returns its normal in n. */
    const copy = (q, i, k, mat, flags) => {
      const a = i * 12, o = k * 12, p = q.pos;
      for (let j = 0; j < 12; j++) pos[o + j] = p[a + j];
      // diagonals: right for quads and for triangles whose last two corners are one
      const ux = p[a + 6] - p[a], uy = p[a + 7] - p[a + 1], uz = p[a + 8] - p[a + 2];
      const t = q.tri[i] ? 3 : 9, s = q.tri[i] ? 0 : 3;
      const vx = p[a + t] - p[a + s], vy = p[a + t + 1] - p[a + s + 1], vz = p[a + t + 2] - p[a + s + 2];
      n[0] = uy * vz - uz * vy; n[1] = uz * vx - ux * vz; n[2] = ux * vy - uy * vx;
      if (q.tri[i]) { n[0] = -n[0]; n[1] = -n[1]; n[2] = -n[2]; }
      const L = Math.hypot(n[0], n[1], n[2]) || 1;
      n[0] /= L; n[1] /= L; n[2] /= L;
      // does its longest side run along s, the horizontal axis of its pattern? (wood grain)
      const e1 = Math.hypot(p[a + 3] - p[a], p[a + 4] - p[a + 1], p[a + 5] - p[a + 2]), e2 = Math.hypot(p[a + 6] - p[a + 3], p[a + 7] - p[a + 4], p[a + 8] - p[a + 5]);
      const g = e1 >= e2 ? 0 : 3, dx = p[a + g + 3] - p[a + g], dy = p[a + g + 4] - p[a + g + 1], dz = p[a + g + 5] - p[a + g + 2];
      const alongS = Math.abs(n[1]) > 0.7 ? Math.abs(dx) > Math.abs(dz) : Math.hypot(dx, dz) > Math.abs(dy);
      for (let j = 0; j < 4; j++) {
        const v = k * 16 + j * 4;
        nrm[v] = Math.round(n[0] * 127); nrm[v + 1] = Math.round(n[1] * 127); nrm[v + 2] = Math.round(n[2] * 127);
        aM[v] = mat & 255; aM[v + 1] = mat >> 8; aM[v + 2] = q.shade[i * 4 + j]; aM[v + 3] = flags | (alongS ? 2 : 0);
      }
    };
    // ---- the building's own faces
    const e = [0, 0, 0];
    let work = 0;
    const face = (i, a, c, port) => {
      const s = own.surf[i], lit = s !== 65535, room = b.rooms[a];
      copy(own, i, i, own.mat[i], (lit ? 1 : 0) | (room.always ? 4 : 0));
      const o = i * 12;
      if (lit) {
        const q = map.list[s], [px, py, w, h] = map.place[s];
        const ss = q.s[0] ** 2 + q.s[1] ** 2 + q.s[2] ** 2, tt = q.t[0] ** 2 + q.t[1] ** 2 + q.t[2] ** 2;
        for (let j = 0; j < 4; j++) {
          const x = pos[o + j * 3] - q.o[0], y = pos[o + j * 3 + 1] - q.o[1], z = pos[o + j * 3 + 2] - q.o[2];
          const u = Math.min(1, Math.max(0, (x * q.s[0] + y * q.s[1] + z * q.s[2]) / ss)), v = Math.min(1, Math.max(0, (x * q.t[0] + y * q.t[1] + z * q.t[2]) / tt));
          const U = Math.round((px + 0.5 + u * (w - 1)) / map.width * 65535), V = Math.round((py + 0.5 + v * (h - 1)) / map.height * 65535);
          aL.set([U & 255, U >> 8, V & 255, V >> 8], i * 16 + j * 4);
        }
        return;
      }
      for (let j = 0; j < 4; j++) {
        const x = pos[o + j * 3] + n[0] * 0.02, y = pos[o + j * 3 + 1] + n[1] * 0.02, z = pos[o + j * 3 + 2] + n[2] * 0.02;
        let r = a;
        if (c !== a) {
          if (port) { // in the wall between two rooms: the light of the nearer side
            const t = -((x - port.pa[0][0]) * port.n[0] + (z - port.pa[0][1]) * port.n[1]);
            if (t > port.gap / 2) r = c;
          } else { const hi = b.rooms[a].y > b.rooms[c].y ? a : c; r = y > b.rooms[hi].y - 0.15 ? hi : hi === a ? c : a; }
        }
        light.at(r, x, y, z, n[0], n[1], n[2], e);
        if (port && port.b < 0 && port.kind !== 'shut' && !port.link) { // the reveal of a window stands in the light itself
          const t = -((x - port.pa[0][0]) * port.n[0] + (z - port.pa[0][1]) * port.n[1]);
          if (t > 0.01 && (port.kind === 'window' || port.door?.clear)) e[0] = Math.max(e[0], n[0] * port.n[0] + n[2] * port.n[1] > 0.5 ? 0.4 : 0.6 + 0.6 * t);
        }
        for (let k = 0; k < 3; k++) aL[i * 16 + j * 4 + k] = encode(soft(e[k]) * 0.94);
      }
    };
    // which opening a run belongs to: runs of openings come right after the rooms, in the file's order
    const portOf = (a, c, first) => {
      let best = null, bd = 1;
      const x = own.pos[first * 12], y = own.pos[first * 12 + 1], z = own.pos[first * 12 + 2];
      for (const o of b.rooms[a].ports) {
        if ((o.b < 0 ? o.a : o.b) !== c && o.a !== c) continue;
        if (y < o.y0 - 0.2 || y > o.y1 + 0.2) continue;
        const mx = (o.pa[0][0] + o.pb[1][0]) / 2, mz = (o.pa[0][1] + o.pb[1][1]) / 2, d = Math.hypot(x - mx, z - mz) - o.w / 2 - o.gap / 2;
        if (d < bd) { bd = d; best = o; }
      }
      return bd < 0.35 ? best : null;
    };
    for (const [list, out] of [[b.runs, runs], [b.glass, sheets]]) {
      for (let k = 0; k < list.length; k++) {
        const [first, count, a, c, move = 0] = list[k];
        if (move) { out.push({ first, count, a, b: c, move }); continue; } // drawn before, for other rooms: shown again further on
        const port = list === b.runs && k < b.rooms.length ? null : portOf(a, c, first);
        for (let i = first; i < first + count; i++) { face(i, a, c, port); if (++work % 1500 === 0) yield; }
        out.push({ first, count, a, b: c, move: 0 });
      }
    }
    // ---- the parts
    for (const u of used.values()) {
      if (!u) continue;
      for (const r of u.near === u.far ? [u.near] : [u.near, u.far]) for (let i = 0; i < r.opaque + r.glass; i++) { copy(kit.quads, r.from + i, r.first + i, kit.quads.mat[r.from + i] + shift, 0); if (++work % 6000 === 0) yield; }
    }
    const idx = new Uint32Array(total * 6);
    for (let q = 0, i = 0; q < total; q++) { const v = q * 4; idx[i++] = v; idx[i++] = v + 1; idx[i++] = v + 2; idx[i++] = v; idx[i++] = v + 2; idx[i++] = v + 3; }
    yield;

    // ---- instances: matrix, light, tints
    const moved = 1 + this.items.length + this.leaves.length, count = moved + b.moves.length;
    const inst = new Uint8Array(4 * 4 * count), col = new THREE.Color();
    const tint = (i, k, t) => { if (!t) return; col.set(b.tints[t - 1]); inst.set([col.r, col.g, col.b].map((x) => Math.round(Math.sqrt(x) * 255)).concat(255), i * 16 + k * 4); };
    const firsts = new Map(); // the ids of each room's furniture begin here; that of like rooms comes in the same order
    for (const it of this.items) { if (!firsts.has(it.room)) firsts.set(it.room, it.id); }
    for (const it of [...this.items, ...this.leaves]) {
      const m = it.u.part.mount, o = it.id * 16, r0 = b.rooms[it.room];
      if (!it.door && !it.own && r0.like !== r0.i) { // lit like the one there
        const from = (firsts.get(r0.like) + it.id - firsts.get(r0.i)) * 16;
        inst.copyWithin(o, from, from + 4); inst.copyWithin(o + 12, from + 12, from + 16);
        tint(it.id, 1, it.tint); tint(it.id, 2, it.tint2);
        continue;
      }
      let { x, y, z } = it;
      if (m === 'wall' && !it.door) { x += it.s * 0.12; z += it.c * 0.12; }
      if (m === 'ceiling') y -= 0.1; else if (!it.door) y = Math.max(y, it.oy + 0.35);
      const sum = [0, 0, 0], day = [0, 0, 0, 0];
      const rooms = it.door ? [it.door.port.a, ...(it.door.port.b >= 0 ? [it.door.port.b] : [])] : [it.room];
      for (const r of rooms) {
        let px = x, pz = z;
        if (it.door) { const g = r === it.door.port.a ? 0.3 : -0.3 - it.door.port.gap; px = x + it.door.port.n[0] * (it.door.port.gap / 2 + g); pz = z + it.door.port.n[1] * (it.door.port.gap / 2 + g); }
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, c], k) => { light.at(r, px, y, pz, a, 0, c, e); day[k] += e[0]; for (let j = 0; j < 3; j++) sum[j] += e[j] * 0.17 / rooms.length; });
        light.at(r, px, y, pz, 0, m === 'ceiling' ? -1 : 1, 0, e);
        for (let j = 0; j < 3; j++) sum[j] += e[j] * 0.32 / rooms.length;
      }
      const all = day[0] + day[1] + day[2] + day[3] || 1;
      inst.set([encode(soft(sum[0])), encode(soft(sum[1])), encode(soft(sum[2])), 255], o);
      tint(it.id, 1, it.tint); tint(it.id, 2, it.tint2);
      const w = (d) => Math.round(Math.min(1, Math.max(0, 0.5 + d / all)) * 255);
      inst.set([w(day[0] - day[1]), w(day[2] - day[3]), b.rooms[it.room].always ? 255 : 0, 255], o + 12);
      if (++work % 60 === 0) yield;
    }

    // ---- to the card
    const U = this.uniforms;
    U.tMats.value = materialTexture([...b.mats, ...kit.mats]);
    U.tInst.value = new THREE.DataTexture(inst, 4, count, THREE.RGBAFormat);
    U.tInst.value.needsUpdate = true;
    const lm = U.tLight.value = new THREE.DataTexture(map.data, map.width, map.height, THREE.RGBAFormat);
    lm.minFilter = lm.magFilter = THREE.LinearFilter;
    lm.generateMipmaps = false;
    lm.needsUpdate = true;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 4, true));
    g.setAttribute('aM', new THREE.BufferAttribute(aM, 4));
    g.setAttribute('aL', new THREE.BufferAttribute(aL, 4));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    const most = Math.max(count, runs.length + sheets.length + this.items.length + this.leaves.length + 4);
    const make = (glass) => {
      const m = new Batch(most, 1, 1, createInteriorMaterial(U, glass));
      m.geometry.dispose();
      m.geometry = g;
      m._multiDrawBytesPerElement = 4;
      m._indirectTexture.needsUpdate = true; // even if every number in it stays 0
      m.frustumCulled = false; m.matrixAutoUpdate = false; m.receiveShadow = true; m.castShadow = false;
      m.name = glass ? 'interior-glass' : 'interior';
      this.group.add(m);
      return m;
    };
    this.solid = make(false); this.sheet = make(true);
    this.sheet._matricesTexture.dispose();
    this.sheet._matricesTexture = this.solid._matricesTexture;
    const M = this.solid._matricesTexture.image.data;
    M[0] = M[5] = M[10] = M[15] = 1;
    for (const it of this.items) this._matrix(it.id, it.ox, it.oy, it.oz, it.c, it.s);
    for (const l of this.leaves) this._leaf(l);
    b.moves.forEach((m, i) => this._matrix(moved + i, m[0], m[1], m[2], 1, 0));
    for (const r of [...runs, ...sheets]) r.id = r.move ? moved + r.move - 1 : 0;
    this.runs = runs; this.sheets = sheets;
    this.byRoom = b.rooms.map(() => []);
    for (const it of this.items) this.byRoom[it.room].push(it);
    this.seen = b.rooms.map(() => ({ on: false, rect: [0, 0, 0, 0] }));

    // ---- what stands between the sun and the floor: the rooms' own faces, in the main scene's shadow pass
    const hide = (mesh, all) => {
      mesh.onBeforeRender = () => mesh.geometry.setDrawRange(0, 0);
      mesh.onBeforeShadow = () => mesh.geometry.setDrawRange(0, all());
      mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = false; mesh.matrixAutoUpdate = false;
      mesh.matrix.copy(this.matrix);
      mesh.userData.shadowSeen = true;
      return mesh;
    };
    const quiet = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', g.attributes.position);
    // without the furniture's faces narrower than half a texel of the shadow map (six in ten of a big house's): they throw none
    const thin = (i) => {
      if (b.quads.surf[i] !== 65535) return false; // of a wall, a floor, a ceiling: always, or the sun comes through
      const p = b.quads.pos, o = i * 12, side = (j) => Math.hypot(p[o + j + 3] - p[o + j], p[o + j + 4] - p[o + j + 1], p[o + j + 5] - p[o + j + 2]);
      return Math.min(side(0), side(3)) < THIN;
    };
    const ci = new g.index.array.constructor(b.opaque * 6);
    let cn = 0;
    for (let i = 0; i < b.opaque; i++) if (!thin(i)) { for (let k = 0; k < 6; k++) ci[cn + k] = g.index.array[i * 6 + k]; cn += 6; }
    cg.setIndex(new THREE.BufferAttribute(ci.slice(0, cn), 1));
    this.caster = hide(new THREE.Mesh(cg, quiet), () => cn);
    // the walls a second time, a little further out: a wall has a thickness, or the soft edge of its shadow lies along its foot
    const Q = b.quads, dp = [];
    const wall = (i, m) => {
      if (Q.surf[i] === 65535) return;
      let p = Q.pos.subarray(i * 12, i * 12 + 12);
      if (m) { // of a room drawn again further on: the face itself too
        p = p.map((x, k) => x + m[k % 3]);
        for (const k of Q.tri[i] ? [0, 1, 2] : [0, 1, 2, 0, 2, 3]) dp.push(p[k * 3], p[k * 3 + 1], p[k * 3 + 2]);
      }
      const ux = p[3] - p[0], uy = p[4] - p[1], uz = p[5] - p[2], vx = p[6] - p[3], vy = p[7] - p[4], vz = p[8] - p[5];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz);
      if (l < 1e-6 || Math.abs(ny) > 0.01 * l) return;
      const ox = -nx / l * WALL, oz = -nz / l * WALL;
      for (const k of Q.tri[i] ? [0, 1, 2] : [0, 1, 2, 0, 2, 3]) dp.push(p[k * 3] + ox, p[k * 3 + 1], p[k * 3 + 2] + oz);
    };
    for (let i = 0; i < b.opaque; i++) wall(i, null);
    for (const r of runs) if (r.move) for (let i = r.first; i < r.first + r.count; i++) wall(i, b.moves[r.move - 1]);
    // the slit over each wall, between the ceiling and that second face, is closed; so is the corner between two such faces
    const both = (p, q, r, s) => { for (const v of [p, q, r, p, r, s, p, r, q, p, s, r]) dp.push(v[0], v[1], v[2]); };
    for (const r of b.rooms) {
      const R = r.ring, top = r.y + r.h, bare = !b.rooms.some((o) => o !== r && o.y > top - 0.05 && o.y < top + OVER + 0.4 && o.box.x0 < r.box.x1 + OVER && o.box.x1 > r.box.x0 - OVER && o.box.z0 < r.box.z1 + OVER && o.box.z1 > r.box.z0 - OVER);
      let turn = 0;
      for (let i = 0, j = R.length - 1; i < R.length; j = i++) turn += R[j][0] * R[i][1] - R[i][0] * R[j][1];
      const side = turn > 0 ? 1 : -1;
      for (let i = 0; i < R.length; i++) {
        const p = R[i], q = R[(i + 1) % R.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (l < 1e-3) continue;
        const dx = (q[0] - p[0]) / l, dz = (q[1] - p[1]) / l, nx = dz * side, nz = -dx * side; // n: out of the room
        const mx = (p[0] + q[0]) / 2 + nx * LID, mz = (p[1] + q[1]) / 2 + nz * LID;
        // not out into a higher room next door
        const w = b.rooms.some((o) => o !== r && o.y < top - 0.05 && o.y + o.h > top + 0.05 && inRing(o.ring, mx, mz)) ? WALL : LID;
        const at = (s, o, y) => [p[0] + dx * s + nx * o, y, p[1] + dz * s + nz * o];
        both(at(-w, 0, top), at(l + w, 0, top), at(l + w, w, top), at(-w, w, top));
        if (bare) both(at(-OVER, 0, top + OVER), at(l + OVER, 0, top + OVER), at(l + OVER, LID, top + OVER), at(-OVER, LID, top + OVER));
        const inward = (o) => ((o[0] - p[0]) * nx + (o[1] - p[1]) * nz) < 0.01; // the wall round the corner stays on the room's side
        const ends = [];
        if (inward(R[(i + R.length - 1) % R.length])) ends.push([-WALL, 0]);
        if (inward(R[(i + 2) % R.length])) ends.push([l, l + WALL]);
        for (const s of ends) both(at(s[0], WALL, r.y), at(s[1], WALL, r.y), at(s[1], WALL, top), at(s[0], WALL, top));
      }
    }
    for (const r of b.rooms) {
      const top = r.y + r.h, y = top + OVER;
      const under = b.rooms.filter((o) => o !== r && o.y > top - 0.05 && o.y < y + 0.4);
      const R = r.ring.map(([x, z]) => new THREE.Vector2(x, z));
      for (const t of THREE.ShapeUtils.triangulateShape(R, [])) {
        const [p, q, s] = t.map((i) => r.ring[i]), x0 = Math.min(p[0], q[0], s[0]), x1 = Math.max(p[0], q[0], s[0]), z0 = Math.min(p[1], q[1], s[1]), z1 = Math.max(p[1], q[1], s[1]);
        if (under.some((o) => o.box.x0 < x1 - 0.1 && o.box.x1 > x0 + 0.1 && o.box.z0 < z1 - 0.1 && o.box.z1 > z0 + 0.1)) continue;
        for (const v of [p, q, s, p, s, q]) dp.push(v[0], y, v[1]);
      }
    }
    // and the ways into the next building, and the front doors while they are shut
    const fronts = b.doors.filter((d) => d.port.kind === 'entry' && !d.clear), thick = dp.length / 3 + b.links.length * 12;
    for (const o of [...b.links.map((l) => l.port), ...fronts.map((d) => d.port)]) for (const [p, q] of [[o.pb[0], o.pb[1]], [o.pb[1], o.pb[0]]]) dp.push(p[0], o.y0, p[1], q[0], o.y0, q[1], q[0], o.y1, q[1], p[0], o.y0, p[1], q[0], o.y1, q[1], p[0], o.y1, p[1]);
    const dg = new THREE.BufferGeometry();
    dg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(dp), 3));
    this.shutters = hide(new THREE.Mesh(dg, quiet), () => (fronts.every((d) => d.open < 0.05) ? Infinity : thick));
    this.casters = new THREE.Group();
    this.casters.add(this.caster, this.shutters);
    this.ready = true;
  }

  _matrix(id, x, y, z, c, s) {
    const M = this.solid._matricesTexture.image.data, o = id * 16;
    M[o] = c; M[o + 1] = 0; M[o + 2] = -s; M[o + 3] = 0;
    M[o + 4] = 0; M[o + 5] = 1; M[o + 6] = 0; M[o + 7] = 0;
    M[o + 8] = s; M[o + 9] = 0; M[o + 10] = c; M[o + 11] = 0;
    M[o + 12] = x; M[o + 13] = y; M[o + 14] = z; M[o + 15] = 1;
    this.solid._matricesTexture.needsUpdate = true;
  }
  _leaf(it) {
    const { leaf: l, door: d } = it;
    if (it.at === d.open) return;
    it.at = d.open;
    const e = d.open * d.open * (3 - 2 * d.open);
    const a = l.turn + (d.slides ? 0 : l.sign * DOOR_TURN * e);
    this._matrix(it.id, l.x + l.dx * e, l.y, l.z + l.dz * e, Math.cos(a), Math.sin(a));
  }

  /** Swing the doors towards what is wanted. True when one of them moved. */
  moveDoors(dt) {
    let moved = false;
    for (const d of this.data.doors) {
      if (d.open === d.want) continue;
      const v = dt / (d.slides ? 0.8 : 0.55);
      d.open = d.open < d.want ? Math.min(d.want, d.open + v) : Math.max(d.want, d.open - v);
      moved = true;
    }
    if (moved) for (const l of this.leaves) this._leaf(l);
    return moved;
  }

  // ---- what the camera sees ----------------------------------------------------------------------

  /**
   * Find the rooms in view and write the draw lists. from: a room, or the opening the camera is in.
   * through: seen from outside instead: [opening, part of the picture, ...], the front door the camera looks
   * in at, or ways from the building next door. Returns the part of the picture (left, bottom,
   * right, top, -1..1) through which the outdoors show, or null; it and `passed` hold until the next look(). fine: FINE or PANES.
   */
  look(camera, from, through = null, fine = FINE) {
    const V = this.view ??= { m: new THREE.Matrix4(), c: new THREE.Vector3() };
    V.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(this.matrix);
    V.c.setFromMatrixPosition(camera.matrixWorld);
    const dx = V.c.x - this.data.x, dz = V.c.z - this.data.z;
    this.cam[0] = dx * this.cos - dz * this.sin; this.cam[1] = V.c.y; this.cam[2] = dx * this.sin + dz * this.cos;
    for (const s of this.seen) s.on = false;
    this.used = 0;
    this.out = null; this.through = null;
    this.passed.length = 0;
    if (through) {
      for (let i = 0; i < through.length; i += 2) {
        const rect = this._rect(through[i], 'b', through[i + 1]);
        if (!rect) continue;
        this.through = this._more(this.through, rect);
        this._visit(through[i].a, rect, 0, through[i], fine.rooms);
      }
    } else if (typeof from === 'number') this._visit(from, FULL, 0, null, fine.rooms);
    else {
      this._visit(from.a, FULL, 0, from, fine.rooms);
      if (from.b >= 0) this._visit(from.b, FULL, 0, from, fine.rooms);
      else if (from.link) { if (from.link.twin) this.passed.push(from, FULL); } else this.out = this._more(null, FULL);
    }
    this._list(camera, fine);
    return this.out;
  }

  /** A part of the picture (left, bottom, right, top) that nobody else holds until the next look(): nothing is made new in a picture. */
  _part(x0, y0, x1, y1) {
    const r = this.parts[this.used] ??= [0, 0, 0, 0];
    this.used++;
    r[0] = x0; r[1] = y0; r[2] = x1; r[3] = y1;
    return r;
  }
  /** Both parts together; r may be null. */
  _more(r, q) { return r ? this._part(Math.min(r[0], q[0]), Math.min(r[1], q[1]), Math.max(r[2], q[2]), Math.max(r[3], q[3])) : this._part(q[0], q[1], q[2], q[3]); }

  _visit(i, rect, depth, came, most) {
    const s = this.seen[i];
    if (s.on && rect[0] >= s.rect[0] && rect[1] >= s.rect[1] && rect[2] <= s.rect[2] && rect[3] <= s.rect[3]) return;
    if (s.on) rect = this._more(s.rect, rect);
    s.on = true; s.rect = rect;
    if (depth > most) return;
    const r = this.data.rooms[i], cx = this.cam[0], cy = this.cam[1], cz = this.cam[2];
    for (const o of r.ports) {
      if (o === came || o.kind === 'shut') continue;
      if (o.door && o.door.open < 0.015 && !o.door.clear) continue;
      const side = o.a === i ? 'a' : 'b', face = side === 'a' ? o.pa : o.pb, k = side === 'a' ? 1 : -1;
      if (((cx - face[0][0]) * o.n[0] + (cz - face[0][1]) * o.n[1]) * k < -0.01 && this.world.portAt(cx, cy, cz) !== o) continue; // seen from behind
      const q = this._rect(o, side, rect);
      if (!q) continue;
      if (o.link) { if (o.link.twin) this.passed.push(o, q); } else if (o.b < 0) { if (o.kind !== 'window' || o.light >= DIM) this.out = this._more(this.out, q); }
      else this._visit(side === 'a' ? o.b : o.a, q, depth + 1, o, most);
    }
    for (const v of r.voids) {
      const up = v.lo === i, y = up ? v.y0 : v.y1;
      if (v === came || (up ? cy > y : cy < y)) continue;
      const q = this._clip(rect, v.x0, y, v.z0, v.x1, y, v.z0, v.x1, y, v.z1, v.x0, y, v.z1);
      if (q) this._visit(up ? v.hi : v.lo, q, depth + 1, v, most);
    }
  }

  /** The part of `rect` seen through an opening: through its near and its far edge. */
  _rect(o, side, rect) {
    const p = side === 'a' ? o.pa : o.pb, q = side === 'a' ? o.pb : o.pa;
    const r = this._clip(rect, p[0][0], o.y0, p[0][1], p[1][0], o.y0, p[1][1], p[1][0], o.y1, p[1][1], p[0][0], o.y1, p[0][1]);
    return !r || o.gap < 0.01 ? r : this._clip(r, q[0][0], o.y0, q[0][1], q[1][0], o.y0, q[1][1], q[1][0], o.y1, q[1][1], q[0][0], o.y1, q[0][1]);
  }

  /** The part of `rect` that a face of four corners covers, or null. */
  _clip(rect, ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz) {
    this._corner(0, ax, ay, az); this._corner(3, bx, by, bz); this._corner(6, cx, cy, cz); this._corner(9, dx, dy, dz);
    const c = this.clip, near = 0.02;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < 12; i += 3) {
      const j = (i + 3) % 12, w = c[i + 2], v = c[j + 2];
      if (w > near) { const x = c[i] / w, y = c[i + 1] / w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      if (w > near !== v > near) {
        const t = (near - w) / (v - w), x = (c[i] + (c[j] - c[i]) * t) / near, y = (c[i + 1] + (c[j + 1] - c[i + 1]) * t) / near;
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
    }
    x0 = Math.max(rect[0], x0 - 0.002); y0 = Math.max(rect[1], y0 - 0.002); x1 = Math.min(rect[2], x1 + 0.002); y1 = Math.min(rect[3], y1 + 0.002);
    return x0 < x1 && y0 < y1 ? this._part(x0, y0, x1, y1) : null; // (all of it behind the eye: x0 is Infinity still)
  }
  _corner(o, x, y, z) {
    const e = this.view.m.elements, c = this.clip;
    c[o] = e[0] * x + e[4] * y + e[8] * z + e[12]; c[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; c[o + 2] = e[3] * x + e[7] * y + e[11] * z + e[15];
  }

  _list(camera, fine) {
    const S = this.solid, G = this.sheet, N = this.numbers, P = camera.projectionMatrix.elements;
    const wx = P[0] + 1, wy = P[5] + 1; // a ball against a part of the picture: conservative, by the four planes through the eye
    N.tris = 0; N.rooms = 0;
    this.end = -1; this.nLate = 0;
    S._multiDrawCount = G._multiDrawCount = 0;
    for (const r of this.runs) if (this.seen[r.a].on || this.seen[r.b].on) this._draw(S, r.first, r.count, r.id);
    for (let i = 0; i < this.seen.length; i++) {
      const s = this.seen[i];
      if (!s.on) continue;
      N.rooms++;
      for (const it of this.byRoom[i]) this._item(it, s.rect, wx, wy, fine);
    }
    for (const l of this.leaves) { const o = l.door.port; if (o.b < 0 && !fine.fronts) continue; if (this.seen[o.a].on || o.b >= 0 && this.seen[o.b].on) this._item(l, FULL, wx, wy, fine); }
    if (fine.glass) {
      for (const r of this.sheets) if (this.seen[r.a].on || this.seen[r.b].on) this._draw(G, r.first, r.count, r.id);
      for (let i = 0; i < this.nLate; i += 3) this._draw(G, this.late[i], this.late[i + 1], this.late[i + 2]);
    }
    G.visible = G._multiDrawCount > 0;
    N.draws = S._multiDrawCount + G._multiDrawCount;
  }
  /** Quads first .. first + count with the matrix id, in the list of mesh m. */
  _draw(m, first, count, id) {
    const k = m._multiDrawCount;
    this.numbers.tris += count * 2;
    if (id === 0 && m === this.solid && first === this.end) m._multiDrawCounts[k - 1] += count * 6;
    else {
      m._multiDrawStarts[k] = first * 24; m._multiDrawCounts[k] = count * 6;
      const ids = m._indirectTexture;
      if (ids.image.data[k] !== id) { ids.image.data[k] = id; ids.needsUpdate = true; }
      m._multiDrawCount = k + 1;
    }
    this.end = id === 0 && m === this.solid ? first + count : -1;
  }
  /** A piece of furniture, if any of it lies in the part q of the picture. */
  _item(it, q, wx, wy, fine) {
    if (it.off) return;
    const e = this.view.m.elements, x = it.x, y = it.y, z = it.z, u = it.u, r = u.r, d = Math.hypot(x - this.cam[0], y - this.cam[1], z - this.cam[2]);
    if (r < fine.tiny * d) return;
    const W = e[3] * x + e[7] * y + e[11] * z + e[15];
    if (W < -r) return;
    const X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], sx = r * wx, sy = r * wy;
    if (!(X + sx > q[0] * W && X - sx < q[2] * W && Y + sy > q[1] * W && Y - sy < q[3] * W)) return;
    const l = d - r > (it.door?.clear ? FINE.far : fine.far) ? u.far : u.near; // (a glass door in its simple form is a dark board)
    if (l.opaque) this._draw(this.solid, l.first, l.opaque, it.id);
    if (l.glass && fine.glass) { const t = this.late, n = this.nLate; t[n] = l.first + l.opaque; t[n + 1] = l.glass; t[n + 2] = it.id; this.nLate = n + 3; }
  }

  dispose() {
    this.casters?.removeFromParent();
    this.group.removeFromParent();
    if (!this.ready) return;
    this.ready = false;
    for (const m of [this.solid, this.sheet]) { m.material.dispose(); m.dispose(); }
    this.solid.geometry.dispose(); this.caster.geometry.dispose(); this.shutters.geometry.dispose(); this.caster.material.dispose();
    for (const k of ['tMats', 'tInst', 'tLight']) this.uniforms[k].value?.dispose();
  }
}
