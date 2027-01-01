// The player rows (docs/rowing.md): E at one of the three landings on the river, and he sits in a boat a few lengths off; E in the boat, and he is
// back on the bank. How the boat goes, and where it may: src/rowing.js; what it looks like: src/row-boat-shape.js.
//
//   const boat = createRowBoat(ctx, { water })      ctx.boat; after the river (ctx.riverBridges.plan.water) and the player
//   boat.update(dt)      before player.update(): the stroke, the boat where it is now, and the player with it, camera and all
//   boat.on              is he in it; then boat.x, z, a, v: where it is, the way of its bow, m/s
//   boat.meet(i, on, x, z, a, half, keep)      another boat under way (src/streets/river-bridges.js): both keep clear
//
// He sits with his back to where he goes, as one does. Seen from outside the camera looks ahead over him; through his own eyes (V) one sees his
// hands, the oars, the stern and the wake.
//
// NOBODY IS LEFT ON THE WATER: whatever else moves the player (the map, a link) ends it, and wherever the boat is, E brings him to the
// nearest landing. While he is in it this file answers instead of the outdoors' collision, as the trolley does (setIndoors() in src/player.js).
import { BufferAttribute, BufferGeometry, Mesh } from 'three';
import { Kit, structureMaterial } from './streets/mesh-kit.js';
import { WATER_LOW } from './streets/water-light.js';
import { BOAT, COURSE, LANDINGS, createCourse, createRowing, nearestLanding, toFloat } from './rowing.js';
import { boatShape, oarShape } from './row-boat-shape.js';
import { rowAt } from './character.js';
import { landY } from './land.js';
import { cue } from './sound-cue.js';
import { edge } from './world-edge.js';

export const AFLOAT = {
  near: 4.5,                        // m from the gate: E takes a boat out
  close: 16,                        // m from a float: E goes ashore there
  boom: [7.2, 9.5], most: 16,       // m of the camera behind him: in a wide window, in an upright one; at most
  dark: 0.35, stays: 0.25, light: 0.6, // s: until it is dark, in the dark, until it is light again
  waits: 5,                         // s after he has looked round the view goes back behind him
  seen: 170,                        // m: the empty boat at its landing
  grip: 0.5,                        // m from the rowlock to his hand
  nod: 0.34,                        // rad: through his own eyes he looks a little down, over his hands and the stern
};
const GO = 'E · take a boat out', ASHORE = 'E · go ashore', BACK = 'E · back to the landing', HOW = 'W · row · A D · turn · Shift · harder · E · back to the landing';
const RUNS = 'The clock runs: 400 metres, to the other flags', MISSED = 'Past the flags on the outside: no time', LEFT = 'Out of the lane: the clock has stopped', TOLD = 'Between the two flags the clock starts';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI, damp = (rate, dt) => 1 - Math.exp(-rate * dt);
const clockOf = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function createRowBoat(ctx, { water }) {
  const { player } = ctx; if (!water?.shoreAt || !player?.carry) return null;
  const params = ctx.params, still = !!(params?.has?.('view') || params?.has?.('bench')), R = createRowing({ water, edge }), course = createCourse(), W = { pull: 0, turn: 0, hard: false };
  let on = false, note = '', noteT = 0, heading = 0, eyes = false, zoomWas = 0, lx = 0, lz = 0, feet = 0, strokes = 0, finishes = 0, rowed = 0, t = 0, told = false, line = '', lineOf = -1;

  // ---- the boat: hull and both oars one mesh; the oars' corners are worked out anew when they move ----------------------------------------------
  const H = boatShape(new Kit()).geometry(), O = oarShape(new Kit()).geometry(), hull = H.attributes.position.count, n = O.attributes.position.count, geometry = new BufferGeometry();
  for (const k of ['position', 'normal', 'color', 'aFin']) { const h = H.attributes[k], o = O.attributes[k], a = new Float32Array(h.array.length + 2 * o.array.length); a.set(h.array); a.set(o.array, h.array.length); a.set(o.array, h.array.length + o.array.length); geometry.setAttribute(k, new BufferAttribute(a, h.itemSize)); }
  const pos = geometry.attributes.position, nor = geometry.attributes.normal;
  const oarP = pos.array.slice(hull * 3, (hull + n) * 3), oarN = nor.array.slice(hull * 3, (hull + n) * 3), B = new Float32Array(9);
  for (const a of [pos, nor]) a.setUsage(35048); // (often)
  const mesh = new Mesh(geometry, structureMaterial()); mesh.name = 'row-boat'; mesh.castShadow = false; mesh.receiveShadow = true; mesh.visible = false; mesh.frustumCulled = false; mesh.rotation.order = 'YZX'; ctx.scene?.add(mesh);
  /** Oar k (0 left, 1 right as one looks to the bow) with its rowlock at (u, y, v), lying along the unit direction (dx, dy, dz), turned about itself by f (0: the blade upright). */
  function lay(k, u, y, v, dx, dy, dz, f) {
    const h = Math.hypot(dx, dz) || 1, ux = (-dx * dy) / h, uy = h, uz = (-dz * dy) / h, wx = dy * uz - dz * uy, wy = dz * ux - dx * uz, wz = dx * uy - dy * ux, c = Math.cos(f), s = Math.sin(f);
    B[0] = dx; B[1] = dy; B[2] = dz; B[3] = ux * c + wx * s; B[4] = uy * c + wy * s; B[5] = uz * c + wz * s; B[6] = wx * c - ux * s; B[7] = wy * c - uy * s; B[8] = wz * c - uz * s;
    const P = pos.array, N = nor.array; let o = (hull + k * n) * 3;
    for (let i = 0; i < n * 3; i += 3, o += 3) {
      const a = oarP[i], b = oarP[i + 1], q = oarP[i + 2], d = oarN[i], e = oarN[i + 1], g = oarN[i + 2];
      P[o] = u + a * B[0] + b * B[3] + q * B[6]; P[o + 1] = y + a * B[1] + b * B[4] + q * B[7]; P[o + 2] = v + a * B[2] + b * B[5] + q * B[8];
      N[o] = d * B[0] + e * B[3] + g * B[6]; N[o + 1] = d * B[1] + e * B[4] + g * B[7]; N[o + 2] = d * B[2] + e * B[5] + g * B[8];
    }
    for (const a of [pos, nor]) { if (!a.updateRanges.length) a.addUpdateRange(hull * 3, n * 6); a.needsUpdate = true; } // (the hull stays as it was sent)
  }
  const L = BOAT.lock, OUT = BOAT.outboard - BOAT.blade / 2, tip = [0, 0, 0, 0]; // tip: u and v of both blades
  function row() {
    const h = Math.max(0.6, (player.character?.height ?? 1.75) / 1.75); rowAt.lean = R.lean / h; rowAt.seat = (BOAT.seat - BOAT.floor) / h; rowAt.feet = Math.min((0.34 + 0.4 * h) / h, 0.8); rowAt.sit = 0.03 + (h - 1) * 0.5; // (somebody small sits nearer to the oars)
    for (let k = 0; k < 2; k++) {
      const o = k ? R.oars.right : R.oars.left, e = k ? 1 : -1, dy = (o.y - L.y) / OUT, c = Math.sqrt(1 - dy * dy), dx = Math.sin(o.sweep) * c, dz = Math.cos(o.sweep) * c * e;
      lay(k, L.u, L.y, L.v * e, dx, dy, dz, o.feather * 1.35 * e); tip[k * 2] = L.u + dx * OUT; tip[k * 2 + 1] = L.v * e + dz * OUT;
      const H = k ? rowAt.left : rowAt.right; H[0] = -(L.v * e - dz * AFLOAT.grip) / h; H[1] = (L.y - dy * AFLOAT.grip - BOAT.floor) / h; H[2] = (L.u - dx * AFLOAT.grip) / h; // (he looks astern: his right hand has the oar on the left)
    }
  }
  function laidIn() { for (let k = 0; k < 2; k++) lay(k, -1.25, 0.345, k ? 0.2 : -0.2, 1, 0, 0, 1.5); }
  laidIn();
  function put(x, z, a, dt) {
    t += dt; const bob = 0.012 * Math.sin(t * 1.13) + 0.006 * Math.sin(t * 1.9 + 1); mesh.position.set(x, WATER_LOW + bob, z); mesh.rotation.set(0.009 * Math.sin(t * 0.9) + (on ? R.list : 0), -a, 0.004 * Math.sin(t * 1.3) + (on ? R.tilt : 0)); feet = WATER_LOW + bob + BOAT.floor;
  }

  // ---- what src/player.js asks while he is in it ------------------------------------------------------------------------------------------------
  const back = { x: 0, z: 0, hit: false }, solid = ctx.collision?.pointInSolid ? (x, y, z) => ctx.collision.pointInSolid(x, y, z) : () => false;
  const way = {
    state: 6, walk: 0, run: 0, boom: AFLOAT.most, get feet() { return feet; }, get face() { return heading + Math.PI; },
    resolve(x, z, px, pz) { back.x = px; back.z = pz; return back; }, solidAt() { return false; },
    /** The camera stays over the water and the bank, and before whatever stands there. */
    reach(p, dir, wanted) {
      const low = (x, z) => { const s = water.shoreAt(x, z); return s > 0.5 ? WATER_LOW + 0.4 : Math.max(WATER_LOW + 0.4, landY(x, z) + 0.5); };
      let most = wanted; if (dir.y < -1e-3) most = Math.min(most, Math.max(0, (p.y - WATER_LOW - 0.4) / -dir.y));
      if (water.shoreAt(p.x, p.z) > most + 1) return most;
      for (let s = 0.6; s < most + 0.6; s += 0.6) { const q = Math.min(s, most), x = p.x + dir.x * q, y = p.y + dir.y * q, z = p.z + dir.z * q; if (y < low(x, z) || solid(x, y, z)) return Math.max(0, q - 0.6); }
      return most;
    },
  };

  // ---- in, and out again --------------------------------------------------------------------------------------------------------------------------
  function begin(i) {
    const [x, z, a] = LANDINGS[i].out; R.start(x, z, a); course.stop(); heading = yawOf(a); on = true; eyes = !!player.firstPerson; if (eyes) nod(1); strokes = finishes = 0; rowed = 0; lx = x; lz = z;
    put(x, z, a, 0); player.place(x, feet, z, heading + (eyes ? Math.PI : 0)); player.setIndoors(way); player.setPose('row'); player.ashore = { x: LANDINGS[i].stand[0], z: LANDINGS[i].stand[1] };
    const v = player.view.distance; zoomWas = v; player.zoomBy(AFLOAT.boom[(globalThis.innerWidth ?? 2) < (globalThis.innerHeight ?? 1) ? 1 : 0] / v); row(); mesh.visible = true; mesh.castShadow = true; look = 0;
  }
  const nod = (k) => player.turn?.(0, (k * AFLOAT.nod) / (player.lookSpeed || 1));
  /** Out of it, wherever he is by now. */
  function off() {
    on = false; course.stop(); if (eyes) nod(-1); player.setIndoors(null); player.setPose('auto'); player.ashore = null; if (zoomWas) player.zoomBy(zoomWas / player.view.distance); zoomWas = 0; laidIn(); mesh.castShadow = false; look = 0; note = '';
  }
  function ashore() {
    if (!on) return; const l = LANDINGS[nearestLanding(R.x, R.z)], [x, z] = l.stand; off(); player.teleport(x, z, Math.atan2(x - l.berth[0], z - l.berth[1]));
  }
  const yawOf = (a) => Math.atan2(-Math.cos(a), -Math.sin(a));

  // ---- the dark in between -------------------------------------------------------------------------------------------------------------------------
  const doc = typeof document === 'undefined' ? null : document; let sheet = null, shown = 0, dark = 0, stay = 0, then = null;
  function go(fn) { if (then || stay > 0) return; then = fn; }
  function cover(dt) {
    if (then) { dark = Math.min(1, dark + dt / AFLOAT.dark); if (dark >= 1) { const f = then; then = null; stay = AFLOAT.stays; f(); } } else if (stay > 0) stay -= dt; else if (dark > 0) dark = Math.max(0, dark - dt / AFLOAT.light);
    if (dark === shown) return; shown = dark;
    if (!sheet && doc?.body?.appendChild) { sheet = doc.createElement('div'); sheet.id = 'boat-dark'; sheet.style.cssText = 'position:fixed;inset:0;background:#0b1518;pointer-events:none;opacity:0'; doc.body.insertBefore(sheet, doc.getElementById('hint') ?? null); }
    if (sheet) { sheet.style.opacity = dark; sheet.style.visibility = dark > 0 ? 'visible' : 'hidden'; }
  }

  // ---- every picture ---------------------------------------------------------------------------------------------------------------------------------
  let look = 0, at = -1;
  function update(dt) {
    if (still && at >= 0) return; if (then || dark > 0 || stay > 0) cover(dt); if (noteT > 0 && (noteT -= dt) <= 0) note = '';
    if (!on) { lies(dt); return; }
    const p = player.position; if (Math.abs(p.x - lx) + Math.abs(p.z - lz) > 2.5 || player.flying || player.car) { off(); return; } // (put somewhere else)
    if (ctx.photo?.isOpen) dt = 0; // (for a picture he holds still)
    const own = !!player.firstPerson, w = player.wants; W.pull = w.y; W.turn = w.x; W.hard = w.quick; if (then) W.pull = W.turn = 0;
    R.step(dt, W, own ? 0.62 : 1); put(R.x, R.z, R.a, dt); row();
    // where the blades go in: rings on the water, and a soft splash
    if (R.strokes !== strokes) { strokes = R.strokes; touch(0.9); cue('oar', R.x, R.z, W.hard ? 1 : 0.6); } if (R.finishes !== finishes) { finishes = R.finishes; touch(0.55); }
    // the view goes with the boat: through his own eyes at once, from outside a little after it
    const h = yawOf(R.a), by = wrap(h - heading); heading = h; let turn = by;
    if (own !== eyes) { eyes = own; nod(own ? 1 : -1); turn += wrap(h + (own ? Math.PI : 0) - player.cameraYaw - by); }
    else if (!own) { lag += by; const go_ = lag * damp(2.6, dt); lag -= go_; turn = go_; if (player.lookIdle > AFLOAT.waits && R.v > 0.6) turn += wrap(h - lag - player.cameraYaw - turn) * damp(0.9, dt); } else lag = 0;
    player.carry(R.x, R.z, turn, 0); lx = R.x; lz = R.z;
    // the 400 metres
    rowed += dt; const e = dt > 0 ? course.see(R.x, R.z, dt) : ''; if (e === 'go') say(RUNS, 4); else if (e === 'missed') say(MISSED, 5); else if (e === 'left') say(LEFT, 5); else if (e === 'done') done();
    if (!told && !course.on && rowed > 9 && ahead() < 45) { told = true; say(TOLD, 6); }
  }
  let lag = 0;
  function touch(high) { const c = Math.cos(R.a), s = Math.sin(R.a); for (let k = 0; k < 2; k++) if ((k ? R.oars.right : R.oars.left).work > 0.3) api.drops?.(R.x + c * tip[k * 2] - s * tip[k * 2 + 1], R.z + s * tip[k * 2] + c * tip[k * 2 + 1], high); }
  /** m to the nearer end of the lane. */
  function ahead() { const x = COURSE.x + COURSE.dx * COURSE.long, z = COURSE.z + COURSE.dz * COURSE.long; return Math.min(Math.hypot(R.x - COURSE.x, R.z - COURSE.z), Math.hypot(R.x - x, R.z - z)); }
  function done() { const was = ctx.records?.best?.('course') ?? 0, s = course.last; ctx.records?.take?.('course', s); say(`400 metres in ${clockOf(s)}${was && s >= was ? ` · your best: ${clockOf(was)}` : was ? ' · better than ever before' : ' · it is in your book'}`, 9); }

  /** The empty boat lies at the landing nearest to whoever looks. */
  function lies(dt) {
    const q = (still ? ctx.camera : player)?.position ?? player.position;
    if ((look -= dt) <= 0) { look = 0.5; const i = nearestLanding(q.x, q.z), b = LANDINGS[i].berth; at = Math.hypot(b[0] - q.x, b[1] - q.z) < AFLOAT.seen ? i : -1; }
    if (at < 0) { mesh.visible = false; if (still) at = 9; return; } if (at > 2) return; const b = LANDINGS[at].berth; put(b[0], b[1], b[2], dt); mesh.visible = ctx.culling ? ctx.culling.sphereVisible(b[0], WATER_LOW, b[1], 3, AFLOAT.seen) : true;
  }

  // ---- the line on the screen, and E ------------------------------------------------------------------------------------------------------------------
  function say(text, s) { note = text; noteT = s; }
  const gate = () => { const p = player.position; for (let i = 0; i < LANDINGS.length; i++) { const g = LANDINGS[i].gate; if (Math.abs(p.x - g[0]) < 6 && Math.hypot(p.x - g[0], p.z - g[1]) < AFLOAT.near) return i; } return -1; };
  const free = () => !still && !on && !then && !player.indoors && player.rideState === 0 && !player.flying && !player.fallen;
  const byFloat = () => toFloat(nearestLanding(R.x, R.z), R.x, R.z) < AFLOAT.close, home = () => (byFloat() ? ASHORE : BACK);
  player.setInteract?.({
    get distance() { return on ? -1 : 1.2; },
    get hint() {
      if (still || then) return ''; if (!on) return free() && gate() >= 0 ? GO : '';
      if (note) return `${note} · ${home()}`; if (course.on) { const s = Math.floor(course.time); if (s !== lineOf) { lineOf = s; line = `${clockOf(s)} · ${Math.max(0, Math.round(course.left / 10) * 10)} m to go · `; } return line + home(); }
      return rowed < 14 && strokes < 6 ? HOW : home();
    },
    act() {
      if (on) { go(ashore); return true; }
      const i = free() ? gate() : -1; if (i < 0) return false; go(() => { if (player.indoors || player.rideState || player.flying || gate() !== i) return; begin(i); }); return true;
    },
  });

  const api = {
    update, mesh, rowing: R, course, landings: LANDINGS,
    get on() { return on; }, get x() { return R.x; }, get z() { return R.z; }, get a() { return R.a; }, get v() { return R.v; }, bow: BOAT.bow, stern: BOAT.stern,
    /** (x, z, high): the river makes a ring there (src/streets/river-bridges.js). */
    drops: null,
    meet(i, going, x, z, a, half, keep) { const o = R.others[i] ??= { on: false, x: 0, z: 0, c: 1, s: 0, half: 0, keep: 0 }; o.on = going; o.x = x; o.z = z; o.c = Math.cos(a); o.s = Math.sin(a); o.half = half; o.keep = keep; },
    /** For tests and tools: out at landing i, or back, without the dark. */
    out(i = 0) { if (!on) begin(i); }, home() { ashore(); }, off() { if (on) off(); },
    stats: () => (on ? `rowing: ${R.v.toFixed(1)} m/s, ${R.strokes} strokes` : 'the boat lies at its landing'),
  };
  return api;
}
