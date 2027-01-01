// The photo mode: T, or "Take a picture" in the menu. The lens can be turned round the player, moved up to 12 m away from them and zoomed; hour, pose, turn
// and character are chosen, and the shape of the picture. The shutter draws the same view anew in the size of the quality preset (2560 x 1440 on high)
// and makes a card of it with the name of the place and the credits, to be saved, copied or shared. Nothing leaves the browser by itself.
//
//   const photo = createPhotoMode({ ctx, systems, passport, ready, size, usual, settled })      src/main.js
//     size({ width, height } or null)   the world is drawn in that size from now on; null: as the window has it (resize() there)
//     usual()                           the upright angle of the usual view in this window (degrees)
//     settled()                         slow pictures so far said nothing about the game
//   photo.update(dt)      after player.update() and before the insides: takes the camera         photo.drawn(canvas)   after the last pass, while a shot is on
//   photo.open(), .close(), .shoot(), .isOpen, .phase, .made        for the menu, the tests and the console
//
// HOW A PICTURE IS TAKEN. The drawing buffer is only good until the task that drew it is over, so the copy is made in drawn(). Two pictures are drawn in the
// large size: the first fills what the second mirrors (wet streets, the glow of lamps; src/picture.js empties both when the size changes). A dark sheet hides
// the canvas meanwhile. Where the graphics card has no room for it, the next smaller size is tried, once; where it gives up altogether the next visit begins smaller.
//
// WHAT IT LEAVES BEHIND: nothing. close() puts back the lens, the hour, how fast the day goes, the pose and the way the player stood, whichever way it
// was closed, also when the graphics are taken away. The view offset is never touched (the insides need it): "Aside" turns the lens instead. While it is
// open src/main.js writes nothing into the passport, today or the records, so turning the clock wins nothing. The world goes on moving.
// Nothing is made before it is opened for the first time, and while it is shut update() is one comparison.
import './photo-mode.css';
import { CHARACTER_POSES, lensRoom } from './character.js';
import { toWorld } from './frame.js';
import { clockText, sayOver } from './here.js';
import { NAMES } from './overview-places.js';
import { STRETCHES } from './passport-places.js';
import { TITLE, cardFacts, drawCard, fileName, fontReady, layout, measureOn, toFile } from './photo-card.js';
import { LENS, SHAPES, asideAngle, frameOf, keepLens, shotFov, shotSize, smaller } from './photo-lens.js';
import { KENMORE_LNGLAT, STOPS } from './transit-data.js';
import { edge } from './world-edge.js';

export const PHOTO = {
  key: 'KeyT',
  speed: 2.5, slow: 0.8,       // m/s the lens moves with W A S D Q E, and with Shift
  look: 0.0024,                // rad a px of a mouse that drags, as in the game; a finger: 0.0062 and 0.0046 (src/touch.js)
  finger: [0.0062, 0.0046], keys: 1.1, // rad/s for the arrows
  pan: 0.004,                  // m a px and a metre of distance, for two fingers that move together
  pitch: [-0.45, 1.4],         // rad, as in src/player.js
  step: 1.25,                  // one press of nearer or farther
  eye: 1.45,                   // m over the feet: what the lens turns round (src/player.js)
  clear: [1.6, 1.2],           // m: who stands in the lens' way melts, up to so far before the player and never farther than that from the lens
  selfie: { distance: 1.3, fov: 50, pitch: 0.03, pose: 'wave', wide: 1.2 }, // wide: the least width to height with room for the arm; an upright picture would cut it off
};
/** What the player can do with their arms: those of CHARACTER_POSES that make sense here. The first is how they stand anyway. */
const POSES = [['auto', 'Stand'], ['wait', 'Relax'], ['phone', 'Phone'], ['wave', 'Wave'], ['cheer', 'Cheer'], ['clap', 'Clap'], ['point', 'Point'], ['cross', 'Sit']];
const LASTS = new Set(['cross', 'phone']); // gestures that go on until the player ends them (src/gestures.js): marked when the page opens
const HELD = 'campus-photo-size'; // 'trying:high' while a picture is being taken: the page went under it if that is still there at the next visit; 'most:medium' from then on
const PASS = new Set(['KeyX', 'KeyP', 'F3']); // sound, wet streets, numbers: as in the game
const MOVE = { KeyA: [-1, 0, 0], KeyD: [1, 0, 0], KeyW: [0, 0, 1], KeyS: [0, 0, -1], KeyQ: [0, -1, 0], KeyE: [0, 1, 0] }, LOOK = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const RAD = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const el = (tag, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;

export function createPhotoMode({ ctx, systems, passport, ready, size, usual, settled = () => {}, store }) {
  if (store === undefined) try { store = globalThis.localStorage; } catch { store = null; } // (denied: the mere question throws)
  const { camera, player, clock, renderer } = ctx, win = globalThis;
  let root = null, open = false, was = null, bare = false;
  // the lens: round the player, moved away by `off`, zoomed to `fov` (degrees), looking past them by `aside` (-1 to 1); how far they are turned (rad); the pose, null: none chosen
  const view = { yaw: 0, pitch: 0, distance: 5 }, off = { x: 0, y: 0, z: 0 }, last = { x: 0, y: 0, z: 0 }, want = { x: 0, y: 0, z: 0 }, held = new Set();
  let fov = 60, aside = 0, turned = 0, pose = null, shape = null, real = 5;
  // the shot: 0 none, 1 asked for, 2 the sheet is on, 3 the first picture in its size, 4 the second one, 5 it is copied
  let phase = 0, plan = null, made = null, named = true, dressing = 0;
  const keep = { get: () => { try { return store?.getItem(HELD) ?? ''; } catch { return ''; } }, set: (v) => { try { if (v) store?.setItem(HELD, v); else store?.removeItem(HELD); } catch { /* private window */ } } };
  const ORDER = ['low', 'medium', 'high', 'ultra'], least = (a, b) => ORDER[Math.min(ORDER.indexOf(a), ORDER.indexOf(b))];
  let most = 'ultra'; // the largest that works here
  { const [how, name] = keep.get().split(':'); if (how === 'most' && ORDER.includes(name)) most = name; else if (how === 'trying' && ORDER.includes(name)) { most = smaller(name) ?? 'low'; keep.set(`most:${most}`); } }
  const ratio = () => SHAPES.find((s) => s.id === shape).ratio, window_ = () => Math.max(1, win.innerWidth) / Math.max(1, win.innerHeight), onFoot = () => player.rideState === 0 && !player.flying && !player.fallen;
  const phone = () => document.body.classList.contains('touch');

  // ---- the page --------------------------------------------------------------------------------------------------------------------
  const P = {}; // its parts
  function button(cls, text, act, key = '', name = '') {
    const b = el('button', cls); b.type = 'button'; if (text) b.append(el('span', '', text)); if (key) { const k = el('kbd', '', key); k.setAttribute('aria-hidden', 'true'); b.append(k); }
    if (name) b.setAttribute('aria-label', name); b.onclick = act; return b;
  }
  /** A line to slide on, with what it says now at its end. */
  function slider(name, min, max, set, say) {
    const l = el('label', 'slide'), i = el('input'), o = el('output'); Object.assign(i, { type: 'range', min, max, step: 'any' }); i.setAttribute('aria-label', name);
    i.show = (v) => { i.value = v; i.style.setProperty('--v', `${((v - min) / (max - min)) * 100}%`); o.textContent = say(v); i.setAttribute('aria-valuetext', o.textContent); };
    i.oninput = () => { const v = Number(i.value); set(v); i.show(v); }; i.step1 = (max - min) / 40;
    l.append(el('span', '', name), i, o); return Object.assign(l, { input: i });
  }
  /** A few words side by side, one of them chosen. */
  function pick(name, list, set) {
    const f = el('fieldset', 'pick'), row = el('div'); f.append(el('legend', '', name), row);
    f.inputs = list.map(([id, text]) => { const l = el('label'), i = el('input'); Object.assign(i, { type: 'radio', name: `photo-${name.toLowerCase()}`, value: id }); i.onchange = () => { if (i.checked) set(id); }; l.append(i, el('span', '', text)); row.append(l); return i; });
    f.show = (id) => { for (const i of f.inputs) i.checked = i.value === id; }; return f;
  }
  const wide = () => Math.max(LENS.fov[1], usual()), tan = (f) => Math.tan((f * RAD) / 2);
  const zoomOf = (f) => Math.log(tan(f) / tan(wide())) / Math.log(tan(LENS.fov[0]) / tan(wide())), fovOf = (z) => (2 * Math.atan(tan(wide()) * (tan(LENS.fov[0]) / tan(wide())) ** z)) / RAD;
  function build() {
    root = el('div'); root.id = 'photo'; root.hidden = true; root.tabIndex = -1; root.setAttribute('role', 'region'); root.setAttribute('aria-label', 'Take a picture');
    P.ground = el('div', 'ground'); P.cut = el('div', 'cut'); P.shade = el('div', 'shade'); P.sheet = el('div', 'sheet');
    const panel = P.panel = el('section', 'panel'), body = el('div', 'body'), tabs = P.tabs = el('div', 'tabs');
    P.time = slider('Time', 0, 23.98, (v) => clock.setHours(v), (v) => clockText(v)); P.zoom = slider('Zoom', 0, 1, (v) => { fov = fovOf(v); }, (v) => `${(tan(usual()) / tan(fovOf(v))).toFixed(1)}×`);
    P.aside = slider('Aside', -1, 1, (v) => { aside = Math.abs(v) < 0.04 ? 0 : v; }, (v) => (Math.abs(v) < 0.04 ? 'middle' : v < 0 ? 'left' : 'right')); P.turn = slider('Turn', -180, 180, (v) => { turned = v * RAD; face(); }, (v) => `${Math.round(v)}°`);
    P.pose = pick('Pose', POSES.filter(([id]) => CHARACTER_POSES.includes(id)), strike); P.shape = pick('Shape', SHAPES.map((s) => [s.id, s.name]), (id) => { shape = id; bands(); });
    P.why = el('p', 'note', 'Poses are for who stands on their own feet.');
    const part = (id, ...what) => { const g = el('div', 'group'); g.dataset.tab = id; g.append(...what); return g; };
    body.append(part('lens', P.time, P.zoom, P.aside), part('pose', P.pose, P.turn, P.why), part('shape', P.shape));
    for (const [id, text] of [['lens', 'Lens'], ['pose', 'Pose'], ['shape', 'Shape']]) { const b = button('', text, () => tab(id)); b.dataset.for = id; tabs.append(b); }
    P.self = button('', 'Selfie', selfie); P.who = button('', 'Character', dressUp, 'C', 'Change character'); P.hide = button('', 'Hide all', () => strip(true), 'H', 'Hide everything but the picture');
    P.foot = el('div', 'foot'); P.foot.append(P.self, P.who, P.hide); P.back = button('back', 'Back', () => close(), 'Esc');
    P.tell = el('p', 'note tell', ''); P.title = el('h2', '', 'Take a picture');
    panel.append(P.title, P.tell, body, tabs, P.foot, P.back);
    P.near = el('div', 'near'); P.in = button('', '', () => step(-1), '', 'Nearer'); P.in.innerHTML = icon('M12 5v14M5 12h14'); P.out = button('', '', () => step(1), '', 'Farther away'); P.out.innerHTML = icon('M5 12h14'); P.near.append(P.in, P.out);
    P.shutter = button('shutter', 'Take the picture', shoot, 'Space', 'Take the picture');
    P.veil = el('div', 'veil'); P.heard = el('p', 'heard'); P.heard.setAttribute('role', 'status');
    // the finished card
    const done = P.done = el('section', 'done'); done.hidden = true; done.setAttribute('aria-label', 'Your picture'); P.look = el('div', 'look'); const side = el('div', 'side');
    P.switch = button('switch', '', () => { named = !named; P.switch.setAttribute('aria-checked', String(named)); compose(); }); P.switch.setAttribute('role', 'switch'); P.switch.setAttribute('aria-checked', 'true'); P.switch.append(el('i'), el('span', '', 'Name of the place'));
    P.share = button('', 'Share', share); P.save = button('', 'Save', save); P.copy = button('', 'Copy', copy); P.do = el('div', 'do'); P.do.append(P.share, P.save, P.copy);
    P.again = button('', 'Another one', again, 'Esc'); P.over = button('', 'Back to the game', () => close(), 'T'); const foot = el('div', 'foot'); foot.append(P.again, P.over);
    side.append(el('h2', '', 'Your picture'), P.do, P.switch, foot); done.append(P.look, side);
    root.append(P.ground, P.cut, P.shade, panel, P.near, P.shutter, done, P.veil, P.heard); document.body.append(root);
    tab('lens'); pointers(); win.addEventListener('resize', () => { if (open) bands(); });
  }
  function tab(id) { root.dataset.tab = id; for (const b of P.tabs.children) b.setAttribute('aria-pressed', String(b.dataset.for === id)); }
  /** Everything but the picture goes, or comes back. */
  function strip(on) { if (!open || bare === on) return; bare = on; root.classList.toggle('bare', on); if (on) { root.focus({ preventScroll: true }); sayOver(phone() ? 'Tap the picture and the buttons are back' : 'H, or a click, and the buttons are back'); } }
  /** The dark over what does not get into the picture. */
  function bands() { const f = frameOf(win.innerWidth, win.innerHeight, ratio()), s = P.cut.style; s.left = `${f.x}px`; s.top = `${f.y}px`; s.width = `${f.width}px`; s.height = `${f.height}px`; }
  /** Every control says what is so now. */
  function sync() {
    const foot = onFoot(); P.time.input.show(clock.hours); P.zoom.input.show(zoomOf(fov)); P.aside.input.show(aside); P.turn.input.show(turned / RAD); P.pose.show(pose ?? (LASTS.has(player.character?.poseName) ? player.character.poseName : 'auto')); P.shape.show(shape);
    P.pose.hidden = !foot; P.turn.hidden = !foot || onSeat(); P.why.hidden = foot; P.tell.textContent = phone() ? 'Drag to look, pinch to come nearer.' : player.indoors ? 'Drag to look, wheel to come nearer.' : 'Drag to look, wheel to come nearer. W A S D and Q E move the lens.';
  }

  // ---- what is chosen ----------------------------------------------------------------------------------------------------------------
  const onSeat = () => !!systems.gestures?.chair; // (on a bench one does not turn round: src/sit.js)
  const face = () => { if (onFoot() && !onSeat()) player.yaw = was.yaw + turned; };
  /** The pose; 'auto': none. What somebody else has the player do meanwhile (a wave back) is what they go back to: update(). */
  function strike(id) {
    const c = player.character; if (!c || !onFoot()) return;
    if (id === 'cross' && c.poseName !== 'cross') { const why = systems.gestures?.sits() ?? ''; if (why) { sync(); sayOver(why); return; } }
    if (pose === null) was.pose = c.poseName;
    pose = id === 'auto' ? null : id; if (pose === null) was.pose = 'auto'; const sat = onSeat(); player.setPose(id); if (onSeat() !== sat) { if (sat) face(); sync(); }
  }
  /** Is there room for the lens at arm's length on that side? (Outdoors; rooms are wide enough, and their walls stop the boom.) */
  const roomAt = (yaw) => { const p = player.position; for (let s = 0.4; s <= PHOTO.selfie.distance + 0.5; s += 0.2) if (ctx.collision.pointInSolid?.(p.x + Math.sin(yaw) * s, p.y + PHOTO.eye, p.z + Math.cos(yaw) * s)) return false; return true; };
  /** At arm's length before the player, who looks into the lens. The view stays the one they had chosen, or the nearest with room for it; only who sits on a bike cannot turn round. */
  function selfie() {
    const S = PHOTO.selfie; off.x = off.y = off.z = 0; view.distance = S.distance; view.pitch = S.pitch; fov = S.fov;
    if (onFoot() && !onSeat()) { if (!player.indoors) view.yaw = wrap([0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.7, -1.7, 2.3, -2.3, Math.PI].map((a) => view.yaw + a).find(roomAt) ?? view.yaw); turned = wrap(view.yaw + Math.PI - was.yaw); face(); strike(Math.min(ratio(), window_()) >= S.wide ? S.pose : 'auto'); } else view.yaw = player.yaw + Math.PI;
    sync();
  }
  function dressUp() { Promise.resolve(player.nextCharacter()).catch(() => {}); }
  /** Nearer (-1) or farther (1). Where a wall already stands behind the lens "nearer" begins from there. */
  function step(way, k = PHOTO.step) { view.distance = clamp(way < 0 ? Math.min(view.distance, real + 0.05) / k : view.distance * k, LENS.near, LENS.far); }
  function look(yaw, pitch) { view.yaw = wrap(view.yaw + yaw); view.pitch = clamp(view.pitch + pitch, ...PHOTO.pitch); }

  // ---- the hand on the picture ---------------------------------------------------------------------------------------------------------
  function pointers() {
    const down = new Map(), g = P.ground; let far = 0, apart = 0;
    const gap = () => { const [a, b] = down.values(); return Math.hypot(a.x - b.x, a.y - b.y); };
    g.addEventListener('pointerdown', (e) => { if (e.button > 2) return; try { g.setPointerCapture(e.pointerId); } catch { /* gone already */ } if (!down.size) far = 0; down.set(e.pointerId, { x: e.clientX, y: e.clientY }); apart = down.size === 2 ? gap() : 0; g.classList.add('held'); });
    g.addEventListener('pointermove', (e) => {
      const p = down.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; far += Math.hypot(dx, dy); if (far > 6) root.classList.add('moved');
      if (down.size === 2) { // together: the lens goes along; apart: nearer
        const now = gap(); if (apart > 20 && now > 20) step(-1, now / apart); apart = now;
        const k = (PHOTO.pan * view.distance) / 2, s = Math.sin(view.yaw), c = Math.cos(view.yaw); if (!player.indoors) { off.x -= dx * k * c; off.z += dx * k * s; off.y += dy * k; } return;
      }
      if (down.size > 2) return; const slow = Math.min(1, tan(fov) / tan(60)) * (player.lookSpeed ?? 1), [x, y] = e.pointerType === 'mouse' ? [PHOTO.look, PHOTO.look] : PHOTO.finger; look(-dx * x * slow, dy * y * slow);
    });
    const up = (e) => { if (!down.delete(e.pointerId)) return; apart = down.size === 2 ? gap() : 0; if (down.size) return; g.classList.remove('held'); if (e.type === 'pointerup' && far < 8 && bare) strip(false); };
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) g.addEventListener(t, up);
    g.addEventListener('contextmenu', (e) => e.preventDefault());
    g.addEventListener('wheel', (e) => { e.preventDefault(); const k = Math.exp(clamp(e.deltaMode === 1 ? Math.abs(e.deltaY) * 16 : Math.abs(e.deltaY), 0, 300) * 0.0012); step(e.deltaY < 0 ? -1 : 1, k); }, { passive: false });
  }

  // ---- open, shut ----------------------------------------------------------------------------------------------------------------------
  /** Why there is no picture now, or ''. */
  function refusal() {
    if (player.car) return 'Get out of the car first, then take a picture.';
    if (systems.ride?.on) return 'Get off the trolley first, then take a picture.';
    if (player.flyingFast) return 'Too fast for a picture. Slow down first.';
    if (!onFoot() && !player.flying && player.rideState !== 3 && player.rideState !== 6) return 'One moment, then take a picture.'; // (getting on a bike or off it)
    return '';
  }
  function show() {
    if (open || !ready()) return; const no = refusal(); if (no) { sayOver(no); return; } if (!root) build();
    const v = player.view; open = true; bare = false; phase = 0; pose = null; turned = 0; aside = 0; fov = usual(); held.clear(); off.x = off.y = off.z = 0; last.x = camera.position.x; last.y = camera.position.y; last.z = camera.position.z; shape ??= window_() < 1 ? 'tall' : 'wide';
    was = { locked: !!document.pointerLockElement, focus: document.activeElement, hours: clock.hours, rate: clock.rate, yaw: player.yaw, pose: 'auto', view: v, foot: onFoot(), room: lensRoom.value };
    player.release?.(); document.exitPointerLock?.(); clock.rate = 0; real = Math.hypot(camera.position.x - player.position.x, camera.position.y - player.position.y - PHOTO.eye, camera.position.z - player.position.z);
    view.yaw = v.yaw; view.pitch = v.pitch; view.distance = clamp(player.seesOut ? v.distance : Math.min(v.distance, real + 0.3), LENS.near, LENS.far); // (no farther than a wall lets it now; in first person `real` says nothing about walls)
    player.pose(view);
    root.className = ''; root.hidden = false; P.done.hidden = true; P.veil.classList.remove('on'); bands(); sync(); root.focus({ preventScroll: true });
  }
  /** Everything as it was. */
  function close({ lock = true } = {}) {
    if (!open) return; open = false; held.clear(); const shot = phase >= 3; phase = 0; free(plan?.paper); plan = null; if (shot) { try { size(null); } catch (e) { console.warn('photo:', e); } keep.set(most === 'ultra' ? '' : `most:${most}`); settled(); }
    if (pose !== null) player.setPose(!systems.gestures?.now && systems.gestures?.owns(was.pose) ? 'auto' : was.pose); pose = null; // (a gesture that a pose has ended stays over)
    if (was.foot && onFoot()) player.yaw = was.yaw;
    clock.rate = was.rate; if (clock.hours !== was.hours) { clock.setHours(was.hours); clock.hours = was.hours; } // (setHours turns the sun; to the last bit)
    lensRoom.value = was.room; camera.fov = usual(); camera.updateProjectionMatrix(); player.pose(null, was.view.yaw, was.view);
    drop(); root.hidden = true; root.className = ''; bare = false;
    const back = was.focus; if (back?.isConnected && back !== document.body) back.focus?.({ preventScroll: true }); else document.activeElement?.blur?.();
    if (was.locked && lock) try { player.lock?.(); } catch { /* refused: a click takes the mouse again */ } was = null;
  }

  // ---- every picture ---------------------------------------------------------------------------------------------------------------------
  const solid = (x, y, z) => { const p = player.position; return (y < p.y + 1.95 && y > p.y - 0.3 && Math.hypot(x - p.x, z - p.z) < 0.5) || !!ctx.collision.pointInSolid?.(x, y, z); }; // (nor in the player)
  const world = { player: { x: 0, y: 0, z: 0, feet: 0 }, ground: (x, z, from) => player.groundAt?.(x, z, from) ?? 0, inside: (x, z) => edge.inside(x, z), solid };
  function update(dt) {
    if (!open) return;
    if (phase === 1) phase = 2; else if (phase === 2) begin(); else if (phase === 3) phase = 4; else if (phase === 5) finish();
    const c = player.character; if (pose !== null && c && c.poseName !== pose && onFoot()) { was.pose = c.poseName; player.setPose(pose); } // (somebody greeted: that is over by itself, and gone when this is shut)
    if (held.size && !phase) { let x = 0, y = 0; for (const k of held) if (LOOK[k]) { x += LOOK[k][0]; y += LOOK[k][1]; } if (x || y) { const s = PHOTO.keys * dt * Math.min(1, tan(fov) / tan(60)); look(x * s, y * s); } }
    player.pose(view); // (it is there with the next picture)

    // the lens: player.update() has just put it at the end of its boom, before any wall
    const cam = camera.position, w = world.player, p = player.position; w.x = p.x; w.y = p.y + PHOTO.eye; w.z = p.z; w.feet = p.y; real = Math.hypot(cam.x - w.x, cam.y - w.y, cam.z - w.z);
    if (player.indoors) off.x = off.y = off.z = 0;
    else if (held.size && !phase) {
      let x = 0, y = 0, z = 0; for (const k of held) if (MOVE[k]) { x += MOVE[k][0]; y += MOVE[k][1]; z += MOVE[k][2]; }
      const l = Math.hypot(x, y, z), k = l ? ((held.has('ShiftLeft') || held.has('ShiftRight') ? PHOTO.slow : PHOTO.speed) * dt) / l : 0, yaw = camera.rotation.y, s = Math.sin(yaw), q = Math.cos(yaw);
      off.x += (x * q - z * s) * k; off.y += y * k; off.z += (-x * s - z * q) * k;
    }
    if (off.x || off.y || off.z) { want.x = cam.x + off.x; want.y = cam.y + off.y; want.z = cam.z + off.z; const at = keepLens(want, last, world, want); off.x = at.x - cam.x; off.y = at.y - cam.y; off.z = at.z - cam.z; cam.set(at.x, at.y, at.z); const C = player.cameraWay, n = C && !player.indoors ? C.nearest(C.room(cam.x, cam.y, cam.z, 0.8), camera.fov, camera.aspect) : camera.near; if (n < camera.near) { camera.near = n; camera.updateProjectionMatrix(); } }
    last.x = cam.x; last.y = cam.y; last.z = cam.z;
    const W = window_(), r = ratio(), f = phase === 3 || phase === 4 ? shotFov(fov, W, r) : fov; if (aside) camera.rotation.y += asideAngle(aside, fov, Math.min(W, r));
    if (camera.fov !== f) { camera.fov = f; camera.updateProjectionMatrix(); }
    lensRoom.value = clamp(Math.hypot(cam.x - w.x, cam.y - w.y, cam.z - w.z) - PHOTO.clear[0], 0, PHOTO.clear[1]);
  }

  // ---- the shot ------------------------------------------------------------------------------------------------------------------------------
  const facts = () => cardFacts({ x: player.position.x, y: player.position.y, z: player.position.z, inside: systems.interiors?.inside?.ref ?? '', hours: clock.hours, places: passport.places, found: (id) => passport.has('place', id), names: NAMES, stops: STOP, stretches: STRETCHES });
  const STOP = [...STOPS.map((s) => [s.sign, s.lnglat]), ['Kenmore', KENMORE_LNGLAT]].map(([name, at]) => { const [x, z] = toWorld(...at); return { name, x, z }; });
  const gl = () => renderer.getContext();
  function shoot() { if (!open || phase || made) return; plan = { preset: least(ctx.preset, most), again: false }; phase = 1; P.veil.classList.add('on'); ctx.sound?.play?.('camera-click'); }
  function begin() {
    plan.size = shotSize(plan.preset, shape, Math.min(renderer.capabilities.maxTextureSize, 16384)); plan.facts = facts(); plan.paper = el('canvas'); plan.paper.width = plan.size.width; plan.paper.height = plan.size.height;
    plan.ink = plan.paper.getContext('2d', { alpha: false }); keep.set(`trying:${plan.preset}`); settled(); for (let i = 0; i < 8 && gl().getError(); i++); // (what went wrong before is not ours)
    phase = 3; size(plan.size);
  }
  /** Right after the last pass, in the same task: afterwards the drawing buffer may be empty. */
  function drawn(canvas) {
    if (phase !== 4) return; phase = 5; const { width, height } = plan.size, g = gl(); plan.good = false;
    try {
      plan.good = !!plan.ink && !g.isContextLost() && canvas.width === width && canvas.height === height && g.drawingBufferWidth === width && g.drawingBufferHeight === height && !g.getError();
      if (plan.good) { plan.ink.drawImage(canvas, 0, 0); plan.good = !black(plan.paper); }
    } catch (e) { console.warn('photo:', e); plan.good = false; }
  }
  /** Not one light point: the graphics card had no room for it and did not say so. (The darkest night has a sky.) */
  function black(paper) { const s = el('canvas'); s.width = s.height = 16; const g = s.getContext('2d', { willReadFrequently: true }); g.drawImage(paper, 0, 0, 16, 16); const d = g.getImageData(0, 0, 16, 16).data; for (let i = 0; i < d.length; i++) if (i % 4 < 3 && d[i]) return false; return true; }
  function finish() {
    const p = plan;
    if (!p.good) { free(p.paper); const next = smaller(p.preset); if (next && !p.again) { most = next; plan = { preset: next, again: true }; begin(); return; } } // this very picture is already the smaller one's first
    phase = 0; size(null); keep.set(most === 'ultra' ? '' : `most:${most}`); settled(); plan = null; P.veil.classList.remove('on');
    if (!p.good) { sayOver('There was no room for the picture. Try a lower graphics setting.'); return; } develop(p.paper, p.facts);
  }

  // ---- the card --------------------------------------------------------------------------------------------------------------------------------
  const free = (c) => { if (c) c.width = c.height = 0; }; // (some browsers keep a canvas' memory for a while otherwise)
  function develop(paper, f) {
    made = { paper, facts: f, card: el('canvas'), file: null, url: '', turn: 0 }; root.classList.add('shown'); P.done.hidden = false; P.share.hidden = P.copy.hidden = true;
    P.look.style.setProperty('--ratio', paper.width / paper.height); P.heard.textContent = `Your picture: ${f.place}, ${f.time}`; compose(); (phone() ? P.share : P.save).focus({ preventScroll: true });
  }
  async function compose() {
    const m = made, n = ++m.turn; await fontReady(); if (made !== m || m.turn !== n) return; const { card, paper } = m; card.width = paper.width; card.height = paper.height; const g = card.getContext('2d', { alpha: false });
    drawCard(g, paper, layout({ width: card.width, height: card.height, frame: named, ...m.facts, measure: measureOn(g) })); if (!m.shown) { m.shown = true; P.look.replaceChildren(card); }
    m.file = null; let file; try { file = await toFile(card, fileName(m.facts)); } catch (e) { console.warn('photo:', e); if (made === m) sayOver('The picture could not be made. Try a lower graphics setting.'); return; } // (now, not on the click: share and copy want the click itself)
    if (made !== m || m.turn !== n) return; const old = m.url; m.file = file; m.url = URL.createObjectURL(file); if (old) URL.revokeObjectURL(old);
    const img = el('img'); img.src = m.url; img.alt = named ? `${m.facts.place}, ${m.facts.time}` : 'Your picture'; img.decode().then(() => { if (made === m && m.turn === n) P.look.replaceChildren(img); }, () => {}); // (a finger held on it saves it too)
    let can = false; try { can = !!navigator.canShare?.({ files: [file] }); } catch { /* no */ } const first = document.activeElement;
    P.share.hidden = !can; P.copy.hidden = !(globalThis.ClipboardItem && navigator.clipboard?.write); const big = can && phone() ? P.share : P.save; for (const b of [P.share, P.save]) b.classList.toggle('go', b === big);
    if (!root.contains(first) || first === root || first === P.share || first === P.save) big.focus({ preventScroll: true });
  }
  function drop() { const m = made; made = null; if (!m) return; m.turn = -1; if (m.url) setTimeout(() => URL.revokeObjectURL(m.url), 20000); free(m.paper); free(m.card); P.look.replaceChildren(); } // (a file that is still being saved)
  function again() { drop(); root.classList.remove('shown'); P.done.hidden = true; root.focus({ preventScroll: true }); }
  function save() { if (!made?.file) return; const a = el('a'); a.href = made.url; a.download = made.file.name; document.body.append(a); a.click(); a.remove(); sayOver('Saved with your downloads.'); }
  async function share() {
    if (!made?.file) return;
    try { await navigator.share({ files: [made.file], text: TITLE }); } catch (e) { if (e?.name !== 'AbortError') sayOver('Sharing did not work here. Save it instead.'); } // (they thought better of it: no word)
  }
  async function copy() { if (!made?.file) return; try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': made.file })]); sayOver('Picture copied.'); } catch { sayOver('Copying did not work here. Save it instead.'); } }

  // ---- keys -----------------------------------------------------------------------------------------------------------------------------------
  /** Everything one can stand on, from the top down; of a few words side by side only the chosen one. */
  const spots = () => { const l = []; const go = (e) => { for (const c of e.children) { if (c.hidden) continue; if (c.tagName === 'BUTTON' || (c.tagName === 'INPUT' && (c.type !== 'radio' || c.checked))) { if ((c.type === 'radio' ? c.parentNode : c).offsetParent !== null) l.push(c); } go(c); } }; go(root); return l; };
  const stand = (e) => { if (!e) return; e.focus({ preventScroll: true, focusVisible: true }); e.scrollIntoView?.({ block: 'nearest' }); };
  globalThis.addEventListener('keydown', (e) => {
    const plain = !e.ctrlKey && !e.metaKey && !e.altKey;
    if (!open) { if (e.code === PHOTO.key && plain && !e.repeat && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName ?? '') && ready()) { e.preventDefault(); e.stopImmediatePropagation(); show(); } return; }
    if (!plain || PASS.has(e.code)) return; e.stopImmediatePropagation(); const on = document.activeElement, inside = on !== root && root.contains(on), go = /^(Enter|NumpadEnter|Space)$/.test(e.code);
    if (e.code === PHOTO.key || e.code === 'Escape' || (e.code === 'Tab' && !e.shiftKey)) { e.preventDefault(); if (e.repeat || phase) return; if (e.code === 'Escape' && made) again(); else if (e.code === 'Escape' && bare) strip(false); else close(); return; }
    if (e.code === 'Tab') { e.preventDefault(); if (bare) strip(false); const l = spots(); stand(l[(l.indexOf(on) - 1 + l.length) % l.length]); return; }
    if (phase) { e.preventDefault(); return; }
    if (go && inside && on.tagName === 'BUTTON') { if (e.repeat) e.preventDefault(); return; }
    if (go) { e.preventDefault(); if (!e.repeat && !made) shoot(); return; }
    const arrow = LOOK[e.code];
    if (arrow && (inside || made)) { // up and down from one thing to the next; to the sides a line slides, words are chosen
      const l = spots(), i = l.indexOf(on), way = e.code === 'ArrowUp' || e.code === 'ArrowLeft' ? -1 : 1, side = e.code === 'ArrowLeft' || e.code === 'ArrowRight';
      if (side && on?.type === 'range') { e.preventDefault(); on.value = Number(on.value) + way * on.step1; on.oninput(); return; }
      if (side && on?.type === 'radio') return; e.preventDefault(); stand(l[(i + way + l.length) % l.length]); return;
    }
    if (made) return;
    if (arrow || MOVE[e.code] || /^Shift/.test(e.code)) { if (arrow) e.preventDefault(); held.add(e.code); return; }
    if (e.code === 'BracketLeft' || e.code === 'BracketRight') { clock.setHours(clock.hours + (e.code === 'BracketLeft' ? -1 : 1)); P.time.input.show(clock.hours); }
    else if (/^(Equal|NumpadAdd|Minus|NumpadSubtract)$/.test(e.code)) step(/^(Equal|NumpadAdd)$/.test(e.code) ? -1 : 1);
    else if (e.code === 'KeyH' && !e.repeat) strip(!bare); else if (e.code === 'KeyC' && !e.repeat) dressUp();
  }, { capture: true });
  globalThis.addEventListener('keyup', (e) => held.delete(e.code)); globalThis.addEventListener('blur', () => held.clear());
  // whatever else ends it: the page goes, the graphics are taken away, the menu lies over it
  globalThis.addEventListener('pagehide', () => close({ lock: false })); ctx.canvas?.addEventListener('webglcontextlost', () => { if (phase >= 3) most = smaller(plan.preset) ?? 'low'; close({ lock: false }); });
  const menu = document.getElementById('loading'); menu?.addEventListener('page', () => { if (open && !menu.hidden) close({ lock: false }); });

  return {
    open: show, close, update, drawn, shoot, selfie, again, step, strip,
    get isOpen() { return open; }, /** The hour of the world while another one is chosen for the picture; shut: null. */ get hours() { return was ? was.hours : null; }, get phase() { return phase; }, get made() { return made; }, get lens() { return { ...view, off: { ...off }, fov, aside, turned, pose, shape, most }; },
    /** For the tests: the same as the controls. */
    set({ hours, zoom, side, turn, stance, form, move, yaw, pitch, distance }) {
      if (!open) return; if (hours !== undefined) clock.setHours(hours); if (zoom !== undefined) fov = clamp(zoom, LENS.fov[0], wide()); if (side !== undefined) aside = clamp(side, -1, 1); if (turn !== undefined) { turned = turn; face(); }
      if (stance !== undefined) strike(stance); if (form !== undefined) { shape = form; bands(); } if (move) { off.x += move[0]; off.y += move[1]; off.z += move[2]; }
      if (yaw !== undefined) view.yaw = yaw; if (pitch !== undefined) view.pitch = clamp(pitch, ...PHOTO.pitch); if (distance !== undefined) view.distance = clamp(distance, LENS.near, LENS.far); sync();
    },
  };
}
