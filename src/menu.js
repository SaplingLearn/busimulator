// What is chosen in the start menu (play.html draws it and turns its pages, src/loading.js loads behind it): where to start,
// graphics, time of day, character. It can be used from the first moment on; what is chosen before the world is there is done
// as soon as it is. Then the campus itself shows behind the menu, from the place that is chosen.
//
//   const menu = createMenu(params)  at once; ?from=<stop> and ?at=<time of day> come from the front page (index.html)
//   menu.open({ player, collision, clock, quality, setQuality, moved })   the player stands: the choices work from here on
//   menu.play()                     the player is in: the button "Menu" and Esc (when the mouse is free) open it over the running game
import { toWorld } from './frame.js';
import { STOPS } from './transit-data.js';

const FIRST = 'bu-central'; // where a new game starts: the square before the chapel (collision.spawn)
/** Where one stands at each stop: lng, lat on a sidewalk or square, and the way one looks (degrees, 0 north, positive left);
 * no place where a car may drive through the lens some 6 m behind (a drive, the mouth of a side street). */
export const PLACES = {
  packards: [-71.12503, 42.35216, -80],
  babcock: [-71.119895, 42.351437, -80],
  amory: [-71.11477, 42.35081, -80],
  'bu-central': null,
  'bu-east': [-71.10380, 42.34989, 100],
  blandford: [-71.10008, 42.34939, 100],
  kenmore: [-71.095185, 42.348903, 100],
};
const LINE = [...[...STOPS].reverse().map((s) => [s.id, s.sign]), ['kenmore', 'Kenmore']];
/** What a preset means to who plays: said under the four of them. */
const GRAPHICS = { low: 'Fastest. Half the usual people and cars.', medium: 'Fast. Somewhat fewer people and cars.', high: 'Full streets, sharp up close.', ultra: 'The sharpest. For a strong graphics card.' };
const LOOK = 'campus-look-speed';
const TIMES = { morning: 10, midday: 13, evening: 17.8, night: 22 };

export function createMenu(params = new URLSearchParams()) {
  const $ = (id) => document.getElementById(id), all = (name) => [...document.getElementsByName(name)];
  const early = new Set(), act = { stop: null, graphics: null, time: null }; // chosen before anything could be done about it; what is done
  for (const [id, name] of LINE) {
    const label = document.createElement('label'), input = document.createElement('input'), text = document.createElement('span');
    input.type = 'radio'; input.name = 'stop'; input.value = id; input.checked = id === FIRST; text.textContent = name;
    label.append(input, text); $('menu-stops').append(label);
  }
  let player = null, sync = () => {};
  const explain = () => { $('menu-graphics').textContent = GRAPHICS[chosen('graphics')] ?? 'Picked for your computer once the campus is loaded.'; };
  const look = $('menu-look'), setLook = () => { if (player) player.lookSpeed = +look.value; };
  try { look.value = localStorage.getItem(LOOK) || 1; } catch { /* private window */ }
  look.oninput = () => { setLook(); try { localStorage.setItem(LOOK, look.value); } catch { /* private window */ } };
  const chosen = (name) => all(name).find((i) => i.checked)?.value;
  const where = () => { $('menu-where').textContent = LINE.find(([id]) => id === chosen('stop'))[1]; };
  for (const name in act) for (const input of all(name)) input.onchange = () => { if (name === 'stop') where(); if (name === 'graphics') explain(); if (act[name]) act[name](input.value); else early.add(name); };
  const from = all('stop').find((i) => i.value === params.get('from')), at = all('time').find((i) => i.value === params.get('at'));
  if (from && from.value !== FIRST) { from.checked = true; early.add('stop'); }
  if (at) { at.checked = true; early.add('time'); }
  where(); explain();

  return {
    open({ player: who, collision, clock, quality, setQuality, moved }) {
      player = who; setLook();
      const facing = () => { player.yaw = player.cameraYaw + Math.PI - 0.45; }; // the body turns to whoever chooses
      act.stop = (id) => {
        const place = PLACES[id];
        if (!place) player.teleport(collision.spawn.x, collision.spawn.z, collision.spawn.yaw);
        else {
          const [x, z] = toWorld(place[0], place[1]), free = collision.forPlayer.findFree(x, z, player.radius);
          player.teleport(free.x, free.z, place[2] * Math.PI / 180);
        }
        facing(); moved?.();
      };
      act.time = (id) => { clock.setHours(TIMES[id]); moved?.(); };
      act.graphics = (id) => setQuality(id, true);
      sync = (graphics = true, time = true) => { // (Q, [ and ] change them too)
        if (graphics) for (const i of all('graphics')) i.checked = i.value === quality.name;
        if (time) for (const i of all('time')) i.checked = Math.abs(clock.hours - TIMES[i.value]) <= 1;
        explain();
      };
      sync(!early.has('graphics'), !early.has('time'));
      facing();
      for (const name of early) act[name](chosen(name));
      $('menu-character').disabled = false; $('menu-character').onclick = () => { player.nextCharacter(); };
    },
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
