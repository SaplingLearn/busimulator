// The start menu, drawn over the loading screen of index.html (src/loading.js owns the screen, its downloads and its keys).
//
// While the campus loads, the screen is a map of it, and a train runs along Commonwealth Avenue as far as the loading has
// come. When everything is there the map folds down to a band at the foot, the campus shows above it, and the stops of the
// line are places to start: choosing one takes the player there at once, so what is behind the menu is what he will see.
//
//   const menu = createMenu()       at once: draws the map as soon as the outlines are in (without them: the line alone)
//   menu.progress(0..1)             moves the train
//   menu.open({ player, collision, clock, quality, setQuality, moved })   the choices work from here on
import { toWorld } from './frame.js';
import { STOPS, KENMORE_LNGLAT } from './transit-data.js';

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
const LINE = [...STOPS].reverse().map((s) => ({ id: s.id, name: s.sign, at: toWorld(...s.lnglat) }));
LINE.push({ id: 'kenmore', name: 'Kenmore', at: toWorld(...KENMORE_LNGLAT) });

const TIMES = { morning: 10, midday: 13, evening: 17.8, night: 22 };
const SIDE = 0.07;       // of the width, left free at either end of the line
const BAND = 126;        // px of map above the settings once the campus shows
const COLOURS = { land: '#dde4da', water: '#a5c6d9', house: '#b4705c', bed: '#ffffff', line: '#1d6b45' };

export function createMenu() {
  const $ = (id) => document.getElementById(id);
  const screen = $('loading'), map = $('menu-map'), canvas = map.querySelector('canvas'), stops = $('menu-stops');
  const line = map.querySelector('.line'), done = map.querySelector('.done'), train = map.querySelector('.train');
  const g = canvas.getContext('2d');
  let houses = [], water = [], share = 0, points = [], length = 0, open = false;

  LINE.forEach((s, i) => {
    const label = document.createElement('label'), input = document.createElement('input'), name = document.createElement('span');
    input.type = 'radio'; input.name = 'stop'; input.value = s.id; input.disabled = true; input.checked = s.id === FIRST;
    name.textContent = s.name;
    if (i % 2) label.className = 'under';
    label.append(input, name); stops.append(label); s.label = label;
  });

  // the map is turned so that the avenue lies level: a = metres along the line from its west end, b = metres beside it
  const [x0, z0] = LINE[0].at, [x1, z1] = LINE[LINE.length - 1].at, long = Math.hypot(x1 - x0, z1 - z0);
  const ux = (x1 - x0) / long, uz = (z1 - z0) / long;
  const turned = ([x, z]) => [(x - x0) * ux + (z - z0) * uz, (z - z0) * ux - (x - x0) * uz];
  function draw() {
    const w = map.clientWidth, h = map.clientHeight, ratio = Math.min(2, devicePixelRatio || 1);
    if (!w || !h) return;
    canvas.width = w * ratio; canvas.height = h * ratio;
    const k = (w * (1 - 2 * SIDE)) / long, y0 = h * 0.6;
    const X = (a) => w * SIDE + a * k, Y = (b) => y0 + b * k;
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.fillStyle = COLOURS.land; g.fillRect(0, 0, w, h);
    const fill = (rings) => { for (const r of rings) { r.forEach(([a, b], i) => (i ? g.lineTo(X(a), Y(b)) : g.moveTo(X(a), Y(b)))); g.closePath(); } };
    g.fillStyle = COLOURS.water; g.beginPath(); fill(water); g.fill();
    g.fillStyle = COLOURS.house;
    for (const rings of houses) { g.beginPath(); fill(rings); g.fill('evenodd'); }
    points = LINE.map((s) => { const [a, b] = turned(s.at); return [X(a), Y(b)]; });
    const path = `M${points.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L')}`;
    line.setAttribute('d', path); done.setAttribute('d', path);
    length = done.getTotalLength();
    done.style.strokeDasharray = length;
    LINE.forEach((s, i) => {
      const [x, y] = points[i], name = s.label.lastElementChild, half = name.offsetWidth / 2;
      s.label.style.left = `${x}px`; s.label.style.top = `${y}px`;
      name.style.marginLeft = `${Math.max(4 + half - x, Math.min(0, w - 4 - half - x))}px`; // never past the window's edge
    });
    // the line's middle comes to rest in the middle of the band
    const foot = $('menu-foot').offsetHeight;
    screen.style.setProperty('--cut', `${y0 - BAND / 2}px`);
    screen.style.setProperty('--drop', `${h - foot - BAND / 2 - y0}px`);
    move();
  }
  function move() {
    if (!length) return;
    done.style.strokeDashoffset = length * (1 - share);
    const p = done.getPointAtLength(length * share), q = done.getPointAtLength(Math.max(0, length * share - 1)), r = done.getPointAtLength(Math.min(length, length * share + 1));
    train.setAttribute('transform', `translate(${p.x} ${p.y}) rotate(${Math.atan2(r.y - q.y, r.x - q.x) * 180 / Math.PI})`);
  }
  const world = (ring) => ring.map(([lng, lat]) => turned(toWorld(lng, lat)));
  const base = import.meta.env?.BASE_URL ?? '/';
  const read = (name) => fetch(`${base}data/${name}`).then((r) => (r.ok ? r.json() : null)).catch(() => null); // no map: the line alone will do
  read('building-footprints.json').then((d) => { if (d) { houses = d.map((b) => b.rings.map(world)); draw(); } });
  read('river.json').then((d) => { if (d) { water = d.polygons.map((p) => world(p.polygon)); draw(); } });
  const watch = new ResizeObserver(draw);
  watch.observe(map); watch.observe($('menu-foot'));

  return {
    progress(v) { share = v; move(); },
    close() { watch.disconnect(); },
    open({ player, collision, clock, quality, setQuality, moved }) {
      open = true;
      const facing = () => { player.yaw = player.cameraYaw + Math.PI - 0.45; }; // the body turns to whoever chooses
      const go = (id) => {
        const place = PLACES[id];
        if (!place) player.teleport(collision.spawn.x, collision.spawn.z, collision.spawn.yaw);
        else {
          const [x, z] = toWorld(place[0], place[1]), free = collision.forPlayer.findFree(x, z, player.radius);
          player.teleport(free.x, free.z, place[2] * Math.PI / 180);
        }
        facing(); moved?.();
      };
      for (const s of LINE) { const input = s.label.firstElementChild; input.disabled = false; input.onchange = () => go(input.value); }
      for (const input of document.getElementsByName('time')) input.checked = Math.abs(clock.hours - TIMES[input.value]) <= 1; // ?hour=
      for (const input of document.getElementsByName('time')) input.onchange = () => { clock.setHours(TIMES[input.value]); moved?.(); };
      $('menu-character').onclick = () => { player.nextCharacter(); };
      const graphics = $('menu-graphics');
      graphics.value = quality.name;
      graphics.onchange = () => { setQuality(graphics.value, true); };
      facing();
      draw();
    },
    get isOpen() { return open; },
  };
}
