// One building's inside on the graphics card, and what of it the camera sees.
//
// Everything opaque is one multi-draw call: the rooms' own faces ("runs" of the file, drawn with the
// identity matrix) and the furniture and door leaves (parts of the kit, a matrix each). Whatever is
// see-through is a second one. Each frame look() walks from the camera's room through the openings,
// narrowing the view at each, and lists only the rooms that show.

import * as THREE from 'three';
import { leafPose } from './door-swing.js';
import { partOf } from './interiors-data.js';
import { lightSteps } from './interiors-light.js';
import { INST_ROW, ITEM, makeInside } from './interiors-make.js';
import { worldSteps } from './interiors-world.js';
import { createSpans } from './pane-gap.js';
import { SunCells } from './sun-cells.js';
import { createInteriorMaterial, materialTexture } from './interiors-material.js';

/** How finely it is drawn. far (m): beyond this a part is drawn in its simple form; tiny (of the distance): smaller furniture is left out;
 *  rooms: how many openings deep one sees; glass: with what is see-through; fronts: with the leaves of the front doors;
 *  frames: with the frames, bars and glass of the openings one looks in through. */
export const FINE = { far: 12, tiny: 0.004, rooms: 14, glass: true, fronts: true, frames: true };
/** The same through a pane, from the street (src/glass-inside.js). */
export const PANES = { far: 4, tiny: 0.012, rooms: 2, glass: true, fronts: false, frames: false }; // (the outdoors has a leaf and a frame of its own there)
const POSE = { x: 0, y: 0, z: 0, c: 1, s: 0 };
const LEAF_NEAR = 4.5, LEAF_ROOM = 0.05; // m: farther away no leaf is in the camera's way; handles and the lens' own size
const FULL = [-1, -1, 1, 1];
export const DIM = 0.45;          // a window that lets less light by (coloured, painted over) shows nothing of the outdoors

class Batch extends THREE.BatchedMesh { // the draw list is written by look()
  onBeforeRender() {}
  onBeforeShadow() {}
}


/** One attribute (or the index, without a name) in a geometry of its own, for src/interiors.js to send to the card and to forget: `once`. */
function parcel(name, a) { const o = new THREE.BufferGeometry(); if (name) o.setAttribute(name, a); else o.setIndex(a); o.once = true; return o; }

export class Inside {
  constructor(data, kit, uniforms, empty = false) { // empty: no people
    this.empty = empty; this.places = null; // null: not known yet
    this.data = data; this.kit = kit;
    this.ref = data.ref;
    this.cos = Math.cos(data.yaw); this.sin = Math.sin(data.yaw);
    this.matrix = new THREE.Matrix4().makeRotationY(data.yaw).setPosition(data.x, 0, data.z);
    this.world = null; this.ready = false; this.time = 0;
    this.uniforms = { ...uniforms, tMats: { value: null }, tInst: { value: null }, tLight: { value: null } };
    for (const d of data.doors) { d.open = d.state === 'open' ? 1 : 0; d.want = d.open; d.hold = 0; d.away = 1; }
    this.group = new THREE.Group();
    this.group.matrixAutoUpdate = false;
    this.group.matrix.copy(this.matrix);
    this.entered = new Uint32Array(data.ports.length); this.looks = 0; // by which look() one last saw in through each opening
    this.outs = createSpans();      // of the last look(): from where to where in the picture each opening to the outdoors shows (src/pane-gap.js)
    this.passed = [];               // of the last look(): ways into the next building that show, each with its part of the picture
    this.out = this.through = null; // and the parts of the picture that the outdoors shows in, and that one looks in through
    this.parts = []; this.used = 0; this.cam = [0, 0, 0]; this.clip = new Float64Array(12); this.late = []; this.nLate = 0; this.end = -1; // room to work in
    this.numbers = { rooms: 0, tris: 0, draws: 0 };
  }

  toLocal(x, z) { const dx = x - this.data.x, dz = z - this.data.z; return [dx * this.cos - dz * this.sin, dx * this.sin + dz * this.cos]; }
  toWorld(x, z) { return [this.data.x + x * this.cos + z * this.sin, this.data.z - x * this.sin + z * this.cos]; }

  /** Build it in pieces, all of it here: call next() until done. */
  * build() {
    for (const r of makeInside(this.data, this.kit, { empty: this.empty })) { yield; if (r) yield* this.put(r.made); }
  }

  /** What src/interiors-make.js has made, to the card, in pieces. made.places null: people and the rest of the light come later, by rest(). */
  * put(made) {
    const { data: b, kit } = this; this.floors = made?.floors ?? null;
    this.world = yield* worldSteps(b, kit);
    this.light = yield* lightSteps(b, kit);
    yield;
    const M = this.uniforms, T = made.parts, I = made.items, n = I.length / ITEM;
    M.tMats.value = materialTexture([...b.mats, ...kit.mats]);
    M.tInst.value = new THREE.DataTexture(made.inst, 4 * INST_ROW, made.inst.length / 16 / INST_ROW, THREE.RGBAFormat);
    M.tInst.value.needsUpdate = true;
    const lm = M.tLight.value = new THREE.DataTexture(made.map, made.width, made.height, THREE.RGBAFormat);
    lm.minFilter = lm.magFilter = THREE.LinearFilter;
    lm.generateMipmaps = false;
    lm.needsUpdate = true;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(made.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(made.nrm, 4, true));
    g.setAttribute('aM', new THREE.BufferAttribute(made.aM, 4));
    g.setAttribute('aL', new THREE.BufferAttribute(made.aL, 4));
    g.setIndex(new THREE.BufferAttribute(made.idx, 1));
    const { runs, sheets, moved } = made, most = Math.max(made.count, runs.length + sheets.length + n + made.spare + made.leafParts.length + 4);
    const make = (glass) => {
      const m = new Batch(most, 1, 1, createInteriorMaterial(M, glass));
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
    const E = this.solid._matricesTexture.image.data;
    E[0] = E[5] = E[10] = E[15] = 1;
    yield;
    this.items = []; // { u, id, room, x, y, z (its middle) }
    this.byRoom = b.rooms.map(() => []);
    this.seen = b.rooms.map(() => ({ on: false, rect: [0, 0, 0, 0] }));
    this.paned = new Uint8Array(b.rooms.length); // 1: a room that showed through a pane of the front in the last picture (src/glass-inside.js)
    for (let i = 0; i < n; i++) {
      const o = i * ITEM, it = { u: T[I[o]], id: i + 1, room: I[o + 1], x: I[o + 7], y: I[o + 8], z: I[o + 9], door: null, off: false };
      this.items.push(it); this.byRoom[it.room].push(it);
      this._matrix(it.id, I[o + 2], I[o + 3], I[o + 4], I[o + 5], I[o + 6]);
      if (i % 1000 === 999) yield;
    }
    this.leaves = [];
    for (const d of b.doors) for (const l of d.leaves) {
      if (!partOf(b, kit, l.part)) continue;
      const o = d.port, k = this.leaves.length;
      const it = { u: T[made.leafParts[k]], id: n + 1 + k, room: o.a, x: (o.pa[0][0] + o.pb[1][0]) / 2, y: (o.y0 + o.y1) / 2, z: (o.pa[0][1] + o.pb[1][1]) / 2, door: d, leaf: l, box: partOf(b, kit, l.part).box, at: -1 };
      this.leaves.push(it); this._leaf(it);
    }
    b.moves.forEach((m, i) => this._matrix(moved + i, m[0], m[1], m[2], 1, 0));
    for (const r of [...runs, ...sheets]) r.id = r.move ? moved + r.move - 1 : 0;
    this.runs = runs; this.sheets = sheets; this.laptop = T[made.laptop];
    yield;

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
    const cg = new THREE.BufferGeometry(), sorted = (k) => ({ index: made[k], at: made[`${k}At`], box: made[`${k}Box`] });
    cg.setAttribute('position', g.attributes.position);
    const castA = new SunCells(cg, sorted('castA'));
    this.caster = hide(new THREE.Mesh(cg, quiet), () => castA.n);
    const dg = new THREE.BufferGeometry(), fronts = b.doors.filter((d) => d.port.kind === 'entry' && !d.clear), { thick } = made;
    dg.setAttribute('position', new THREE.BufferAttribute(made.dp, 3)); // the walls a second time: shadows() in src/interiors-make.js
    const castB = new SunCells(dg, sorted('castB'), made.dp.length / 3 - thick);
    this.shutters = hide(new THREE.Mesh(dg, quiet), () => (fronts.every((d) => d.open < 0.05) ? castB.n + castB.tail : castB.n));
    this.sun = [castA, castB]; // which of them are drawn: src/sun-cells.js
    this.casters = new THREE.Group();
    this.casters.add(this.caster, this.shutters);
    if (made.places) this._people(made);
    this.ready = true;
  }
  /** All that the card needs of it, the large things one by one: the first picture of a big house would wait 30 ms for them. */
  stock() {
    const g = this.solid.geometry, U = this.uniforms, own = parcel;
    return [...Object.entries(g.attributes).map(([k, a]) => own(k, a)), own(null, g.index), own(null, this.caster.geometry.index), this.shutters.geometry,
      U.tInst.value, U.tLight.value, U.tMats.value, this.solid._matricesTexture, this.solid._indirectTexture, this.sheet._indirectTexture];
  }
  /** The light of all rooms, and the people's places: { aL, inst, map, places, laptops }, one of them a call. Returns what has to go to the card, null: that was the last. */
  rest(r) {
    const U = this.uniforms, a = this.solid.geometry.attributes.aL;
    if (r.aL) { a.array = r.aL; a.needsUpdate = true; r.aL = null; return parcel('aL', a); }
    for (const [k, t] of [['inst', U.tInst.value], ['map', U.tLight.value]]) if (r[k]) { t.image.data = r[k]; t.needsUpdate = true; r[k] = null; return t; }
    this._people(r);
    return null;
  }
  _people({ places, laptops }) {
    for (const p of places) p.folk = Object.assign(this.world.addFolk(p.folk.x, p.folk.y, p.folk.z, p.folk.r, !!p.path), { on: false }); // (those of the world they were found in)
    for (const l of laptops) {
      const it = { u: this.laptop, id: l.id, room: l.room, x: l.x, y: l.y, z: l.z, door: null, off: true };
      places[l.at].item = it; this.items.push(it); this.byRoom[l.room].push(it);
      this._matrix(l.id, l.ox, l.oy, l.oz, l.c, l.s);
    }
    this.places = places; // where people can be (src/interiors-people.js)
  }

  _matrix(id, x, y, z, c, s) {
    const M = this.solid._matricesTexture.image.data, o = id * 16;
    M[o] = c; M[o + 1] = 0; M[o + 2] = -s; M[o + 3] = 0;
    M[o + 4] = 0; M[o + 5] = 1; M[o + 6] = 0; M[o + 7] = 0;
    M[o + 8] = s; M[o + 9] = 0; M[o + 10] = c; M[o + 11] = 0;
    M[o + 12] = x; M[o + 13] = y; M[o + 14] = z; M[o + 15] = 1;
    this.solid._matricesTexture.needsUpdate = true;
  }
  /** A ball in play (src/inside-games.js): its middle at (x, y, z), k times as large as the piece. */
  moveBall(it, x, y, z, k) {
    const M = this.solid._matricesTexture.image.data, o = it.id * 16;
    it.x = x; it.y = y; it.z = z;
    M[o] = M[o + 5] = M[o + 10] = k; M[o + 2] = M[o + 8] = 0;
    M[o + 12] = x; M[o + 13] = y - it.u.c[1] * k; M[o + 14] = z;
    this.solid._matricesTexture.needsUpdate = true;
  }
  _leaf(it) {
    const { leaf: l, door: d } = it;
    if (it.at === d.open) return;
    it.at = d.open;
    d.before = d.front && d.away < 0 && d.open > 0.26; // (from 9 degrees on: its panes have left the wall)
    const p = leafPose(l, d, d.open, d.away, POSE);
    this._matrix(it.id, p.x, p.y, p.z, p.c, p.s);
  }

  /** Where a line of the camera (src/interiors.js) meets a leaf that stands open, or `stop`. So thick is it all round: LEAF_ROOM. A shut one is the wall's, which the world knows. */
  leafOn(x, y, z, dx, dy, dz, stop) {
    for (const { leaf: l, door: d, box } of this.leaves) {
      const ax = x - l.x, az = z - l.z; if (!(d.open > 0) || d.slides || ax > LEAF_NEAR || ax < -LEAF_NEAR || az > LEAF_NEAR || az < -LEAF_NEAR) continue;
      const { c, s: n, x: px, z: pz } = leafPose(l, d, d.open, d.away, POSE), bx = x - px, bz = z - pz, ox = bx * c - bz * n, oy = y - l.y, oz = bx * n + bz * c, vx = dx * c - dz * n, vz = dx * n + dz * c;
      let t0 = 0, t1 = stop;
      for (let k = 0; k < 3; k++) {
        const o = k === 0 ? ox : k === 1 ? oy : oz, v = k === 0 ? vx : k === 1 ? dy : vz, p = box[k * 2] - LEAF_ROOM - o, q = box[k * 2 + 1] + LEAF_ROOM - o;
        if (Math.abs(v) < 1e-9) { if (p > 0 || q < 0) t1 = -1; } else { t0 = Math.max(t0, Math.min(p / v, q / v)); t1 = Math.min(t1, Math.max(p / v, q / v)); }
      }
      if (t0 > 0 && t0 < t1) stop = t0;
    }
    return stop;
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
    this.hole = this.world.portAt(this.cam[0], this.cam[1], this.cam[2]); // the opening that the camera is in, or null
    for (const s of this.seen) s.on = false;
    this.used = 0;
    this.out = null; this.through = null;
    this.passed.length = 0; this.looks++; this.outs.clear();
    if (through) {
      for (let i = 0; i < through.length; i += 2) {
        const rect = this._rect(through[i], 'b', through[i + 1]);
        if (!rect) continue;
        this.through = this._more(this.through, rect);
        this.entered[through[i].i] = this.looks;
        this._visit(through[i].a, rect, 0, through[i], fine.rooms);
      }
    } else if (typeof from === 'number') this._visit(from, FULL, 0, null, fine.rooms);
    else {
      this._visit(from.a, FULL, 0, from, fine.rooms);
      if (from.b >= 0) this._visit(from.b, FULL, 0, from, fine.rooms);
      else if (from.link) { if (from.link.twin) this.passed.push(from, FULL); } else { this.out = this._more(null, FULL); this.outs.add(-1, 1); }
    }
    this._list(camera, fine, through);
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
      if (((cx - face[0][0]) * o.n[0] + (cz - face[0][1]) * o.n[1]) * k < -0.01 && this.hole !== o) continue; // seen from behind
      const q = this._rect(o, side, rect);
      if (!q) continue;
      if (o.link) { if (o.link.twin) this.passed.push(o, q); } else if (o.b < 0) { if (o.kind !== 'window' || o.light >= DIM) { this.out = this._more(this.out, q); this.outs.add(q[0], q[2]); } }
      else this._visit(side === 'a' ? o.b : o.a, q, depth + 1, o, most);
    }
    for (const v of r.voids) {
      const up = v.lo === i, y = up || cy < v.y1 ? v.y0 : v.y1; // (an eye in the thickness of the floor belongs to the room above and looks out below)
      if (v === came || (up ? cy > y : cy < y)) continue;
      const q = this._clip(rect, v.x0, y, v.z0, v.x1, y, v.z0, v.x1, y, v.z1, v.x0, y, v.z1);
      if (q) this._visit(up ? v.hi : v.lo, q, depth + 1, v, most);
    }
  }

  /** The part of `rect` seen through an opening: through its near and its far edge. */
  _rect(o, side, rect) {
    const p = side === 'a' ? o.pa : o.pb, q = side === 'a' ? o.pb : o.pa;
    const x = this.cam[0] - p[0][0], z = this.cam[2] - p[0][1], y = this.cam[1], t = (x * (p[1][0] - p[0][0]) + z * (p[1][1] - p[0][1])) / (o.w * o.w);
    // with the eye in the hole's own plane nothing of its edge lies before it: one picture was black whenever somebody walked out
    const in_ = Math.abs(x * o.n[0] + z * o.n[1]) < 0.04 && t > 0 && t < 1 && y > o.y0 && y < o.y1;
    const r = in_ ? rect : this._clip(rect, p[0][0], o.y0, p[0][1], p[1][0], o.y0, p[1][1], p[1][0], o.y1, p[1][1], p[0][0], o.y1, p[0][1]);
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

  _list(camera, fine, through) {
    const S = this.solid, G = this.sheet, N = this.numbers, P = camera.projectionMatrix.elements;
    const wx = P[0] + 1, wy = P[5] + 1; // a ball against a part of the picture: conservative, by the four planes through the eye
    N.tris = 0; N.rooms = 0;
    this.end = -1; this.nLate = 0;
    S._multiDrawCount = G._multiDrawCount = 0;
    for (const r of this.runs) if ((this.seen[r.a].on || this.seen[r.b].on) && this._framed(r, fine)) this._draw(S, r.first, r.count, r.id);
    for (let i = 0; i < this.seen.length; i++) {
      const s = this.seen[i];
      if (!s.on) continue;
      N.rooms++;
      for (const it of this.byRoom[i]) this._item(it, s.rect, wx, wy, fine);
    }
    for (const l of this.leaves) { const o = l.door.port; if (o.b < 0 && !fine.fronts) continue; if (this.seen[o.a].on || o.b >= 0 && this.seen[o.b].on) this._item(l, FULL, wx, wy, fine, through !== null && l.door.before); }
    if (fine.glass) {
      for (const r of this.sheets) if ((this.seen[r.a].on || this.seen[r.b].on) && this._framed(r, fine)) this._draw(G, r.first, r.count, r.id);
      for (let i = 0; i < this.nLate; i += 3) this._draw(G, this.late[i], this.late[i + 1], this.late[i + 2]);
    }
    G.visible = G._multiDrawCount > 0;
    N.draws = S._multiDrawCount + G._multiDrawCount;
  }
  /** Draw nothing but the leaves of one door. False: they are not in the picture. The panes only where they stand before the wall:
   *  behind it they are drawn with the rooms, and a pane drawn twice is twice as dark. */
  onlyDoor(door, camera) {
    const S = this.solid, G = this.sheet, P = camera.projectionMatrix.elements;
    this.end = -1; this.nLate = 0;
    S._multiDrawCount = G._multiDrawCount = 0;
    for (const l of this.leaves) if (l.door === door) this._item(l, FULL, P[0] + 1, P[5] + 1, FINE);
    if (door.before || !door.front) for (let i = 0; i < this.nLate; i += 3) this._draw(G, this.late[i], this.late[i + 1], this.late[i + 2]);
    G.visible = G._multiDrawCount > 0;
    return S._multiDrawCount + G._multiDrawCount > 0;
  }
  _framed(r, fine) { return r.under ? !fine.frames : r.port < 0 || fine.frames || this.entered[r.port] !== this.looks; }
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
  _item(it, q, wx, wy, fine, bare = false) { // bare: without its panes
    if (it.off) return;
    const e = this.view.m.elements, x = it.x, y = it.y, z = it.z, u = it.u, r = u.r, d = Math.hypot(x - this.cam[0], y - this.cam[1], z - this.cam[2]);
    if (r < fine.tiny * d) return;
    const W = e[3] * x + e[7] * y + e[11] * z + e[15];
    if (W < -r) return;
    const X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], sx = r * wx, sy = r * wy;
    if (!(X + sx > q[0] * W && X - sx < q[2] * W && Y + sy > q[1] * W && Y - sy < q[3] * W)) return;
    const l = d - r > (it.door?.clear ? FINE.far : fine.far) ? u.far : u.near; // (a glass door in its simple form is a dark board)
    if (l.opaque) this._draw(this.solid, l.first, l.opaque, it.id);
    if (l.glass && fine.glass && !bare) { const t = this.late, n = this.nLate; t[n] = l.first + l.opaque; t[n + 1] = l.glass; t[n + 2] = it.id; this.nLate = n + 3; }
  }

  dispose() {
    this.casters?.removeFromParent();
    this.group.removeFromParent();
    if (!this.ready) return;
    this.ready = false;
    for (const m of [this.solid, this.sheet]) { if (!this.keeps) m.material.dispose(); m.dispose(); } // (keeps: its materials hold the programs for the houses that come later)
    this.solid.geometry.dispose(); this.caster.geometry.dispose(); this.shutters.geometry.dispose(); if (!this.keeps) this.caster.material.dispose();
    for (const k of ['tMats', 'tInst', 'tLight']) this.uniforms[k].value?.dispose();
  }
}
