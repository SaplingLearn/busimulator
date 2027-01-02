#!/usr/bin/env node
// The walks with a name (src/walks/), in the world of the robot player:  node tools/test_walks.mjs [id] [-v]        a minute and a half
//   places  room to stand, off the road, at the height they say; their signs in the view from above are there
//   words   short, no real name, nothing that urges, nothing about shut doors
//   ways    from each place to the next, over a road only where there is a crossing, never across the bridge's lanes; as long as the list says
//   feet    a player follows the line with the game's keys, stops where the light is red, and hears every sentence once
//   state   a reload goes on; an errand, another way, a room, a car, a trolley come first; the end and stop() leave nothing; the first steps give way
import fs from 'node:fs';
import { registerHooks } from 'node:module';

registerHooks({ load: (url, more, next) => (url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, more)) });
const { loadWorld } = await import('./robot/world.mjs');
const { KEY, RED, TRAIN, WALK, createWalks, follow, gatesOf } = await import('../src/walks/index.js');
const { WALKS } = await import('../src/walks/all.js');
const { createWayLine, raisedRoad } = await import('../src/overview-way.js');
const { createOverviewPlaces, NAMES } = await import('../src/overview-places.js');
const { createPassport } = await import('../src/passport.js');
const { EVENTS } = await import('../src/happenings/all.js');
const { ERRANDS } = await import('../src/errands/all.js');
const { footing } = await import('../src/land.js');
const { edge } = await import('../src/world-edge.js');
const { minutes } = await import('../src/walk-times.js');
const { createFirstSteps, KEY: STEPS } = await import('../src/first-steps.js');

const only = process.argv.slice(2).find((a) => !a.startsWith('-')), verbose = process.argv.includes('-v'), t0 = performance.now(); let bad = 0;
const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? ` (${more})` : ''}`); };
const none = (l, what) => check(!l.length, what, l.slice(0, 8).join('; '));
const box = (data = new Map()) => ({ data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) });
const w = await loadWorld(), { ctx, player, people } = w, places = people.places, free = w.collision, net = w.net, p = player.position, DT = 1 / 30;
ctx.clock.day = 3; ctx.clock.hours = 13; const list = WALKS.filter((q) => !only || q.id === only);
console.log(`the world took ${((performance.now() - t0) / 1000).toFixed(0)} s`);

/** A page with #say and room for #walk: what the walks write is kept. */
function page() {
  const make = () => { const e = { children: [], hidden: false, style: {}, dataset: {}, classList: { toggle() {} }, _t: '', get textContent() { return this._t; }, set textContent(v) { this._t = v; }, append(...l) { this.children.push(...l); }, replaceChildren(...l) { this.children = l; }, setAttribute() {}, querySelector: () => null }; return e; };
  const say = make(), body = make(); say.hidden = true; return { body, say, pointerLockElement: null, createElement: make, getElementById: (id) => (id === 'say' ? say : null) };
}
/** Everything that createWalks() is given in the game, as little of it as it needs. */
function game(storage = box()) {
  const doc = page(), heard = [], overview = { way: null, wayLine() { return (this.way ??= createWayLine(ctx, places)); } }, systems = { people, errands: { state: null }, happenings: { say(s) { heard.push(s); doc.say.hidden = false; quiet = 3; } } }; let quiet = 0;
  const walks = systems.walks = createWalks({ ctx, systems, overview, storage, doc });
  const step = (dt = DT) => { ctx.clock.seconds += dt; ctx.signals.update(ctx.clock.seconds); player.update(dt); if ((quiet -= dt) <= 0) doc.say.hidden = true; walks.update(dt); };
  const line = () => { const e = doc.body.children.find((q) => q.id === 'walk'); return e && !e.hidden ? e.children[1].textContent : ''; };
  return { doc, heard, overview, systems, walks, step, line, storage, run: (s) => { for (let i = 0; i < s / DT; i++) step(); } };
}
const put = (x, z, y = 0) => { player.place(x, y, z, 0); for (let i = 0; i < 6; i++) player.update(DT); };

console.log('\nplaces');
{
  const passport = createPassport({ clock: ctx.clock, events: EVENTS, storage: null }), P = createOverviewPlaces({ ctx, systems: { people, streetFurniture: { items: w.items } }, passport, events: EVENTS, errands: ERRANDS });
  const marks = new Map(P.marks().map((m) => [m.id, m])), wrong = [], far = [], other = [];
  for (const q of list) for (const s of q.stations) {
    const [x, z] = s.at, y = places.groundY(x, z, s.y ?? 0), f = footing(x, y, z), id = `${q.id}, ${s.name}`, m = marks.get(s.of);
    if (Math.abs(y - (s.y ?? 0)) > 0.1) wrong.push(`${id}: ${y.toFixed(2)} high`); if (!free.isFree(x, z, player.radius, f, f + 1.75)) wrong.push(`${id}: no room`);
    if (places.roadClear(x, z) < 0.5 || places.railSlack(x, z) < 0.5 || raisedRoad(net, places)(x, z, y)) wrong.push(`${id}: on the road`); if (edge.distance(x, z) < 1) wrong.push(`${id}: outside`);
    if (!m) other.push(`${id}: no sign ${s.of}`); else if (m.kind === 'place' && Math.hypot(m.x - x, m.z - z) > m.place.r) far.push(`${id}: ${Math.hypot(m.x - x, m.z - z).toFixed(0)} m from its stamp`);
  }
  none(wrong, `room to stand at each of ${list.reduce((n, q) => n + q.stations.length, 0)}`); none(other, 'each has its sign in the view from above'); none(far, 'and is near enough for its stamp');
  check(new Set(WALKS.map((q) => q.id)).size === WALKS.length && WALKS.every((q) => /^[a-z-]+$/.test(q.id) && q.stations.length > 2), 'ids of their own');
}

console.log('\nwords');
{
  const real = JSON.parse(fs.readFileSync(new URL('../public/data/building-models.json', import.meta.url), 'utf8')).campuses[0].buildings.map((b) => b.name).filter((n) => n && n.length > 5), l = [], long = [];
  const URGES = /\b(hurry|quick|quickly|run|rush|late|fast|faster|minutes?|seconds?|clock|before it)\b/i, SHUT = /\b(room|rooms|bedroom|inside|behind (the|a|that) (door|wall)|lives here|sleeps?)\b/i, NAMED = /boston|university|\bBU\b|warren|marsh|agganis|nickerson|kilachand|morse|mugar|citgo|fenway|charles river|storrow|commonwealth|harvard|cambridge|esplanade|terrier|rhett|dewolfe|mbta/i;
  for (const q of WALKS) for (const t of [q.title, q.line, ...q.stations.flatMap((s) => [s.name, s.says])]) {
    if (NAMED.test(t) || real.some((n) => t.toLowerCase().includes(n.toLowerCase()))) l.push(t); if (URGES.test(t) || SHUT.test(t) || t.includes('!')) l.push(t); if (t === 'draft') l.push(`${q.id}: nothing to say yet`);
  }
  for (const q of WALKS) { if (q.title.length > 24 || q.line.length > 62) long.push(q.title); for (const s of q.stations) { if (s.says.length > 125 || !/[.?]$/.test(s.says) || s.says.split(/[.?](?: |$)/).length > 4) long.push(`${s.says} (${s.says.length})`); const n = Object.values(NAMES).map((a) => a[0]); if (/^The [A-Z]/.test(s.name) && !n.includes(s.name)) l.push(s.name); } }
  none(l, 'no real name, nothing that urges, nothing about shut doors'); none(long, 'one to three short sentences'); const all = WALKS.flatMap((q) => q.stations.map((s) => s.says)); check(new Set(all).size === all.length, `${all.length} sentences, none twice`);
}

console.log('\nways');
const LONG = { 'first-look': [330, 460], bridge: [1100, 1400], 'to-the-sign': [1150, 1400], 'west-end': [1000, 1300] }; // m
{
  const X = net.walk.nodeX, Z = net.walk.nodeZ, at = new Map(); for (let i = 0; i < X.length; i++) at.set(`${X[i]},${Z[i]}`, i);
  const edges = new Map(); for (const e of net.walk.edges) { edges.set(`${e.a},${e.b}`, e); edges.set(`${e.b},${e.a}`, e); } const raised = raisedRoad(net, places), g = game(), l = [], sizes = [], says = [];
  for (const q of list) {
    const r = g.walks.routeOf(q); let y = q.stations[0].y ?? 0; sizes.push(r.long); if (!(r.long > LONG[q.id][0] && r.long < LONG[q.id][1])) l.push(`${q.id}: ${r.long.toFixed(0)} m`); says.push(`${q.id} ${r.long.toFixed(0)} m, ${minutes(r.long)} min`);
    for (let i = 1; i < r.points.length; i++) {
      const [ax, az] = r.points[i - 1], [bx, bz] = r.points[i], e = edges.get(`${at.get(`${ax},${az}`)},${at.get(`${bx},${bz}`)}`), d = Math.hypot(bx - ax, bz - az); let on = 0;
      for (let s = 0; s <= d; s += 0.25) { const x = ax + ((bx - ax) * s) / d, z = az + ((bz - az) * s) / d; y = places.groundY(x, z, y); if (places.roadClear(x, z) < -0.3 || raised(x, z, y)) on += 0.25; }
      if (on > 1 && e?.kind !== 'crossing' && !(e && places.roadEdge[e.id] === 2)) l.push(`${q.id}: ${on} m on a road from ${ax.toFixed(0)},${az.toFixed(0)} to ${bx.toFixed(0)},${bz.toFixed(0)}`);
      if (e && places.roadEdge[e.id] === 2 && verbose) console.log(`       ${q.id}: a drive without paint at ${bx.toFixed(0)},${bz.toFixed(0)}, ${on} m`);
    }
  }
  none(l, 'over a road only at a crossing, and as long as thought'); console.log(`       ${says.join(', ')}`);
  const o = follow([[0, 0], [10, 0], [10, 10]], 6, 1, 0, 8, {}); check(o.s === 6 && o.off === 1 && o.left === 14 && o.x === 10 && o.z === 4, 'how far along, and where the arrow points');
  const c = net.crossings.find((q) => q.walk && q.signal >= 0), G = gatesOf([[c.a[0] * 2 - c.b[0], c.a[1] * 2 - c.b[1]], c.a, c.b], net); check(G.some((q) => q.id === c.id && q.from > 0 && q.to > q.from), 'a light on the way is known');
}

console.log('\nfeet');
const wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
/** How far one pixel of the mouse turns the view: measured (the view comes after the mouse). */
const PX = (() => { put(70, -128); const y = player.cameraYaw; w.mouse(-100); for (let i = 0; i < 60; i++) player.update(DT); return wrap(player.cameraYaw - y) / 100; })(); if (!(PX > 0)) throw new Error('the mouse does not turn the view');
/** How far it is free from (x, y, z) that way, m: what somebody sees who has their eyes open. */
function open(x, y, z, a, most) { const ux = -Math.sin(a), uz = -Math.cos(a); let h = y; for (let s = 0.3; s <= most; s += 0.3) { const px = x + ux * s, pz = z + uz * s, g = places.groundY(px, pz, h), f = footing(px, g, pz); if (Math.abs(g - h) > 0.3 || !free.isFree(px, pz, player.radius + 0.05, f + 0.3, f + 1.7)) return s - 0.3; h = g; } return most; }
const FAN = [0, 0.3, 0.6, 0.9, 1.2, 1.5, 1.8, 2.2];
/** Follows the line with keys and mouse, round what stands in the way; stops while the line says that the light is red. -> what went wrong */
function wander(g, { until = () => false, fast = true } = {}) {
  const o = {}, l = []; let look = player.cameraYaw; let T = 0, side = 1, keep = 0, held = 0, way = 0, best = Infinity, still = 0, was = null, red = 0, jay = 0, off = 0;
  while (g.walks.now && !until() && T < 1500) {
    const P = g.walks.points; T += DT; if (!P) { g.step(); continue; }
    if (P !== was) { was = P; best = Infinity; still = 0; } const words = g.line(); if (words === RED || words === TRAIN) { red += DT; w.releaseAll(); g.step(); continue; }
    follow(P, p.x, p.z, g.walks.place.s, 1.6, o); off = Math.max(off, o.off); if (o.left < best - 0.1) { best = o.left; still = 0; } else still += DT;
    let a = Math.atan2(-(o.x - p.x), -(o.z - p.z)); const see = Math.min(1.5, Math.max(0.6, o.left)); keep -= DT; held -= DT;
    if (held > 0 && open(p.x, p.y, p.z, way, 0.6) > 0.5) a = way;
    else if (open(p.x, p.y, p.z, a, see) < see - 0.1) { // something stands there: round it, on the side where it is shorter, and on that side until one is past it
      let pick = null; const kerb = places.roadClear(p.x, p.z) >= 0, down = (b) => kerb && places.roadClear(p.x - Math.sin(b) * see, p.z - Math.cos(b) * see) < 0; // (rather not down from the kerb)
      for (const road of [false, true]) { for (const f of FAN.slice(1)) { for (const k of keep > 0 ? [side] : [side, -side]) if (open(p.x, p.y, p.z, a + k * f, see) >= see - 0.1 && (road || !down(a + k * f))) { pick = [k, f]; break; } if (pick) break; } if (pick) break; }
      if (pick) { side = pick[0]; keep = 2; held = 0.4; way = a += pick[0] * pick[1]; } else { side = -side; keep = 0; }
    }
    for (let d = wrap(a - look); Math.abs(d) > 1e-6;) { const c = Math.max(-0.3, Math.min(0.3, d)); w.mouse(-c / PX); d -= c; look += c; }
    w.press('KeyW'); if (fast && o.left > 5 && still < 0.5) w.press('ShiftLeft'); else w.release('ShiftLeft'); g.step();
    if (places.roadClear(p.x, p.z) < -0.4 && !net.crossings.some((c) => follow([c.a, c.b], p.x, p.z, 0, 0, {}).off < c.width / 2 + 1.5)) jay += DT;
    if (still > 12) { l.push(`stuck at ${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)}, ${o.off.toFixed(1)} m off the line, ${o.left.toFixed(0)} m before ${g.walks.now.walk.stations[g.walks.now.step].name}`); break; }
  }
  w.releaseAll(); return { l, T, red, jay, off };
}
for (const q of list) {
  const g = game(), s = q.stations[0]; put(s.at[0], s.at[1], s.y ?? 0); g.walks.start(q.id); const r = wander(g); g.run(8); const said = g.heard.map((h) => h.line), l = [...r.l];
  if (said.join('|') !== q.stations.map((a) => a.says).join('|')) l.push(`heard ${said.length} of ${q.stations.length}: ${said.map((t) => t.slice(0, 20)).join(' | ')}`); if (g.walks.now) l.push('it does not end'); if (g.overview.way.on || g.line()) l.push('something is left on the picture'); if (g.storage.data.size) l.push('and in the store');
  if (!g.heard.slice(0, -1).every((h) => /^Next: .+, \d+ minutes? on foot\.$/.test(h.note)) || !/^That was ".+"\.$/.test(g.heard.at(-1)?.note)) l.push(`notes: ${g.heard.map((h) => h.note).join(' | ')}`); if (r.jay > 1.5) l.push(`${r.jay.toFixed(1)} s on a road beside the crossings`);
  none(l, `${q.title}: every sentence once, ${(r.T / 60).toFixed(1)} minutes with ${r.red.toFixed(0)} s at red lights`); if (verbose) for (const h of g.heard) console.log(`       ${h.line} / ${h.note}`);
}

console.log('\nstate');
{
  const q = WALKS[0], [a, b, c] = q.stations, store = box(); let g = game(store); put(a.at[0] + 25, a.at[1] + 6); g.walks.start(q.id); g.run(1);
  check(g.walks.now.step === 0 && !g.heard.length && g.overview.way.on && g.walks.leads && g.line() === `To ${a.name.replace(/^The /, 'the ')}`, 'from afar it leads to the first place', g.line()); g.run(20); check(g.overview.way.on && g.overview.way.name === 'walk/first-look', 'and the line stays');
  put(...a.at); g.run(1); check(g.walks.now.step === 1 && g.heard.length === 1 && g.heard[0].line === a.says, 'there one hears the first sentence', g.heard[0]?.note);
  g = game(store); g.run(1); check(g.walks.now?.step === 1 && g.walks.now.walk === q && !g.heard.length && g.overview.way.on, 'a reload goes on where it was');
  g.systems.errands.state = { id: 'coffee' }; g.run(1); check(g.walks.waits === 'errand' && !g.overview.way.on && !g.line(), 'an errand comes first'); put(...b.at); g.run(1); check(!g.heard.length, 'and nothing is said meanwhile'); put(b.at[0], b.at[1] + 30);
  g.systems.errands.state = null; g.run(1); check(g.overview.way.on && !!g.line(), 'then it goes on');
  g.overview.way.show([[0, 0], [5, 5]], 'place/bend'); g.run(1); check(g.walks.waits === 'way' && !g.line() && g.overview.way.name === 'place/bend', '"Show the way" to another place comes first'); g.overview.way.clear(); g.run(1); check(g.walks.leads && !!g.line(), 'and the walk again after it');
  g.overview.way.show([[0, 0], [5, 5]], 'place/bend'); g.walks.first(); g.run(1); check(g.walks.leads && !!g.line(), '"Go on" in the list: the other way goes');
  { const { walk, step } = g.walks.now; g.overview.way.show([[0, 0], [5, 5]], 'place/bend'); g.walks.start(walk.id, step); g.run(1); check(g.walks.leads && !!g.line() && g.walks.waits === '', 'who starts a walk while another way is shown is led by the walk'); }
  { const real = ctx.ride; ctx.ride = { on: true }; g.run(1); check(g.walks.waits === 'trolley' && !g.overview.way.on, 'in a trolley it waits'); ctx.ride = real; g.run(1); check(g.walks.leads, 'and leads on from where one gets off'); }
  { g.doc.say.hidden = false; const h = g.heard.length; g.systems.happenings.say = (s) => { g.heard.push(s); }; put(...b.at); for (let i = 0; i < 30; i++) { g.doc.say.hidden = false; g.walks.update(DT); } check(g.heard.length === h && g.walks.now.step === 2, 'nobody who speaks is cut short'); g.doc.say.hidden = true; g.run(1); check(g.heard.length === h + 1 && g.heard.at(-1).line === b.says, 'the sentence comes after them'); }
  put(b.at[0] + 150, b.at[1] + 60); g.run(7); check(g.walks.leads && g.walks.place.off < 3, 'far from the line it finds another one', `${g.walks.place.off.toFixed(1)} m off`);
  g.walks.stop(); check(!g.walks.now && !g.overview.way.on && !g.line() && !store.data.has(KEY), 'stop() leaves nothing'); g.walks.start('no-such-walk'); check(!g.walks.now, 'an unknown one does not begin');
  for (const v of ['{', '{"v":1,"id":"gone","step":1}', '{"v":1,"id":"first-look","step":99}', '{"v":0}']) if (game(box(new Map([[KEY, v]]))).walks.now) { check(false, `a broken store: ${v}`); }
  const forbidden = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); }, removeItem() { throw new Error('no'); } }; g = game(forbidden); g.walks.start(q.id); check(g.walks.now, 'without a store it lasts as long as the page');
  g.walks.stop(); const m = performance.now(); for (let i = 0; i < 1e6; i++) g.walks.update(DT); const off = performance.now() - m; g.walks.start(q.id); put(c.at[0] + 40, c.at[1]); g.run(1); const n = performance.now(); for (let i = 0; i < 30000; i++) g.walks.update(DT); check(off < 200, 'without a walk it costs nothing', `${off.toFixed(0)} ns; with one ${((performance.now() - n) / 30).toFixed(1)} us a picture`);
}
{ // the lights: he stands before a crossing with one
  const g = game(), real = ctx.signals, c = net.crossings.find((q) => q.id === 424) ?? net.crossings.find((q) => q.walk && q.signal >= 0); let show = 'stop', train = false;
  const q = { id: 'test', title: 'Test', line: '.', stations: [{ name: 'There', of: '', at: [c.b[0] + (c.b[0] - c.a[0]) * 1.4, c.b[1] + (c.b[1] - c.a[1]) * 1.4], says: '.' }] }, walks = createWalks({ ctx, systems: g.systems, overview: g.overview, storage: null, doc: g.doc, walks: [q] });
  ctx.signals = { update() {}, crossing: () => show, trainHold: () => train }; const u = [c.b[0] - c.a[0], c.b[1] - c.a[1]], L = Math.hypot(...u); put(c.a[0] - (u[0] / L) * 3, c.a[1] - (u[1] / L) * 3); walks.start('test'); const words = () => { for (let i = 0; i < 12; i++) walks.update(DT); const e = g.doc.body.children.filter((x) => x.id === 'walk').at(-1); return [e.children[1].textContent, e.children[0].hidden]; };
  const red = words(); show = 'flash'; const blink = words(); show = 'walk'; const go = words(); check(red[0] === RED && red[1] === true && blink[0] === RED && go[0] === 'To There' && go[1] === false, 'at a red light the arrow goes, and there is no hurry', `${red[0]} / ${go[0]}`); ctx.signals = real;
}
{ // who is new and on a walk is not led somewhere else by the first steps
  const store = box(new Map([[STEPS, JSON.stringify({ v: 1, done: ['walk', 'look', 'run', 'bike'], day: null, at: Date.now(), off: false })]])), doc = page(), g = game(); put(70, -128); ctx.passport = createPassport({ clock: ctx.clock, events: EVENTS, storage: null }); ctx.clock.hours = 13;
  const f = createFirstSteps({ ctx, systems: g.systems, doc, storage: store }); for (let i = 0; i < 60; i++) f.update(DT); const alone = !!f.thing; g.walks.start('first-look'); for (let i = 0; i < 60; i++) f.update(DT); check(alone && !f.thing, 'the first steps lead nowhere else meanwhile');
}
console.log(`\n${bad ? `${bad} FAILED` : 'all well'}, ${((performance.now() - t0) / 1000).toFixed(0)} s`);
process.exit(bad ? 1 : 0);
