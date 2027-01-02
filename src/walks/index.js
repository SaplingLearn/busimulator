// A walk with a name (src/walks/all.js): the dashed line on the ground leads from place to place, and at each of them one hears a
// sentence. It is chosen in the view from above (src/walks/panel.js) and goes on after a reload.
//
//   const walks = createWalks({ ctx, systems, overview, shut })     src/main.js; shut(): does something lie over the game?
//   walks.update(dt)                 every picture; four looks a second while one is on, else nothing
//   walks.start(id), walks.first() (the one under way goes on, before any other way that is shown), walks.stop()    walks.now -> { walk, step } or null      walks.leads: is the line on the ground ours?
//   walks.routeOf(walk) -> { points, long }      all of it, for the list and for the line seen from above
//   follow(points, x, z, near, ahead, out), gatesOf(points, net)     pure
//
// No clock, no score, nothing to fail. It is the quietest thing there is: an errand, "Show the way" to another place, a room, a car, a trolley and the
// air come first, and it waits. The arrow points along the line, never straight at the place, so it never points across a street where there
// is no crossing; at a red light it goes, and the line says that there is no hurry. One entry in localStorage: which walk, which place.
import { createFeet, findWay } from '../overview-way.js';
import { metres, onFoot } from '../walk-times.js';
import { WALKS } from './all.js';

export const KEY = 'busimulator.walk', VERSION = 1;
export const WALK = {
  look: 0.25,               // s between two looks
  near: 9, storey: 2.5,     // m: he is there (a place may say another `r`); no higher or lower than this, or it is the bridge above
  lost: 50, again: 5,       // m from the line, s: then a new one is looked for, no more often than this
  ahead: 9,                 // m along the line to where the arrow points
  kerb: 7,                  // m before a crossing: what its light shows is said
  heard: 70,                // m he may have walked on while the sentence still stands there
};
export const RED = 'The light is red. No hurry.', TRAIN = 'A train first. No hurry.';
const hyp = (x, z) => Math.sqrt(x * x + z * z), wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
/** 'The law tower' -> 'the law tower', in the middle of a line. */
export const low = (name) => name.replace(/^The /, 'the ');

/** Where on the way is he? out: s m along it (of two that are as near the one closer to `near`), off m from it, left m to its end, x, z the point `ahead` m farther on. */
export function follow(points, x, z, near, ahead, out) {
  let s = 0, best = Infinity; out.off = Infinity;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], ux = b[0] - a[0], uz = b[1] - a[1], l = hyp(ux, uz); if (l < 1e-6) continue;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[1]) * uz) / (l * l))), d = hyp(a[0] + ux * t - x, a[1] + uz * t - z), c = d + Math.abs(s + l * t - near) * 0.03;
    if (c < best) { best = c; out.s = s + l * t; out.off = d; }
    s += l;
  }
  out.left = s - out.s; let to = Math.min(s, out.s + ahead); out.x = points[points.length - 1][0]; out.z = points[points.length - 1][1];
  for (let i = 1; i < points.length; i++) { const a = points[i - 1], b = points[i], l = hyp(b[0] - a[0], b[1] - a[1]); if (to <= l && l > 1e-6) { out.x = a[0] + ((b[0] - a[0]) * to) / l; out.z = a[1] + ((b[1] - a[1]) * to) / l; break; } to -= l; }
  return out;
}
/** The crossings with a light or a railway on a way: [{ id, rail, from, to }], m along it, in its order. */
export function gatesOf(points, net) {
  const out = [], o = {};
  for (const c of net.crossings) {
    if (!c.walk || (c.signal < 0 && !c.rail)) continue;
    follow(points, c.a[0], c.a[1], 0, 0, o); if (o.off > 1.2) continue; const a = o.s; follow(points, c.b[0], c.b[1], a, 0, o); if (o.off > 1.2 || Math.abs(o.s - a) < 1) continue;
    out.push({ id: c.id, rail: !!c.rail, from: Math.min(a, o.s), to: Math.max(a, o.s) });
  }
  return out.sort((a, b) => a.from - b.from);
}

export function createWalks({ ctx, systems, overview, shut = () => false, storage, doc = globalThis.document, walks = WALKS }) {
  let store = null; try { store = storage === undefined ? globalThis.localStorage ?? null : storage; } catch { /* forbidden */ }
  const { player } = ctx, routes = new Map(), at = { s: 0, off: 0, left: 0, x: 0, z: 0 };
  let now = null, points = null, gates = [], long = 0, tick = 0, since = Infinity, told = null, waits = '', feet = null;
  try { const v = JSON.parse(store?.getItem(KEY) ?? 'null'), w = v?.v === VERSION && walks.find((q) => q.id === v.id); if (w && Number.isInteger(v.step) && v.step >= 0 && v.step < w.stations.length) now = { walk: w, step: v.step }; } catch { /* begins without */ }
  const save = () => { try { if (now) store?.setItem(KEY, JSON.stringify({ v: VERSION, id: now.walk.id, step: now.step })); else store?.removeItem(KEY); } catch { /* full or forbidden: it lasts as long as the page */ } };
  const line = createLine(doc), places = () => systems.people.places, leads = () => overview.way?.on === true && overview.way.name.startsWith('walk/');

  const between = (a, b) => findWay(ctx.roadnet, places(), a.x, a.z, b.x, b.z, { ay: a.y, by: b.y ?? 0, feet: (feet ??= createFeet(ctx, places())) });
  /** The whole of a walk, from its first place to its last. */
  function routeOf(w) {
    let r = routes.get(w.id); if (r) return r;
    const all = []; let from = null;
    for (const s of w.stations) { const a = { x: s.at[0], z: s.at[1], y: s.y ?? places().groundY(s.at[0], s.at[1]) }; if (from) { const l = between(from, a) ?? [[from.x, from.z], [a.x, a.z]]; all.push(...(all.length ? l.slice(1) : l)); } from = a; }
    routes.set(w.id, r = { points: all, long: metres(all) }); return r;
  }
  /** Metres from where he stands to its first place; 0: he is there. */
  function toBegin(w) { const s = w.stations[0], p = player.position; if (hyp(s.at[0] - p.x, s.at[1] - p.z) < (s.r ?? WALK.near)) return 0; const l = between(p, { x: s.at[0], z: s.at[1], y: s.y ?? 0 }); return l ? metres(l) : hyp(s.at[0] - p.x, s.at[1] - p.z); }

  /** A line from where he is to the next place. */
  function lead() {
    const s = now.walk.stations[now.step]; since = 0; points = between(player.position, { x: s.at[0], z: s.at[1], y: s.y ?? 0 });
    if (!points) return; long = metres(points); gates = gatesOf(points, ctx.roadnet); at.s = 0; overview.wayLine().show(points, `walk/${now.walk.id}`, true);
  }
  function forget() { points = null; since = Infinity; if (leads()) overview.way.clear(); line.hide(); }
  /** He has chosen the walk: the way to another place that is still shown goes, or the walk would wait for it and nothing would seem to happen. */
  function first() { if (overview.way?.on && !leads()) { overview.way.clear(); forget(); } }
  function start(id, step = 0) { const w = walks.find((q) => q.id === id); if (!w) return false; forget(); first(); now = { walk: w, step }; told = null; waits = ''; tick = 0; save(); return true; }
  function stop() { if (!now) return; forget(); now = told = null; save(); }
  /** What comes first, in a word, or ''. */
  function before() {
    if (systems.errands?.state) return 'errand'; if (overview.way?.on && !leads()) return 'way';
    return player.indoors ? 'room' : player.car ? 'car' : player.flying ? 'air' : ctx.ride?.on ? 'trolley' : '';
  }
  function arrive() {
    const w = now.walk, s = w.stations[now.step]; forget(); told = { line: s.says, note: `That was "${w.title}".` };
    if (now.step === w.stations.length - 1) { now = null; save(); return; }
    now.step++; save(); lead(); told.note = `Next: ${low(w.stations[now.step].name)}, ${onFoot(points ? long : 0)}.`;
  }
  function look() {
    const p = player.position; since += WALK.look;
    if (told && systems.happenings && doc?.getElementById?.('say')?.hidden !== false) { systems.happenings.say(told, p.x, p.z, WALK.heard); told = null; } // (nobody is cut short)
    if (!now) return;
    const w = before(); if (w !== waits) { waits = w; if (w) forget(); } if (w) return;
    const s = now.walk.stations[now.step];
    if (hyp(s.at[0] - p.x, s.at[1] - p.z) < (s.r ?? WALK.near) && Math.abs((s.y ?? 0) - p.y) < WALK.storey) { arrive(); if (!now) return; } else if ((!points || !leads() || at.off > WALK.lost) && since > WALK.again) lead();
    if (!points) return;
    follow(points, p.x, p.z, at.s, WALK.ahead, at);
    let red = ''; for (const g of gates) { if (at.s > g.from + 0.8) continue; if (g.from - at.s < WALK.kerb && at.off < 6) { const c = ctx.signals?.crossing(g.id); if (c === 'stop' || c === 'flash') red = g.rail && ctx.signals.trainHold(g.id) ? TRAIN : RED; } break; }
    line.tell(red || `To ${low(now.walk.stations[now.step].name)}`, red ? -1 : at.left);
  }

  return {
    list: walks, routeOf, toBegin, start, stop, first, get now() { return now; }, get leads() { return !!now && leads(); }, get waits() { return waits; }, get points() { return points; }, get place() { return at; },
    update(dt) {
      if (!now && !told) return; if (shut()) { line.hide(); return; }
      if ((tick -= dt) <= 0) { tick = WALK.look; look(); }
      if (now && points) line.turn(at.x - player.position.x, at.z - player.position.z, player.cameraYaw);
    },
    stats: () => (now ? `walk ${now.walk.id}, ${now.step + 1} of ${now.walk.stations.length}${waits ? `, waits: ${waits}` : ''}` : 'no walk'),
  };
}

/** #walk: an arrow along the line on the ground, where to, how far still. In the place of the errand's line, which comes first. Written only when something has changed. */
function createLine(doc) {
  let el = null, arrow, text, far, was = '', wasFar = -2, wasTurn = 999, on = false;
  function build() { const make = (t, into) => { const e = doc.createElement(t); into.append(e); return e; }; el = make('div', doc.body); el.id = 'walk'; arrow = make('i', el); text = make('span', el); text.setAttribute('role', 'status'); far = make('b', el); }
  return {
    /** left: m still to go; -1: he waits, so neither arrow nor metres. */
    tell(words, left) {
      if (!doc?.body) return; if (!el) build(); if (!on) { on = true; el.hidden = false; }
      if (words !== was) { was = words; text.textContent = words; }
      const m = left < 0 ? -1 : left < 20 ? Math.round(left) : Math.round(left / 10) * 10; if (m === wasFar) return; if ((m < 0) !== (wasFar < 0) || wasFar === -2) arrow.hidden = far.hidden = m < 0; wasFar = m; if (m >= 0) far.textContent = `${m} m`;
    },
    turn(dx, dz, yaw) { if (!on || !el) return; const a = Math.round((-wrap(Math.atan2(-dx, -dz) - yaw) * 180) / Math.PI / 3) * 3; if (a !== wasTurn) { wasTurn = a; arrow.style.transform = `rotate(${a}deg)`; } },
    hide() { if (on) { on = false; el.hidden = true; } },
  };
}
