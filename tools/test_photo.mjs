// The photo mode (src/photo-mode.js, src/photo-lens.js) in the game's own world, without a browser:   node tools/test_photo.mjs
// The lens stays out of walls, ground and border; every way out puts everything back; the shot goes through its steps and gives back the size of the window.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
registerHooks({ load: (url, more, next) => (url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, more)) });
const { LENS, SHAPES, SIZES, asideAngle, frameOf, keepLens, shotFov, shotSize, smaller } = await import('../src/photo-lens.js');
let n = 0; const ok = (what) => { n++; console.log(`ok   ${what}   [${process.uptime().toFixed(0)} s]`); };
const RAD = Math.PI / 180, near = (a, b, e, what) => assert.ok(Math.abs(a - b) <= e, `${what}: ${a} is not ${b}`);
let seed = 7; const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + ((b - a) * seed) / 2147483647; };

// ---- sizes and what is in the picture ---------------------------------------------------------------------------------------------------
for (const [preset, [w, h]] of Object.entries(SIZES)) for (const s of SHAPES) for (const most of [2048, 4096, 16384]) {
  const q = shotSize(preset, s.id, most); assert.ok(q.width * q.height <= w * h, `${preset} ${s.id}: no more pixels than the preset has`); assert.ok(q.width <= most && q.height <= most); assert.ok(q.width % 2 === 0 && q.height % 2 === 0);
  near(q.width / q.height, s.ratio, 0.006, `${preset} ${s.id} ratio`); if (most === 16384) assert.ok(q.width * q.height > w * h * 0.99, `${preset} ${s.id} uses them`);
}
assert.deepEqual(shotSize('high', 'wide', 16384), { width: 2560, height: 1440 }); assert.deepEqual(['ultra', 'high', 'medium', 'low'].map(smaller), ['high', 'medium', 'low', null]); ok('sizes: the shape right, never more pixels than the preset or the graphics card has');
for (const W of [0.46, 0.75, 1, 1.6, 16 / 9, 2.4]) for (const s of SHAPES) for (const fov of [24, 50, 60, 72]) {
  const f = frameOf(1000 * W, 1000, s.ratio), t = Math.tan((fov * RAD) / 2), g = Math.tan((shotFov(fov, W, s.ratio) * RAD) / 2);
  near(f.width / f.height, s.ratio, 1e-9, 'frame'); near(f.x * 2 + f.width, 1000 * W, 1e-6, 'in the middle'); near(g, t * (f.height / 1000), 1e-9, 'the picture is as high as the frame'); near(g * s.ratio, t * W * (f.width / (1000 * W)), 1e-9, 'and as wide');
  near(Math.tan(asideAngle(1, fov, Math.min(W, s.ratio))) / (t * Math.min(W, s.ratio)), LENS.aside, 1e-9, 'aside: a part of half the frame');
}
ok('what the picture shows is exactly the clear part of the window, in every shape and window');

// ---- the game's world, and a page ----------------------------------------------------------------------------------------------------------
const { loadWorld } = await import('./robot/world.mjs'); const W = await loadWorld(); const { player, collision, camera } = W;
const { edge } = await import('../src/world-edge.js'), { createClock } = await import('../src/clock.js'), { toWorld } = await import('../src/frame.js'), { CHARACTER_POSES, lensRoom } = await import('../src/character.js');

let made = 0, blankAt = Infinity, copied = 0; const all = [];
class Thing extends EventTarget {
  constructor(tag) { super(); made++; all.push(this); this.tagName = tag.toUpperCase(); this.children = []; this.parentNode = null; this.hidden = false; this.dataset = {}; this.attrs = {}; this.textContent = ''; this.cls = new Set(); this.width = this.height = 0; this.checked = false;
    this.style = { setProperty: (k, v) => { this.style[k] = v; } };
    this.classList = { add: (c) => this.cls.add(c), remove: (c) => this.cls.delete(c), contains: (c) => this.cls.has(c), toggle: (c, on = !this.cls.has(c)) => { if (on) this.cls.add(c); else this.cls.delete(c); return on; } }; }
  set className(v) { this.cls = new Set(v.split(' ').filter(Boolean)); } get className() { return [...this.cls].join(' '); }
  set innerHTML(v) { void v; }
  append(...l) { for (const e of l) { if (typeof e === 'string') continue; e.remove(); e.parentNode = this; this.children.push(e); } }
  replaceChildren(...l) { for (const e of this.children) e.parentNode = null; this.children = []; this.append(...l); }
  remove() { const p = this.parentNode; if (p) p.children = p.children.filter((e) => e !== this); this.parentNode = null; }
  setAttribute(k, v) { this.attrs[k] = v; } getAttribute(k) { return this.attrs[k] ?? null; }
  contains(e) { for (let q = e; q; q = q.parentNode) if (q === this) return true; return false; }
  get isConnected() { return doc.body.contains(this); }
  get offsetParent() { for (let q = this; q; q = q.parentNode) if (q.hidden) return null; return this.isConnected ? doc.body : null; }
  focus() { if (this.offsetParent !== null) doc.activeElement = this; } blur() { if (doc.activeElement === this) doc.activeElement = doc.body; }
  click() { this.onclick?.(); }
  getContext() { const c = this; return c.ctx ??= { drawImage(from) { if (from === canvas) { copied++; c.from = { width: canvas.width, height: canvas.height, pictures: game.pictures }; c.black = copied >= blankAt; } else c.black = from.black; }, getImageData: () => ({ data: new Uint8ClampedArray(1024).fill(c.black ? 0 : 90) }), measureText: (t) => ({ width: t.length * parseFloat(/(\d+)px/.exec(this.ctx.font)[1]) * 0.5 }), createLinearGradient: () => ({ addColorStop() {} }), fillRect() {}, fillText: (t) => { (c.words ??= []).push(t); } }; }
  toBlob(fn, type) { fn(new Blob([`${this.width}x${this.height}`], { type })); }
  setPointerCapture() {} decode() { return Promise.resolve(); }
}
class Screen extends Thing { constructor() { super('div'); } }
const page = new EventTarget(), doc = { createElement: (t) => new Thing(t), body: null, activeElement: null, pointerLockElement: null, exitPointerLock() { this.pointerLockElement = null; }, getElementById: (id) => ({ loading: screen }[id] ?? null), fonts: { load: async () => [] } };
globalThis.document = doc; doc.body = new Thing('body'); doc.activeElement = doc.body; const screen = new Screen(); screen.hidden = true;
Object.assign(globalThis, { innerWidth: 1280, innerHeight: 720, addEventListener: page.addEventListener.bind(page), removeEventListener: page.removeEventListener.bind(page) }); let downloads = 0;
URL.createObjectURL = () => `blob:${++downloads}`; URL.revokeObjectURL = () => {};
const canvas = new Thing('canvas'), shelf = new Map(), store = { getItem: (k) => shelf.get(k) ?? null, setItem: (k, v) => shelf.set(k, String(v)), removeItem: (k) => shelf.delete(k) };
const usual = () => (innerWidth / innerHeight < 0.8 ? 72 : 60), sizes = []; let errors = [], settled = 0, ready = true;
const game = { pictures: 0 }, clock = createClock(new URLSearchParams('hour=10.123456789&dayrate=0.0166'), () => 40), buffer = {}, gl = { getError: () => errors.shift() ?? 0, isContextLost: () => false, get drawingBufferWidth() { return buffer.width; }, get drawingBufferHeight() { return buffer.height; } };
const size = (s) => { sizes.push(s && { ...s }); canvas.width = buffer.width = s?.width ?? innerWidth; canvas.height = buffer.height = s?.height ?? innerHeight; camera.aspect = canvas.width / canvas.height; if (!s) camera.fov = usual(); camera.updateProjectionMatrix(); game.pictures = 0; }; size(null); sizes.length = 0;
const passport = { places: (await import('../src/passport-places.js')).PLACES, has: () => true }, systems = { ride: { on: false }, interiors: { inside: null } };
const ctx = { ...W.ctx, camera, player, clock, collision, canvas, renderer: { getContext: () => gl, capabilities: { maxTextureSize: 8192 } }, preset: 'high' };
const { PHOTO, createPhotoMode } = await import('../src/photo-mode.js'); const before = made;
const create = () => createPhotoMode({ ctx, systems, passport, ready: () => ready, size, usual, settled: () => { settled++; }, store }), photo = create();
const tick = (k = 1, dt = 1 / 60) => { for (let i = 0; i < k; i++) { clock.update(dt); player.update(dt); photo.update(dt); camera.updateMatrixWorld(); game.pictures++; if (sizes.length && sizes.at(-1)) photo.drawn(canvas); } };
/** A key: true if it got past the photo mode to the game. */
const key = (code, more = {}, type = 'keydown') => { const e = new Event(type, { cancelable: true }); Object.assign(e, { code, repeat: false, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...more }); let through = false; const see = () => { through = true; }; page.addEventListener(type, see); page.dispatchEvent(e); page.removeEventListener(type, see); return through; };

{ // a window in which the mere question for its storage throws: the game starts all the same (the photo mode is made with it)
  const had = Object.getOwnPropertyDescriptor(globalThis, 'localStorage'); Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('denied'); } });
  assert.doesNotThrow(() => createPhotoMode({ ctx, systems, passport, ready: () => false, usual, size: () => {} }), 'storage denied'); if (had) Object.defineProperty(globalThis, 'localStorage', had); else delete globalThis.localStorage;
}
tick(30); assert.equal(made, before, 'nothing is made before the first opening'); assert.equal(photo.isOpen, false); ok('shut it makes nothing and does nothing');

// ---- the lens ------------------------------------------------------------------------------------------------------------------------------------
{
  const PLACES = { chapel: [-71.10655, 42.35035], bridge: null, 'under the bridge': null, kenmore: [-71.095185, 42.348903], 'beside a wall': [-71.104312, 42.349695], blandford: [-71.10008, 42.34939], packards: [-71.12497, 42.35215], babcock: [-71.119895, 42.351437], 'the river path': null, 'the border': null };
  const at = { bridge: [-268.9, -270, 6.5], 'under the bridge': [-262, -222, -2], 'the river path': [80, -181, -2], 'the border': [1200, 100, 0] }; let pushes = 0, moved = 0, held = 0;
  for (const name in PLACES) {
    const [x, z] = PLACES[name] ? toWorld(...PLACES[name]) : at[name], y = at[name]?.[2], free = collision.forPlayer.findFree(x, z, player.radius); const g = player.groundAt(free.x, free.z, y); player.place(free.x, g, free.z, rnd(-3, 3)); tick(2);
    ready = true; photo.open(); assert.ok(photo.isOpen, name); tick(2); const p = player.position, was = camera.position.clone();
    for (let i = 0; i < 200; i++) {
      photo.set({ yaw: rnd(-3.1, 3.1) * (i % 7 ? 0.02 : 1) + photo.lens.yaw, pitch: rnd(-0.45, 1.4), distance: rnd(1, 14), move: [rnd(-1, 1), rnd(-0.7, 0.8), rnd(-1, 1)].map((v) => v * (i % 3 ? 0.4 : 6)) }); was.copy(camera.position); const to = photo.lens.off; tick(1); pushes++; { const o = photo.lens.off; if (Math.hypot(o.x - to.x, o.y - to.y, o.z - to.z) > 0.05) held++; }
      const c = camera.position, d = Math.hypot(c.x - p.x, c.y - p.y - PHOTO.eye, c.z - p.z), k = `${name}, push ${i}: ${c.x.toFixed(2)} ${c.y.toFixed(2)} ${c.z.toFixed(2)}`;
      assert.ok(d <= LENS.far + 0.01, `${k}: ${d.toFixed(2)} m away`); assert.ok(edge.inside(c.x, c.z), `${k}: over the border`); assert.ok(!collision.pointInSolid(c.x, c.y, c.z), `${k}: in a building`);
      const ground = player.groundAt(c.x, c.z, c.y); assert.ok(c.y >= ground - 1e-6 || player.groundAt(c.x, c.z, c.y - 4) <= c.y, `${k}: under the ground (${ground.toFixed(2)})`); assert.ok(c.y >= player.groundAt(c.x, c.z, c.y - 4) + LENS.low - 0.36, `${k}: too low`);
      for (const l of ctx.decks.legs) { const q = {}; ctx.decks.on(l, c.x, c.z, 0, q); if (q.hit && l.thick) assert.ok(c.y > q.top || c.y < q.top - l.thick, `${k}: in the deck of ${l.id}`); }
      if (c.distanceTo(was) > 0.01) moved++;
    }
    photo.close(); tick(2);
  }
  ok(`${pushes} pushes at ${Object.keys(PLACES).length} places: the lens never leaves its 12 m, never in a wall, a deck or the ground, nor over the border (${held} times it was held back)`); assert.ok(moved > pushes * 0.4 && held > pushes * 0.1, `${moved} ${held}`);
}
{ // the keys move it at the speed that is said, and the player stays
  const [x, z] = toWorld(-71.10655, 42.35035); player.teleport(x, z, 0); tick(30); photo.open(); tick(5); const a = camera.position.clone(), p = player.position.clone(); key('KeyD'); tick(60); key('KeyD', {}, 'keyup');
  near(camera.position.distanceTo(a), PHOTO.speed, 0.1, 'a second of D'); near(photo.lens.off.y, 0, 1e-6, 'level'); const b = camera.position.clone(); tick(20); near(camera.position.distanceTo(b), 0, 1e-3, 'let go: it stays'); key('KeyE'); tick(30); key('KeyE', {}, 'keyup'); near(camera.position.y - b.y, PHOTO.speed / 2, 0.1, 'half a second of E');
  assert.ok(player.position.distanceTo(p) < 1e-6, 'nobody walks'); photo.close(); ok('W A S D Q E move the lens, not the player');
  const wall = { player: { x: 0, y: 1.45, z: 0, feet: 0 }, ground: () => 0, inside: () => true, solid: (px) => px > 2 }, o = keepLens({ x: 5, y: 1.5, z: 3 }, { x: 0, y: 1.5, z: 1 }, wall); assert.deepEqual([o.x, o.z], [0, 3], 'along a wall it slides');
}

// ---- in, everything changed, out -------------------------------------------------------------------------------------------------------------------
await player.characterReady; const who = player.character;
const state = () => ({ hours: clock.hours, rate: clock.rate, day: clock.day, fov: camera.fov, yaw: player.yaw, pose: who.poseName, view: { ...player.view, yaw: Math.round(Math.atan2(Math.sin(player.view.yaw), Math.cos(player.view.yaw)) * 1e9) / 1e9 }, offset: !!(camera.view && camera.view.enabled), room: lensRoom.value, width: canvas.width, height: canvas.height });
const change = () => { photo.set({ hours: 22.4, zoom: 30, side: 0.7, turn: 1.1, stance: 'wave', form: 'story', move: [1, 1, 1], yaw: 2, pitch: 0.1, distance: 9 }); tick(3); assert.equal(clock.rate, 0); assert.equal(who.poseName, 'wave'); near(camera.fov, 30, 1e-9, 'zoomed'); near(clock.hours, 22.4, 1e-9, 'the hour stands'); };
const OUT = {
  T: () => key('KeyT'), Esc: () => key('Escape'), Tab: () => key('Tab'), 'the menu': () => { screen.hidden = false; screen.dispatchEvent(new Event('page')); screen.hidden = true; }, 'a lost context': () => canvas.dispatchEvent(new Event('webglcontextlost')),
  'the page goes': () => page.dispatchEvent(new Event('pagehide')), 'close()': () => photo.close(), 'T in the middle of the shot is not heard, the lost context is': () => { photo.shoot(); tick(2); assert.equal(photo.phase, 3); key('KeyT'); assert.ok(photo.isOpen); canvas.dispatchEvent(new Event('webglcontextlost')); shelf.clear(); },
};
for (const [how, out] of Object.entries(OUT)) for (const locked of [false, true]) {
  player.turn(0.3, 0.1); player.zoomBy(1.1); tick(60); let asked = 0; const lock = player.lock; player.lock = () => { asked++; }; doc.pointerLockElement = locked ? canvas : null; const was = state(); key('KeyT'); assert.ok(photo.isOpen, `V opens it (${how})`); assert.equal(doc.pointerLockElement, null, 'the mouse is free');
  tick(2); change(); out(); assert.ok(!photo.isOpen, `${how} shuts it`); assert.deepEqual(state(), was, `${how}: everything is back`); assert.equal(asked, locked && ['T', 'Esc', 'Tab', 'close()'].includes(how) ? 1 : 0, `${how}: the mouse is caught again only where it was`); player.lock = lock;
  clock.update(0.01); near(clock.sunElevation, (() => { const c = createClock(new URLSearchParams(`hour=${clock.hours}`), () => 0); return c.sunElevation; })(), 1e-9, 'the sun too'); tick(120); near(player.cameraPitch, was.view.pitch, 1e-3, 'the view glides back to where it was');
}
{ // while it is open the world goes on: what somebody reaches meanwhile happened at the real hour, not at the one chosen for the picture
  assert.equal(photo.hours, null); photo.open(); const at = clock.hours; photo.set({ hours: 22.4 }); tick(2); assert.equal(photo.hours, at); assert.notEqual(clock.hours, at); photo.close(); assert.equal(photo.hours, null); assert.equal(clock.hours, at);
  // shut in the middle of a shot (the context is lost): its large canvas gives the memory back; and the key that is down in the very first picture moves the lens from where it is
  photo.open(); tick(2); const n = all.length; photo.shoot(); tick(2); assert.equal(photo.phase, 3); const paper = all.slice(n).filter((e) => e.tagName === 'CANVAS' && e.width * e.height > 1e6); assert.equal(paper.length, 1); photo.close(); assert.equal(paper[0].width * paper[0].height, 0, 'the canvas of a shot that was broken off'); shelf.clear();
  player.teleport(player.position.x + 60, player.position.z, 1); tick(60); photo.open(); key('KeyD'); player.update(1 / 60); const from = camera.position.clone(); photo.update(1 / 60); const gone = camera.position.distanceTo(from); key('KeyD', {}, 'keyup'); photo.close(); tick(30); assert.ok(gone < 0.3, `the first picture: ${gone.toFixed(2)} m`);
  ok('the real hour is known meanwhile, a shot that is broken off leaves nothing, the lens starts from where it is');
}
// (the last one has told it to begin smaller: below it is a new one)
ok(`${Object.keys(OUT).length} ways out, each with the mouse caught and free: lens, hour, rate, day, pose, turn, view and size are back to the last bit`);

{ // no key of the game gets through but sound, wet streets and the numbers
  photo.open(); for (const c of ['KeyW', 'KeyE', 'KeyM', 'KeyB', 'KeyF', 'KeyR', 'KeyQ', 'KeyO', 'KeyG', 'Digit1', 'Digit6', 'Backslash', 'KeyC', 'KeyH', 'KeyH', 'BracketLeft']) { assert.equal(key(c), false, `${c} stays here`); key(c, {}, 'keyup'); } for (const c of ['KeyX', 'KeyP', 'F3']) assert.equal(key(c), true, `${c} goes on`);
  photo.close(); assert.equal(key('KeyW'), true); assert.equal(key('KeyT', { ctrlKey: true }), true); assert.ok(!photo.isOpen, 'not with Ctrl'); ready = false; key('KeyT'); assert.ok(!photo.isOpen, 'not while something else lies over the game'); ready = true; ok('keys: nothing of the game happens meanwhile');
}
{ // from first person it opens where the view from behind would be, not on the back of the head
  player.teleport(collision.spawn.x, collision.spawn.z, collision.spawn.yaw); tick(30); const far = player.view.distance; player.firstPerson = true; tick(30); assert.ok(player.seesOut); photo.open(); tick(90); const c = camera.position, p = player.position, d = Math.hypot(c.x - p.x, c.y - p.y - PHOTO.eye, c.z - p.z); near(photo.lens.distance, Math.min(far, 12), 1e-9, 'as far as one had chosen, up to the farthest it goes'); assert.ok(d > 2.5, `the lens stands ${d.toFixed(1)} m away`);
  photo.close(); tick(2); assert.ok(player.seesOut, 'and through his eyes again'); player.firstPerson = false; tick(30); near(player.view.distance, far, 1e-9, 'the view from behind as before'); ok('from first person it opens at the distance of the usual view');
}
{ // nothing of the game lies over the page
  const css = (f) => fs.readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'); assert.match(css('photo-mode.css'), /body:has\(#photo:not\(\[hidden\]\)\) :is\([^)]*#gestures[^)]*\) \{ display: none/, 'the row of gestures'); assert.match(css('arena/shoot.css'), /body:has\(:is\([^)]*#photo[^)]*\):not\(\[hidden\]\)\) :is\(#shots, #shot-ring\)/, 'the plate and the ring of the five shots'); ok('the row of gestures and the plate of the five shots are gone meanwhile');
}
{ // when it cannot be opened, and poses only for who stands
  systems.ride.on = true; photo.open(); assert.ok(!photo.isOpen, 'not on the trolley'); systems.ride.on = false; const real = Object.getOwnPropertyDescriptor(player, 'rideState'), ride = (v) => Object.defineProperty(player, 'rideState', { get: () => v, configurable: true });
  for (const v of [1, 2, 4]) { ride(v); photo.open(); assert.ok(!photo.isOpen, `not at ${v}`); } ride(3); const yaw = player.yaw; photo.open(); assert.ok(photo.isOpen, 'on the bike it is fine'); photo.set({ stance: 'cheer', turn: 1 }); tick(2); photo.selfie(); tick(2); assert.equal(who.poseName, 'auto', 'no poses on a bike'); assert.equal(player.yaw, yaw, 'nor does it turn round'); photo.close(); Object.defineProperty(player, 'rideState', real);
  photo.open(); photo.set({ stance: 'cheer' }); tick(2); who.setPose('auto'); tick(1); assert.equal(who.poseName, 'cheer', 'a greeting that is over does not take the pose away'); photo.close(); assert.equal(who.poseName, 'auto');
  who.setPose('wave'); photo.open(); photo.set({ stance: 'phone' }); tick(2); photo.close(); assert.equal(who.poseName, 'wave', 'back to what it was'); who.setPose('auto');
  photo.open(); photo.set({ form: 'wide' }); photo.selfie(); tick(90); const c = camera.position, p = player.position; near(Math.hypot(c.x - p.x, c.z - p.z), 1.3, 0.06, 'at arm\'s length'); const f = { x: -Math.sin(player.yaw), z: -Math.cos(player.yaw) }; assert.ok(((c.x - p.x) * f.x + (c.z - p.z) * f.z) / 1.3 > 0.98, 'the player looks into the lens'); assert.equal(who.poseName, 'wave');
  photo.set({ form: 'tall' }); photo.selfie(); tick(2); assert.equal(who.poseName, 'auto', 'an upright picture has no room for the arm'); photo.set({ form: 'wide' }); photo.close();
  { // sitting on the ground: by the rules of the gestures, and none of theirs is left behind when it is over (src/gestures.js)
    const marked = () => all.find((i) => i.name === 'photo-pose' && i.checked && i.isConnected)?.value, G = systems.gestures = { now: 0, why: 'No room to sit down here', sits: () => G.why, owns: (p) => p === 'cross' || p === 'phone' };
    photo.open(); photo.set({ stance: 'cross' }); tick(1); assert.equal(who.poseName, 'auto', 'no room, no seat'); assert.equal(marked(), 'auto'); G.why = ''; photo.set({ stance: 'cross' }); tick(1); assert.equal(who.poseName, 'cross'); photo.close(); assert.equal(who.poseName, 'auto', 'up again');
    who.setPose('cross'); G.now = 6; photo.open(); assert.equal(marked(), 'cross', 'who sits already is marked so'); photo.set({ stance: 'wave' }); G.now = 0; tick(1); photo.close(); assert.equal(who.poseName, 'auto', 'the gesture is over, nobody walks about sitting');
    who.setPose('cross'); G.now = 6; photo.open(); photo.close(); assert.equal(who.poseName, 'cross', 'who only took a picture sits on'); who.setPose('auto'); delete systems.gestures;
  }
  const src = fs.readFileSync(new URL('../src/photo-mode.js', import.meta.url), 'utf8'), named = [...src.matchAll(/\['(\w+)', '[A-Z][a-z ]+'\]/g)].map((m) => m[1]); for (const id of ['auto', 'wait', 'phone', 'wave', 'cheer', 'point', 'cross']) assert.ok(named.includes(id) && CHARACTER_POSES.includes(id), id); ok('refused in a car, on a trolley, half on a bike; poses only on foot; a selfie from arm\'s length');
}

// ---- the shot ------------------------------------------------------------------------------------------------------------------------------------------
const wait = () => new Promise((r) => { setTimeout(r, 5); });
{
  shelf.clear(); const mode = create(); // photo is the one from before: a lost context has made it smaller
  const run = (k) => { for (let i = 0; i < k; i++) { clock.update(1 / 60); player.update(1 / 60); mode.update(1 / 60); game.pictures++; if (sizes.at(-1)) mode.drawn(canvas); } };
  for (const [preset, form, w, h] of [['high', 'wide', 2560, 1440], ['low', 'square', 1200, 1200], ['medium', 'story', 1080, 1920], ['ultra', 'tall', 2574, 3218]]) {
    ctx.preset = preset; sizes.length = copied = 0; ready = true; mode.open(); mode.set({ form, zoom: 50, side: 0.4 }); run(5); const windowFov = camera.fov; mode.shoot(); run(1); assert.equal(sizes.length, 0, 'first the sheet, then the size'); run(1); assert.equal(sizes.length, 1); assert.equal(copied, 0, 'the first picture only fills the mirrors'); assert.match(shelf.get('campus-photo-size'), /^trying:/);
    near(Math.tan((camera.fov * RAD) / 2) * Math.max(1, (w / h) / (1280 / 720)), Math.tan((windowFov * RAD) / 2), 1e-9, 'the clear part of the window'); run(1); assert.equal(copied, 1, 'the second one is copied'); run(1);
    assert.deepEqual(sizes, [{ width: w, height: h }, null], `${preset}: ${JSON.stringify(sizes)}`); assert.equal(camera.fov, windowFov); assert.equal(shelf.has('campus-photo-size'), false); await wait(); const m = mode.made; assert.ok(m?.file, 'a file'); assert.equal(m.card.width, w); assert.equal(m.card.height, h); assert.deepEqual(m.paper.from, { width: w, height: h, pictures: 2 });
    assert.match(m.file.name, /^proto-campus-.+-\d\d-\d\d\.png$/); assert.ok(m.card.words.some((t) => t.includes('OpenStreetMap')) && m.card.words.some((t) => t.includes('not affiliated')) && m.card.words.includes(m.facts.place), 'words on it'); const paper = m.paper;
    key('Escape'); assert.ok(mode.isOpen && !mode.made, 'Esc: another one'); assert.equal(paper.width, 0, 'its memory is given back'); key('Escape'); assert.ok(!mode.isOpen);
  }
  ok('the shot: sheet, size, two pictures, the copy in the task of the second, the size back; the card has place and credits');
  ctx.preset = 'high'; const shot = () => { sizes.length = copied = 0; mode.open(); mode.set({ form: 'wide' }); run(3); mode.shoot(); run(8); };
  blankAt = 1; mode.open(); mode.close(); // (black pictures: the first is copied, seen to be black, and one size smaller is tried once)
  blankAt = Infinity; let told = 0; const err = gl.getError; gl.getError = () => (sizes.at(-1)?.width === 2560 && mode.phase === 5 && !told++ ? 1285 : 0); shot(); await wait(); assert.deepEqual(sizes, [{ width: 2560, height: 1440 }, { width: 1920, height: 1080 }, null], 'no room: one size smaller'); assert.equal(mode.made?.card.width, 1920); assert.equal(shelf.get('campus-photo-size'), 'most:medium'); mode.close();
  gl.getError = () => (mode.phase === 5 ? 1285 : 0); shot(); await wait(); assert.deepEqual(sizes, [{ width: 1920, height: 1080 }, { width: 1600, height: 900 }, null], 'it is tried once'); assert.equal(mode.made, null, 'then said, no card'); assert.ok(mode.isOpen); assert.equal(mode.phase, 0); mode.close(); gl.getError = err;
  copied = 0; blankAt = 1; shot(); await wait(); assert.equal(mode.made, null, 'a black picture is none'); blankAt = Infinity; mode.close();
  shelf.set('campus-photo-size', 'trying:high'); const next = create(); assert.equal(next.lens.most, 'medium', 'the page went under a large picture: the next visit begins smaller'); assert.equal(shelf.get('campus-photo-size'), 'most:medium'); assert.ok(settled > 0); ok('without room: one size smaller, once; then a word, and the game goes on');
}

// ---- the few lines in src/main.js -----------------------------------------------------------------------------------------------------------------------------
{
  const main = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), has = (r, what) => assert.match(main, r, what);
  has(/if \(playing && book && !photo\.isOpen\) \{ passport\.update\(.*firsts\.update\(.*secrets\.update\(.*today\.update\(.*records\.update\(/, 'nothing is won while it is open'); const order = ['player.update(dt)', 'photo?.update(dt)', 'systems.interiors?.update(dt)', 'ao.render(', 'photo.drawn(canvas)'].map((s) => main.lastIndexOf(s)); assert.ok(order.every((v, i) => v > 0 && (!i || v > order[i - 1])), 'the order in tick()'); has(/!shot\) steady\.drawn\(/, 'a shot says nothing about the speed of the game'); ok('src/main.js: the order of a picture, and no stamps meanwhile');
}
console.log(`photo mode: ${n} checks passed`); process.exit(0);
