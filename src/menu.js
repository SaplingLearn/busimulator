// What is chosen in the start menu (play.html draws it and turns its pages, src/loading.js loads behind it): where to start,
// time of day, graphics, look speed, character. It can be used from the first moment on; what is chosen before the world is there is done
// as soon as it is. Then the campus itself shows behind the signs, from the place that is chosen, and the view goes slowly to
// and fro round the player until he comes in.
//
//   const menu = createMenu(params)  at once; ?from=<stop> and ?at=<time of day> come from the front page (index.html)
//   menu.open({ player, collision, bodies, clock, quality, setQuality, moved, camera })   the player stands: the choices work from here on
//   menu.settled()                   the streets are full
//   menu.update(dt)                  each picture; false: it is over, no need to ask again
//   menu.leave()                     he plays: the view goes over to the usual one behind him
//   menu.play()                      the player is in: the button "Menu" and Esc (when the mouse is free) open it over the running game
import { lensRoom } from './character.js';
import { toWorld } from './frame.js';
import { portrait } from './passport-portrait.js';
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
/** The stops from west to east: [what is near, how far along the line it is drawn (0..1)]. The front page has them too. */
export const LINE = {
  packards: ['Where the trams lean into the bend', 0],
  babcock: ['The arena, the running track and the two tall dormitories', 0.169],
  amory: ['The old car showrooms, on the way to the bridge', 0.338],
  'bu-central': ['The chapel, its plaza and the lawn above the river', 0.553],
  'bu-east': ['The stack of books, the three towers and the row houses', 0.686],
  blandford: ['The green dome, the river landing and the parking deck', 0.83],
  kenmore: ['The square with its glass canopy', 1],
};
const NAMES = { ...Object.fromEntries(STOPS.map((s) => [s.id, s.sign])), kenmore: 'Kenmore' }, IDS = Object.keys(LINE);
/** What a preset means to who plays: said under the four of them. */
const GRAPHICS = { low: 'Fastest. Half the usual people and cars.', medium: 'Fast. Somewhat fewer people and cars.', high: 'Full streets, sharp up close.', ultra: 'The sharpest. For a strong graphics card.' };
const LOOK = 'campus-look-speed';
export const TIMES = { morning: 10, midday: 13, evening: 17.8, night: 22 };
/** The view behind the signs: how high it looks down (radians), m from the player, how far it swings (radians) and how long that takes (s); lift: the share of the picture's
 *  height he is moved up by, out from behind the sign (the lens is shifted, so walls stay upright). */
const POSE = { pitch: 0.06, distance: 6.6, swing: 0.3, turn: 46, lift: 0.17 }, BACK = 1.2; // s: the lens goes back when he plays
const CLEAR = 3.6; // m: who passes closer to the lens than that melts away
const ASK = 3; // pictures after a choice until everybody stands where he belongs

export function createMenu(params = new URLSearchParams()) {
  const $ = (id) => document.getElementById(id), all = (name) => [...document.getElementsByName(name)];
  const make = (tag, text = '', more = {}) => Object.assign(document.createElement(tag), { textContent: text }, more);
  const early = new Set(), act = { stop: null, graphics: null, time: null }; // chosen before anything could be done about it; what is done
  const first = IDS.includes(params.get('from')) ? params.get('from') : FIRST, roll = $('menu-roll').firstElementChild, rail = $('menu-stops').querySelector('.rail');
  for (const [i, id] of IDS.entries()) {
    const label = make('label'), name = make('p'), half = (k) => Math.abs((LINE[IDS[k]]?.[1] ?? 9) - LINE[id][1]) / 2; // to the middle between two stops; the ends are free
    for (const [k, v] of [['--x', LINE[id][1]], ['--before', half(i - 1)], ['--after', half(i + 1)]]) label.style.setProperty(k, v);
    label.append(make('input', '', { type: 'radio', name: 'stop', value: id, checked: id === first }), make('span', NAMES[id]));
    $('menu-stops').append(label);
    name.append(make('b', NAMES[id]), make('span', LINE[id][0])); roll.append(name);
  }
  const chosen = (name) => all(name).find((i) => i.checked)?.value;
  const explain = () => { $('menu-graphics').textContent = GRAPHICS[chosen('graphics')] ?? 'Picked for your computer once the campus is loaded.'; };
  const look = $('menu-look'), setLook = () => { if (player) player.lookSpeed = +look.value; };
  let player = null, sync = () => {};
  try { look.value = localStorage.getItem(LOOK) || 1; } catch { /* private window */ }
  look.oninput = () => { setLook(); try { localStorage.setItem(LOOK, look.value); } catch { /* private window */ } };
  let at = -1;
  const where = () => { // the curtain rolls to the name, the tram goes there
    const i = IDS.indexOf(chosen('stop')), tram = rail.querySelector('.tram');
    if (at >= 0 && i !== at) tram.classList.toggle('back', i < at);
    at = i; roll.style.setProperty('--i', i); rail.style.setProperty('--x', LINE[IDS[i]][1]);
  };
  for (const name in act) for (const input of all(name)) input.onchange = () => { if (name === 'stop') where(); if (name === 'graphics') explain(); if (act[name]) act[name](input.value); else early.add(name); };
  where(); explain();
  if (first !== FIRST) early.add('stop');
  if (Object.hasOwn(TIMES, params.get('at'))) { for (const i of all('time')) i.checked = i.value === params.get('at'); early.add('time'); }

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let who = null, eye = null, behind = 0, t = 0, back = 0, room = null, ask = 0, swing = POSE.swing, square = first === FIRST;
  const lift = (k) => { if (k > 0) eye.setViewOffset(eye.aspect, 1, 0, k, eye.aspect, 1); else eye.clearViewOffset(); };
  return {
    open({ player: whom, collision, bodies, clock, quality, setQuality, moved, camera }) {
      player = whom; setLook();
      const facing = () => { behind = player.cameraYaw; player.yaw = behind + Math.PI - 0.45; }; // the body turns to whoever chooses
      act.stop = (id) => {
        const place = PLACES[id];
        if (!place) player.teleport(collision.spawn.x, collision.spawn.z, collision.spawn.yaw);
        else {
          const [x, z] = toWorld(place[0], place[1]), free = collision.forPlayer.findFree(x, z, player.radius);
          player.teleport(free.x, free.z, place[2] * Math.PI / 180);
        }
        facing(); moved?.(); square = !place; swing = place?.[3] ?? POSE.swing; ask = ASK;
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
    /** The streets are full: from now on he can be seen. */
    settled() { ask = 1; },
    update(dt) {
      if (!eye) return true;
      if (who) {
        if (ask && !--ask) room();
        if (!still.matches) t += dt;
        who.pose({ yaw: behind + swing * Math.sin((t * 2 * Math.PI) / POSE.turn), pitch: POSE.pitch, distance: POSE.distance });
        lift(POSE.lift);
        lensRoom.value = Math.max(0, Math.min(CLEAR, eye.position.distanceTo(who.position) - 1.6)); // (a wall may push the lens close to him: he himself stays)
      } else { back -= dt; lift(back > 0 ? POSE.lift * (1 - Math.cos((back / BACK) * Math.PI)) / 2 : 0); }
      return !!who || back > 0;
    },
    leave() { who?.pose(null, behind); who = null; back = BACK; lensRoom.value = 0; },
    play() {
      const screen = $('loading'), button = $('menu-open');
      let locked = false;
      const show = () => {
        if (!screen.hidden) return;
        locked = !!document.pointerLockElement; player.release?.(); document.exitPointerLock?.(); sync();
        screen.dataset.game = ''; screen.hidden = false; window.__page('main'); $('menu-play').focus({ preventScroll: true });
      };
      screen.addEventListener('resume', () => {
        screen.hidden = true; document.activeElement?.blur?.();
        if (locked) try { player.lock?.(); } catch { /* refused: a click takes the mouse again */ }
      });
      button.hidden = false; button.onclick = () => { button.blur(); show(); };
      // (not in the capture phase: the passport and the view from above take their Escape first)
      window.addEventListener('keydown', (e) => { if (e.code === 'Escape' && !e.repeat && !e.defaultPrevented) { e.preventDefault(); show(); } });
    },
  };
}
