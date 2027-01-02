// Playing with fingers (src/touch.js): node tools/test_touch.mjs
//   stick    a little way is a stroll, the rim the full walk, past it a run; up is ahead; never more than 1
//   hints    every line the game can show for the keyboard comes apart into words and buttons, and no key's name is left in either
//   layer    comes with the first touch, goes with a key or a mouse; what is held is let go of when it goes or something opens over the game
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { registerHooks } from 'node:module';

registerHooks({ load: (url, more, next) => (url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, more)) });
const { createTouch, readHint, stickOf, TOUCH } = await import('../src/touch.js');
const { DRIVABLE, modelOf } = await import('../src/car-models.js');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// ---- stick
const at = (dx, dy) => stickOf(dx, dy, {});
assert.deepEqual(at(0, 0), { x: 0, y: 0, run: false });
assert.deepEqual(at(TOUCH.radius * TOUCH.dead * 0.9, 0), { x: 0, y: 0, run: false }, 'a thumb that trembles walks nowhere');
{ const s = at(0, -TOUCH.radius); assert.ok(Math.abs(s.y - 1) < 1e-9 && Math.abs(s.x) < 1e-9 && !s.run, 'up to the rim: the full walk ahead'); }
{ const s = at(0, -TOUCH.radius * 0.5); assert.ok(s.y > 0.2 && s.y < 0.6, 'half way: a stroll'); }
{ const s = at(TOUCH.radius * 5, TOUCH.radius * 5); assert.ok(Math.hypot(s.x, s.y) < 1 + 1e-9 && s.x > 0 && s.y < 0 && s.run, 'far down to the right: back and right, running, no more than 1'); }
for (let d = 0, last = 0; d < 200; d++) { const s = at(d, 0), v = Math.hypot(s.x, s.y); assert.ok(v >= last - 1e-9 && v <= 1 + 1e-9, 'never slower for pushing further'); last = v; }

// ---- hints
assert.deepEqual(readHint(''), { say: '', acts: [] });
assert.deepEqual(readHint('E · get on the bike'), { say: '', acts: [{ code: 'KeyE', label: 'Get on the bike', hold: false }] });
assert.deepEqual(readHint('E · get off · R · ring').acts.map((a) => [a.code, a.label]), [['KeyE', 'Get off'], ['KeyR', 'Ring']]);
assert.deepEqual(readHint('F · get out · E · horn (twice: its tune)').acts.map((a) => [a.code, a.label]), [['KeyF', 'Get out'], ['KeyE', 'Horn (twice: its tune)']]);
assert.deepEqual(readHint('No room to get out here · hold F: back onto the street'), { say: 'No room to get out here', acts: [{ code: 'KeyF', label: 'Hold: back onto the street', hold: true }] });
assert.deepEqual(readHint('hold Space: shoot · let go and it flies · E · leave the ice'), { say: 'Let go and it flies', acts: [{ code: 'Space', label: 'Hold: shoot', hold: true }, { code: 'KeyE', label: 'Leave the ice', hold: false }] });
assert.deepEqual(readHint('Space · five more shots · E · leave the ice').acts.map((a) => [a.code, a.label]), [['Space', 'Five more shots'], ['KeyE', 'Leave the ice']]);
assert.deepEqual(readHint('The campus ends here'), { say: 'The campus ends here', acts: [] });
for (const m of DRIVABLE.map((b) => modelOf(b, 0))) { const h = readHint(m.hint); assert.ok(!h.say && h.acts.length === 1 && h.acts[0].code === 'KeyF' && /^Drive the [A-Z]/.test(h.acts[0].label) && h.acts[0].label.length < 34, `a button for every car: ${m.hint}`); }
// every line in the source that names a key
const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(path.join(dir, f.name)) : f.name.endsWith('.js') && f.name !== 'touch.js' ? [path.join(dir, f.name)] : []));
let lines = 0;
for (const f of files(path.join(ROOT, 'src'))) for (const m of fs.readFileSync(f, 'utf8').matchAll(/(['`])((?:[ERFH] · |[^'`\n]* · (?:[ERFH] · |[ERFH] |hold [ERFH]: |[ERFH]: ))(?:(?!\1).)+)\1/g)) {
  if (process.argv.includes('--lines')) console.log(path.basename(f), '|', m[2]);
  const text = m[2].replace(/\$\{[^}]*\}/g, 'say something'), h = readHint(text); lines++;
  assert.ok(h.acts.length || !h.say || /tap/i.test(h.say), `${path.basename(f)}: "${text}" gives nothing to press`);
  for (const w of [h.say, ...h.acts.map((a) => a.label)]) assert.ok(!/\b(E|R|F|W|Shift|Space|Tab|Esc)\b|[↑↓←→]/.test(w), `${path.basename(f)}: "${w}" speaks of a key`);
}
assert.ok(lines >= 10, `only ${lines} lines found: did the hints change their form?`);

// ---- the layer, over a page that is only as much of one as it needs
class Node extends EventTarget {
  constructor(tag = 'div') {
    super(); this.tag = tag; this.children = []; this.style = {}; this.attrs = {}; this.hidden = false; const set = new Set();
    this.classList = { add: (c) => set.add(c), remove: (c) => set.delete(c), contains: (c) => set.has(c), toggle: (c, on) => (on ? set.add(c) : set.delete(c)) };
  }
  setAttribute(k, v) { this.attrs[k] = v; }
  append(...l) { for (const n of l) { n.parentNode = this; this.children.push(n); } }
  replaceChildren(...l) { this.children = []; this.append(...l); }
  setPointerCapture() {}
}
const ev = (type, o = {}) => Object.assign(new Event(type, { cancelable: true }), { pointerType: 'touch', pointerId: 1, clientX: 0, clientY: 0, ...o });
function world({ coarse = false } = {}) {
  const doc = new Node(), win = new EventTarget(), canvas = new Node(), said = [], keys = []; doc.body = new Node('body'); doc.createElement = (t) => new Node(t); doc.getElementById = () => null; doc.hidden = false;
  let now = 0; Object.assign(win, { innerWidth: 800, innerHeight: 400, performance: { now: () => now }, matchMedia: () => ({ matches: coarse }), KeyboardEvent: class extends Event { constructor(t, o) { super(t, o); this.code = o.code; } } });
  for (const t of ['keydown', 'keyup']) doc.body.addEventListener(t, (e) => keys.push(`${t}:${e.code}`));
  const player = { hint: '', flying: false, car: false, canFly: false, rideState: 0, indoors: false, stick: null, yaw: 0, zoom: 1, steer(s) { this.stick = s && { ...s }; }, turn(a, b, itself) { this.yaw += a; said.push(itself ? 'follow' : 'look'); }, zoomBy(f) { this.zoom *= f; }, hold(c, d) { keys.push(`${d ? 'hold' : 'let'}:${c}`); } };
  let shut = false; const store = new Map(), storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  const touch = createTouch({ player, canvas, shut: () => shut, doc, win, storage }), root = doc.body.children.at(-1), side = root.children.at(-1);
  return { doc, win, canvas, player, touch, keys, said, root, more: side.children[0], acts: side.children[1], shut: (v) => { shut = v; }, pass: (ms) => { now += ms; } };
}
{ // walking and looking at once, and two fingers that zoom
  const w = world(); assert.equal(w.touch.on, false, 'a computer sees nothing of it');
  w.canvas.dispatchEvent(ev('pointerdown', { clientX: 100, clientY: 300 })); assert.ok(w.touch.on && w.doc.body.classList.contains('touch'));
  w.canvas.dispatchEvent(ev('pointermove', { clientX: 100, clientY: 300 - TOUCH.radius })); assert.ok(w.player.stick.y > 0.99);
  w.canvas.dispatchEvent(ev('pointerdown', { pointerId: 2, clientX: 600, clientY: 200 })); w.canvas.dispatchEvent(ev('pointermove', { pointerId: 2, clientX: 500, clientY: 200 }));
  assert.ok(w.player.yaw > 0 && w.player.stick.y > 0.99, 'the second thumb looks, the first walks on');
  w.canvas.dispatchEvent(ev('pointerdown', { pointerId: 3, clientX: 600, clientY: 200 })); const yaw = w.player.yaw; w.canvas.dispatchEvent(ev('pointermove', { pointerId: 3, clientX: 700, clientY: 200 }));
  assert.ok(w.player.zoom < 1 && w.player.yaw === yaw, 'fingers that part bring him closer and turn nothing');
  w.canvas.dispatchEvent(ev('pointerup', { clientX: 100, clientY: 200 })); assert.equal(w.player.stick, null, 'let go: he stands');
}
{ // one thumb: the view follows, but not right after somebody has looked
  const w = world({ coarse: true }); assert.ok(w.touch.on, 'on a phone it is there from the start');
  w.canvas.dispatchEvent(ev('pointerdown', { clientX: 100, clientY: 300 })); w.canvas.dispatchEvent(ev('pointermove', { clientX: 160, clientY: 300 }));
  w.touch.update(0.1); assert.deepEqual(w.said, ['follow']); assert.ok(w.player.yaw < 0, 'to the right');
  w.canvas.dispatchEvent(ev('pointerdown', { pointerId: 2, clientX: 600, clientY: 200 })); w.canvas.dispatchEvent(ev('pointermove', { pointerId: 2, clientX: 610, clientY: 200 })); w.canvas.dispatchEvent(ev('pointerup', { pointerId: 2 }));
  w.said.length = 0; w.touch.update(0.1); assert.deepEqual(w.said, []); w.touch.update(TOUCH.swingWait + 0.1); assert.deepEqual(w.said, ['follow']);
}
{ // buttons: the same key; what is held is let go of
  const w = world({ coarse: true }); w.player.hint = 'E · get off · R · ring'; w.touch.update(0.02); assert.equal(w.acts.children.length, 2);
  const [off, bell] = w.acts.children; bell.dispatchEvent(ev('pointerdown')); bell.dispatchEvent(ev('pointerup')); bell.dispatchEvent(ev('lostpointercapture')); assert.deepEqual(w.keys, ['keydown:KeyR', 'keyup:KeyR'], 'once down, once up');
  off.dispatchEvent(ev('pointerdown')); w.player.hint = 'E · get on the bike'; w.touch.update(0.02); assert.equal(w.keys.at(-1), 'keyup:KeyE', 'the button went under the finger: the key does not hang'); assert.equal(w.acts.children.length, 1);
  w.player.hint = ''; w.touch.update(0.02); assert.equal(w.acts.children.length, 0);
  // a clock in the line: the words change every second, the button stays the one it was, also under a finger
  w.player.hint = '0:05 · 320 m to go · E · back to the landing'; w.touch.update(0.02); const back = w.acts.children[0]; back.dispatchEvent(ev('pointerdown')); const n = w.keys.length;
  w.player.hint = '0:06 · 320 m to go · E · back to the landing'; w.touch.update(0.02); assert.ok(w.acts.children[0] === back && w.keys.length === n, 'the same button, still held'); back.dispatchEvent(ev('pointerup')); assert.equal(w.keys.at(-1), 'keyup:KeyE');
  w.player.hint = ''; w.touch.update(0.02); assert.equal(w.acts.children.length, 0);
  w.player.car = true; w.player.rideState = 5; w.touch.update(0.02); assert.equal(w.acts.children[0].textContent, 'Get out', 'on the road too');
  { // the car that flies: a button to take off, then up and down
    let rose = 0; w.player.car = { flies: true, aloft: false, rise(now) { rose += now ? 1 : 0; } }; w.touch.update(0.02); assert.deepEqual(w.more.children.map((b) => b.textContent), ['Fly']);
    w.more.children[0].press(); w.more.children[0].release(); assert.equal(rose, 1, 'one tap and it takes off');
    w.player.car.aloft = true; w.touch.update(0.02); assert.equal(w.more.children.length, 2, 'up and down');
    const out = readHint('F · get out · E · horn (twice: its tune) · Space twice · fly'); assert.ok(!out.say && out.acts.length === 2); assert.equal(readHint('Space · up · Shift · down, and land').say, '');
  }
  w.player.car = false; w.player.rideState = 0; w.touch.update(0.02); assert.deepEqual(w.more.children.map((b) => b.textContent), ['Jump']); w.player.hint = 'hold Space: shoot'; w.touch.update(0.02); assert.equal(w.more.children.length, 0, 'on the ice Space is the shot'); w.player.hint = '';
  w.player.canFly = true; w.touch.update(0.02); assert.deepEqual(w.more.children.map((b) => b.textContent), ['Jump', 'Fly']);
  w.player.flying = true; w.touch.update(0.02); const up = w.more.children[0]; up.dispatchEvent(ev('pointerdown')); assert.equal(w.keys.at(-1), 'hold:Space');
  w.shut(true); w.touch.update(0.02); assert.ok(w.root.hidden && w.keys.at(-1) === 'let:Space', 'the menu opens: nothing stays pressed'); w.shut(false); w.touch.update(0.02); assert.ok(!w.root.hidden);
}
{ // the shot (src/arena/shoot-view.js): the thumb that holds the button turns the view too, the other one walks; letting go is the key let go of, once
  const w = world({ coarse: true }); w.player.hint = 'hold Space: shoot · let go and it flies · E · leave the ice'; w.touch.update(0.02); const [shoot, leave] = w.acts.children; assert.deepEqual([shoot.textContent, leave.textContent], ['Hold: shoot', 'Leave the ice']);
  shoot.dispatchEvent(ev('pointermove', { clientX: 90 })); assert.equal(w.player.yaw, 0, 'a finger that passes over it turns nothing'); shoot.dispatchEvent(ev('pointerdown', { pointerId: 4, clientX: 700, clientY: 300 })); shoot.dispatchEvent(ev('pointermove', { pointerId: 4, clientX: 650, clientY: 300 })); assert.ok(w.player.yaw > 0 && w.keys.length === 1);
  w.touch.update(0.02); assert.deepEqual(w.keys, ['keydown:Space'], 'it stays down'); shoot.dispatchEvent(ev('pointerup', { pointerId: 4 })); shoot.dispatchEvent(ev('lostpointercapture', { pointerId: 4 })); assert.deepEqual(w.keys, ['keydown:Space', 'keyup:Space']);
  // another finger on the same button: neither its place nor its going away counts, only the one that began
  shoot.dispatchEvent(ev('pointerdown', { pointerId: 5, clientX: 700, clientY: 300 })); const held = w.player.yaw; shoot.dispatchEvent(ev('pointerdown', { pointerId: 6, clientX: 640, clientY: 300 })); shoot.dispatchEvent(ev('pointermove', { pointerId: 6, clientX: 600, clientY: 300 })); assert.equal(w.player.yaw, held, 'the second finger aims at nothing');
  shoot.dispatchEvent(ev('pointerup', { pointerId: 6 })); shoot.dispatchEvent(ev('lostpointercapture', { pointerId: 6 })); assert.equal(w.keys.length, 3, 'nor does it let go'); shoot.dispatchEvent(ev('pointermove', { pointerId: 5, clientX: 690, clientY: 300 })); assert.ok(Math.abs(w.player.yaw - held - 10 * TOUCH.look) < 1e-9, 'the first one goes on from its own place');
  shoot.dispatchEvent(ev('pointerup', { pointerId: 5 })); assert.equal(w.keys.at(-1), 'keyup:Space'); shoot.dispatchEvent(ev('pointerdown', { pointerId: 7 })); shoot.dispatchEvent(ev('pointerup', { pointerId: 7 })); assert.equal(w.keys.length, 6, 'and the next finger is heard again');
  shoot.hasPointerCapture = () => false; shoot.dispatchEvent(ev('pointerdown', { pointerId: 8 })); shoot.dispatchEvent(ev('pointerdown', { pointerId: 9 })); shoot.dispatchEvent(ev('pointerup', { pointerId: 9 })); assert.deepEqual([w.keys.length, w.keys.at(-1)], [8, 'keyup:Space'], 'a finger that the browser has lost does not hold the button for good');
  leave.dispatchEvent(ev('pointerdown', { clientX: 5 })); const yaw = w.player.yaw; leave.dispatchEvent(ev('pointermove', { clientX: 50 })); assert.equal(w.player.yaw, yaw, 'no other button does that');
}
{ // a key or a mouse takes over; the mouse that a finger sends behind itself does not
  const w = world({ coarse: true }); w.win.dispatchEvent(ev('pointerdown')); w.pass(100); w.win.dispatchEvent(ev('pointermove', { pointerType: 'mouse' })); assert.ok(w.touch.on);
  w.pass(TOUCH.mouse + 1); w.win.dispatchEvent(ev('pointermove', { pointerType: 'mouse' })); assert.ok(!w.touch.on && !w.doc.body.classList.contains('touch') && w.root.hidden);
  w.win.dispatchEvent(ev('pointerdown')); assert.ok(w.touch.on, 'and back');
}
console.log(`touch: the stick, ${lines} hints of the source, the layer and its buttons: all right`);
