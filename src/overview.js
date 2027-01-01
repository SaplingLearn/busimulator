// The view from above: a button on the screen, or M, lifts the camera out of the player's back up to a slanted view of the campus.
// The mouse is free there; drag moves the view, the wheel or two fingers zoom, a click on a building or a sign says what it is, and
// from there one can go to it or have the way shown on the ground. The button, M or Escape bring the camera back down.
//
//   const overview = createOverview({ ctx, systems, passport, events, errands, ready })      src/main.js
//   overview.update(dt)   after player.update(): takes the camera         overview.aim(ctx.focus)   where traffic and people are
//   overview.light()      before dayNight.update(): the shadow box        overview.air(fog)         after it: haze begins farther off
//   overview.open(), .close(), .isOpen, .select(item), .go(item), .showWay(item), .places, .way         for tests and the console
//   overview.wayLine()    the line on the ground, made when it is first wanted; overview.addWalks(walks): the button "Walks" (src/walks/)
//
// The game goes on meanwhile (trams, cars, the clock): standing still would be more work. The player stands where he is, no key of
// his gets through. Traffic and people are simulated round him as ever, and move along when the view leaves him behind.
// What can be clicked and where one gets to: src/overview-places.js; the line on the ground: src/overview-way.js. Nothing of all
// this is made before the view is opened for the first time. While the camera stands still nothing is written and nothing allocated.
//
// Budget: from up here the walls' details, people and small things are beyond their distances anyway (src/culling.js), so the
// view costs less than a street. It is LOWEST m up at least, over the highest tower, and FARTHEST m from its aim at most.
import './overview.css';
import './walks/walks.css';
import * as THREE from 'three';
import { DRAW } from './traffic.js';
import { edge } from './world-edge.js';
import { createOverviewPlaces } from './overview-places.js';
import { cardLines, createFeet, createWayLine, wayTo } from './overview-way.js';
import { short } from './walk-times.js';
import { createMapPosts } from './map-posts.js';
import { createWalksPanel } from './walks/panel.js';

export const OVERVIEW = {
  key: 'KeyM',
  start: 330, nearest: 175, farthest: 620, // m from the camera to what it looks at
  tilt: [0.86, 1.0],        // rad downwards, near and far
  yaw: -0.14,               // rad: the avenue lies level in the picture, the river behind it
  up: 1.5, down: 1.3,       // s of the flight
  rate: 9,                  // 1/s: how fast the view follows the hand
  keys: 0.9,                // of its distance a second: how fast the arrow keys move it
  leash: 110,               // m: so far from the player's place the view may go before traffic and people come along
  shadow: 250, fades: [320, 370], // m: half the shadow box; from how far on shadows fade, and are gone: they cost half the picture again
  near: 4, high: 60,        // m: the near plane, once the camera is so high (or the ground's layers would flicker)
  click: 6,                 // px: less is a click, more a drag
  cars: 500,                // m from its aim: from farther off no cars are drawn, six pixels each and together a fifth of the picture
  layout: 0.14,             // s between two rounds of finding room for the signs while the view moves
};
const PLAYERS = new Set(['KeyE', 'KeyC', 'KeyF', 'Space', 'ShiftLeft', 'ShiftRight']); // the player's keys that mean nothing here
const PAN = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1] };
const ZOOM = { Equal: -1, NumpadAdd: -1, Minus: 1, NumpadSubtract: 1 };
const KIND_WORD = { stop: 'tram stop', building: 'building', place: 'passport', event: 'going on now', errand: 'errand', next: 'errand', bikes: 'bikes', walk: 'on the walk' };
const el = (tag, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (t) => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t;

export function createOverview({ ctx, systems, passport, events, errands, ready }) {
  const { camera, player, scene } = ctx, O = OVERVIEW, still = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  let P = null, way = null, walks = null, panel = null, feet = null, root = null, open = false, t = 0, goes = 0, last = 1; // t: 0 at the player's back .. 1 up here; goes: which way
  const at = { x: 0, z: 0, d: O.start }, to = { x: 0, z: 0, d: O.start }; // what the camera looks at and from how far; where the hand has put it
  const pos = new THREE.Vector3(), quat = new THREE.Quaternion(), euler = new THREE.Euler(0, 0, 0, 'YXZ'), from = new THREE.Vector3(), v = new THREE.Vector3();
  const hand = { x: 0, z: 0 }, ray = { x: 0, y: 0, z: 0 }, held = new Set();

  // ---- the button ------------------------------------------------------------------------------------------------------------
  const button = el('button'); button.id = 'overview-button'; button.type = 'button';
  const icon = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M2 5l5.3-2 5.4 2L18 3v12l-5.3 2-5.4-2L2 17zM7.3 3v12M12.7 5v12"/></svg>';
  button.innerHTML = `${icon}<span></span><kbd aria-hidden="true">M</kbd>`; button.setAttribute('aria-keyshortcuts', 'M');
  const word = button.querySelector('span'), veil = el('div'), note = el('div'), noteText = el('span'); veil.id = 'overview-veil'; note.id = 'overview-note'; note.setAttribute('role', 'status'); note.hidden = true; note.append(noteText);
  const label = () => { word.textContent = open ? 'Back down' : 'From above'; button.setAttribute('aria-expanded', open); };
  label(); button.onclick = () => { if (open) close(); else show(); };
  document.body.append(veil, note, button);
  const credit = document.getElementById('credit'), foot = () => document.body.style.setProperty('--foot', `${(credit?.offsetHeight ?? 30) + 14}px`); // (its lines break on a narrow screen)
  foot(); globalThis.addEventListener('resize', () => { foot(); dirty = true; });
  let noteGone = 0;
  function say(text) { clearTimeout(noteGone); note.hidden = !text; noteText.textContent = text; if (text) noteGone = setTimeout(() => { note.hidden = true; }, 4500); }

  // ---- the page over the picture -------------------------------------------------------------------------------------------------
  let surface = null, signs = null, card = null, tell = null, wayBox = null, you = null, hoverSign = null, zoomBox = null;
  let list = [], chosen = null, hovered = null, dirty = true, moved = false, waits = false, since = 0, seenAt = 0;
  const shown = new Map(); // id -> { it, e, w, h, x, y, on: 0 hidden, 1 sign, 2 ring }
  function build() {
    P = createOverviewPlaces({ ctx, systems, passport, events, errands }); wayLine();
    root = el('div'); root.id = 'overview'; root.hidden = true; root.tabIndex = -1; root.setAttribute('role', 'region'); root.setAttribute('aria-label', 'The campus from above');
    surface = el('div', 'ground'); signs = el('div', 'signs');
    tell = el('div', 'tell'); tell.append(el('span', '', matchMedia('(hover: none) and (pointer: coarse)').matches ? 'Drag to move, pinch to zoom, tap on anything.' : 'Drag to move, wheel to zoom, click on anything.'));
    wayBox = el('button'); wayBox.type = 'button'; wayBox.onclick = () => { if (way.on && !walks?.leads) way.clear(); else walks?.stop(); tellWay(); if (chosen) select(chosen); dirty = true; seenAt = 9; surfaceFocus(); }; tell.append(wayBox);
    const zoom = zoomBox = el('div', 'zoom'); for (const [c, name, k] of [['+', 'Closer', 1 / 1.45], ['\u2212', 'Farther away', 1.45]]) { const b = el('button', '', c); b.type = 'button'; b.setAttribute('aria-label', name); b.onclick = () => zoomBy(k); zoom.append(b); }
    card = el('section', 'card'); card.hidden = true;
    you = el('div', 'sign you'); you.append(el('span', '', 'You'));
    hoverSign = el('div', 'sign building plain'); hoverSign.append(el('span')); hoverSign.hidden = true; hoverSign.style.pointerEvents = 'none'; hoverSign.setAttribute('aria-hidden', 'true');
    signs.append(you, hoverSign); root.append(surface, signs, tell, card, zoom); document.body.insertBefore(root, button);
    if (walks) { // its button stands before all the signs, for whoever goes by Tab
      panel = createWalksPanel({ walks, ctx, systems, root, before: signs, changed() { if (panel.isOpen) unselect(); if (way.mesh) way.mesh.visible = way.on && !panel.shown; tellWay(); seenAt = 9; dirty = moved = true; },
        see(x, z, d) { to.x = x; to.z = z; to.d = d; limit(); }, goTo(g) { const said = P.go(g); close(); say(said); }, leave: close, focus: surfaceFocus, company: () => P.company() });
    }
    pointers(); makeGlow();
  }
  function wayLine() { return (way ??= createWayLine(ctx, systems.people.places)); }
  /** The numbered signs of a walk come first, and stand for the signs that are there anyway. */
  function withWalk(all) { const own = panel?.marks() ?? [], as = new Set(own.map((m) => m.of)); return own.length ? [...own, ...all.filter((m) => !as.has(m.id))] : all; }
  /** What can be ended up here: the way that is shown, else the walk that is under way. */
  let wayLong = 0;
  function tellWay() { const w = walks?.now, its = w && !(way.on && !walks.leads); wayBox.hidden = !way.on && !w; wayBox.textContent = its ? `End the walk (${w.step + 1} of ${w.walk.stations.length})` : `Hide the way (${short(wayLong)})`; }
  const surfaceFocus = () => root.focus({ preventScroll: true });

  /** The signs that there are now; made once each, their size asked for once. */
  function refresh() {
    list = withWalk(P.marks()); const now = new Set(list), fresh = [];
    for (const s of shown.values()) if (!now.has(s.it)) { s.e.hidden = true; s.on = 0; s.gone = true; }
    for (const it of list) {
      let s = shown.get(it.id);
      if (!s) {
        const e = el('button', `sign ${it.kind}`); e.type = 'button'; e.append(el('i', '', it.no ?? ''), el('span', '', it.name)); e.onclick = () => select(it.of ? P.marks().find((q) => q.id === it.of) ?? it : it, true); e.onfocus = () => { if (e.matches(':focus-visible')) dirty = true; };
        e.onmouseenter = () => hover(it); e.onmouseleave = () => hover(null); // (a ring says its name then)
        s = { it, e, w: 0, h: 0, x: 0, y: 0, on: 1, gone: false }; shown.set(it.id, s); signs.append(e); fresh.push(s);
      }
      s.gone = false; s.e.setAttribute('aria-label', `${it.name}, ${KIND_WORD[it.kind]}`); s.e.classList.toggle('have', !!it.have); if (it.dot) s.e.title = it.name;
    }
    for (const s of fresh) { s.e.hidden = false; s.w = s.e.offsetWidth; s.h = s.e.offsetHeight; }
    for (const s of fresh) { s.e.hidden = true; s.on = 0; }
    dirty = true;
  }

  // ---- signs: where, and which have room --------------------------------------------------------------------------------------------
  let W = 1, H = 1; const boxes = new Float64Array(4 * 260); let taken = 0;
  const RING = 26, FOOT = 6;
  const clear = (x0, y0, x1, y1) => { for (let i = 0; i < taken; i += 4) if (x0 < boxes[i + 2] && x1 > boxes[i] && y0 < boxes[i + 3] && y1 > boxes[i + 1]) return false; return true; };
  const take = (x0, y0, x1, y1) => { if (taken + 4 > boxes.length) return; boxes[taken] = x0; boxes[taken + 1] = y0; boxes[taken + 2] = x1; boxes[taken + 3] = y1; taken += 4; };
  /** World -> v.x, v.y on the screen; false: behind the camera or beside the picture. */
  function project(x, y, z) { v.set(x, y, z).project(camera); if (v.z > 1) return false; v.x = (v.x + 1) * 0.5 * W; v.y = (1 - v.y) * 0.5 * H; return v.x > -20 && v.x < W + 20 && v.y > 0 && v.y < H + 20; }
  const put = (e, x, y) => { e.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`; };
  function place(s) { if (s.on === 1) put(s.e, s.x - s.w / 2, s.y - s.h - FOOT); else if (s.on === 2) put(s.e, s.x - RING / 2, s.y - RING / 2); }
  const cover = (e) => { if (e.hidden) return; const r = e.getBoundingClientRect(); if (r.width) take(r.left - 4, r.top - 4, r.right + 4, r.bottom + 4); };
  function layout() {
    taken = 0; if (panel) { cover(panel.card); cover(panel.button); } cover(card); cover(tell); cover(button); cover(zoomBox); if (credit) cover(credit.firstElementChild ?? credit);
    if (project(player.position.x, player.position.y + 2, player.position.z)) take(v.x - 24, v.y - 36, v.x + 24, v.y + 4);
    const room = clamp((W * H) / 42000, 7, 26); let n = 0;
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < list.length; i++) { // the one that is chosen or has the focus before all others
      const it = list[i], s = shown.get(it.id), first = it === chosen || s.e === document.activeElement; if (first !== (pass === 0)) continue;
      let on = 0;
      if ((first || at.d < it.upTo) && project(it.x, it.y, it.z)) {
        const x0 = v.x - s.w / 2 - 3, y0 = v.y - s.h - FOOT - 2;
        if (!it.dot && (first || (n < room && x0 > 2 && x0 + s.w < W && y0 > 2 && clear(x0, y0, x0 + s.w + 6, v.y + 2)))) { on = 1; n++; take(x0, y0, x0 + s.w + 6, v.y + 2); } else if (first || clear(v.x - 11, v.y - 11, v.x + 11, v.y + 11)) { on = 2; take(v.x - 11, v.y - 11, v.x + 11, v.y + 11); }
      }
      if (on !== s.on) { s.on = on; s.e.hidden = !on; s.e.classList.toggle('dot', on === 2); }
      s.e.classList.toggle('on', it === chosen);
    }
  }
  /** Every sign to its place; again only when the camera has moved. */
  function write() {
    for (const s of shown.values()) if (s.on) { if (project(s.it.x, s.it.y, s.it.z)) { s.x = v.x; s.y = v.y; } else { s.x = -900; } place(s); }
    const p = player.position; if (project(p.x, p.y + 2, p.z)) put(you, v.x - you.offsetWidth / 2, v.y - 34); else put(you, -900, 0);
    if (!hoverSign.hidden && hovered) { if (project(hovered.x, hovered.y, hovered.z)) put(hoverSign, v.x - hoverSign.offsetWidth / 2, v.y - 34); else put(hoverSign, -900, 0); }
  }

  // ---- the light on a building ---------------------------------------------------------------------------------------------------------
  let glow = null, lit = null;
  function makeGlow() {
    glow = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xffe9b0, transparent: true, opacity: 0.4, depthWrite: false, fog: false, side: THREE.DoubleSide }));
    glow.name = 'overview-glow'; glow.visible = false; glow.frustumCulled = false; glow.matrixAutoUpdate = false; glow.renderOrder = 6; glow.userData.shadowSeen = true; scene.add(glow);
  }
  /** A thin skin round its walls and over its roofs. */
  function light(b) {
    if (b === lit) return; lit = b; glow.visible = !!b; if (!b) return;
    const p = [], OUT = 0.6;
    for (const q of b.parts) {
      const r = q.ring, n = r.length / 2, line = []; let area = 0; for (let i = 0, j = n - 1; i < n; j = i++) area += r[j * 2] * r[i * 2 + 1] - r[i * 2] * r[j * 2 + 1];
      const turn = area > 0 ? 1 : -1;
      for (let i = 0; i < n; i++) { // each corner moved out along both its walls
        const h = (i + n - 1) % n, j = (i + 1) % n, ax = r[i * 2] - r[h * 2], az = r[i * 2 + 1] - r[h * 2 + 1], bx = r[j * 2] - r[i * 2], bz = r[j * 2 + 1] - r[i * 2 + 1], la = Math.hypot(ax, az) || 1, lb = Math.hypot(bx, bz) || 1;
        let nx = (az / la + bz / lb) * turn, nz = (-ax / la - bx / lb) * turn; const l = Math.hypot(nx, nz) || 1, k = Math.min(2, 2 / l); nx = (nx / l) * k; nz = (nz / l) * k;
        line.push(new THREE.Vector2(r[i * 2] + nx * OUT, r[i * 2 + 1] + nz * OUT));
      }
      const y0 = Math.max(-4, q.base), y1 = q.top + 0.5;
      for (let i = 0; i < n; i++) { const a = line[i], c = line[(i + 1) % n]; p.push(a.x, y0, a.y, c.x, y0, c.y, c.x, y1, c.y, a.x, y0, a.y, c.x, y1, c.y, a.x, y1, a.y); }
      for (const f of THREE.ShapeUtils.triangulateShape(line, [])) for (const i of f) p.push(line[i].x, y1, line[i].y);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(p), 3)); glow.geometry.dispose(); glow.geometry = g;
  }
  function hover(it) {
    if (it === hovered) return; hovered = it; surface.classList.toggle('on', !!it);
    const named = it && shown.get(it.id)?.on === 1; hoverSign.hidden = !it || named; if (it && !named) hoverSign.firstChild.textContent = it.name;
    light(it?.kind === 'building' ? it : chosen?.kind === 'building' ? chosen : null); moved = true;
  }

  // ---- the hand ---------------------------------------------------------------------------------------------------------------------------
  /** The way of sight through a point of the screen, in `ray`. */
  function sight(x, y) { v.set((x / W) * 2 - 1, 1 - (y / H) * 2, 0.5).unproject(camera).sub(camera.position).normalize(); ray.x = v.x; ray.y = v.y; ray.z = v.z; }
  /** Where that meets the ground, in `hand`, as if the camera were where the hand has put it. */
  function touch(x, y) { sight(x, y); const k = Math.min(3000, ray.y < -0.02 ? -camera.position.y / ray.y : 3000); hand.x = camera.position.x + ray.x * k; hand.z = camera.position.z + ray.z * k; }
  const inside = { x: 0, z: 0 };
  function limit() { inside.x = to.x; inside.z = to.z; if (!edge.inside(to.x, to.z)) edge.keep(inside, 1); to.x = inside.x; to.z = inside.z; to.d = clamp(to.d, O.nearest, O.farthest); }
  /** Zoom; what lies under x, y on the screen stays there. */
  function zoomBy(k, x = W / 2, y = H / 2) {
    const d = clamp(to.d * k, O.nearest, O.farthest), q = d / to.d; if (q === 1) return;
    touch(x, y); to.x = hand.x + (to.x - hand.x) * q; to.z = hand.z + (to.z - hand.z) * q; to.d = d; limit();
  }
  function pointers() {
    const down = new Map(); let far = 0, apart = 0, gx = 0, gz = 0, wish = null;
    const middle = () => { let x = 0, y = 0; for (const p of down.values()) { x += p.x; y += p.y; } return [x / down.size, y / down.size]; };
    const grip = () => { const [x, y] = middle(); touch(x, y); gx = hand.x; gz = hand.z; const l = [...down.values()]; apart = l.length > 1 ? Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y) : 0; };
    surface.addEventListener('pointerdown', (e) => { if (t < 1 || e.button > 2) return; surface.setPointerCapture?.(e.pointerId); if (!down.size) far = 0; down.set(e.pointerId, { x: e.clientX, y: e.clientY }); to.x = at.x; to.z = at.z; to.d = at.d; if (down.size > 1) far = 99; grip(); surfaceFocus(); });
    surface.addEventListener('pointermove', (e) => {
      const p = down.get(e.pointerId);
      if (!p) { if (e.pointerType === 'mouse') { look.x = e.clientX; look.y = e.clientY; look.wanted = true; } return; }
      far += Math.hypot(e.clientX - p.x, e.clientY - p.y); p.x = e.clientX; p.y = e.clientY; if (far < O.click) return;
      surface.classList.add('held'); hover(null);
      const [x, y] = middle(), l = [...down.values()];
      if (l.length > 1 && apart > 0) { const now = Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y); if (now > 8) { zoomBy(apart / now, x, y); apart = now; } }
      touch(x, y); to.x = at.x + gx - hand.x; to.z = at.z + gz - hand.z; limit(); // the ground goes with the hand
    });
    const up = (e) => {
      if (!down.delete(e.pointerId)) return;
      if (down.size) { grip(); return; } surface.classList.remove('held');
      if (e.type === 'pointerup' && far < O.click) { sight(e.clientX, e.clientY); wish = P.pick(camera.position.x, camera.position.y, camera.position.z, ray.x, ray.y, ray.z); if (wish) select(wish); else unselect(); }
    };
    surface.addEventListener('pointerup', up); surface.addEventListener('pointercancel', up);
    surface.addEventListener('pointerleave', () => { look.wanted = false; if (!down.size) hover(null); });
    surface.addEventListener('contextmenu', (e) => e.preventDefault());
    root.addEventListener('wheel', (e) => { if (card.contains(e.target)) return; e.preventDefault(); const px = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY; if (t >= 1) zoomBy(Math.exp(clamp(px, -300, 300) * 0.0013), e.clientX, e.clientY); }, { passive: false });
  }
  const look = { x: 0, y: 0, wanted: false }; // where the mouse is; once a picture is enough to look what is under it

  // ---- the card --------------------------------------------------------------------------------------------------------------------------------
  const wayFor = (it, g) => wayTo(ctx.roadnet, systems.people.places, player.position, it, g, (feet ??= createFeet(ctx, systems.people.places)));
  function select(it, byKey = false) {
    panel?.close(); chosen = it; const c = P.card(it), g = it.goal = P.goal(it), walk = wayFor(it, g), shut = el('button', 'shut', '\u00d7'), h = el('h2', '', c.name), act = el('div', 'do'); h.id = 'overview-name';
    shut.type = 'button'; shut.setAttribute('aria-label', 'Close'); shut.onclick = () => { unselect(); surfaceFocus(); };
    card.setAttribute('aria-labelledby', h.id); card.replaceChildren(h, ...cardLines(c, walk).map((l, i) => el('p', walk && !i ? 'far' : '', l)));
    if (g) {
      const said = P.company(); if (said) card.append(el('p', 'with', said));
      const b = el('button', 'go', 'Go there'), s = el('button', '', 'Show the way'); b.type = s.type = 'button'; b.onclick = () => go(it); s.onclick = () => showWay(it); act.append(b, s);
      if (way.on && way.name === it.id) { s.textContent = 'Hide the way'; s.onclick = () => { way.clear(); tellWay(); select(it, true); }; }
    } else act.append(el('p', '', 'There is no place to stand there.'));
    card.append(act, shut); card.hidden = false; light(it.kind === 'building' ? it : hovered?.kind === 'building' ? hovered : null); dirty = true;
    // behind the card one would not see it
    if (project(it.x, it.y, it.z)) { const r = card.getBoundingClientRect(); if (v.x > r.left - 30 && v.x < r.right + 30 && v.y > r.top - 30 && v.y < r.bottom + 60) { to.x += (it.x - to.x) * 0.6; to.z += (it.z - to.z) * 0.6; limit(); } }
    if (byKey) act.querySelector('button')?.focus({ preventScroll: true });
  }
  function unselect() { if (!chosen) return; chosen = null; card.hidden = true; light(hovered?.kind === 'building' ? hovered : null); dirty = true; }
  /** Puts him there, and the camera comes down behind him. */
  function go(it) {
    const g = P.goal(it) ?? it.goal; if (!g) return false;
    const said = P.go(g); if (way.on && way.name === it.id) way.clear();
    close(); say(said); return true;
  }
  function showWay(it) {
    const g = it.goal ?? P.goal(it), walk = wayFor(it, g);
    if (!walk) { say('There is no way to walk there.'); return false; }
    way.show(walk.way, it.id); wayLong = walk.long; tellWay(); select(it, true); return true;
  }

  // ---- up and down ------------------------------------------------------------------------------------------------------------------------------
  let locked = false, turning = 0;
  /** Without a flight: from a room (there is a ceiling), and for whoever wants no such movement. */
  function cut(end) {
    if (still?.matches) { t = end; return; }
    goes = 0; veil.classList.add('on'); clearTimeout(turning); turning = setTimeout(() => { t = end; veil.classList.remove('on'); }, 170);
  }
  function show() {
    if (open || !ready()) return false;
    if (!root) build();
    open = true; locked = !!document.pointerLockElement; player.release?.(); document.exitPointerLock?.(); say(''); held.clear();
    at.x = to.x = player.position.x; at.z = to.z = player.position.z; at.d = to.d = O.start; limit(); at.x = to.x; at.z = to.z;
    root.hidden = false; root.classList.add('flies'); refresh(); seenAt = 0; label(); tellWay(); last = O.up;
    if (player.indoors || still?.matches) cut(1); else goes = 1;
    surfaceFocus(); return true;
  }
  function close() {
    if (!open) return;
    open = false; label(); panel?.close(); unselect(); hover(null); light(null); held.clear(); look.wanted = false; root.classList.add('flies'); last = O.down * clamp(0.7 + Math.hypot(at.x - player.position.x, at.z - player.position.z) / 900, 0.7, 1.6);
    if (player.indoors || still?.matches) cut(0); else goes = -1;
    document.activeElement?.blur?.();
    if (locked) try { player.lock?.(); } catch { /* refused: a click takes the mouse again */ }
  }

  globalThis.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName ?? '')) return;
    if (!open && t === 0) { if (e.code === O.key && !e.repeat && ready()) { e.preventDefault(); show(); } return; }
    if (open && !ready()) return; // (the passport lies over it)
    if (e.code === 'Escape' && panel?.isOpen) { e.preventDefault(); e.stopImmediatePropagation(); panel.close(true); return; }
    if (e.code === O.key || e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) { if (open) close(); else if (e.code === O.key) show(); } return; }
    if (PAN[e.code]) { e.preventDefault(); e.stopImmediatePropagation(); if (open) held.add(e.code); return; }
    if (ZOOM[e.code]) { e.preventDefault(); if (open && t >= 1) zoomBy(1.2 ** ZOOM[e.code]); return; }
    if (PLAYERS.has(e.code)) e.stopImmediatePropagation(); // (Space still presses the button that has the focus)
  }, { capture: true });
  globalThis.addEventListener('keyup', (e) => held.delete(e.code));
  globalThis.addEventListener('blur', () => held.clear());

  player.setInteract?.(createMapPosts({ player, systems, ready: () => !open && t === 0 && ready(), open: show })); // E at a signpost or a map table

  // ---- every picture --------------------------------------------------------------------------------------------------------------------------------
  const was = new Float64Array(6);
  function update(dt) {
    if (way?.on) { const eye = t > 0 ? pos.y * ease(t) : 2; if (way.update(eye)) { if (root) tellWay(); say('Here you are.'); } else if (panel?.shown) panel.line.update(eye); else way.mesh.visible = !ctx.photo?.isOpen; } else if (panel?.shown) panel.line.update(pos.y); // (no such line in a picture)
    if (goes) { t = clamp(t + (goes * dt) / last, 0, 1); if (t === 0 || t === 1) goes = 0; }
    if (t === 0) { if (!open && root && !root.hidden) down(); return; }

    // the hand and the keys
    if (open && held.size && t >= 1) { let x = 0, z = 0; for (const c of held) { x += PAN[c][0]; z += PAN[c][1]; } const k = O.keys * to.d * dt, s = Math.sin(O.yaw), c = Math.cos(O.yaw); to.x += (c * x - s * z) * k; to.z += (-s * x - c * z) * k; limit(); }
    const k = still?.matches ? 1 : 1 - Math.exp(-O.rate * dt);
    at.x += (to.x - at.x) * k; at.z += (to.z - at.z) * k; at.d += (to.d - at.d) * k;
    if (Math.abs(to.x - at.x) + Math.abs(to.z - at.z) + Math.abs(to.d - at.d) < 0.05) { at.x = to.x; at.z = to.z; at.d = to.d; }

    // the camera: player.update() has just put it at his back
    const far = (at.d - O.nearest) / (O.farthest - O.nearest), tilt = mix(O.tilt[0], O.tilt[1], far), flat = Math.cos(tilt) * at.d;
    pos.set(at.x + Math.sin(O.yaw) * flat, Math.sin(tilt) * at.d, at.z + Math.cos(O.yaw) * flat); quat.setFromEuler(euler.set(-tilt, O.yaw, 0, 'YXZ'));
    if (t < 1) { // first up, then over: not through the houses
      const e = ease(t), over = ease(clamp(t * 1.25 - 0.25, 0, 1)); from.copy(camera.position);
      camera.position.set(mix(from.x, pos.x, over), mix(from.y, pos.y, 1 - (1 - e) * (1 - e)), mix(from.z, pos.z, over)); camera.quaternion.slerp(quat, e);
    } else { camera.position.copy(pos); camera.quaternion.copy(quat); }
    const near = camera.position.y > O.high ? O.near : 0.3; if (camera.near !== near) { camera.near = near; camera.updateProjectionMatrix(); }
    if (t < 1 || !open) return;
    if (root.classList.contains('flies')) { root.classList.remove('flies'); dirty = true; }

    // the signs
    camera.updateMatrixWorld(); const w = globalThis.innerWidth, h = globalThis.innerHeight; if (w !== W || h !== H) { W = w; H = h; dirty = true; }
    if ((seenAt += dt) > 2) { seenAt = 0; refresh(); } // what has begun, what is over
    if (look.wanted) { look.wanted = false; sight(look.x, look.y); hover(P.pick(camera.position.x, camera.position.y, camera.position.z, ray.x, ray.y, ray.z)); }
    const c = camera.position, p = player.position;
    if (was[0] !== c.x || was[1] !== c.y || was[2] !== c.z || was[3] !== p.x || was[4] !== p.y || was[5] !== p.z) { was[0] = c.x; was[1] = c.y; was[2] = c.z; was[3] = p.x; was[4] = p.y; was[5] = p.z; moved = waits = true; }
    since += dt;
    if (dirty || (waits && since > O.layout)) { layout(); dirty = waits = false; since = 0; moved = true; }
    if (moved) { moved = false; write(); }
  }
  function down() { root.hidden = true; camera.near = 0.3; camera.updateProjectionMatrix(); }

  /** Where traffic and people are: round the player, and along with the view when it leaves him. */
  function aim(focus) {
    if (!open || t < 1) return;
    const p = player.position, x = at.x - p.x, z = at.z - p.z, l = Math.hypot(x, z); if (l > O.leash) { focus.x = p.x + x * (1 - O.leash / l); focus.z = p.z + z * (1 - O.leash / l); focus.y = 0; }
  }
  let boxed = false; const CARS = [DRAW.vehicleDistance, DRAW.parked.drawDistance, DRAW.shadowDistance];
  const cars = (seen, cast) => { DRAW.vehicleDistance = seen ? CARS[0] : 0; DRAW.parked.drawDistance = seen ? CARS[1] : 0; DRAW.shadowDistance = cast ? CARS[2] : 0; }; // (src/traffic.js goes by the distance on the map, not by the height)
  function box() {
    if (t < 0.5) { if (boxed) { boxed = false; ctx.dayNight.setShadowBox(); cars(true, true); } return; }
    boxed = true; cars(at.d < O.cars, at.d < O.fades[1]);
    if (at.d >= O.fades[1]) ctx.dayNight.setShadowBox(8, player.position.x, player.position.z); // (next to nothing is drawn into it)
    else ctx.dayNight.setShadowBox(O.shadow, at.x, at.z - O.shadow * 0.12);
  }
  const air = (fog) => {
    if (boxed) ctx.dayNight.key.shadow.intensity *= 1 - ease(clamp((at.d - O.fades[0]) / (O.fades[1] - O.fades[0]), 0, 1));
    if (t > 0 && fog) { fog.near += camera.position.y * 1.2; fog.far += camera.position.y * 2; }
  };

  return {
    wayLine, addWalks(w) { walks = w; }, get panel() { return panel; },
    update, aim, light: box, air, open: show, close, select, unselect, go, showWay, hover, zoomBy,
    /** The house there in the picture is chosen, as with a click; false: there is none (src/gamepad.js). */ pick(x, y) { if (!open || t < 1) return false; sight(x, y); const it = P.pick(camera.position.x, camera.position.y, camera.position.z, ray.x, ray.y, ray.z); if (it) select(it, true); return !!it; },
    get isOpen() { return open; }, get flight() { return t; }, get places() { return P; }, get way() { return way; }, get view() { return at; }, get target() { return to; }, get chosen() { return chosen; },
    stats: () => (t > 0 ? `from above: ${camera.position.y.toFixed(0)} m up, ${list.length} signs` : ''),
  };
}
