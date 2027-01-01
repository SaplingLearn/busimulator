// The link to the spot where one stands: "Copy link to this spot" in the menu over the game writes it, and whoever opens it starts there.
//
//   https://campus.proto.boston/kenmore?spot=42.348903,-71.095185,260&when=17:45&day=3
//     /kenmore   the page of the nearest stop (src/share-pages.js): only the path can choose the picture that a chat shows
//     spot       latitude, longitude (7 cm), the way one looks (whole degrees, 0 north, 90 west) and, only where the ground has more than one level
//                (the bridge, a parking deck), the height of the feet in m
//     when, day  the hour (it goes on from there; ?hour= stops the clock) and the weekday, 0 a Sunday: src/clock.js
//
//   linkTo({ x, z, yaw, y, hours, day }, origin) -> the address      readSpot(params) -> { x, z, yaw, y } or null: whatever makes no sense is ignored
//   createGround({ collision, places, net, decks, edge, cars }).find({ x, z, y }) -> { x, y, z, off } or null     the place itself if one can stand there:
//                on the ground, off road and rails, in no wall and no car, inside the border, and with a way out; else the nearest one, `off` m away
//   createHere({ ctx, systems }) -> { find, spot, link, copy }        for the button (the event "link" of #loading) and for src/menu.js
//   passOn(url, { phone }) -> 'shared', 'left', 'copied' or 'shown'   the phone's own share sheet, or a copy, or at least the page's own address
//
// The writer and the reader ask the same find(): a link never leads to a place that the game would have to correct, unless the world has changed since.
import { fromWorld, toWorld } from './frame.js';
import { footing } from './land.js';
import { KENMORE_LNGLAT, STOPS } from './transit-data.js';
import { edge as border } from './world-edge.js';

const BODY = 0.37, TALL = 1.75, STEP = 0.25; // m: the player (src/player.js: 0.35), and the highest step on foot
const OFF_ROAD = 0.3, OFF_RAILS = 0.2, STOREY = 2.5; // m; lanes and people so far above or below each other have nothing to do with one another
const FAR = 16;           // m from the spot to another one that will do
const WORK = 100000;      // places looked at for one link, at most (half a second, on the turnpike; nearly everywhere it is a few ms): who then has found nothing gets the stop's own start
const FLOOR = 6000;       // m2 of floor felt out before one says that there is no way out
const RAD = Math.PI / 180, hyp = (x, z) => Math.sqrt(x * x + z * z);

// ---- the address ----------------------------------------------------------------------------------------------------------------------------
const STOP = [...STOPS, { id: 'kenmore', lnglat: KENMORE_LNGLAT }].map((s) => ({ id: s.id, at: toWorld(...s.lnglat) }));
export const stopNear = (x, z) => STOP.reduce((a, b) => (hyp(b.at[0] - x, b.at[1] - z) < hyp(a.at[0] - x, a.at[1] - z) ? b : a)).id;
export const clockText = (h) => { const m = Math.floor(h * 60 + 1e-6) % 1440; return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };

/** spot false: only the stop, with hour and weekday. */
export function linkTo({ x, z, yaw = 0, y, hours, day, spot = true }, origin) {
  const [lng, lat] = fromWorld(x, z), turn = ((Math.round(yaw / RAD) % 360) + 360) % 360, l = [];
  if (spot) l.push(`spot=${lat.toFixed(6)},${lng.toFixed(6)},${turn}${Number.isFinite(y) ? `,${y.toFixed(1)}` : ''}`);
  if (Number.isFinite(hours)) l.push(`when=${clockText(hours)}`);
  if (Number.isFinite(day)) l.push(`day=${((Math.floor(day) % 7) + 7) % 7}`);
  return `${origin}/${stopNear(x, z)}${l.length ? `?${l.join('&')}` : ''}`;
}
export function readSpot(params) {
  const said = params.get('spot')?.trim().split(',') ?? [];
  if (said.length < 3 || said.length > 4 || !said.every((s) => /^-?\d{1,3}(\.\d{1,12})?$/.test(s))) return null;
  const [lat, lng, turn, y] = said.map(Number), [x, z] = toWorld(lng, lat);
  if (!Number.isFinite(x + z) || !border.inside(x, z) || Math.abs(turn) > 360) return null;
  return { x, z, yaw: turn * RAD, y };
}

// ---- the ground -----------------------------------------------------------------------------------------------------------------------------
/** collision: the player's own (forPlayer); places: src/people-places.js; net: the road network; cars: { n, x, z, h, hl, hw }, those that are parked. */
export function createGround({ collision, places, net, surface, decks, edge = border, cars = null }) {
  const lane = { lane: -1, s: 0, dist: 0 }, shut = new Set(), cell = (x, y, z) => `${Math.round(x)},${Math.round(y / STOREY)},${Math.round(z)}`; let work = WORK;
  const free = (x, y, z, r = BODY) => { const f = footing(x, y, z); return collision.isFree(x, z, r, f, f + TALL); };
  function onRoad(x, z, y) {
    if (decks && (places.onMotorway(x, z) || decks.over(x, z) < Infinity || Math.abs(y - places.groundY(x, z, 0)) > 1)) { // on a bridge or under one: only the lanes of this level count
      const low = surface?.surfaceY(x, z) ?? 0, here = new Map(), r = net.nearestLane(x, z, lane, ({ layer }) => { if (!here.has(layer)) here.set(layer, Math.abs(decks.laneY(x, z, layer, low) - y) < STOREY); return here.get(layer); });
      return !!r && r.dist - net.lanes[r.lane].width / 2 < OFF_ROAD;
    }
    return places.roadClear(x, z) < OFF_ROAD || (surface?.kerbDist(x, z) ?? 1) < 0; // (beside the lanes cars are parked)
  }
  function inCar(x, z) {
    for (let i = 0; cars && i < cars.n; i++) {
      const dx = x - cars.x[i], dz = z - cars.z[i]; if (dx * dx + dz * dz > 49) continue;
      const s = Math.sin(cars.h[i]), c = Math.cos(cars.h[i]);
      if (Math.abs(dx * s + dz * c) < cars.hl[i] + BODY && Math.abs(dx * c - dz * s) < cars.hw[i] + BODY) return true;
    }
    return false;
  }
  /** His height after walking straight to (a, b), or NaN: a wall, or a step too high. */
  function walk(x, y, z, a, b, step = 0.34) {
    const n = Math.max(1, Math.ceil(hyp(a - x, b - z) / step)), dx = (a - x) / n, dz = (b - z) / n;
    work -= n; if (work < 0) return NaN;
    for (let i = 1; i <= n; i++) {
      const px = x + dx * i, pz = z + dz * i; let g = places.groundY(px, pz, y);
      if (g - y > STEP) { const h = places.groundY(px - dx / 2, pz - dz / 2, y); if (h - y > STEP) return NaN; g = places.groundY(px, pz, h); if (g - h > STEP) return NaN; } // (stairs)
      if (!free(px, g, pz, 0.35)) return NaN;
      y = g;
    }
    return y;
  }
  const goes = (x, y, z, n) => !Number.isNaN(walk(x, y, z, places.nX[n], places.nZ[n], 0.2)); // (between two walls that nearly meet is no way);
  /**
   * Is it a place people get to? Straight on to the map of the walks, as from nearly everywhere; else the floor is felt out all around, metre by metre, until a
   * point of that map is near. In vain: a yard, a shut room, the river, a roof.
   */
  function open(x, y, z) {
    const out = (a, h, b, d) => places.clearNodes(a, b, d).slice(0, 5).some((n) => goes(a, h, b, n)); if (out(x, y, z, 30)) return true;
    const fast = places.onMotorway(x, z), seen = new Set(['0,0']), felt = [[0, y, 0]]; // fast: beside the turnpike or the river road, then without crossing it
    for (let k = 0; k < felt.length && felt.length < FLOOR && work > 0; k++) {
      const [i, h, j] = felt[k]; if (k && out(x + i, h, z + j, 2)) return true;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const p = x + i + a, q = z + j + b, key = `${i + a},${j + b}`; if (seen.has(key) || edge.distance(p, q) < 0.4) continue;
        const g = walk(x + i, h, z + j, p, q); if (g !== g || (fast && onRoad(p, q, g))) continue;
        seen.add(key); felt.push([i + a, g, j + b]);
      }
    }
    if (work > 0) for (const [i, h, j] of felt) shut.add(cell(x + i, h, z + j));
    return false;
  }
  /** The height one stands at there, or NaN: no place for anybody. */
  function stand(x, z, from) {
    if (edge.distance(x, z) < 0.5) return NaN;
    const y = places.groundY(x, z, from);
    if (!free(x, y, z) || onRoad(x, z, y) || places.railSlack(x, z) < OFF_RAILS || inCar(x, z) || shut.has(cell(x, y, z))) return NaN;
    return open(x, y, z) ? y : NaN;
  }
  function find({ x, z, y: from }, most = FAR) {
    work = WORK;
    for (let r = 0; r <= most && work > 0; r += r < 4 ? 0.4 : 0.8) for (let n = r ? Math.ceil(r * 5) : 1, k = 0; k < n; k++) {
      const a = (2 * Math.PI * k) / n, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r, y = stand(px, pz, from);
      if (y === y) return { x: px, y, z: pz, off: r };
    }
    return null;
  }
  return { find, stand(x, z, from) { work = WORK / 4; return stand(x, z, from); } };
}

// ---- given away -----------------------------------------------------------------------------------------------------------------------------
/** To be called while a click is still being answered: browsers allow neither way later. */
export async function passOn(url, { phone = false, nav = globalThis.navigator, doc = globalThis.document, history = globalThis.history } = {}) {
  if (phone && nav?.share) try { await nav.share({ title: 'Proto Campus', url }); return 'shared'; } catch (e) { if (e?.name === 'AbortError') return 'left'; } // (they thought better of it)
  try { await nav.clipboard.writeText(url); return 'copied'; } catch { /* not allowed, or no https */ }
  const was = doc.activeElement, field = Object.assign(doc.createElement('textarea'), { value: url, readOnly: true });
  field.style.cssText = 'position:fixed;left:0;top:0;opacity:0;font-size:16px'; // (smaller, and a phone zooms in)
  doc.body.append(field); field.select();
  let ok = false; try { ok = doc.execCommand('copy'); } catch { /* nor that */ }
  field.remove(); was?.focus?.({ preventScroll: true });
  if (ok) return 'copied';
  history?.replaceState(history.state, '', url);
  return 'shown';
}
let gone = 0;
/** A short word, also while the menu is open (docs/ui.md). */
export function sayOver(text, doc = document) {
  const box = doc.getElementById('notice'); if (!box) return;
  box.classList.add('over'); void box.offsetWidth; box.firstElementChild.textContent = text; box.classList.add('on');
  clearTimeout(gone); gone = setTimeout(() => { box.classList.remove('on'); gone = setTimeout(() => box.classList.remove('over'), 300); }, 2800);
}
/** "Send it to my computer": the address of this page, with the spot and the hour it came with. */
export async function sendOn() {
  const u = new URL(location.href); u.searchParams.delete('anew');
  const how = await passOn(u.href, { phone: true });
  if (how === 'copied') sayOver('Link copied. Open it on a computer.'); else if (how === 'shown') sayOver('Copy the address of this page.');
}

export function createHere({ ctx, systems, screen = globalThis.document?.getElementById('loading') }) {
  const { player, clock } = ctx, places = systems.people.places;
  const ground = createGround({ collision: ctx.collision.forPlayer, places, net: ctx.roadnet, surface: ctx.surface, decks: ctx.decks, cars: systems.traffic?.parkedCars });
  /** Before the front door of the house he is in, the nearest of them, looking at it. */
  function before(ref) {
    const p = player.position, mine = (systems.interiors?.doors ?? []).filter((d) => d.ref === ref).sort((a, b) => hyp(a.x - p.x, a.z - p.z) - hyp(b.x - p.x, b.z - p.z));
    for (const d of mine) for (let out = d.run + 1.4; out < d.run + 9; out += 0.6) {
      const x = d.x + d.outX * out, z = d.z + d.outZ * out, y = ground.stand(x, z, d.y);
      if (y === y) return { x, y, z, yaw: Math.atan2(d.outX, d.outZ), how: 'door' };
    }
    return null;
  }
  /** Where a link made now leads: here; from a room to the front door; from a car, a trolley or the air to a place beside it; null: nowhere near. */
  function spot() {
    const p = player.ashore ?? player.position, room = systems.interiors?.inside; if (room) return before(room.ref);
    const on = systems.ride?.on || player.car || player.flying, at = ground.find({ x: p.x, z: p.z, y: player.flying ? undefined : p.y });
    return at && { ...at, yaw: player.cameraYaw, how: on || at.off > 2 ? 'near' : 'here' };
  }
  function link(origin = location.origin) {
    const s = spot(), p = player.position, time = { hours: clock.hours, day: clock.day };
    if (!s) return { url: linkTo({ x: p.x, z: p.z, spot: false, ...time }, origin), how: 'stop' };
    const plain = places.groundY(s.x, s.z); // (what a link without a height means)
    return { url: linkTo({ ...s, y: Math.abs(plain - s.y) > 0.5 ? s.y : undefined, ...time }, origin), how: s.how };
  }
  const WHERE = { here: 'here', near: 'close by', door: 'at the front door', stop: 'at the nearest stop' };
  async function copy() {
    const l = link(), hour = clockText(clock.hours), way = await passOn(l.url, { phone: document.body.classList.contains('touch') });
    if (way === 'copied') sayOver(`Link copied. It starts ${WHERE[l.how]}, at ${hour}.`); else if (way === 'shown') sayOver('The address of this page leads here now.');
    return l.url;
  }
  screen?.addEventListener('link', copy);
  return { find: ground.find, spot, link, copy };
}
