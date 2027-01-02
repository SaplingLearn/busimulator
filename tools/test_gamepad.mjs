#!/usr/bin/env node
// A gamepad (src/gamepad.js), with made-up pads: node tools/test_gamepad.mjs
//   read    a stick that trembles is nothing, all the way is 1 and never more; every button goes down once and up once; a trigger counts from an eighth on
//   hints   every line of the source that names a key names the pad's button instead, and no key is left in it
//   play    the real player on an empty square: walks, runs, looks, gets on a bike and off, steers; the wheel, the air; gestures
//   pages   arrow keys that repeat, A presses, a slider moves, words are chosen; the map and photo mode
//   away    a pad pulled out in mid-walk stops him, as do another window, a key and the mouse; an unknown pad is none; of two the first
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { registerHooks } from 'node:module';
import * as THREE from 'three';

registerHooks({ load: (url, more, next) => (url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, more)) });
const { B, PAD, createGamepad, namesOf, nothing, padHint, read } = await import('../src/gamepad.js'), { WALK_SPEED, createPlayer } = await import('../src/player.js'), { buildCollision } = await import('../src/collision.js'), { BIKE_KIND } = await import('../src/bicycle-models.js');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), tell = (...a) => console.log('  ok  ', ...a), wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
const makePad = (id = 'a pad', index = 0) => ({ id, index, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), set(b, v) { this.buttons[B[b]] = { pressed: v > 0.5, value: v }; } });

{ // ---- read
  const p = makePad(), o = nothing(); read(p, null, o); assert.deepEqual(o, nothing());
  for (let a = 0; a < 6.3; a += 0.1) for (let d = 0, was = 0; d <= 1.45; d += 0.05) { p.axes = [Math.cos(a) * d, Math.sin(a) * d, -Math.sin(a) * d, Math.cos(a) * d]; read(p, o, o); const v = Math.hypot(o.x, o.y), u = Math.hypot(o.u, o.v); if (d <= PAD.dead) assert.ok(v === 0 && u === 0); else assert.ok(v > was - 1e-9 && v <= 1 + 1e-9 && Math.abs(u - v) < 1e-9); was = v; if (d >= 1) assert.ok(v > 0.999); if (v) assert.ok(Math.abs(o.x - Math.cos(a) * v) < 1e-9 && Math.abs(o.y + Math.sin(a) * v) < 1e-9, 'up is ahead'); }
  p.axes = [0, 0, 0, 0]; for (const b in B) { const bit = 1 << B[b]; read(p, o, o); p.set(b, 1); read(p, o, o); assert.equal(o.hit, bit, b); assert.equal(o.down, bit); read(p, o, o); assert.equal(o.hit, 0, 'once'); p.set(b, 0); read(p, o, o); assert.equal(o.gone, bit); assert.equal(o.down, 0); read(p, o, o); assert.equal(o.gone, 0); }
  p.set('r2', 0.08); assert.equal(read(p, null).gas, 0); p.set('r2', 0.4); p.set('l2', 0.2); { const q = read(p, null); assert.ok(q.gas === 0.4 && q.brake === 0.2 && q.hit === ((1 << B.r2) | (1 << B.l2)), 'half pulled'); }
  assert.deepEqual(read(null, null), nothing()); assert.deepEqual(read({ axes: [], buttons: [] }, null), nothing()); tell('read: sticks, 16 buttons, triggers');
}
{ // ---- hints
  const h = (t, id = '') => padHint(t, namesOf(id));
  for (const [a, b] of [['', ''], ['E · sit down', 'A · sit down'], ['W · row · A D · turn · Shift · harder · E · back to the landing', 'Left stick · row and turn · RT · harder · A · back to the landing'], ['E · get off · R · ring', 'A · get off · X · ring'], ['No room to get out here · hold F: back onto the street', 'No room to get out here · hold B: back onto the street'], ['F · get out · E · horn (twice: its tune) · Space twice · fly', 'B · get out · A · horn (twice: its tune) · X twice · fly'], ['Space · up · Shift · down, and land', 'RT · up · LT · down, and land'], ['Land first: Shift', 'Land first: LT'],
    ['Flying · W: where you look · Space up · Shift down · W twice: fast · F: land', 'Flying · Left stick: where you look · RT up · LT down · B: land'], ['You can fly now · Outdoors, on foot: F, or Space twice', 'You can fly now · Outdoors, on foot: B'], ['The campus ends here', 'The campus ends here'], ['↑ ↓ choose a floor · E · go', 'Up, down · choose a floor · A · go']]) assert.equal(h(a), b);
  assert.equal(h('E · sit down · F · drive', 'x (Vendor: 054c Product: 0ce6)'), '✕ · sit down · ○ · drive'); assert.equal(h('E · sit down', 'x (Vendor: 057e)'), 'B · sit down');
  const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(path.join(dir, f.name)) : f.name.endsWith('.js') && !/^(touch|gamepad)\.js$/.test(f.name) ? [path.join(dir, f.name)] : [])); let lines = 0;
  for (const f of files(path.join(ROOT, 'src'))) for (const m of fs.readFileSync(f, 'utf8').matchAll(/(['`])((?:[ERFH] · |[^'`\n]* · (?:[ERFH] · |[ERFH] |hold [ERFH]: |[ERFH]: ))(?:(?!\1).)+)\1/g)) { const t = h(m[2].replace(/\$\{[^}]*\}/g, 'say something')); lines++; assert.ok(!/(^|· |hold )(E|R|F|W|Shift|Space|Tab)\b|[↑↓]/.test(t), `${path.basename(f)}: "${t}" speaks of a key`); }
  assert.ok(lines >= 10); tell(`hints: ${lines} lines of the source in the words of a pad`);
}

// ---- a page that is only as much of one as it needs
class Node extends EventTarget {
  constructor(tag = 'DIV', more = {}) { super(); this.tagName = tag; this.children = []; const set = new Set(); this.classList = { add: (c) => set.add(c), remove: (c) => set.delete(c), contains: (c) => set.has(c) }; this.clicks = 0; Object.assign(this, more); this.addEventListener('click', () => { this.clicks++; }); }
  focus() { doc.activeElement = this; } click() { this.dispatchEvent(new Event('click')); if (this.type === 'radio') { for (const r of doc.radios) r.checked = r === this; } }
  dispatchEvent(e) { const r = super.dispatchEvent(e); if (e.type.startsWith('key')) said.push(`${e.type === 'keydown' ? '+' : '-'}${e.code}${e.repeat ? '*' : ''}`); if (e.type.startsWith('key') && !over) on[e.type]?.(e); return r; } // (a page that is open lets no key through to the player)
}
let over = ''; const said = [], on = {}, winOn = {}, docOn = {}, pads = [null, null], hint = { hidden: true, firstElementChild: { textContent: '' } };
class Key extends Event { constructor(t, o) { super(t, o); this.code = o.code; this.repeat = !!o.repeat; this.shiftKey = !!o.shiftKey; } }
const win = { navigator: { getGamepads: () => pads }, KeyboardEvent: Key, Event, innerWidth: 800, innerHeight: 600, addEventListener: (t, f) => { (winOn[t] ??= []).push(f); } }, fire = (t, o = {}) => { for (const f of winOn[t] ?? []) f(o); };
const doc = { hidden: false, radios: [], getElementById: (id) => (id === 'hint' ? hint : null), getElementsByName: () => doc.radios, querySelectorAll: () => [], addEventListener: (t, f) => { docOn[t] = f; } }; doc.body = new Node('BODY'); doc.activeElement = doc.body;

// ---- play
const target = () => ({ addEventListener: (t, f) => { on[t] = f; }, removeEventListener() {} }), page = { ...target(), defaultView: target(), pointerLockElement: null, hidden: false, getElementById: doc.getElementById }, canvas = { ...target(), ownerDocument: page, requestPointerLock() {} };
const col = buildCollision({ models: { campuses: [{ id: 'charles-river', buildings: [] }] }, footprints: [] }); col.setBounds({ minX: -400, maxX: 400, minZ: -400, maxZ: 400 });
const p = createPlayer({ scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(60, 1.6, 0.3, 6000), domElement: canvas, collision: col.forPlayer }), P = p.position, bike = { x: 1, z: 0, h: 0 };
p.setBikes({ list: [bike], crowd: { setTransform() {}, setScale() {}, setWheel() {}, setSteer() {}, setLean() {}, setCrank() {}, getKind: () => BIKE_KIND.city, getOptions: () => 0, getWheel: () => 0, getCrank: () => 0, getSteer: () => 0, getLean: () => 0 } }); await p.characterReady; p.setGround(() => 0);
const row = { marks: [], take: () => row.ready && (row.ready = false, row.took = true), mark: (by) => { row.marks.push(by); row.ready = true; } }, above = { picked: 0, pick(x, y) { this.tried = (this.tried ?? 0) + 1; if (Math.hypot(x - 400, y - 300) < (this.from ?? 0)) return false; this.picked++; return true; } };
const G = createGamepad({ player: p, where: () => over, gestures: () => row, above, doc, win }), pad = pads[0] = makePad();
const run = (s, dt = 1 / 30) => { for (let t = 0; t < s - 1e-6; t += dt) { G.update(dt); p.update(dt); } }, push = (b, s = 0.1) => { pad.set(b, 1); run(s); pad.set(b, 0); run(0.1); };
run(0.2); assert.equal(G.connected, false, 'not a word before the browser says so'); pad.set('a', 1); fire('gamepadconnected', { gamepad: pad }); assert.ok(G.connected && !G.on); run(0.2); assert.equal(said.length, 0, 'the press that wakes it does nothing else'); pad.set('a', 0); run(0.1);
{
  p.teleport(-50, 0, 0); pad.axes[1] = -1; run(3); assert.ok(G.on && doc.body.classList.contains('pad')); const v = p.speed; assert.ok(Math.abs(v - WALK_SPEED) < 0.05 && P.z < -2 && Math.abs(P.x + 50) < 0.1, 'walks ahead'); push('l3'); run(1); const r = p.speed; assert.ok(r > v * 1.6, 'pushed in: he runs'); push('l3'); run(1.2); assert.ok(p.speed < v * 1.1, 'once more: he walks');
  pad.set('r2', 1); run(1); assert.ok(p.speed > v * 1.6, 'and with the trigger'); pad.set('r2', 0); pad.axes[1] = -0.45; run(1.5); assert.ok(p.speed > 0.2 && p.speed < v * 0.6, 'a little way: a stroll'); pad.axes[1] = 0; run(1); assert.ok(p.speed < 0.01, 'let go: he stands');
  const y0 = p.cameraYaw; pad.axes[2] = 1; run(1); pad.axes[2] = 0; const turned = wrap(p.cameraYaw - y0); assert.ok(turned < -1.8, `the view turns to the right: ${turned.toFixed(2)}`); const t0 = p.view.pitch; pad.axes[3] = -1; run(0.4); pad.axes[3] = 0; assert.ok(p.view.pitch > t0 + 0.2, 'up is up'); const z = p.view.distance; push('l1'); assert.ok(p.view.distance > z); push('r1'); push('r1'); assert.ok(p.view.distance < z);
  // the view swings after who walks to the side, but not at once after he has looked
  p.teleport(-50, 0, 0); pad.axes[0] = 1; run(2.5); assert.ok(p.cameraYaw < -0.8, 'it follows by itself'); pad.axes[0] = 0; run(0.5); tell('play: walks, strolls, runs, looks, zooms');
}
{ // the bike, with the hint in the pad's words
  p.teleport(0, 0, 0); run(0.5); assert.match(hint.firstElementChild.textContent, /^A · .*bike/, 'A, not E'); assert.match(p.hint, /^E · /); push('a'); run(4); assert.ok(p.riding, 'on the bike'); pad.set('r2', 1); run(4); assert.ok(p.speed > 3 && P.z < -5, 'the trigger pedals'); const y = p.yaw; pad.axes[0] = -0.7; run(1); assert.ok(wrap(p.yaw - y) > 0.3, 'the stick steers'); pad.axes[0] = 0; pad.set('r2', 0); pad.set('l2', 1); run(2.5); assert.ok(p.speed < 1.5, 'the other one brakes'); pad.set('l2', 0); push('a'); run(5); assert.ok(!p.riding, 'and off');
  tell('the bike: on, rides, steers, brakes, off');
}
{ // the wheel and the air: what the player is told
  const T = { hint: '', rideState: 0, flying: false, car: { aloft: false }, stick: null, keys: new Set(), steer(s) { this.stick = s && { ...s }; }, turn() {}, zoomBy() {}, hold(c, d) { if (d) this.keys.add(c); else this.keys.delete(c); } }, w2 = {}, H = createGamepad({ player: T, doc, win: { ...win, addEventListener: (t, f) => { w2[t] = f; } } }); w2.gamepadconnected({ gamepad: pad }); const go = (n = 3) => { for (let i = 0; i < n; i++) H.update(0.03); }; go();
  pad.axes[0] = 1; go(); assert.deepEqual(T.stick, { x: 1, y: 0, run: false, two: true }, 'the stick only steers'); pad.set('r2', 1); go(); assert.equal(T.stick.y, 1); pad.set('l2', 1); pad.set('r2', 0); go(); assert.equal(T.stick.y, -1); pad.set('l2', 0); pad.axes[0] = 0; go(); assert.equal(T.stick, null);
  said.length = 0; pad.set('x', 1); go(); assert.deepEqual(said, ['+Space'], 'the handbrake, held'); pad.set('x', 0); go(); assert.deepEqual(said, ['+Space', '-Space']); said.length = 0; pad.set('b', 1); go(); pad.set('b', 0); go(); assert.deepEqual(said, ['+KeyF', '-KeyF'], 'out');
  T.car = false; said.length = 0; T.rideState = 3; pad.set('x', 1); go(); pad.set('x', 0); go(); T.rideState = 0; pad.set('x', 1); go(); pad.set('x', 0); go(); assert.deepEqual(said.slice(2), ['+Space', '-Space'], 'on foot it jumps'); said.length = 2; T.hint = 'hold Space: shoot · let go and it flies · E · leave the ice'; pad.set('x', 1); go(); pad.set('x', 0); go(); assert.deepEqual(said, ['+KeyR', '-KeyR', '+Space', '-Space'], 'the bell, and on the ice the shot'); T.hint = '';
  T.flying = true; pad.set('r2', 1); go(); assert.ok(T.keys.has('Space') && !T.stick); pad.set('r2', 0); pad.set('l2', 1); go(); assert.ok(T.keys.has('ShiftLeft') && !T.keys.has('Space')); pad.set('l2', 0); go(); assert.equal(T.keys.size, 0);
  const D = await import('../src/driving.js').then((m) => m, () => null); assert.ok(D); assert.match(fs.readFileSync(path.join(ROOT, 'src/driving.js'), 'utf8'), /T0\.two \?/, 'src/driving.js knows a stick that only steers'); tell('the wheel and the air: triggers are gas and brake, up and down');
}
{ // gestures: left and right go along the row, A takes one, else it is E
  said.length = 0; p.teleport(-50, 0, 0); run(0.3); push('right'); push('right'); push('left'); assert.deepEqual(row.marks, [1, 1, -1]); push('a'); assert.ok(row.took); assert.ok(!said.includes('+KeyE')); push('a'); assert.ok(said.includes('+KeyE')); tell('gestures: along the row, A takes one');
}
// ---- pages
{
  over = 'page'; run(0.1); said.length = 0; const b = new Node('BUTTON'), slider = new Node('INPUT', { type: 'range', min: '0', max: '1', step: '0.1', value: '0.5' }); b.focus();
  push('a'); assert.equal(b.clicks, 1); assert.deepEqual(said, ['+Enter', '-Enter']); said.length = 0; push('b'); assert.deepEqual(said, ['+Escape', '-Escape']); said.length = 0; push('menu'); assert.deepEqual(said, ['+Tab', '-Tab']); said.length = 0; push('x'); push('r2'); assert.equal(said.length, 0, 'the rest says nothing here');
  pad.set('down', 1); run(1); pad.set('down', 0); run(0.1); const n = said.filter((s) => s === '+ArrowDown').length, r = said.filter((s) => s === '+ArrowDown*').length; assert.equal(n, 1); assert.ok(r >= 4 && r <= 6, `${r} more in a second`); said.length = 0; pad.axes[1] = 1; run(0.2); pad.axes[1] = 0; run(0.1); assert.deepEqual(said, ['+ArrowDown', '-ArrowDown'], 'the stick too'); assert.equal(p.speed, 0, 'and nobody walks behind the page');
  let told = 0; slider.addEventListener('input', () => { told++; }); slider.focus(); push('right'); push('right'); push('left'); assert.ok(Math.abs(slider.value - 0.6) < 1e-9 && told === 3, 'a slider moves'); push('a'); assert.equal(slider.clicks, 0);
  doc.radios = [0, 1, 2].map((i) => new Node('INPUT', { type: 'radio', name: 'q', checked: i === 0 })); doc.radios[0].focus(); push('right'); assert.ok(doc.radios[1].checked && doc.activeElement === doc.radios[1]); push('left'); push('left'); assert.ok(doc.radios[2].checked, 'words are chosen');
  const mine = new Node('BUTTON'); mine.addEventListener('keydown', (e) => e.preventDefault()); mine.focus(); push('a'); assert.equal(mine.clicks, 0, 'what a page does itself is not done twice'); doc.activeElement = doc.body;
  pad.set('b', 1); run(0.1); over = ''; run(0.1); said.length = 0; run(0.3); assert.ok(!said.includes('+KeyF'), 'the press that shut the page is not one in the game'); pad.set('b', 0); run(0.1); tell('pages: arrows that repeat, A, B, a slider, words');
  over = 'map'; run(0.1); said.length = 0; pad.axes[0] = 1; run(0.5); assert.deepEqual(said, ['+ArrowRight'], 'the picture is moved as long as it is held'); pad.axes[0] = 0; run(0.1); assert.deepEqual(said, ['+ArrowRight', '-ArrowRight']); push('a'); assert.equal(above.picked, 1, 'A takes what lies in the middle'); above.from = 40; push('a'); assert.equal(above.picked, 2, 'or the nearest to it'); above.from = 999; push('a'); assert.equal(above.picked, 2, 'or nothing'); above.from = 0; said.length = 0; push('r1'); assert.deepEqual(said, ['+Equal', '-Equal']);
  over = 'photo'; run(0.1); said.length = 0; pad.axes[1] = -1; pad.axes[2] = 1; run(0.3); assert.deepEqual([...said].sort(), ['+ArrowRight', '+KeyW']); pad.axes[1] = pad.axes[2] = 0; run(0.1); said.length = 0; push('a'); assert.deepEqual(said, ['+Enter', '-Enter']); over = ''; run(0.1); tell('the map and photo mode');
}
// ---- away
{
  const walk = () => { p.teleport(-50, 0, 0); pad.axes[1] = -1; run(1); assert.ok(p.speed > 1); }, stands = (why) => { pads[0] = pad; const x = P.z; run(1.2); assert.ok(p.speed < 0.01 && Math.abs(P.z - x) < 2, why); };
  walk(); pads[0] = null; fire('gamepaddisconnected', { gamepad: pad }); assert.equal(G.connected, false); { const z = P.z; run(1.2); assert.ok(p.speed < 0.01 && Math.abs(P.z - z) < 2, 'pulled out in mid-walk: he stands'); } assert.ok(!doc.body.classList.contains('pad')); pad.axes[1] = 0; pads[0] = pad; fire('gamepadconnected', { gamepad: pad }); run(0.1);
  walk(); pad.axes[1] = 0; fire('blur'); stands('another window'); walk(); pad.axes[1] = 0; fire('keydown', { isTrusted: true, code: 'KeyW' }); assert.equal(G.on, false); stands('a key'); assert.match(p.hint || 'E · ', /^E · /);
  walk(); pad.axes[1] = 0; fire('pointerdown', { isTrusted: true }); assert.equal(G.on, false); run(1);
  const odd = { ...makePad('odd', 1), mapping: '' }; pads[0] = null; pads[1] = odd; fire('gamepaddisconnected', { gamepad: pad }); fire('gamepadconnected', { gamepad: odd }); assert.equal(G.connected, false, 'a pad nobody knows the buttons of'); pads[0] = pad; fire('gamepadconnected', { gamepad: pad }); const two = pads[1] = makePad('two', 1); fire('gamepadconnected', { gamepad: two }); two.axes[1] = -1; p.teleport(-50, 0, 0); run(1); assert.ok(p.speed < 0.01, 'the first one plays'); pads[0] = null; fire('gamepaddisconnected', { gamepad: pad }); two.axes[1] = 0; run(0.1); two.axes[1] = -1; run(1); assert.ok(p.speed > 1, 'it is pulled out: the other one'); tell('away: pulled out, another window, a key, the mouse; two pads');
}
console.log('gamepad: ok'); process.exit(0);
