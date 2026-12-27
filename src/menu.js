// What is chosen in the start menu (index.html draws it and turns its pages, src/loading.js loads behind it): where to start,
// graphics, time of day, character. It can be used from the first moment on; what is chosen before the world is there is done
// as soon as it is. Then the campus itself shows behind the menu, from the place that is chosen.
//
//   const menu = createMenu()       at once
//   menu.open({ player, collision, clock, quality, setQuality, moved })   the player stands: the choices work from here on
import { toWorld } from './frame.js';
import { STOPS } from './transit-data.js';

const FIRST = 'bu-central'; // where a new game starts: the square before the chapel (collision.spawn)
/** Where one stands at each stop: lng, lat on a sidewalk or square, and the way one looks (degrees, 0 north, positive left). */
export const PLACES = {
  packards: [-71.12503, 42.35216, -80],
  babcock: [-71.11975, 42.35140, -80],
  amory: [-71.11477, 42.35081, -80],
  'bu-central': null,
  'bu-east': [-71.10380, 42.34989, 100],
  blandford: [-71.10008, 42.34939, 100],
  kenmore: [-71.09506, 42.34888, 100],
};
const LINE = [...[...STOPS].reverse().map((s) => [s.id, s.sign]), ['kenmore', 'Kenmore']];
const TIMES = { morning: 10, midday: 13, evening: 17.8, night: 22 };

export function createMenu() {
  const $ = (id) => document.getElementById(id), all = (name) => [...document.getElementsByName(name)];
  const early = new Set(), act = { stop: null, graphics: null, time: null }; // chosen before anything could be done about it; what is done
  for (const [id, name] of LINE) {
    const label = document.createElement('label'), input = document.createElement('input'), text = document.createElement('span');
    input.type = 'radio'; input.name = 'stop'; input.value = id; input.checked = id === FIRST; text.textContent = name;
    label.append(input, text); $('menu-stops').append(label);
  }
  const chosen = (name) => all(name).find((i) => i.checked)?.value;
  const where = () => { $('menu-where').textContent = LINE.find(([id]) => id === chosen('stop'))[1]; };
  for (const name in act) for (const input of all(name)) input.onchange = () => { if (name === 'stop') where(); if (act[name]) act[name](input.value); else early.add(name); };
  where();

  return {
    open({ player, collision, clock, quality, setQuality, moved }) {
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
      if (!early.has('graphics')) for (const i of all('graphics')) i.checked = i.value === quality.name;
      if (!early.has('time')) for (const i of all('time')) i.checked = Math.abs(clock.hours - TIMES[i.value]) <= 1; // ?hour=
      facing();
      for (const name of early) act[name](chosen(name));
      $('menu-character').onclick = () => { player.nextCharacter(); };
    },
  };
}
