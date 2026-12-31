// The player on the ice (P8-1): five shots at the goalkeeper on any day without a game. The rules are in src/arena/shootout.js; here is what takes the
// player over and gives them back, the key, the words and the bar, and what src/arena/index.js draws of it.
//
//   const shots = createShootView({ player, ctx, busy, way, room })     way(): how one walks in the building, null outside; room(): the name of the room, or ''
//   shots.update(dt, eye, free)   every picture; free: the ice is there and nobody else needs it (false: the shot in the air ends, then one is off it)
//   shots.draw(skaters, puck, at)  keeper, stick and the bench as src/arena/bodies.js has them;  shots.end()  off the ice, from whatever goes on
//   shots.on, .goal (0..1: the red lamps), .game
//
// Who goes on the ice walks by a way of their own (setIndoors() of src/player.js): inside the boards, off the crease, looking where they aim. Every way
// off it - E, the doors that open, src/interiors.js leave() before the map puts one somewhere else - ends in end(), which puts them back to where they
// stood when they began. Only who has been put somewhere else already (the menu, a link) stays there.
// COST: nothing while nobody plays but a look at the room; then two draw calls, the figures and the puck. The words and the ring are the page's.
import './shoot.css';
import { DONE, FLIGHT, IN, MISSED, OVER, POST, READY, RESULT, RINK, RULE, SAVED, SHOTS, createShootout, heightOf, inBoards, onIce } from './shootout.js';

export const RINK_AT = { x: -840, z: -252.5, tilt: Math.atan2(0.1456, 0.9894), y: -4.44 }; // the spot in the middle of the ice, how the hall is turned, the ice
const C = Math.cos(RINK_AT.tilt), S = Math.sin(RINK_AT.tilt), ICE = RINK_AT.y, FEET = ICE + 0.03;
const START = 16.2, PITCH = 0.36, BOOM = 3.4, BY_THE_BOARDS = 6, BENCH = 5; // m from the middle where one begins; how the view looks down at first (the goal over the head)
export const HINT = 'hold Space: shoot · longer hold, higher shot · E · leave the ice', AGAIN = 'Space · five more shots · E · leave the ice', COME = 'E · five shots on the ice';
const WORD = { [IN]: 'In!', [SAVED]: 'Saved', [MISSED]: 'Wide', [OVER]: 'Over the bar', [POST]: 'Off the post' };
const SOUND = { [IN]: ['goal_horn', 'cheer'], [SAVED]: ['gasp'], [MISSED]: ['sigh'], [OVER]: ['gasp'], [POST]: ['clank', 'gasp'] };
const END = ['Not one. The goalkeeper is very polite about it.', 'One of five.', 'Two of five.', 'Three of five.', 'Four of five.', 'Five of five!'];

const toRink = (x, z, out) => { const dx = x - RINK_AT.x, dz = z - RINK_AT.z; out[0] = C * dx + S * dz; out[1] = S * dx - C * dz; return out; };
const worldX = (t, s) => RINK_AT.x + C * t + S * s, worldZ = (t, s) => RINK_AT.z + S * t - C * s;

export function createShootView({ player, ctx = {}, busy = () => false, way = () => null, room = () => '', doc = globalThis.document, win = globalThis }) {
  const game = createShootout((Math.random() * 1e9) | 0), me = { t: 0, s: 0, a: 0 }, back = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }, P = [0, 0], Q = [0, 0];
  let on = false, held = false, near = false, was = READY, swing = 0, faces = 0, best = 0, bye = 0, shown = -1, bar = -1, ringX = NaN, ringY = NaN, turned = false;

  // ---- on the page: the words, five lamps and the bar; the ring where the puck would come to the goal
  let page = null;
  function build() {
    const el = (tag, name, parent) => { const e = doc.createElement(tag); if (name) e.className = name; parent?.append(e); return e; };
    const root = el('div'), top = el('div', 'top', root), words = el('b', '', top), marks = el('div', 'marks', top); words.setAttribute('role', 'status'); marks.setAttribute('aria-hidden', 'true');
    const lamps = Array.from({ length: SHOTS }, () => el('i', '', marks)), rail = el('div', 'rail', root), fill = el('i', '', rail), ring = el('div'); ring.id = 'shot-ring'; ring.hidden = true; root.id = 'shots'; root.hidden = true;
    doc.body.append(ring, root); page = { root, words, marks, lamps, rail, fill, ring };
  }
  /** What the plate says; nothing is touched while it says it already. */
  function tell() {
    if (!page) return;
    const k = game.phase; let code = (k * 8 + game.shot) * 2 + (bye > 0 ? 1 : 0); for (let i = 0; i < SHOTS; i++) code = code * 8 + game.marks[i]; if (code === shown) return; shown = code;
    page.words.textContent = bye > 0 ? 'The doors are open. The ice is taken.' : k === RESULT ? WORD[game.last] : k === DONE ? END[game.scored] + (game.scored > best && best ? ' A new best.' : best > game.scored ? ` Your best: ${best}.` : '') : `Shot ${game.shot + 1} of ${SHOTS}`;
    page.lamps.forEach((l, i) => { l.className = game.marks[i] === IN ? 'in' : game.marks[i] ? 'out' : i === game.shot && k !== DONE ? 'now' : ''; });
    page.root.className = k === RESULT ? (game.last === IN ? 'goal' : 'miss') : k === DONE ? 'done' : ''; page.marks.hidden = bye > 0; page.rail.hidden = k === DONE || bye > 0;
  }
  function measure(eye) {
    const round = Math.cos(me.a) < -0.2; if (round !== turned) { turned = round; page.root.style.opacity = round ? '0' : ''; } // (who turns round looks at the big board, which says the same)
    const p = game.power; if (p !== bar) { bar = p; page.fill.style.transform = `scaleX(${p.toFixed(3)})`; page.rail.classList.toggle('over', heightOf(p) > RINK.bar - 0.04); }
    // on the line of the goal, as high as the power says
    const c = Math.cos(me.a), far = RINK.goal - game.puck[1], t = game.puck[0] + Math.tan(me.a) * far, there = game.phase === READY && c > 0.15 && far > 0 && Math.abs(t) < 5 && !!eye; let seen = there;
    if (there) {
      const V = eye.matrixWorldInverse.elements, M = eye.projectionMatrix.elements, x = worldX(t, RINK.goal), y = ICE + 0.06 + heightOf(p), z = worldZ(t, RINK.goal), a = V[0] * x + V[4] * y + V[8] * z + V[12], b = V[1] * x + V[5] * y + V[9] * z + V[13], d = V[2] * x + V[6] * y + V[10] * z + V[14];
      seen = d < -0.5; if (seen) { const px = (1 - (M[0] * a + M[8] * d) / d) * 0.5 * win.innerWidth, py = (1 + (M[5] * b + M[9] * d) / d) * 0.5 * win.innerHeight; if (!(Math.abs(px - ringX) + Math.abs(py - ringY) < 0.3)) { ringX = px; ringY = py; page.ring.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`; } }
    }
    if (page.ring.hidden === seen) page.ring.hidden = !seen;
    page.ring.classList.toggle('over', heightOf(p) > RINK.bar - 0.04);
  }

  // ---- the key: before everything else that knows it (the air, a button that has the focus)
  const menu = doc?.getElementById?.('loading') ?? null, away = () => busy() || (!!menu && !menu.hidden);
  const mine = (e) => on && e.code === 'Space' && !away() && !e.ctrlKey && !e.metaKey && !e.altKey;
  function down(e) { if (!mine(e)) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return; if (game.phase === DONE) again(); else held = true; }
  function up(e) { if (!on || e.code !== 'Space') return; if (away()) { calm(); return; } e.preventDefault(); held = false; } // (under the menu it is let go of too, and that is no shot; its buttons hear the key)
  function calm() { held = false; game.drop(); }
  const LISTEN = [['keydown', down], ['keyup', up], ['blur', calm]];

  // ---- on the ice and off it
  const here = { t: 0, s: 0 }, answer = { x: 0, z: 0, hit: false };
  const ice = {
    walk: 3.5, run: 6.5, boom: BOOM, feet: FEET, hold: 'stick', get face() { return away() ? undefined : player.cameraYaw; }, // (in the photo mode he turns as one likes)
    resolve(x, z) { toRink(x, z, P); answer.hit = onIce(P); answer.x = answer.hit ? worldX(P[0], P[1]) : x; answer.z = answer.hit ? worldZ(P[0], P[1]) : z; return answer; },
    /** The view stays inside the boards too. */
    reach(p, dir, wanted) {
      toRink(p.x, p.z, P); Q[0] = P[0]; Q[1] = P[1]; if (inBoards(Q, 0.05)) return wanted; const dt = C * dir.x + S * dir.z, ds = S * dir.x - C * dir.z;
      for (let d = 0.25; d < wanted + 0.25; d += 0.25) { Q[0] = P[0] + dt * d; Q[1] = P[1] + ds * d; if (inBoards(Q, 0.25)) return Math.max(0, Math.min(wanted, d - 0.25)); }
      return wanted;
    },
    solidAt: () => false,
  };
  function again() { best = ctx.records?.best('shots') ?? best; game.begin(); was = READY; held = false; swing = 0; ctx.sound?.play('whistle'); }
  function begin() {
    const p = player.position; back.x = p.x; back.y = p.y; back.z = p.z; back.yaw = player.yaw; back.pitch = player.cameraPitch;
    if (!page && doc?.body) build();
    on = true; bye = 0; player.release?.(); player.setIndoors(ice); player.place(worldX(-RULE.aside, START), FEET, worldZ(-RULE.aside, START), -RINK_AT.tilt); player.turn?.(0, (PITCH - player.cameraPitch) / (player.lookSpeed || 1));
    for (const [what, fn] of LISTEN) win.addEventListener?.(what, fn, true); if (page) page.root.hidden = false;
    again();
  }
  /** Off the ice. Who stands on it is put back; who has been put somewhere else in the meantime stays there. */
  function end() {
    if (bye > 0 && page) { bye = 0; page.root.hidden = true; }
    if (!on) return; on = false; held = false; game.drop();
    for (const [what, fn] of LISTEN) win.removeEventListener?.(what, fn, true); if (page) { page.root.hidden = page.ring.hidden = true; page.root.style.opacity = ''; turned = false; }
    const p = player.position; toRink(p.x, p.z, P); const still = Math.abs(p.y - FEET) < 1.5 && !inBoards(P, -1);
    player.setIndoors(way()); player.character?.setHold?.(null); // (what they carry along comes back by itself: src/errands/)
    if (still) { const up_ = back.pitch - player.cameraPitch; player.place(back.x, back.y, back.z, back.yaw); player.turn?.(0, up_ / (player.lookSpeed || 1)); }
  }
  const offer = {
    get hint() { return on ? (game.phase === DONE ? AGAIN : HINT) : near ? COME : ''; },
    get distance() { return on ? -1 : 3; }, // (a door that is nearer comes first)
    act() { if (on) end(); else if (near) begin(); else return false; return true; },
  };
  player.setInteract?.(offer);

  function update(dt, eye, free) {
    if (!on) {
      if (bye > 0 && (bye -= dt) <= 0 && page) { page.root.hidden = true; } near = false;
      const r = free && !player.rideState && !player.flying ? room() : ''; if (r === 'lobby') near = true; else if (r === 'arena bowl') { const p = player.position; toRink(p.x, p.z, P); Q[0] = P[0]; Q[1] = P[1]; near = Math.abs(p.y - ICE) < 3 && (!inBoards(Q, 0) || Math.hypot(Q[0] - P[0], Q[1] - P[1]) < BY_THE_BOARDS); }
      return;
    }
    const p = player.position; toRink(p.x, p.z, P); Q[0] = P[0]; Q[1] = P[1];
    if (Math.abs(p.y - FEET) > 1.5 || inBoards(Q, -1)) { end(); return; } // put somewhere else: the menu, a link
    if (away()) { calm(); return; } // (first: the hour of a picture is not the hour of the game)
    if (!free && (game.phase === READY || game.phase === DONE)) { end(); bye = 5; if (page) { page.root.hidden = false; tell(); } return; }
    me.t = P[0]; me.s = P[1]; me.a = -(player.cameraYaw + RINK_AT.tilt); if (dt > 0) game.step(dt, me, held);
    const k = game.phase;
    if (k !== was) {
      if (k === FLIGHT) ctx.sound?.play('puck'); if (k === RESULT) for (const s of SOUND[game.last]) ctx.sound?.play(s);
      if (k === DONE) { held = false; tell(); ctx.records?.take?.('shots', game.scored); } was = k;
    }
    const quick = k === FLIGHT || (k === RESULT && game.since < 0.1); swing += ((k === READY ? (game.charging ? Math.min(1, game.power * 1.1) : 0) : quick ? -0.55 : 0) - swing) * (1 - Math.exp(-dt * (quick ? 22 : k === READY && game.charging ? 14 : 5)));
    if (page) { tell(); measure(eye); }
  }

  /** Figure 0 is the goalkeeper, 1 the stick in the player's hands, then who watches from the bench. */
  function draw(skaters, puck) {
    const K = game.keeper, u = game.puck, dt = u[0] - K[0], ds = u[1] - K[1]; if (ds < -0.5) faces = Math.atan2(-(C * dt + S * ds), -(S * dt - C * ds));
    const p = player.object?.position ?? player.position, d = K[2], goal = game.phase === RESULT && game.last === IN;
    skaters.put(0, worldX(K[0], K[1]), ICE, worldZ(K[0], K[1]), faces, K[0] * 9, d > 0 ? -K[3] : 0.3, 0.42 - 0.22 * d, d > 0 ? -d : 0);
    const has = player.character?.poseName === 'auto'; // (who waves has no hand for the stick: src/character.js; it is out of sight then, far under the ice)
    skaters.put(1, p.x, has ? p.y : p.y - 50, p.z, player.yaw, 0, (player.character?.height ?? 1.75) / 1.75, swing, 2);
    for (let i = 0; i < BENCH; i++) { const s = 0.3 - i * 1.12; skaters.put(2 + i, worldX(-14.98, s), ICE + 0.02, worldZ(-14.98, s), -Math.PI / 2 - RINK_AT.tilt, i * 1.7, 0, 0.16, goal ? 0 : 1); }
    skaters.send(2 + BENCH);
    const q = puck.matrix.elements, w = puck.matrixWorld.elements; puck.visible = true; q[12] = w[12] = worldX(u[0], u[1]); q[13] = w[13] = ICE + 0.03 + u[2]; q[14] = w[14] = worldZ(u[0], u[1]);
  }

  return { update, draw, end, begin, offer, game, figures: 2 + BENCH, get on() { return on; }, get goal() { return on && game.phase === RESULT && game.last === IN; } };
}
