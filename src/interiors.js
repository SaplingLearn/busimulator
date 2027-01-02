// The insides of the buildings: which one is loaded, its doors, and the drawing of it.
// The contract, the file formats and the Python side are in docs/plan-interiors.md.
//
//   src/interiors-data.js       reads public/interiors/*.bin
//   src/interiors-world.js      walls, furniture and floors to walk on
//   src/interiors-light.js      the light, worked out when a building is loaded
//   src/interiors-material.js   how surfaces are drawn
//   src/interiors-building.js   one building on the graphics card, and what of it is in view
//   src/interiors-people.js     the people in the rooms (src/inside-places.js: where they can be, and who is there when)
//   src/interiors.js            this: streaming, doors, the player's way in and out, the pictures
//
// HOW IT IS DRAWN. The inside is a scene of its own, drawn after the outdoors into the same target.
//   Camera inside: the depth is cleared and the inside drawn over the picture, so nothing of the
//   building's own outer shell (walls, glass, the night panes) can show. What is left of the outdoors
//   is what the holes of windows and doors let through. The outdoors is drawn only in the part of
//   the picture that those holes cover.
//   Camera outside, front door open: the door's rectangle is marked in the depth buffer and the inside
//   drawn through it, clipped to it and squeezed into a thin slab of depth just before it, so that
//   whatever stands in front of the door still covers it.
// Nothing of the outdoors is cut, moved or changed, and without an open door nothing is drawn at all.
//
// THE SUN comes in through the same shadow map as outdoors: the faces of the rooms cast into it
// (only there), with holes where the windows are.
//
// Keys: E opens a shut front door. In a lift the arrow keys choose a floor and E or Enter goes there (src/lift-panel.js).
// Doors open by themselves for somebody who walks up to them.
//
// To look at a room:  ?inside=way/29936567  &floor=0  &room=hall (name or number)  &at=u,v (plan metres)
//   &yaw= degrees on the plan: 0 looks away from the street, positive = left  &pitch=  &eye= metres
//   &walk=1 puts the player there with the normal camera   &out=4 looks at the open front door from the
//   street, this many metres in front of it (&door=1: the second one)

import { bare } from './memory.js';
import { askShadows } from './daynight.js';
import { gone } from './updated.js';
import * as THREE from 'three';
import { decodeBuilding, decodeKit } from './interiors-data.js';
import { DIM, Inside, PANES } from './interiors-building.js';
import { CLEAR, LAST, UNCUT, createGlassInside } from './glass-inside.js';
import { glassUniforms } from './building-glass.js';
import { feedPictures, lightPictures } from './front-pictures.js';
import { toneUniforms } from './look.js';
import { alwaysColor, duskFor, evening, eyesFor, lampColor, lampsFrom, liftFor, skyBrightness, skyIn, strengths, windowless } from './interiors-eyes.js';
import { SURFACE_GATES, surfaceUniforms } from './building-surface.js';
import { createArenaNight } from './arena/index.js';
import { createInsiders } from './interiors-people.js';
import { hojoFeet } from './hojo-deck.js';
import { landY } from './land.js';
import { floorsOf, rideTime } from './lift-floors.js';
import { createLiftPanel } from './lift-panel.js';
import { widestGap } from './pane-gap.js';
import { DOOR_LAMP, lightDoors, wallLightUniforms } from './wall-lights.js';
import { lineOut } from './door-swing.js';

// ---- Tunables ------------------------------------------------------------------------------
const FETCH = 60;                 // m from a front door: its building is loaded (a front reaches far to both sides of it, and shows its rooms from up to 28 m)
const DROP = 85;                  // m: and dropped beyond this
const KEEP = 3;                   // buildings on the graphics card at most
const BUDGET = 3;                 // ms a frame for building one
const NEAR = 0.04;                // m: the near plane indoors
const BOOM = 2.7;                 // m: the longest boom indoors
const BEYOND = 60;                // m: how far away the outdoors is taken to be where it shows through a window or a door
const LEAF = 0.12;                // m before the drawn front door's leaf: nothing of the outdoors nearer than that is seen from indoors (bars of the front)
const SIDE = 0.1, OVER = 0.06;    // m: so far beside and over the lens, too, it must be free
const GAP = 0.1;                  // m between the camera and a wall
const WALK = 2.1, RUN = 4.2;      // m/s indoors
const FRONT_AT = 1.5;             // m before the door's leaf: it opens for somebody who walks up to it
const DOOR_AT = 1.2;              // the same for the doors inside
// What the outdoors does without while the camera is in a room: seen through panes these shadows change nothing or a few dozen
// pixels (measured in five rooms on the busiest streets, by day and at night), and each costs a draw call.
const NO_SHADOW = new Set(['streets', 'transit-signs', 'transit-trains', 'signal-metal', 'signal-heads', 'signal-ped-heads', 'bicycles', 'crowd-distant', 'river-structures', 'people-furniture', 'props-art', 'happenings', 'transit-static', 'street-furniture', 'crowd-far', 'trees', 'ground-low']);
const NOT_DRAWN = new Set(['drift', 'birds', 'river-nets', 'transit-wires', 'transit-prints', 'people-furniture', 'crowd-shadows', 'beyond-ground', 'beyond-lines']);
// ... and what goes too, one after the other, while a wide front on a busy street makes too many draw calls of it; comes back when there are few.
const LADDER = ['transit-station-lamps', 'river-structures', 'transit-signs', 'signal-ped-heads', 'street-lines', 'transit-near'], MOST_CALLS = 57;
const OVER_ROOFS = 14;            // m: from a room so high one looks over the houses to the ground round the map: 'beyond-ground' is drawn after all (one call)
const HOLD = 0.9;                 // s a door stays open behind you
const FACE_OUT = 0.12;            // m: how far the drawn door's hardware stands out from its leaf
const SLAB = 0.25;               // m of depth, about, into which the inside is squeezed behind the plane of an open door
const deckFeet = (x, y, z) => Math.max(0, hojoFeet(x, y, z)); // what the outdoors' collision is asked with before a front door: 0, but not on the hotel's deck
const STREET = 0.68;               // how bright a room looks by day from the sunny street, against from inside
// --------------------------------------------------------------------------------------------

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const D = Math.PI / 180;
const BASE = 'interiors/';

/** target: () => the render target the frame is drawn into; say: () => what shows a card with words (src/happenings/); busy: () => something
 *  else has the keys now, the map or the passport. */
export function createInteriors(ctx, target, say = () => null, busy = () => false) {
  const { renderer, scene, camera, params, player, collision, clock } = ctx;
  const off = params.get('interiors') === '0' || bare();
  let index = null, kit = null, kitWanted = null;
  const known = new Set();         // the refs of the index
  const doors = [];                // { ref, x, y, z, yaw, w, h, run, port }
  const files = new Map();         // ref -> Promise of the decoded building
  const houses = new Map();        // ref -> { inside, steps (generator) }
  let here = null;                 // the Inside the player is in, or at the open door of
  let feet = 0, room = -1;
  let lift = null;                 // { at, next, t, moved }: the ride
  let panel = null;                // src/lift-panel.js, made at the first lift
  let hint = '';
  let mode = 'none', shown = null, gate = null, outRect = null;
  const beside = [];               // what else is in view, through ways from one building into the next
  let fixed = null;
  let ready = Promise.resolve();   // of what ?inside= asks for
  let opened = null;               // the front door the player asked for with E
  const numbers = { calls: 0, tris: 0, ms: 0, build: 0 };

  // ---- the scene of the inside -------------------------------------------------------------------
  const inner = new THREE.Scene();
  inner.name = 'interior';
  inner.matrixWorldAutoUpdate = false;
  const sun = new THREE.DirectionalLight(), sky = new THREE.HemisphereLight();
  sky.position.set(0, 1, 0);
  sky.updateMatrixWorld();
  inner.add(sun, sun.target, sky);
  const hemi = scene.getObjectByName('daynight-hemi'), key = scene.getObjectByName('daynight-key');
  // (uOut*: the light outdoors, for the outer side of a front door's leaves; the lamps over the doors: those of the walls)
  const uniforms = { ...wallLightUniforms, uOutSky: { value: new THREE.Color() }, uOutGround: { value: new THREE.Color() }, uOutTop: { value: new THREE.Color() }, uOutAir: { value: new THREE.Vector4() }, uDay: { value: new THREE.Color() }, uEve: { value: new THREE.Color() }, uAlw: { value: new THREE.Color() }, uGlow: { value: new THREE.Vector4() } };
  const eye = new THREE.PerspectiveCamera();
  eye.matrixAutoUpdate = false; eye.matrixWorldAutoUpdate = false;
  const whole = new THREE.PerspectiveCamera();
  whole.matrixAutoUpdate = false; whole.matrixWorldAutoUpdate = false;
  const tmp = new THREE.Color();
  const mark = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, fog: false }));
  mark.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
  mark.geometry.setIndex([0, 1, 2, 0, 2, 3]);
  mark.frustumCulled = false; mark.matrixAutoUpdate = false;
  // ... in two steps: where nothing of the outdoors stands before the doorway (a bit of the stencil the ground does not use), and there the
  // depth goes back by SLAB, so that what is in the doorway has room behind its plane and a shut leaf lies just where the outside's lay.
  // (Drawn before the plane instead, leaves covered the jambs, and the shade in the corners of a porch left the door at its first move)
  const seen = mark.material.clone(), back = new THREE.Mesh(mark.geometry.clone(), mark.material.clone());
  Object.assign(seen, { depthWrite: false, stencilWrite: true, stencilRef: 128, stencilWriteMask: 128, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
  Object.assign(back.material, { depthFunc: THREE.AlwaysDepth, stencilWrite: true, stencilRef: 128, stencilFuncMask: 128, stencilWriteMask: 128, stencilFunc: THREE.EqualStencilFunc, stencilZPass: THREE.ZeroStencilOp });
  const clear = mark.material; // (of the holes below)
  mark.material = seen; back.renderOrder = 1; back.frustumCulled = false; back.matrixAutoUpdate = false;
  const marks = new THREE.Scene();
  marks.matrixWorldAutoUpdate = false;
  marks.add(mark, back);
  // Behind the inside: a plain dim colour everywhere but in the holes to the outdoors, so that hair cracks
  // between faces do not sparkle with sky.
  const holes = new THREE.Mesh(new THREE.BufferGeometry(), clear);
  const HOLES = 96;
  holes.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(HOLES * 12), 3));
  holes.geometry.setIndex(Array.from({ length: HOLES * 6 }, (_, i) => Math.floor(i / 6) * 4 + [0, 1, 2, 0, 2, 3][i % 6]));
  const wall = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({
    uniforms: { c: { value: new THREE.Color() } }, depthTest: true, depthWrite: false,
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.9999999, 1.0); }', fragmentShader: 'uniform vec3 c; void main() { gl_FragColor = vec4(c, 1.0); }',
  }));
  wall.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  wall.renderOrder = 1;
  // The depth of the outdoors is lost when the inside is drawn over it. Without any, the picture's last passes (src/picture.js)
  // take a street seen through an open door for the sky and lay all the haze and the glow of the street lamps over it.
  const far = new THREE.Mesh(wall.geometry, new THREE.ShaderMaterial({
    uniforms: { z: { value: 1 } }, colorWrite: false,
    vertexShader: 'uniform float z; void main() { gl_Position = vec4(position.xy, z, 1.0); }', fragmentShader: 'void main() { gl_FragColor = vec4(0.0); }',
  }));
  for (const m of [holes, wall, far]) { m.frustumCulled = false; m.matrixAutoUpdate = false; }
  const behind = new THREE.Scene(), beyond = new THREE.Scene();
  behind.matrixWorldAutoUpdate = beyond.matrixWorldAutoUpdate = false;
  behind.add(holes, wall);
  beyond.add(far);
  let byEye = false;               // whose depth is in the target: the eye's, or the camera's
  /** Gives every pixel that the inside has left free the depth of something BEYOND metres away. */
  function giveDepth() {
    const e = eye.projectionMatrix.elements;
    far.material.uniforms.z.value = e[14] / BEYOND - e[10];
    renderer.render(beyond, eye);
    byEye = true;
  }
  const night = off ? null : createArenaNight({ inner, uniforms, player, clock, ctx, busy, way: () => (here ? way : null), room: () => (here && room >= 0 ? here.data.rooms[room].name : '') }); // a game in the arena
  const insiders = off || params.get('insiders') === '0' ? null : createInsiders({ inner, uniforms, player, clock, say });
  const planes = [0, 1, 2, 3].map(() => new THREE.Plane());
  const panes = createGlassInside({ renderer, inner, uniforms, quality: () => ctx.preset, shops: glassUniforms.glassShops }); // the same rooms behind the glass of the front
  const NONE = [];

  // ---- files -------------------------------------------------------------------------------------
  const get = async (name) => {
    const r = await fetch(`${BASE}${name}`);
    if (!r.ok) throw new Error(`${name}: ${r.status}`);
    return name.endsWith('.json') ? r.json() : r.arrayBuffer();
  };
  const loaded = off ? Promise.resolve() : get('index.json').then((j) => {
    index = j;
    for (const [ref, , list] of j.buildings) known.add(ref);
    for (const [ref, , list] of j.buildings) for (const [x, y, z, yaw, w, h, run, port] of list) doors.push({ ref, x, y, z, yaw, w, h, run, port, outX: -Math.sin(yaw), outZ: -Math.cos(yaw), lampAt: 0 }); // (yaw: of the way out)
  }).catch((e) => console.warn('interiors: no index', e.message));

  /** The furniture, once for all houses; a download that failed is asked for again by the next house. */
  const kitFile = (how) => get('kit.bin').then((f) => decodeKit(f, how)).then((k) => (kit = k)).catch((e) => { kitWanted = null; throw e; });
  function file(ref) {
    if (!files.has(ref)) {
      kitWanted ??= kitFile({ faces: !maker });
      files.set(ref, Promise.all([get(`${ref.replace('/', '-')}.bin`).then((f) => decodeBuilding(f, maker ? { faces: false, pause: () => new Promise((r) => setTimeout(r, 12)) } : {})), kitWanted]).then(([b]) => b));
    }
    return files.get(ref);
  }
  // What takes long is worked out in a worker: src/interiors-worker.js. Without one: here, a few milliseconds a picture.
  let maker = null;
  if (!off && typeof Worker !== 'undefined') {
    try {
      maker = new Worker(new URL('./interiors-worker.js', import.meta.url), { type: 'module' });
      maker.postMessage({ kit: new URL(`${BASE}kit.bin`, location.href).href });
      maker.onerror = (e) => { if (!e.message && gone('interiors-worker')) return; console.warn('interiors: no worker:', e.message); maker = null; for (const h of [...houses.values()]) if (!h.whole) again(h); }; // (a copy: again() puts the same house in anew)
      maker.onmessage = ({ data: m }) => {
        const h = houses.get(m.ref);
        if (!h || h.job !== m.job) return; // dropped meanwhile
        if (m.error) { console.warn(`interiors: ${m.ref}: ${m.error}`); again(h); } else if (m.made) { h.made = m.made; begin(h); } else h.rest = m.rest;
      };
    } catch (e) { console.warn('interiors: no worker:', e.message); }
  }
  /** Both halves are there: what src/interiors-make.js made, and the building it belongs to. */
  function begin(h) { if (h.inside && h.made) { h.steps = h.inside.put(h.made); h.made = null; } }
  /** The worker did not do it: from the start, here. */
  function again(h) {
    const { ref, now } = h;
    if (h.inside && h.inside === here || h.inside?.fronts) return; // (it stands, only its people and some of its light are missing)
    h.inside?.dispose(); houses.delete(ref); files.delete(ref);
    if (!kit?.quads) { kitWanted = kitFile(); kitWanted.catch(() => {}); }
    want(ref, false).now = now;
  }
  let jobs = 0;
  /** Start on a building; it is ready some frames later. h.whole: with its people and all its light. */
  function want(ref, away = !!maker) {
    if (houses.has(ref)) return houses.get(ref);
    const h = { ref, inside: null, steps: null, made: null, rest: null, whole: false, job: ++jobs, way: 0, far: 0, melt: 0, leaves: false, panes: null };
    houses.set(ref, h);
    if (away) {
      const p = fixed ?? (params.has('view') ? camera.position : player.position);
      maker.postMessage({ ref, job: h.job, url: new URL(`${BASE}${ref.replace('/', '-')}.bin`, location.href).href, eye: { x: p.x, z: p.z }, far: LAST * 1.45 + 4, empty: !insiders });
      file(ref).then((b) => { if (houses.get(ref) === h) { h.inside = new Inside(b, kit, uniforms, !insiders); begin(h); } }).catch((e) => later(h, e));
      return h;
    }
    if (files.has(ref) && maker) files.delete(ref); // (that one came without its faces)
    file(ref).then((b) => {
      if (houses.get(ref) !== h) return;
      h.inside = new Inside(b, kit, uniforms, !insiders);
      h.steps = h.inside.build();
    }).catch((e) => later(h, e));
    return h;
  }
  /** Its file did not come: forgotten after a moment, so that stream() asks for it again while one is near. */
  function later(h, e) {
    console.warn(`interiors: ${h.ref}: ${e.message}`);
    files.delete(h.ref);
    setTimeout(() => { if (houses.get(h.ref) === h && !h.inside) houses.delete(h.ref); }, 3000);
  }
  function drop(ref) {
    const h = houses.get(ref);
    if (!h || h.inside && h.inside === here) return;
    if (h.melt > 0) { h.leaves = true; return; } // its rooms fade out of the windows first
    if (h.inside) for (const l of h.inside.data.links) if (l.twin) { part(l.twin); part(l); }
    h.inside?.dispose();
    if (!h.whole) maker?.postMessage({ stop: ref });
    houses.delete(ref); files.delete(ref);
  }
  /** A way into the next building whose other half has gone: shut. */
  function part(l) {
    l.twin = null;
    if (l.port.door) l.port.door.open = l.port.door.want = 0;
  }
  /** Find the other halves of a building's ways into its neighbours, as far as those are there. */
  function pair(I) {
    for (const l of I.data.links) {
      const J = houses.get(l.ref)?.inside;
      if (l.twin || !J?.fronts) continue;
      const m = J.data.links.find((q) => q.ref === I.ref && !q.twin && Math.hypot(q.x - l.x, q.z - l.z) < 0.1 && Math.abs(q.port.y0 - l.port.y0) < 0.1);
      if (m) { l.twin = m; m.twin = l; l.in = I; m.in = J; }
    }
  }
  // Buffers to the card before anything is drawn with them: a scene with one thing in it that is not seen
  const parcel = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ visible: false })), post = new THREE.Scene(), nowhere = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  parcel.frustumCulled = false; post.add(parcel);
  function send(o) {
    if (o.isTexture) { renderer.initTexture(o); return; }
    const target = renderer.getRenderTarget(), auto = renderer.autoClear, shadows = renderer.shadowMap.autoUpdate;
    parcel.geometry = o;
    renderer.autoClear = false; renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(nowhere); renderer.render(post, camera); renderer.setRenderTarget(target);
    renderer.autoClear = auto; renderer.shadowMap.autoUpdate = shadows;
    if (o.once) { o.attributes = {}; o.index = null; o.dispose(); } // (only the wrapping: what it carried stays on the card, for the building)
  }
  const FRAME = 'frame'; // yielded by a step after which the picture has had enough
  function* sending(I) { for (const o of I.stock()) { send(o); yield FRAME; } }
  /** Work on a building that is being made; all: until it is done. */
  function make(h, all = false) {
    if (!h.steps) return;
    const t0 = performance.now();
    let r;
    do r = h.steps.next(); while (!r.done && (all || r.value !== FRAME && performance.now() - t0 < BUDGET));
    numbers.build += performance.now() - t0;
    if (!r.done) return;
    if (!all && !h.sent) { h.sent = true; h.steps = sending(h.inside); return; }
    h.steps = null;
    const I = h.inside;
    I.fronts = I.world.entries.map((e) => I.world.prepare(e, doors.find((d) => d.ref === I.ref && d.port === e.port.i)?.run ?? 0,
      (x, z) => { const [a, c] = I.toWorld(x, z), f = deckFeet(a, I.data.down, c); return collision.isFree(a, c, player.radius ?? 0.35, f, f + 1.75); }, (x, z) => landY(...I.toWorld(x, z)), collision.stepAt && ((x, z) => collision.stepAt(...I.toWorld(x, z)))));
    inner.add(I.group);
    I.group.visible = false;
    I.group.updateMatrixWorld(true);
    I.casters.visible = false;
    scene.add(I.casters);
    I.casters.updateMatrixWorld(true);
    pair(I);
    warm(I);
    if (I.places) { insiders?.settle(I); h.whole = true; }
  }
  /** The rest of its light, piece by piece, and in the next picture its people. */
  function finish(h) {
    if (h.rest) { const o = h.inside.rest(h.rest); if (o) send(o); else h.rest = null; return; }
    h.whole = insiders?.settle(h.inside, h.now ? Infinity : 400) ?? true;
  }
  let warmed = false;
  /** Compile the programs before they are needed. */
  function warm(I) {
    if (warmed) return;
    warmed = I.keeps = true;
    askShaders(I, inner);
  }
  function askShaders(I, what) {
    const seen = I.group.visible, was = renderer.getRenderTarget(), haze = inner.fog;
    renderer.setRenderTarget(target()); // the program depends on where it draws: for the screen it would be another, that no picture uses
    inner.fog = CLEAR;
    I.group.visible = true;
    lights(0);
    inner.children.push(player.object);
    renderer.clippingPlanes = UNCUT;
    panes.warm(() => renderer.compile(what, camera, inner));
    renderer.clippingPlanes = NONE;
    for (const s of [marks, behind, beyond]) renderer.compile(s, camera); // the openings, and what stands behind an inside
    { const out = I.casters.visible; I.casters.visible = true; renderer.compile(I.casters, camera, scene); askShadows(renderer, I.casters, camera, scene).catch(() => {}); I.casters.visible = out; } // what throws its shadow outdoors
    inner.children.pop();
    inner.fog = haze; renderer.setRenderTarget(was);
    I.group.visible = seen;
  }

  // ---- walking ------------------------------------------------------------------------------------
  // What the player asks instead of the outdoors' collision while he is inside, or in the way that
  // belongs to an open front door (see setIndoors() in src/player.js).
  /** The front door before which somebody at (x, z), feet at y, stands: of several the nearest, and none that lies a storey above or below. */
  function frontAt(I, x, z, y, slack, open = null) {
    const W = I.world;
    let best = null, near = Infinity;
    for (const f of I.fronts) {
      if (open && !open(f) || !W.inFront(f, x, z, slack)) continue;
      const { d, s } = W.atEntry(f.port, x, z), off = Math.abs(s) - f.port.w / 2;
      if (off < near && Math.abs(y - W.approach(f, Math.max(0, d))) < LEVEL) { best = f; near = off; }
    }
    return best;
  }
  /** Is the camera still behind the front door through which somebody now at (x, z) has just gone out? */
  function viewInside(I, x, z) {
    const W = I.world, [cx, cz] = I.toLocal(camera.position.x, camera.position.z);
    return I.fronts.some((f) => f.door.open > 0.5 && W.atEntry(f.port, x, z).d < f.run + VIEW_OUT && W.atEntry(f.port, x, z).d > 0 && Math.abs(W.atEntry(f.port, x, z).s) < VIEW_OUT && W.atEntry(f.port, cx, cz).d < f.reach + 0.1 && W.atEntry(f.port, cx, cz).d > -5 && Math.abs(W.atEntry(f.port, cx, cz).s) < f.port.w / 2 + 1);
  }
  const VIEW_OUT = 6;               // m: so far he may be ahead of it
  const LEVEL = 2, isOpen = (f) => f.door.want > 0 && f.reach < 9;
  const way = {
    walk: WALK, run: RUN, boom: BOOM,
    get feet() { return feet; },
    /** In a lift that is on its way. */
    get riding() { return !!lift && lift.shut !== undefined && !lift.moved; },
    resolve(x, z, px, pz) {
      const over = here.data.links.length ? here.world.beyond(...here.toLocal(x, z), feet) : null;
      if (over) here = over.twin.in; // through the wall between two buildings: from here on the other one answers
      const I = here, W = I.world;
      const [lx, lz] = I.toLocal(x, z), [ox, oz] = I.toLocal(px, pz);
      const f = frontAt(I, lx, lz, feet, 0.4), e = f && W.atEntry(f.port, lx, lz).d > 0 ? f : null;
      let q = null;
      if (e && !W.placeAt(lx, feet + 0.9, lz)) { // on the steps outside
        q = W.onSteps(e, lx, lz, ox, oz);
        if (!q) {
          const f = deckFeet(x, feet, z), r = collision.resolve(x, z, player.radius ?? 0.35, f, f + 1.75), [nx, nz] = I.toLocal(r.x, r.z);
          if (W.inFront(e, nx, nz, 0.4)) feet = W.approach(e, W.atEntry(e.port, nx, nz).d);
          return r;
        }
      } else if (!e && !W.placeAt(lx, feet + 0.9, lz) && !W.placeAt(ox, feet + 0.9, oz)) { // out already, only the view is still inside (see movement())
        const f = deckFeet(x, feet, z), r = collision.resolve(x, z, player.radius ?? 0.35, f, f + 1.75);
        feet = player.groundAt?.(r.x, r.z, feet) ?? 0;
        return r;
      } else q = W.step(lx, lz, ox, oz, feet);
      feet = q.y;
      const [wx, wz] = I.toWorld(q.x, q.z);
      return { x: wx, z: wz, hit: q.hit };
    },
    /** How long the boom from the player's chest can be. */
    reach(p, dir, wanted) {
      const r = along(p, dir, wanted); if (!inside || r < 0.15) return r;
      return cornersFree(p, dir, r);
    },
    solidAt() { return false; },
  };
  let inside = false; // the last line of along() began and ended in the rooms of one building
  function along(p, dir, wanted) {
    inside = false; const I = here, W = I.world, [x, z] = I.toLocal(p.x, p.z);
    const dx = dir.x * I.cos - dir.z * I.sin, dz = dir.x * I.sin + dir.z * I.cos;
    const len = wanted + GAP * 2; // (not cut to BOOM here: src/player.js shortens it gently, or the view leaps forward at the door)
    let t0 = 0;
    // so far out the boom is clear of the wall round a front door, which the outdoors' outline has in one piece
    const clear = (e) => { const k = e ? -(dx * e.port.n[0] + dz * e.port.n[1]) : 0; return k > 0.2 && e.reach < 9 ? (e.reach - W.atEntry(e.port, x, z).d) / k : 0; };
    if (!W.placeAt(x, p.y, z)) { // the chest is outside: does the boom go in at the door?
      for (const e of I.fronts) {
        const o = e.port, k = dx * o.n[0] + dz * o.n[1], { d } = W.atEntry(o, x, z);
        if (d < 0 || k <= 1e-6 || e.door.open < 0.5) continue;
        const t = (d + 0.01) / k, s = W.atEntry(o, x + dx * t, z + dz * t).s, y = p.y + dir.y * t;
        if (Math.abs(s) > o.w / 2 - 0.05 || y > o.y1 || y < o.y0) continue;
        if (t < len) { t0 = t; break; }
        if (d < e.reach + len) return wanted; // it ends before the leaf, between the sides of the way in
      }
      if (!t0) return outside(p, dir, 0, len, clear(frontAt(I, x, z, feet, 0.4)));
    }
    let hit = W.ray(x + dx * t0, p.y + dir.y * t0, z + dz * t0, dx, dir.y, dz, len - t0);
    for (let k = 0; hit.out && hit.port.link && k < 3; k++) { // on in the next building
      t0 += hit.t + 1e-3;
      const J = hit.port.link.twin.in, [qx, qz] = J.toLocal(p.x + dir.x * t0, p.z + dir.z * t0);
      hit = J.world.ray(qx, p.y + dir.y * t0, qz, dir.x * J.cos - dir.z * J.sin, dir.y, dir.x * J.sin + dir.z * J.cos, len - t0);
    }
    if (hit.out && !hit.port.link) return outside(p, dir, t0 + hit.t, len, clear(I.fronts.find((f) => f.port === hit.port)));
    inside = t0 === 0 && !hit.out;
    return Math.max(0, Math.min(len, t0 + I.leafOn(x + dx * t0, p.y + dir.y * t0, z + dz * t0, dx, dir.y, dz, Math.min(len - t0, hit.t))) - GAP * 2);
  }
  /** The lens is no point (src/camera-way.js): where a corner of its picture is behind a wall, the boom ends where the line from him to that corner does. */
  function cornersFree(p, dir, r) {
    const I = here, W = I.world, [x, z] = I.toLocal(p.x, p.z), dx = dir.x * I.cos - dir.z * I.sin, dy = dir.y, dz = dir.x * I.sin + dir.z * I.cos, c = Math.hypot(dx, dz) || 1;
    for (let k = 0; k < 4 && r > 0.1; k++) {
      const a = k & 1 ? SIDE : -SIDE, e = k & 2 ? OVER : -OVER;
      const bx = dz / c * a - dx / c * dy * e, by = c * e, bz = -dx / c * a - dz / c * dy * e, B = Math.hypot(bx, by, bz); // from the lens to the corner
      const ex = x + dx * r, ey = p.y + dy * r, ez = z + dz * r, h = W.ray(ex, ey, ez, bx / B, by / B, bz / B, B);
      if (h.out || h.t > B - 1e-4) continue;
      const vx = dx * r + bx, vy = dy * r + by, vz = dz * r + bz, V = Math.hypot(vx, vy, vz), g = W.ray(x, p.y, z, vx / V, vy / V, vz / V, V);
      if (!g.out) r = Math.max(0, Math.min(r, g.t / V * r - 0.05));
    }
    return r;
  }
  function outside(p, dir, from, len, free = 0) {
    let t = from;
    const own = Math.max(from + 0.45, free);
    while (t < len && !(collision.pointInSolid(p.x + dir.x * t, p.y + dir.y * t, p.z + dir.z * t) && t > own)) t += 0.05;
    let reach = Math.max(0, Math.min(t, len) - GAP * 2);
    if (dir.y < -1e-4) reach = Math.min(reach, Math.max(0, (p.y - (here?.data.down ?? 0) - 0.35) / -dir.y));
    return reach;
  }

  function enter(I) {
    here = I;
    player.setIndoors(way);
  }
  function leave() {
    night?.shots.end(); // (off the ice first, back to where he stood)
    here = null; room = -1; lift = null; panel?.hide();
    player.setIndoors(null);
  }

  /** Does the doorway o, with its middle at (mx, mz), lie between somebody at (x, z) and the camera behind them (or just behind that)? */
  function between(I, o, mx, mz, x, z) {
    let nx = o.pa[1][1] - o.pa[0][1], nz = o.pa[0][0] - o.pa[1][0]; const w = Math.hypot(nx, nz) || 1; nx /= w; nz /= w; // across the wall
    const [cx, cz] = I.toLocal(camera.position.x, camera.position.z), a = (x - mx) * nx + (z - mz) * nz, c = (cx - mx) * nx + (cz - mz) * nz;
    if (Math.abs(a) > BOOM + 1 || a * (c - Math.sign(a) * 0.45) > 0) return false; // (0.45: the camera keeps clear of a shut leaf)
    const t = a / (a - c || 1e-6), s = (x + (cx - x) * t - mx) * nz - (z + (cz - z) * t - mz) * nx;
    return Math.abs(s) < w / 2 + 0.3;
  }
  /** A door swings away from whoever opens it: see swing() in src/interiors-world.js. */
  const swing = (I, o, d, x, z) => { d.away = I.world.swing(d, x, z, (a, y, c) => { const [wx, wz] = I.toWorld(a, c); return collision.pointInSolid(wx, y, wz); }); };
  const push = new THREE.Vector2();
  function movement(dt) {
    const p = player.position;
    hint = '';
    const past = player.rideState || player.flying; // on a bike or in the air: past all doors, which shut
    if (past && here) leave();
    // ---- the front doors near by
    let at = null;
    for (const h of houses.values()) {
      const I = h.inside;
      if (!I?.ready || !I.fronts) continue;
      const W = I.world, [x, z] = I.toLocal(p.x, p.z), inside = here === I;
      push.set(player.velocity.x * I.cos - player.velocity.y * I.sin, player.velocity.x * I.sin + player.velocity.y * I.cos);
      for (const d of I.data.doors) {
        if (d.state !== 'auto') continue;
        const o = d.port, front = o.kind === 'entry', e = front ? I.fronts.find((f) => f.port === o) : null;
        const mx = (o.pa[0][0] + o.pb[1][0]) / 2, mz = (o.pa[0][1] + o.pb[1][1]) / 2;
        const level = Math.abs((inside ? feet : p.y) - o.y0) < 1.3;
        let near = false;
        if (front) {
          const { d: out, s } = W.atEntry(o, x, z);
          const before = out > -0.05 && out < Math.max(FRONT_AT, e.run + 0.75) && Math.abs(s) < o.w / 2 + 0.45;
          const to = push.length() > 0.4 && (push.x * o.n[0] + push.y * o.n[1]) / push.length() > 0.55;
          if (before && !inside) at = { e, I, d };
          near = before && (to || d.want > 0 || opened === d) || inside && level && out <= 0 && out > -o.gap - DOOR_AT && Math.abs(s) < o.w / 2 + 0.5;
        } else if (inside && level) {
          const q = W.inHole(o, x, z, DOOR_AT) || Math.hypot(x - mx, z - mz) < DOOR_AT;
          near = q && !(lift && o.kind === 'lift') && (!o.link || !!o.link.twin);
          if (near && o.link) { const t = o.link.twin.port.door; if (t) { if (t.open === 0) swing(o.link.twin.in, o.link.twin.port, t, ...o.link.twin.in.toLocal(p.x, p.z)); t.want = 1; t.hold = HOLD; } }
        }
        if (near && !past) { if (d.open === 0) swing(I, o, d, x, z); d.want = 1; d.hold = HOLD; } else if (d.want && (d.hold -= dt) <= 0) { d.want = 0; if (opened === d) opened = null; }
        if (front && inside && W.inHole(o, x, z, 0.1)) { d.want = 1; d.hold = HOLD; }
        if (!front && inside && level && d.open > 0 && o.kind !== 'lift' && between(I, o, mx, mz, x, z)) { d.want = 1; d.hold = Math.max(d.hold, 0.2); }
        // nor does it shut between him and a camera that is still on the other side
        if (front && inside && d.open > 0 && Math.abs(feet - o.y0) < LEVEL) {
          const [cx, cz] = I.toLocal(camera.position.x, camera.position.z), c = W.atEntry(o, cx, cz), { d: out } = W.atEntry(o, x, z);
          if (Math.abs(c.s) < o.w / 2 + 1.5 && (out <= 0 ? c.d > -o.gap - 0.25 && c.d < 8 && out > -o.gap - BOOM - 1 : out < VIEW_OUT && c.d < e.reach + 0.1 && c.d > -o.gap - 4)) { d.want = 1; d.hold = Math.max(d.hold, 0.2); }
        }
      }
      I.moveDoors(dt);
      // ---- in or out
      const on = frontAt(I, x, z, here === I ? feet : p.y, here === I ? 0.3 : 0, isOpen);
      if (here === I) {
        room = W.placeAt(x, feet + 0.9, z)?.room ?? -1;
        // out: when the view is out as well, or it would leap forward in front of the wall it is still behind
        if (room < 0 && !on && !viewInside(I, x, z)) leave();
      } else if (!here && on && !past) { feet = p.y; enter(I); }
    }
    if (!here && !past && at && at.d.want === 0) hint = 'E · open the door';
    ride(dt);
  }

  // ---- the lift ------------------------------------------------------------------------------------
  function car() {
    if (!here || room < 0) return null;
    for (const l of here.data.lifts) { const i = l.stops.findIndex((s) => s.room === room); if (i >= 0) return { l, i }; }
    return null;
  }
  const gates = (I, r) => I.data.doors.filter((d) => d.port.kind === 'lift' && (d.port.b === r || d.port.a === r));
  function ride(dt) {
    const c = car();
    if (!c || c.l.stops.length < 2) { lift = null; panel?.hide(); return; }
    const F = c.l.order ??= floorsOf(here.data, c.l);
    panel ??= createLiftPanel({ go, busy });
    panel.show(c.l, F, F.findIndex((f) => f.stop === c.i));
    if (!lift) {
      const to = F[panel.choice];
      hint = to.stop === c.i ? '↑ ↓ choose a floor' : `↑ ↓ choose a floor · E go to ${to.label}`;
      return;
    }
    const I = here, from = gates(I, c.l.stops[lift.at].room), to = gates(I, c.l.stops[lift.next].room);
    lift.t += dt;
    if (!lift.moved) {
      for (const d of from) { d.want = 0; d.hold = 0; }
      if (from.every((d) => d.open === 0)) {
        const A = I.data.rooms[c.l.stops[lift.at].room], B = I.data.rooms[c.l.stops[lift.next].room], long = rideTime(B.y - A.y);
        lift.shut ??= lift.t;
        const y = A.y + (B.y - A.y) * smooth(0, long, lift.t - lift.shut); // where the car is by now: the floors go by on the panel
        panel.ride(F.reduce((k, f, i) => (Math.abs(f.y - y) < Math.abs(F[k].y - y) ? i : k), 0), Math.sign(B.y - A.y));
        if (lift.t - lift.shut < long) return;
        // the car of another floor may stand aside, its door on another wall (lobbies that lie beside the shaft): the same car, and who rides
        // stands in it as before, turned with it
        const mid = (R) => [(R.box.x0 + R.box.x1) / 2, (R.box.z0 + R.box.z1) / 2], [ax, az] = mid(A), [bx, bz] = mid(B);
        const side = ([d], x, z) => (d ? Math.atan2(d.port.pa[0][0] + d.port.pa[1][0] - 2 * x, d.port.pa[0][1] + d.port.pa[1][1] - 2 * z) : 0);
        feet += B.y - A.y;
        if (Math.hypot(bx - ax, bz - az) < 0.01) player.lift(B.y - A.y);
        else {
          const turn = Math.round((side(to, bx, bz) - side(from, ax, az)) / (Math.PI / 2)) * (Math.PI / 2), c = Math.cos(turn), s = Math.sin(turn);
          const [px, pz] = I.toLocal(player.position.x, player.position.z), ox = px - ax, oz = pz - az, in_ = (v, a, z) => Math.min(Math.max(v, a + 0.4), z - 0.4);
          player.carry(...I.toWorld(in_(bx + ox * c + oz * s, B.box.x0, B.box.x1), in_(bz - ox * s + oz * c, B.box.z0, B.box.z1)), turn, B.y - A.y);
        }
        room = B.i; lift.moved = true;
        panel.arrive(F.findIndex((f) => f.stop === lift.next));
      }
    } else {
      for (const d of to) { d.want = 1; d.hold = HOLD; }
      if (to.every((d) => d.open > 0.95)) lift = null;
    }
  }

  /** To floor i of the panel. */
  function go(i) {
    const c = car(), next = c?.l.order?.[i]?.stop;
    if (c && !lift && next !== undefined && next !== c.i) lift = { at: c.i, next, t: 0, moved: false };
  }

  /** E. True when it was meant for a door or a lift. */
  function act() {
    const c = car();
    if (c && c.l.stops.length > 1) { if (panel?.shown) go(panel.choice); return true; }
    if (!here && hint) {
      for (const h of houses.values()) for (const e of h.inside?.fronts ?? []) {
        const I = h.inside, [x, z] = I.toLocal(player.position.x, player.position.z), { d, s } = I.world.atEntry(e.port, x, z);
        if (d > -0.05 && d < Math.max(FRONT_AT, e.run + 0.75) && Math.abs(s) < e.port.w / 2 + 0.45) { opened = e.door; e.door.want = 1; e.door.hold = HOLD; return true; }
      }
    }
    return false;
  }
  if (!off) player.setInteract({ act, get hint() { return hint; } });

  // ---- streaming ----------------------------------------------------------------------------------
  let look = 0;
  function stream(dt) {
    if ((look -= dt) <= 0 && index) {
      look = 0.25;
      const p = fixed ?? (params.has('view') ? camera.position : player.position), near = new Map();
      for (const d of doors) {
        const g = Math.hypot(d.x - p.x, d.z - p.z);
        if (g < DROP && g < (near.get(d.ref) ?? Infinity)) near.set(d.ref, g);
      }
      const lies = (I) => { // the building one is in, and those one can get into from there, as far as their doors
        near.set(I.ref, 0);
        for (const l of I.data.links) if (known.has(l.ref)) near.set(l.ref, Math.min(near.get(l.ref) ?? DROP, Math.max(0.1, Math.hypot(l.x - p.x, l.z - p.z))));
      };
      if (here) lies(here);
      if (fixed) { if (fixed.I) lies(fixed.I); else near.set(fixed.ref, 0); }
      for (const h of houses.values()) if (h.now && !h.whole) near.set(h.ref, 0); // visit() and prepare() wait for it
      const order = [...near].sort((a, b) => a[1] - b[1]);
      for (const h of houses.values()) { h.leaves = false; h.way = near.get(h.ref) ?? Infinity; }
      for (const ref of [...houses.keys()]) if (!near.has(ref)) drop(ref);
      const keep = new Set(order.slice(0, KEEP).map(([r]) => r));
      for (const [ref, g] of order.slice(0, KEEP)) if (g < FETCH && !houses.has(ref)) { want(ref); break; }
      for (const ref of [...houses.keys()]) if (!keep.has(ref)) drop(ref);
    }
    if (ctx.pictures < 2) return; // (the first pictures of all have enough to do: settle() in src/main.js)
    let next = null; // the nearest first
    for (const h of houses.values()) if ((h.steps || h.inside?.fronts && !h.whole && (h.rest || h.inside.places)) && (!next || h.way < next.way)) next = h;
    if (next?.steps) make(next, next.now); else if (next) finish(next);
  }

  // ---- the pictures ---------------------------------------------------------------------------------
  // (what the eyes make of a room, and how bright that is at which hour: src/interiors-eyes.js)
  let eyes = 1, inner_ = 0, dusk = 1, wide = 1, within = 0, dtNow = 0, street = 0, doorRoom = null;
  const power = { day: 0, eve: 0, alw: 0 };
  /** The room the camera is in, or null. */
  const roomOf = (I, r) => (r >= 0 ? I.light.rooms[r] ?? null : null);
  /** The same for a camera outdoors: by the front door it is nearest to. */
  function fromStreet(night) {
    let best = 32, in_ = null, port = null;
    for (const h of houses.values()) {
      const I = h.inside;
      if (!I?.ready || !I.fronts || mode === 'door' && I !== shown) continue;
      const [x, z] = I.toLocal(camera.position.x, camera.position.z);
      for (const e of I.fronts) { const { d, s } = I.world.atEntry(e.port, x, z), g = Math.hypot(d, Math.max(0, Math.abs(s) - e.port.w / 2)); if (g < best) { best = g; in_ = I; port = e.port; } }
    }
    const by = 1 - smooth(0.3, 4.5, best), sun_ = 1 - lampsFrom(night);
    doorRoom = in_ ? roomOf(in_, port.a) : null; street = 1 - by;
    const w = doorRoom ? eyesFor(doorRoom) : 1, near = 1 - smooth(24, 32, best);
    return (1 + (Math.min(1, w) - 1) * near) * (1 - (1 - STREET) * sun_ * (1 - by));
  }
  // Eyes get used to a room: little daylight (small windows, a deep hall) or dark walls look brighter after half a second, a hall all of
  // glass a little less bright. From the street by day a room looks darker than from inside, the same through an open door and through the
  // panes beside it (glass-inside.js), and gets brighter as one comes up to the door: nothing leaps at the threshold.
  // Once a picture, both ways, so that the light never leaps, neither coming in nor going out.
  function adapt() {
    const m = mode === 'inside' ? roomOf(shown, typeof gate === 'number' ? gate : gate?.a ?? -1) : null, k = fixed ? 1 : 1 - Math.exp(-dtNow / 0.4);
    const want = mode !== 'inside' ? fromStreet(clock.night) : m ? eyesFor(m) : 1, at = mode === 'inside' ? m : doorRoom, near = mode === 'inside' ? 1 : 1 - street;
    eyes += (want - eyes) * k;
    inner_ += ((m ? windowless(m) : 0) - inner_) * k;
    dusk += ((m ? duskFor(m) : 1) - dusk) * k;
    // the lamps that are on earlier for who is in the house, and the wider eyes at night: both come while one walks up to the door
    within += (near - within) * k;
    const full = at ? liftFor(at, skyBrightness(hemi.color, hemi.groundColor, hemi.intensity), evening(clock.night, clock.sunElevation, 1), toneUniforms.lookExposure.value) : 1;
    wide += (1 + (full - 1) * near - wide) * k;
  }
  function lights(night, sunny = true) {
    const on = evening(night, clock.sunElevation, within), U = uniforms, p = strengths(power, on, toneUniforms.lookExposure.value, eyes, dusk, inner_, wide);
    skyIn(U.uDay.value, hemi.color, hemi.groundColor).multiplyScalar(hemi.intensity * p.day);
    U.uEve.value.copy(lampColor).multiplyScalar(p.eve);
    U.uAlw.value.copy(alwaysColor).multiplyScalar(p.alw);
    U.uGlow.value.set(on, 1, 1, 0.02 + 0.98 * (1 - smooth(0.05, 0.6, night)));
    U.uOutSky.value.copy(hemi.color).multiplyScalar(hemi.intensity); U.uOutGround.value.copy(hemi.groundColor).multiplyScalar(hemi.intensity);
    const air = glassUniforms.skyHorizon.value; U.uOutAir.value.set(air.r, air.g, air.b, Math.min(0, landY(camera.position.x, camera.position.z))); U.uOutTop.value.copy(glassUniforms.skyZenith.value);
    sun.color.copy(key.color); sun.intensity = sunny ? key.intensity : 0;
    sun.castShadow = key.castShadow; sun.shadow = key.shadow; // the shadow map of the outdoors
    sun.matrixWorld.setPosition(key.position); sun.target.matrixWorld.setPosition(key.target.position);
  }
  const streetLight = { power: { day: 0, eve: 0, alw: 0 }, eyes: 1, dusk: 1, inner: 0, wide: 1, day: new THREE.Color(), eve: new THREE.Color(), alw: new THREE.Color() };
  /** The light of the rooms in the pictures behind the fronts (src/front-pictures.js): what lights() makes of the rooms themselves for who stands in the street. */
  function lightStreet(night) {
    const O = streetLight, out = mode !== 'inside';
    if (out) { O.eyes = eyes; O.dusk = dusk; O.inner = inner_; O.wide = wide; }
    const p = strengths(O.power, evening(night, clock.sunElevation, out ? within : 0), toneUniforms.lookExposure.value, O.eyes, O.dusk, O.inner, O.wide);
    skyIn(O.day, hemi.color, hemi.groundColor).multiplyScalar(hemi.intensity * p.day);
    lightPictures(O.day, O.eve.copy(lampColor).multiplyScalar(p.eve), O.alw.copy(alwaysColor).multiplyScalar(p.alw));
    panes.shares(lampsFrom(night));
    feedPictures(renderer, dtNow, !!fixed || params.has('view'), ctx.settling === undefined); // (not before settle() in src/main.js)
  }
  const e0 = [0, 0, 0];
  /** The light round the player, for his own materials. */
  function lightPlayer(I) {
    const [x, z] = I.toLocal(player.position.x, player.position.z), y = player.position.y + 1.1;
    let r = I.world.roomAt(x, y, z);
    if (r < 0) r = I.world.portAt(x, y, z)?.a ?? -1;
    if (r < 0) { sky.color.copy(hemi.color); sky.groundColor.copy(hemi.groundColor); sky.intensity = hemi.intensity; return; }
    const U = uniforms;
    const mix = (c, e) => c.setRGB(0, 0, 0).add(tmp.copy(U.uDay.value).multiplyScalar(e[0])).add(tmp.copy(U.uEve.value).multiplyScalar(e[1])).add(tmp.copy(U.uAlw.value).multiplyScalar(e[2]));
    mix(sky.color, I.light.at(r, x, y, z, 0, 1, 0, e0));
    mix(sky.groundColor, I.light.at(r, x, y, z, 0, -1, 0, e0)).lerp(sky.color, 0.35);
    sky.intensity = 1;
  }

  /** After the camera has been placed: what will be seen, and how much of the outdoors. */
  function aim() {
    blank = false; see(); if (!blank) ctx.culling?.gap?.off();
    adapt();
    // the rooms' faces stand in the shadow map only while they are looked at: outdoors nothing may change
    for (const h of houses.values()) if (h.inside?.casters) h.inside.casters.visible = mode !== 'none' && (h.inside === shown || beside.includes(h.inside));
  }
  function see() {
    mode = 'none'; shown = null; gate = null; outRect = null; beside.length = 0;
    camera.userData.shadowView = null;
    farAgain();
    if (camera.view) camera.clearViewOffset();
    const c = camera.position;
    let best = Infinity;
    for (const h of houses.values()) {
      const I = h.inside;
      if (!I?.ready || !I.fronts) continue;
      const W = I.world, [x, z] = I.toLocal(c.x, c.z);
      const o = W.portAt(x, c.y, z), r = o ? -1 : W.roomAt(x, c.y, z);
      if (r >= 0 || o) { mode = 'inside'; shown = I; gate = o ?? r; break; }
      for (const e of I.fronts) {
        const { d, s } = W.atEntry(e.port, x, z);
        if (e.door.open <= 0 || d < -0.002 || d > 60) continue; // (who is less far in and yet not in the hole stands on its very edge)
        const g = Math.hypot(d, s);
        if (g < best) { best = g; mode = 'door'; shown = I; gate = e.port; }
      }
    }
    for (const h of houses.values()) if (h.inside?.ready) h.inside.group.visible = h.inside === shown;
    if (mode === 'none') return;
    camera.updateMatrixWorld();
    eye.copy(camera, false);
    eye.near = mode === 'inside' ? NEAR : camera.near; eye.far = 900;
    eye.updateProjectionMatrix();
    eye.matrixWorld.copy(camera.matrixWorld); eye.matrixWorldInverse.copy(camera.matrixWorldInverse);
    if (mode === 'door') {
      if (!throughDoor()) mode = 'none';
      return;
    }
    const t = target();
    const r = outRect = onward(eye, shown.look(eye, gate));
    if (r && ctx.culling?.gap) { outs.length = 1; outs[0] = shown.outs; for (const I of beside) outs.push(I.outs); blank = true; widestGap(outs, r[0], r[2], empty); ctx.culling.gap.set(eye, empty[0], empty[1]); }
    whole.copy(camera, false); whole.matrixWorld.copy(camera.matrixWorld); whole.matrixWorldInverse.copy(camera.matrixWorldInverse);
    whole.updateProjectionMatrix();
    whole.userData.shadowRise = 1; // (from the 17th floor shadows end 480 m off, not at 630: through the panes nobody sees more; planesOf in src/chunks.js)
    camera.userData.shadowView = whole;
    const w = t.width, h = t.height;
    let x0 = 0, y0 = 0, x1 = 1, y1 = 1; // nothing of the outdoors shows: one pixel, for the shadow map's sake
    if (r) {
      x0 = clamp(Math.floor((r[0] + 1) / 2 * w) - 1, 0, w - 1); x1 = clamp(Math.ceil((r[2] + 1) / 2 * w) + 1, x0 + 1, w);
      y0 = clamp(Math.floor((r[1] + 1) / 2 * h) - 1, 0, h - 1); y1 = clamp(Math.ceil((r[3] + 1) / 2 * h) + 1, y0 + 1, h);
    }
    if (!r) { farOut = camera.far; camera.far = 1; } // (or that one line of sight runs through the whole town, and all it meets is drawn)
    camera.setViewOffset(w, h, x0, h - y1, x1 - x0, y1 - y0);
    port.set(x0, y0, x1 - x0, y1 - y0);
  }
  const port = new THREE.Vector4(), outs = [], empty = [0, 0]; let blank = false; // (src/pane-gap.js)
  let farOut = 0;
  function farAgain() { if (farOut) { camera.far = farOut; farOut = 0; } }
  const WHOLE = [-1, -1, 1, 1];
  /** Look on into the buildings next door through the open ways that show; r: where the outdoors show so far. */
  function onward(from, r) {
    for (let k = -1; k < beside.length; k++) {
      const I = k < 0 ? shown : beside[k];
      for (let i = 0; i < I.passed.length; i += 2) {
        const J = I.passed[i].link.twin.in;
        if (J === shown || beside.includes(J)) continue;
        const ways = [];
        for (let j = i; j < I.passed.length; j += 2) if (I.passed[j].link.twin.in === J) ways.push(I.passed[j].link.twin.port, I.passed[j + 1]);
        const q = J.look(from, null, ways);
        if (!J.numbers.rooms) continue;
        J.group.visible = true;
        beside.push(J);
        if (q) r = r ? [Math.min(r[0], q[0]), Math.min(r[1], q[1]), Math.max(r[2], q[2]), Math.max(r[3], q[3])] : q;
      }
    }
    return r;
  }

  // ---- what the outdoors leaves out for a camera in a room
  const plain = [], were = [];     // the objects; what they were before this frame
  const soil = [], lay = [];       // the ground: from below the street its level parts show their undersides, which are not there; the low ones only where every line of sight rises, and what stands by the river where hardly one falls
  const flat = [], cast = [];      // from below the street nobody sees what lies on it: these throw no shadow then
  const rungs = [], stood = [];    // those of LADDER
  let looked = 0, less = false, spared = 0, counted = 0, high = 0;
  function spare() {
    giveBack(); // (nothing to do, but after a picture that broke off)
    if (looked-- <= 0) { // now and then: some of them come later than the first room
      looked = 240; plain.length = soil.length = rungs.length = flat.length = 0;
      scene.traverse((o) => { if (o.isMesh && /^(vehicles-far|street-furniture|ground-low)$/.test(o.name || o.parent?.name)) flat.push(o); });
      scene.traverse((o) => { if (o.isMesh && /^ground-|^river-structures$/.test(o.name)) soil.push(o); if (o.isMesh && NO_SHADOW.has(o.name) || (o.isMesh || o.isLine) && NOT_DRAWN.has(o.name)) plain.push(o); if (o.isMesh && LADDER.includes(o.name)) rungs.push(o); });
    }
    for (let i = 0; i < rungs.length; i++) { const o = rungs[i]; stood[i] = o.visible; if (LADDER.indexOf(o.name) < spared) o.visible = false; }
    for (let i = 0; i < plain.length; i++) {
      const o = plain[i], k = NOT_DRAWN.has(o.name) ? 'visible' : 'castShadow';
      were[i] = o[k]; if (o.name !== 'beyond-ground' || camera.position.y < OVER_ROOFS) o[k] = false;
    }
    const deep = !!outRect && camera.position.y < -1, up = deep ? lowest() : 0;
    for (let i = 0; i < soil.length; i++) { const o = soil[i]; lay[i] = o.visible; if (deep && (o.name === 'ground-low' ? up > 0.01 : o.name === 'river-structures' ? up > -0.1 : true)) o.visible = false; }
    for (let i = 0; i < flat.length; i++) { const o = flat[i]; cast[i] = o.castShadow; if (deep) o.castShadow = false; }
    less = true;
  }
  /** How much the lowest line of sight to the outdoors rises (metres a metre, about). */
  function lowest() {
    const e = camera.matrixWorld.elements, t = Math.tan(camera.fov * Math.PI / 360) / camera.zoom;
    return -e[9] + e[5] * outRect[1] * t - Math.abs(e[1]) * t * camera.aspect;
  }
  function giveBack() {
    farAgain();
    if (!less) return;
    less = false;
    // (the other way round than spare(): one object may stand in two of the lists)
    for (let i = 0; i < flat.length; i++) flat[i].castShadow = cast[i];
    for (let i = 0; i < soil.length; i++) soil[i].visible = lay[i];
    for (let i = 0; i < plain.length; i++) plain[i][NOT_DRAWN.has(plain[i].name) ? 'visible' : 'castShadow'] = were[i];
    for (let i = 0; i < rungs.length; i++) rungs[i].visible = stood[i];
  }

  /** Is his body in the rooms that are looked at (and is drawn with them)? */
  function withUs() {
    const p = player.position, [x, z] = shown.toLocal(p.x, p.z);
    return player.object.visible && (here === shown || !!here && beside.includes(here) || shown.world.roomAt(x, p.y + 1, z) >= 0);
  }
  /** The body that is drawn with the rooms leaves out the picture of the outdoors before them: only its shadow falls in there. */
  let bodies = null, twice = true;
  function once(on) {
    twice = !on; if (bodies || twice) return;
    bodies = [];
    player.object.traverse((o) => {
      if (!o.isMesh || !o.geometry.isInstancedBufferGeometry) return; bodies.push(o);
      let many = 1;
      o.onBeforeRender = (_, of) => { many = o.geometry.instanceCount; if (!twice && of === scene) o.geometry.instanceCount = 0; };
      o.onAfterRender = () => { o.geometry.instanceCount = many; };
    });
  }

  /** Just before the outdoors is drawn. */
  function before() {
    twice = true;
    lightStreet(clock.night);
    if (wallLightUniforms.wallLightOn.value > 0) lightDoors(doors, camera.position.x, camera.position.z, DOOR_LAMP);
    if (mode !== 'inside') { behindPanes(); if (mode === 'door' && gate.door.front) { ways.length = 1; ways[0] = gate; setFolds(shown, true); } return; }
    panes.off();
    spare();
    once(withUs());
    target().viewport.copy(port);
    if (outRect) cutLeaf();
  }

  const sight = { wide: 1, high: 1, night: 0, horizon: glassUniforms.skyHorizon.value, body: null, samples: 4, look: PANES, lights: () => lights(clock.night, false) };
  /** What is seen of the houses near by through their panes. The door that stands open is drawn afterwards, by render(). */
  function behindPanes() {
    const t = target(), p = player.position;
    sight.wide = t.width; sight.high = t.height; sight.samples = t.samples;
    sight.night = lampsFrom(clock.night); sight.horizon = glassUniforms.skyHorizon.value;
    sight.body = here && player.object.visible && room >= 0 ? player.object : null;
    if (sight.body) lightPlayer(here);
    panes.draw(camera, houses, sight);
    if (mode === 'door') throughDoor(); // both use the same lists
  }
  /** What is seen through the open door; false: nothing. */
  function throughDoor() {
    shown.look(camera, gate, [gate, WHOLE]);
    shown.group.visible = shown.numbers.rooms > 0;
    beside.length = 0;
    if (shown.group.visible) onward(camera, null);
    return shown.group.visible;
  }

  /** The holes to the outdoors that are in view. */
  function* outer(J) {
    for (const o of J.data.ports) if (o.b < 0 && !o.link && o.kind !== 'shut' && J.seen[o.a].on && (o.kind !== 'window' || o.light >= DIM) && (!o.door || o.door.open > 0 || o.door.clear)) yield o;
  }
  /**
   * The drawn front door is shut, and its knobs, strips and mouldings stand up to 0.24 m out of it: from indoors they would hang in
   * the open doorway. The walls' shader folds them away (surfGate); and the near plane of the outdoors is laid just before that leaf, where no
   * other hole in view lies behind it.
   * (clearViewOffset() in render() makes the camera whole again.)
   */
  function cutLeaf() {
    const I = shown, c = I.toLocal(camera.position.x, camera.position.z);
    let door = null;
    const at = (o, q) => (q[0] - o.pb[0][0]) * -o.n[0] + (q[1] - o.pb[0][1]) * -o.n[1]; // metres outside of the leaf
    for (const o of outer(I)) if (o.kind === 'entry' && at(o, c) < -0.1 && (!door || at(o, c) > at(door, c))) door = o;
    foldDoors(I, c, at);
    if (!door) return;
    for (const J of [I, ...beside]) for (const o of outer(J)) for (const q of o.pb) if (at(door, J === I ? q : I.toLocal(...J.toWorld(q[0], q[1]))) < -0.02) return;
    const [x0, z0] = I.toWorld(door.pb[0][0], door.pb[0][1]), [x1, z1] = I.toWorld(door.pb[0][0] - door.n[0], door.pb[0][1] - door.n[1]);
    planes[0].normal.set(x1 - x0, 0, z1 - z0).normalize();
    planes[0].constant = -(planes[0].normal.x * x0 + planes[0].normal.z * z0) - LEAF;
    planes[0].applyMatrix4(camera.matrixWorldInverse);
    // an oblique near plane, as three's Reflector does it: the far plane still takes in all that was in view
    const { normal: n, constant } = planes[0], m = camera.projectionMatrix, e = m.elements;
    const k = 2 / (n.x * (Math.sign(n.x) + e[8]) / e[0] + n.y * (Math.sign(n.y) + e[9]) / e[5] - n.z + constant * (1 + e[10]) / e[14]);
    e[2] = n.x * k; e[6] = n.y * k; e[10] = n.z * k + 1; e[14] = constant * k;
    camera.projectionMatrixInverse.copy(m).invert();
  }

  const folds = surfaceUniforms.surfGate.value, ways = [];
  function foldDoors(I, c, at) {
    ways.length = 0;
    for (const o of outer(I)) if (o.kind === 'entry') { const d = Math.hypot((o.pb[0][0] + o.pb[1][0]) / 2 - c[0], (o.pb[0][1] + o.pb[1][1]) / 2 - c[1]); let i = ways.length; while (i > 0 && ways[i - 1].fold > d) i--; o.fold = d; ways.splice(i, 0, o); }
    setFolds(I, false);
  }
  /** The doors in `ways`. just: nothing but the leaves (somebody outdoors looks on: frame, threshold and posts stay; folded() of tools/bake_front_doors.mjs). */
  function setFolds(I, just) {
    for (let i = 0; i < SURFACE_GATES; i++) {
      const o = ways[i], g = folds[i * 2], q = folds[i * 2 + 1];
      if (!o) { q.w = 0; continue; }
      const [x, z] = I.toWorld((o.pb[0][0] + o.pb[1][0]) / 2, (o.pb[0][1] + o.pb[1][1]) / 2), nx = -o.n[0], nz = -o.n[1];
      const y0 = o.door.hole?.[0] ?? o.y0, y1 = o.door.hole?.[1] ?? o.y1, w = Math.hypot(o.pb[1][0] - o.pb[0][0], o.pb[1][1] - o.pb[0][1]);
      g.set(x, y0, z, y1 - y0 + (o.door.front ? o.door.lift || -0.001 : 0.1));
      q.set(nx * I.cos + nz * I.sin, -nx * I.sin + nz * I.cos, w / 2 - (o.door.front ? 0.0015 : -0.02), (just ? 1.496 + o.door.face : 1) + 8 * Math.round((o.door.pad ?? 0) * 1000));
    }
  }
  /** And the doors stand where they are again, for everything else that is drawn. */
  function unfoldDoors() { for (let i = 1; i < folds.length; i += 2) folds[i].w = 0; }

  function backdrop(I) {
    const a = holes.geometry.attributes.position;
    const e = I.cam;
    let k = 0;
    const cut = (J) => {
      for (const o of outer(J)) {
        if (k >= HOLES) break;
        // the hole the eye is in, as it leaves it: nearer than the near plane its edge would not be drawn, and a wall in its stead. Farther off along the lines of sight it looks the same
        const d = o === gate ? (e[0] - (o.pb[0][0] + o.pb[1][0]) / 2) * o.n[0] + (e[2] - (o.pb[0][1] + o.pb[1][1]) / 2) * o.n[1] : 1, far = d < 0.1 ? 0.1 / Math.max(1e-4, d) : 1;
        for (let i = 0; i < 4; i++) {
          let q = o.pb[i === 1 || i === 2 ? 1 : 0];
          if (J !== I) q = I.toLocal(...J.toWorld(q[0], q[1]));
          a.setXYZ(k * 4 + i, e[0] + (q[0] - e[0]) * far, e[1] + ((i < 2 ? o.y0 : o.y1) - e[1]) * far, e[2] + (q[1] - e[2]) * far);
        }
        k++;
      }
    };
    cut(I);
    for (const J of beside) cut(J);
    a.needsUpdate = true;
    holes.visible = k > 0;
    holes.geometry.setDrawRange(0, k * 6);
    holes.matrixWorld.copy(I.matrix);
    const U = uniforms, r = typeof gate === 'number' ? gate : gate.a, always = I.data.rooms[r].always, m = I.light.rooms[r].bounce;
    wall.material.uniforms.c.value.copy(U.uDay.value).multiplyScalar(m[0]).add(tmp.copy(always ? U.uAlw.value : U.uEve.value).multiplyScalar(m[always ? 2 : 1])).multiplyScalar(0.35 / Math.PI);
  }

  const leafOnly = new THREE.Scene(); leafOnly.matrixWorldAutoUpdate = false;
  const v = [0, 1, 2, 3].map(() => new THREE.Vector3()), n = new THREE.Vector3(), q = new THREE.Vector3(), m4 = new THREE.Matrix4();
  /** Just after it. */
  function render() {
    byEye = false;
    giveBack();
    unfoldDoors();
    if (mode === 'none') return;
    const t0 = performance.now(), into = target();
    const calls = renderer.info.render.calls, tris = renderer.info.render.triangles;
    if (mode === 'inside') {
      into.viewport.set(0, 0, into.width, into.height);
      camera.clearViewOffset();
    }
    lights(clock.night);
    const I = shown, body = player.object;
    const auto = renderer.autoClear, shadows = renderer.shadowMap.autoUpdate;
    renderer.autoClear = false; renderer.shadowMap.autoUpdate = false;
    inner.fog = scene.fog;
    const with_ = withUs();
    if (with_) { lightPlayer(here && beside.includes(here) ? here : I); inner.children.push(body); }
    if (mode === 'inside') {
      renderer.setRenderTarget(into);
      renderer.clearDepth();
      backdrop(I);
      renderer.render(behind, eye);
      renderer.clearDepth();
      renderer.clippingPlanes = UNCUT;
      renderer.render(inner, eye);
      renderer.clippingPlanes = NONE;
      giveDepth();
    } else {
      // the door's rectangle: where the leaves' faces are while it is shut, between the sides of its frame. (Of a door that the outside
      // does not draw: in the wall, pulled a little towards the camera so that it clears whatever is there)
      const o = gate, D = o.door, c = camera.position, [cx, cz] = I.toLocal(c.x, c.z), away = I.world.atEntry(o, cx, cz).d, out = lineOut(D.front ? D.face : 0, away), d = away - out;
      const k = Math.max(0.02, d - Math.min(D.front ? 0.002 + D.cover : FACE_OUT, d * 0.5)) / d, y0 = D.hole?.[0] ?? o.y0, y1 = D.hole?.[1] ?? o.y1;
      for (let i = 0; i < 4; i++) { const a = o.pb[i === 1 || i === 2 ? 1 : 0], [x, z] = I.toWorld(a[0] - o.n[0] * out, a[1] - o.n[1] * out); v[i].set(x, i < 2 ? y0 : y1, z).sub(c).multiplyScalar(k).add(c); }
      for (let i = 0; i < 4; i++) {
        planes[i].setFromCoplanarPoints(c, v[i], v[(i + 1) % 4]);
        if (planes[i].distanceToPoint(v[(i + 2) % 4]) < 0) planes[i].negate();
      }
      const close = d < 0.45;
      if (close) { renderer.setRenderTarget(into); renderer.clearDepth(); eye.near = NEAR; eye.updateProjectionMatrix(); } else {
        const a = mark.geometry.attributes.position, b = back.geometry.attributes.position, d0 = d * k, far = (d0 + SLAB) / d0;
        for (let i = 0; i < 4; i++) { const p = v[i]; a.setXYZ(i, p.x, p.y, p.z); p.sub(c).multiplyScalar(far).add(c); b.setXYZ(i, p.x, p.y, p.z); } // (the same place in the picture)
        a.needsUpdate = b.needsUpdate = true;
        renderer.render(marks, camera);
        // depth of the plane behind as a straight function of the clip coordinates: z = A x + B y + C w
        const [nx, nz] = [o.n[0] * I.cos + o.n[1] * I.sin, -o.n[0] * I.sin + o.n[1] * I.cos];
        n.set(nx, 0, nz); q.copy(v[0]);
        const V = camera.matrixWorldInverse.elements;
        const vn = [V[0] * n.x + V[4] * n.y + V[8] * n.z, V[1] * n.x + V[5] * n.y + V[9] * n.z, V[2] * n.x + V[6] * n.y + V[10] * n.z];
        q.applyMatrix4(camera.matrixWorldInverse);
        const dist = vn[0] * q.x + vn[1] * q.y + vn[2] * q.z; // vn . p = dist in view space
        const P = camera.projectionMatrix.elements;          // clip x = P0 x + P8 z, y = P5 y + P9 z, w = -z, z = P10 z + P14
        // on the plane 1 = (vn . p) / dist, so P14 = P14 (vn . p) / dist, and x, y, z follow from clip x, y, w
        const g = P[14] / dist, A = g * vn[0] / P[0], B = g * vn[1] / P[5], C = -P[10] - g * vn[2] + A * P[8] + B * P[9];
        const E = eye.projectionMatrix.elements, s = SLAB / (d0 + SLAB) * P[14] / E[14], // (so much nearer that the doorway's own plane comes out where it is)
           R = m4.copy(eye.projectionMatrix).elements;
        for (let i = 0; i < 4; i++) { const w = E[i * 4 + 3], z = E[i * 4 + 2]; R[i * 4 + 2] = A * E[i * 4] + B * E[i * 4 + 1] + C * w - s * (w - z); }
        eye.projectionMatrix.copy(m4);
      }
      renderer.clippingPlanes = planes;
      renderer.render(inner, eye);
      renderer.clippingPlanes = NONE;
      if (close) giveDepth();
      if ((D.front || D.away < 0) && D.open > 0 && I.onlyDoor(D, camera)) { // what of its leaves stands out over the street, if only the handles: once more, not cut off at the hole
        leafOnly.fog = scene.fog; leafOnly.children = [sun, sun.target, sky, I.group]; // (the lights of the inside too: without them it is another shader, and a small graphics chip stood still for 13 s over it, in the middle of the game)
        renderer.clippingPlanes = UNCUT;
        renderer.render(leafOnly, camera);
        renderer.clippingPlanes = NONE;
        leafOnly.children = [];
      }
    }
    if (with_) inner.children.pop();
    renderer.autoClear = auto; renderer.shadowMap.autoUpdate = shadows;
    numbers.calls = renderer.info.render.calls - calls; numbers.tris = renderer.info.render.triangles - tris;
    if (mode === 'inside') { // (over some pictures: the shadow map is not drawn in every one)
      high = Math.max(high, renderer.info.render.calls);
      if (++counted >= 12) { if (high > MOST_CALLS && spared < LADDER.length) spared++; else if (high < MOST_CALLS - 8 && spared > 0) spared--; counted = high = 0; }
    }
    numbers.ms += (performance.now() - t0 - numbers.ms) * 0.05;
  }

  // ---- a camera in a room, for pictures ------------------------------------------------------------
  /**
   * Look at a room. o: { ref, floor, room, at: [u, v], yaw, pitch, eye, walk, out, door } as in the
   * query parameters at the top. Resolves when it is ready to be drawn.
   */
  async function visit(o) {
    await loaded;
    const h = want(o.ref);
    h.now = true;
    await file(o.ref);
    while (!h.whole) { if (h.steps) make(h, true); else if (h.inside?.fronts && (h.rest || h.inside.places)) finish(h); else await new Promise((r) => setTimeout(r, 5)); if (houses.get(o.ref) !== h) throw new Error(`no inside for ${o.ref}`); }
    const I = h.inside, b = I.data;
    if (o.out) {
      const e = I.fronts[o.door] ?? I.fronts[0], { port: p } = e;
      const mx = (p.pb[0][0] + p.pb[1][0]) / 2, mz = (p.pb[0][1] + p.pb[1][1]) / 2, [x, z] = I.toWorld(mx - p.n[0] * o.out, mz - p.n[1] * o.out);
      fixed = { ...o, x, z, y: o.eye ?? 1.65, yaw: Math.atan2(-p.n[0], -p.n[1]) + b.yaw + (o.yaw ?? 0) * D, pitch: (o.pitch ?? 0) * D, I };
      e.door.state = 'open'; e.door.want = e.door.open = 1;
    } else {
      const rooms = b.rooms.filter((r) => o.floor === undefined || b.floors[r.floor].k === o.floor);
      const named = o.room !== undefined ? b.rooms.find((r) => String(r.i) === String(o.room) || r.name === o.room) : null;
      let r = named ?? rooms.find((q) => q.use !== 'lift') ?? b.rooms[0];
      let x = (r.box.x0 + r.box.x1) / 2, z = (r.box.z0 + r.box.z1) / 2;
      if (o.at) { [x, z] = [o.at[0], -o.at[1]]; if (!named) r = rooms.find((q) => x > q.box.x0 && x < q.box.x1 && z > q.box.z0 && z < q.box.z1 && I.world.roomAt(x, q.y + 1, z) === q.i) ?? r; }
      const [wx, wz] = I.toWorld(x, z);
      fixed = { ...o, x: wx, z: wz, y: r.y + (o.eye ?? 1.6), yaw: (o.yaw ?? 0) * D + b.yaw, pitch: (o.pitch ?? 0) * D, I, floor: r.y };
      if (o.walk) {
        feet = r.y;
        enter(I);
        player.place(wx, r.y, wz, fixed.yaw);
        room = r.i;
        fixed = null;
      }
    }
    if (o.open) for (const l of b.links) if (known.has(l.ref)) { // with the houses next door
      const g = want(l.ref);
      g.now = true;
      await file(l.ref);
      while (!g.inside?.fronts) { if (g.steps) make(g, true); else await new Promise((r) => setTimeout(r, 5)); if (houses.get(l.ref) !== g) break; }
      if (l.twin?.port.door) { l.twin.port.door.want = l.twin.port.door.open = 1; l.twin.port.door.hold = 1e9; for (const m of l.twin.in.leaves) l.twin.in._leaf(m); }
    }
    if (o.open) for (const d of b.doors) { if (d.port.link && !d.port.link.twin) continue; if (d.state === 'auto') { d.state = 'open'; d.want = d.open = 1; } }
    if (o.open || o.out) for (const l of I.leaves) I._leaf(l);
    return I;
  }
  if (params.get('inside') && !off) {
    const num = (k) => (params.get(k) && Number.isFinite(Number(params.get(k))) ? Number(params.get(k)) : undefined), at = params.get('at')?.split(',').map(Number); // (what is no number is left out)
    ready = visit({
      ref: params.get('inside'), floor: num('floor'), room: params.get('room') ?? undefined, at: at?.length === 2 && at.every(Number.isFinite) ? at : undefined,
      yaw: num('yaw'), pitch: num('pitch'), eye: num('eye'), walk: params.get('walk') === '1', out: num('out'), door: num('door'), open: params.get('open') === '1',
    }).catch((e) => console.warn('interiors:', e));
  }

  return {
    /** The programs of the insides, once there are any: another preset has others (src/shader-level.js). */
    shaderSteps() { const h = warmed && [...houses.values()].find((x) => x.inside?.group); if (h) h.inside.keeps = true; return h ? [inner, player.object].map((root) => [root, (o) => askShaders(h.inside, o)]) : []; },
    /** After the player moved, before the camera's frustum is worked out. */
    update(dt) {
      dtNow = dt;
      if (off) return;
      stream(dt);
      movement(dt);
      if (fixed) {
        camera.position.set(fixed.x, fixed.y, fixed.z);
        camera.rotation.set(fixed.pitch, fixed.yaw, 0, 'YXZ');
        if (fixed.fov) { camera.fov = fixed.fov; camera.updateProjectionMatrix(); }
        for (const d of fixed.I.data.doors) if (d.state === 'open') d.want = 1;
      }
      panes.melt(houses, camera, dt, !!fixed, ctx.frame?.triangles || Infinity);
      aim();
      if (mode === 'none' && panes.shown.length) camera.updateMatrixWorld();
      insiders?.update(dt, shown, beside, mode, mode === 'none' ? camera : eye, panes.shown);
      night?.update(dt, mode === 'none' ? null : shown, eye);
    },
    before, render, visit,
    /** The nearest inside is made and its shaders are asked for, behind the loading screen; most: s that this may take. */
    async prepare(most = 20) {
      const end = performance.now() + most * 1000;
      await loaded;
      if (off || warmed || !doors.length) return;
      const p = player.position, far = (d) => Math.hypot(d.x - p.x, d.z - p.z);
      want(doors.reduce((a, b) => (far(b) < far(a) ? b : a)).ref).now = true;
      while (!warmed && performance.now() < end) await new Promise((r) => setTimeout(r, 20));
    },
    /** The player is put somewhere else: out of the building at once (src/overview-places.js). */
    leave() { if (here) leave(); },
    get ready() { return ready; },
    /** The camera whose depth is in the target after render(): with another near plane indoors. */
    depthCamera: () => (byEye ? eye : camera),
    get fixed() { return !!fixed; },
    set fixed(f) { if (!f) fixed = null; },
    get inside() { return here && room >= 0 ? here : null; },
    get room() { return here && room >= 0 ? here.data.rooms[room] : null; },
    get mode() { return mode; },
    /** In a lift that is on its way. */
    get riding() { return way.riding; },
    get feet() { return feet; },
    houses, doors, numbers, uniforms, act, panes, insiders, night,
    stats() {
      const I = shown;
      const list = [...houses.values()].map((h) => h.ref + (h.inside?.ready ? '' : ' (loading)')).join(', ');
      return `inside: ${mode}${here && room >= 0 ? ` ${here.data.rooms[room].name}` : ''}${I ? `, ${I.numbers.rooms} rooms, ${numbers.calls} calls ${numbers.tris.toLocaleString()} tris, ${numbers.ms.toFixed(2)} ms` : ''}${panes.numbers.houses ? `, behind panes ${panes.numbers.houses} houses, ${panes.numbers.calls} calls ${panes.numbers.tris.toLocaleString()} tris, ${panes.numbers.ms.toFixed(2)} ms` : ''}${insiders && mode !== 'none' ? `  ${insiders.stats()}` : ''}${list ? `  loaded ${list}` : ''}`;
    },
  };
}
