// What is chosen in the start menu (play.html draws it and turns its pages, src/loading.js loads behind it): where to start,
// time of day, graphics, look speed, character. It can be used from the first moment on; what is chosen before the world is there is done
// as soon as it is. Then the campus itself shows behind the signs, from the place that is chosen, and the view goes slowly to
// and fro round the player until he comes in.
//
//   const menu = createMenu(params)  at once; ?from=<stop> and ?at=<time of day>, or the page itself says them (/kenmore: tools/vite-share.mjs); ?spot= is a link to a spot (src/here.js)
//   menu.open({ player, collision, bodies, clock, quality, setQuality, moved, camera })   the player stands: the choices work from here on
//   menu.land(here)                  the world is whole: the spot of a link is looked at once more, now with trees, cars, roads and heights
//   menu.again()                     he was put back to where he stood before the page was loaded again (src/let-go.js)
//   menu.settled()                   the streets are full
//   menu.update(dt)                  each picture; false: it is over, no need to ask again
//   menu.leave()                     he plays: the view goes over to the usual one behind him
//   menu.play({ openProgress, openMap, openPhoto })   the player is in: Tab, the button "Menu" and Esc (when the mouse is free) open it over the running game.
//                                    All three open something that lies over the game and return it: { isOpen }
import { lensRoom } from './character.js';
import { readHour, readWhen } from './clock.js';
import { toWorld } from './frame.js';
import { readSpot, sendOn, stopNear } from './here.js';
import { portrait } from './passport-portrait.js';
import { seasonRow } from './season-choice.js';
import { codeIn, lineOf } from './together/where.js';
import { STOPS } from './transit-data.js';

const FIRST = 'bu-central'; // where a new game starts: the square before the chapel (collision.spawn)
/** Where one stands at each stop: lng, lat on a sidewalk or square, and the way one looks (degrees, 0 north, positive left); no place where a car may drive through the lens 6 m behind;
 * a fourth: how far the lens swings there, where less than POSE.swing is free. */
export const PLACES = {
  packards: [-71.12497, 42.35215, -80],
  babcock: [-71.119895, 42.351437, -80],
  amory: [-71.11477, 42.35081, -80],
  'bu-central': null,
  'bu-east': [-71.104312, 42.349695, -83, 0.1], // (on the platform: the lens stays above it)
  blandford: [-71.10008, 42.34939, 100],
  kenmore: [-71.095185, 42.348903, 100],
};
/** The stops from west to east: what is near. */
export const LINE = {
  packards: 'Where the trams lean into the bend',
  babcock: 'The arena, the running track and the two tall dormitories',
  amory: 'The old car showrooms, on the way to the bridge',
  'bu-central': 'The chapel, its plaza and the lawn above the river',
  'bu-east': 'The stack of books, the three towers and the row houses',
  blandford: 'The green dome, the river landing and the parking deck',
  kenmore: 'The square with its glass canopy',
};
const NAMES = { ...Object.fromEntries(STOPS.map((s) => [s.id, s.sign])), kenmore: 'Kenmore' }, IDS = Object.keys(LINE);
/** What a preset means to who plays: said under the four of them. */
const GRAPHICS = { low: 'Fastest. Half the usual people and cars.', medium: 'Fast. Somewhat fewer people and cars.', high: 'Full streets, sharp up close.', ultra: 'The sharpest. For a strong graphics card.' };
const LOOK = 'campus-look-speed';
export const TIMES = { morning: 10, midday: 13, evening: 17.8, night: 22 };
/** The view behind the signs: how high it looks down (radians), m from the player, how far it swings (radians) and how long that takes (s); aside: the share of the
 *  picture's width he is moved to the right by, out from behind the sign; lift: of its height, upwards, where the window is higher than wide. */
const POSE = { pitch: 0.06, distance: 6.6, swing: 0.3, turn: 46, lift: 0.24, aside: 0.13 }, BACK = 1.2; // s: the lens goes back when he plays
const CLEAR = 3.6; // m: who passes closer to the lens than that melts away
const NEW = 9; // s: the button in the corner points out its key
const ASK = 3; // pictures after a choice until everybody stands where he belongs

export function createMenu(params = new URLSearchParams()) {
  const $ = (id) => document.getElementById(id), all = (name) => [...document.getElementsByName(name)];
  const make = (tag, text = '', more = {}) => Object.assign(document.createElement(tag), { textContent: text }, more);
  const early = new Set(), act = { stop: null, graphics: null, time: null }; // chosen before anything could be done about it; what is done
  const page = document.documentElement.dataset, given = readHour(params.get('hour')) ?? readWhen(params); let spot = readSpot(params), at = null; // of a link to a spot, and where one stands there
  const first = [spot && stopNear(spot.x, spot.z), params.get('from'), page.startFrom].find((id) => IDS.includes(id)) ?? FIRST;
  for (const id of IDS) {
    const label = make('label');
    label.append(make('input', '', { type: 'radio', name: 'stop', value: id, checked: id === first }), make('span', NAMES[id]), make('p', LINE[id]));
    $('menu-stops').append(label);
  }
  const chosen = (name) => all(name).find((i) => i.checked)?.value;
  const note = (text) => { all('stop').find((i) => i.value === first).parentNode.lastElementChild.textContent = text; }, forget = () => { if (spot) note(LINE[first]); spot = null; };
  const invited = !!codeIn(globalThis.location?.hash) && !!lineOf(params); // (src/together/)
  if (invited) note('You are invited: a friend is near this stop'); else if (spot) note('The spot in your link, near this stop');
  $('loading').addEventListener('send', sendOn);
  const explain = () => { $('menu-graphics').textContent = GRAPHICS[chosen('graphics')] ?? 'Picked for your computer once the campus is loaded.'; };
  const look = $('menu-look'), setLook = () => { if (player) player.lookSpeed = +look.value; };
  let player = null, sync = () => {};
  try { look.value = localStorage.getItem(LOOK) || 1; } catch { /* private window */ }
  look.oninput = () => { setLook(); try { localStorage.setItem(LOOK, look.value); } catch { /* private window */ } };
  for (const name in act) for (const input of all(name)) input.onchange = () => { if (name === 'graphics') explain(); if (act[name]) act[name](input.value); else early.add(name); };
  explain();
  /** First person, as V has it (who plays with fingers has no V): the switch says what is so. */
  let asEyes = false; const eyes = () => { const b = $('menu-eyes'), on = player ? !!player.firstPerson : asEyes; b.setAttribute('aria-checked', String(on)); b.querySelector('[data-state]').textContent = on ? 'on' : 'off'; };
  $('menu-eyes').onclick = () => { if (player) player.firstPerson = !player.firstPerson; else asEyes = !asEyes; eyes(); }; // (asEyes: chosen before he is there)
  let world = null, here = null, placed = () => {};
  if (first !== FIRST || spot) early.add('stop');
  const time = [params.get('at'), given === null ? page.startAt : null].find((t) => Object.hasOwn(TIMES, t));
  if (time) { for (const i of all('time')) i.checked = i.value === time; early.add('time'); } else if (given !== null) for (const i of all('time')) i.checked = Math.abs(given - TIMES[i.value]) <= 1;
  const seasons = seasonRow({ params, now: () => ({ playing: 'game' in $('loading').dataset, player, clock: world, stop: chosen('stop'), time: chosen('time'), link: here && (() => here.link().url) }) }); // (after the stop and the time have been set: it asks what they are at first)

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let who = null, eye = null, behind = 0, t = 0, back = 0, room = null, ask = 0, swing = POSE.swing, square = first === FIRST;
  /** The lens is shifted (walls stay upright), so that he stands beside the sign, or above it in a window higher than wide. k: how much of it, 0..1 */
  const lift = (k) => { if (!(k > 0)) { eye.clearViewOffset(); return; } const a = eye.aspect, tall = a < 1; eye.setViewOffset(a, 1, tall ? 0 : -POSE.aside * a * k, tall ? POSE.lift * k : 0, a, 1); };
  return {
    open({ player: whom, collision, bodies, clock, quality, setQuality, moved, camera }) {
      player = whom; setLook(); if (asEyes) player.firstPerson = true; eyes();
      world = clock; placed = () => { facing(); square = false; sync(false); };
      const facing = () => { behind = player.cameraYaw; player.yaw = behind + Math.PI - 0.45; }; // the body turns to whoever chooses
      if (spot) at = { ...collision.forPlayer.findFree(spot.x, spot.z, player.radius), y: player.position.y };
      act.stop = (id) => {
        const place = PLACES[id], link = spot && id === first;
        if (link) player.place(at.x, at.y, at.z, spot.yaw);
        else if (!place) player.teleport(collision.spawn.x, collision.spawn.z, collision.spawn.yaw);
        else {
          const [x, z] = toWorld(place[0], place[1]), free = collision.forPlayer.findFree(x, z, player.radius);
          player.teleport(free.x, free.z, place[2] * Math.PI / 180);
        }
        facing(); moved?.(); square = !place && !link; swing = link ? 0.12 : place?.[3] ?? POSE.swing; ask = ASK;
      };
      act.time = (id) => { clock.setHours(TIMES[id]); moved?.(); ask = ASK; };
      // Nobody may stand between the lens and him (people wait and talk in groups on the squares): then a few steps aside.
      room = () => {
        if (!square) return; // (on the sidewalks a step aside would be on the road)
        const { x, z } = player.position, fx = Math.sin(behind), fz = Math.cos(behind); // towards the lens
        const taken = (px, pz) => { let n = 0; for (let i = 0; i < bodies.count; i++) { if (bodies.kind[i] !== bodies.KIND.person || Math.abs(bodies.vx[i]) + Math.abs(bodies.vz[i]) > 0.3) continue;
          const dx = bodies.x[i] - px, dz = bodies.z[i] - pz, d = dx * fx + dz * fz; if (d > -0.8 && d < POSE.distance + 1.5 && Math.abs(dx * fz - dz * fx) < 1 + 0.35 * Math.max(0, d)) n++; } return n; };
        let least = taken(x, z), to = null;
        for (let r = 2; least && r <= 8; r += 2) for (let k = 0; k < 8 && least; k++) {
          const free = collision.forPlayer.findFree(x + r * Math.sin(k * Math.PI / 4), z + r * Math.cos(k * Math.PI / 4), player.radius), n = taken(free.x, free.z);
          if (n < least) { least = n; to = free; }
        }
        if (to) { const yaw = behind; player.teleport(to.x, to.z, yaw); facing(); }
      };
      act.graphics = (id) => setQuality(id, true);
      sync = (graphics = true, time = true) => { // (Q, [ and ], ?hour= change them too)
        if (graphics) for (const i of all('graphics')) i.checked = i.value === quality.name;
        if (time) for (const i of all('time')) i.checked = Math.abs(clock.hours - TIMES[i.value]) <= 1;
        if (quality.graphics) {
          const chip = $('menu-chip');
          chip.firstElementChild.textContent = `${quality.graphics.text} How to change that`;
          chip.lastElementChild.replaceChildren(...quality.graphics.how.map((t) => Object.assign(document.createElement('li'), { textContent: t })));
          chip.hidden = false;
        }
        explain();
      };
      sync(!early.has('graphics'), !early.has('time'));
      facing();
      for (const name of early) act[name](chosen(name));
      const photo = () => { $('menu-photo').innerHTML = portrait(player.characterName); };
      $('menu-character').onclick = () => { Promise.resolve(player.nextCharacter()).then(photo); };
      Promise.resolve(player.characterReady).then(photo);
      who = player; eye = camera;
    },
    /** The spot itself, or the nearest that will do; nowhere near: the stop's own start. Not if he has been put elsewhere meanwhile. */
    land(ways) {
      here = ways; if (!spot) return;
      const p = who.position, there = chosen('stop') === first && Math.hypot(p.x - at.x, p.z - at.z) < 0.5;
      at = ways.find(spot); if (!at) forget();
      if (there) act.stop(first);
    },
    /** He stands where he was before the page was loaded again, at the same hour: the view behind the signs goes by that. */
    again() { placed(); },
    /** The streets are full: from now on he can be seen. */
    settled() { ask = 1; },
    update(dt) {
      if (!eye) return true;
      if (who) {
        if (ask && !--ask) room();
        if (!still.matches) t += dt;
        who.pose({ yaw: behind + swing * Math.sin((t * 2 * Math.PI) / POSE.turn), pitch: POSE.pitch, distance: POSE.distance });
        lift(1);
        lensRoom.value = Math.max(0, Math.min(CLEAR, eye.position.distanceTo(who.position) - 1.6)); // (a wall may push the lens close to him: he himself stays)
      } else { back -= dt; lift(back > 0 ? (1 - Math.cos((back / BACK) * Math.PI)) / 2 : 0); }
      return !!who || back > 0;
    },
    leave() { who?.pose(null, behind); who = null; back = BACK; lensRoom.value = 0; },
    play({ openProgress, openMap, openPhoto } = {}) {
      const screen = $('loading'), button = $('menu-open'); forget(); // (from now on its stop is that stop)
      let mouse = false, tip = setTimeout(() => button.classList.remove('new'), NEW * 1000); // was the mouse ever caught? Then it is again when he goes on
      const over = () => ['passport', 'overview', 'photo'].some((id) => $(id) && !$(id).hidden); // (they have their own Tab and Esc)
      const show = () => {
        if (!screen.hidden || over()) return;
        mouse ||= !!document.pointerLockElement; player.release?.(); document.exitPointerLock?.(); sync(); seasons.show(); eyes();
        clearTimeout(tip); button.classList.remove('new');
        const c = player.car, doing = c ? (c.aloft ? 'air' : 'car') : player.riding || player.seat?.boat ? 'bike' : 'foot', keys = document.querySelector(`#menu-keys [value="${doing}"]`); if (keys) keys.checked = true; // (the controls: those he needs now)
        window.__menu();
      };
      const hide = () => { screen.hidden = true; document.activeElement?.blur?.(); };
      const goOn = () => { hide(); if (mouse) player.lock?.(); }; // (refused, as for a second after Esc: a click in the picture takes the mouse again)
      /** Something that lies over the game, from the menu: when it is shut he is back in the game (back: in the menu). */
      const lend = (open, back) => () => {
        hide(); const it = open?.();
        if (!it?.isOpen) { show(); return; }
        const t = setInterval(() => { if (it.isOpen) return; clearInterval(t); if (back && !it.through) show(); else if (mouse && screen.hidden) player.lock?.(); }, 100);
      };
      document.addEventListener('pointerlockchange', () => { mouse ||= !!document.pointerLockElement; });
      screen.addEventListener('resume', goOn);
      screen.addEventListener('start', () => act.stop(chosen('stop')));
      screen.addEventListener('progress', lend(openProgress, true)); screen.addEventListener('map', lend(openMap, false)); screen.addEventListener('photo', lend(openPhoto, false));
      for (const input of all('stop')) input.onchange = null; // now it is a wish until "Go there"
      button.hidden = false; button.classList.add('new'); button.onclick = () => { button.blur(); show(); };
      // (not in the capture phase: the passport and the view from above take their keys first)
      window.addEventListener('keydown', (e) => {
        if (e.repeat || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || (e.code !== 'Escape' && e.code !== 'Tab') || over()) return;
        e.preventDefault(); show();
      });
    },
  };
}
