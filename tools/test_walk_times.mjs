// Minutes on foot and the signposts that say them (src/walk-times.js, src/furniture/fingerposts.js, src/map-posts.js), in the world of
// the robot player:  node tools/test_walk_times.mjs        50 s; needs no build
//
// Do the arms still say what the way finder says, does each post stand where nobody walks or drives, can its letters be read, and does E
// there open the view from above? When it fails after a change of the streets: node tools/make_signposts.mjs, and look at what it writes.
import { minutes, metres, onFoot, short } from '../src/walk-times.js';
import { FINGER, layout, types } from '../src/furniture/fingerposts.js';
import { POSTS } from '../src/furniture/fingerposts-data.js';
import { LETTERS } from '../src/print-letters.js';
import { uv } from '../src/marsh-plaza.js';
import { MAP_HINT, REACH, createMapPosts, isMapPost } from '../src/map-posts.js';
import { armOf, placesOf, room, round, taken } from './make_signposts.mjs';
import { loadWorld } from './robot/world.mjs';

const t0 = performance.now(); let bad = 0;
const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'BAD '} ${what}${more ? `: ${more}` : ''}`); };
const none = (l, what) => check(!l.length, what, l.slice(0, 8).join('; '));
const turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) * 180 / Math.PI;

console.log('minutes');
{
  const l = []; for (const [m, n] of [[0, 1], [79, 1], [80, 1], [119, 1], [120, 2], [1171, 15]]) if (minutes(m) !== n) l.push(`${m} m: ${minutes(m)}`);
  none(l, '80 m a minute, whole ones, never none');
  check(metres([[0, 0], [3, 4], [3, 10]]) === 11 && onFoot(20) === '1 minute on foot' && onFoot(330) === '4 minutes on foot' && short(418) === '420 m, 5 min' && short(43.4) === '43 m, 1 min', 'in words', `${onFoot(330)}; ${short(418)}`);
}

const w = await loadWorld(), O = await placesOf(w), more = await taken(w, O.doors);
console.log('\nthe signposts');
{
  const names = [], time = [], way = [], stand = [], small = []; let n = 0, least = 9, longest = 0;
  for (const p of POSTS) {
    const why = room(w, p.x, p.z, more); if (why) stand.push(`${p.id}: ${why}`);
    if (p.arms.length < 3 || p.arms.length > 4) names.push(`${p.id}: ${p.arms.length} arms`);
    for (const a of p.arms) {
      const [name, min, h, id] = a, now = armOf(w, O, p.x, p.z, id), L = layout(a); n++; least = Math.min(least, L.h); longest = Math.max(longest, L.long);
      if (!now) { way.push(`${p.id}, ${name}: no way`); continue; }
      if (now.name !== name) names.push(`${p.id}: ${name}, there ${now.name}`);
      for (const c of `${name} MIN 0123456789`) if (c !== ' ' && !LETTERS[c]) names.push(`${name}: no letter ${c}`);
      if (Math.abs(now.min - min) > 1) time.push(`${p.id}, ${name}: ${min}, now ${now.min}`);
      if (turn(now.h, h) > 20) way.push(`${p.id}, ${name}: ${turn(now.h, h).toFixed(0)} degrees off`);
      if (L.h < 0.08 || L.a + L.b + 2 * FINGER.pad + FINGER.gap + FINGER.tip + FINGER.r > L.long + 0.001) small.push(`${name}: letters ${(L.h * 100).toFixed(1)} cm on ${L.long.toFixed(2)} m`);
    }
  }
  check(POSTS.length === 8 && n >= 24, 'eight, with three or four arms each', `${n} arms`);
  none(names, 'only names the view from above uses');
  none(time, 'every arm says the minutes the way finder says');
  none(way, 'and points where one sets out: along the walk or over the crossing');
  const [aside] = uv(POSTS[0].x, POSTS[0].z); check(POSTS[0].id === 'chapel' && Math.abs(aside) > 8 && Math.abs(aside) < 14, 'none in the view from the street to the chapel', `${Math.abs(aside).toFixed(1)} m beside its axis`);
  none(stand, 'none in a wall, on a road, a track, a crossing, a ramp, a walking line, in a door or at a tree');
  none(small, `letters no smaller than 8 cm, all on the board (from ${(least * 100).toFixed(1)} cm, boards up to ${longest.toFixed(2)} m)`);
}
{
  const free = w.collision.forPlayer ?? w.collision, l = [];
  for (const p of POSTS) {
    if (free.isFree(p.x, p.z, 0.3, 0.1, 1.7)) l.push(`${p.id}: one walks through it`);
    if (!round(w, p.x, p.z)) l.push(`${p.id}: no way round it`);
  }
  none(l, 'solid, and one gets round each');
  const count = (make) => { let n = 0; const o = { poly: (m, p) => { n += p.length - 2; }, quad: () => { n += 2; }, tri: () => { n++; }, put: (p, r, fn) => fn(o) }; make(o); return n; };
  const near = POSTS.map((p) => count((o) => types.fingerpost.mid(o, 0, { site: p.id }))), far = POSTS.map((p) => count((o) => types.fingerpost.far(o, 0, { site: p.id })));
  check(Math.max(...near) < 2600 && Math.max(...far) < 120, 'few triangles', `at most ${Math.max(...near)} near, ${Math.max(...far)} far`);
  check(w.items.filter((it) => it.t === 'fingerpost').length === POSTS.length, 'all in the list of the street furniture, drawn with it');
}

console.log('\nE at a post');
{
  let opened = 0; const at = { x: 0, y: 0, z: 0 }, player = { position: at, indoors: false, flying: false, car: null, rideState: 0 }, bikes = [], systems = { streetFurniture: { items: w.items }, parkedBikes: { list: bikes } }, l = [];
  const offer = createMapPosts({ player, systems, open: () => { opened++; } }), places = w.items.filter(isMapPost);
  for (const it of places) {
    at.x = it.x + 1; at.y = it.y ?? 0; at.z = it.z; const h = offer.hint; if (h !== MAP_HINT || offer.distance < 50 || offer.act() !== true) l.push(`${it.t} ${it.x.toFixed(0)}, ${it.z.toFixed(0)}: "${h}"`);
    at.x = it.x + REACH + 0.1; if (offer.hint || offer.act()) l.push(`${it.t}: from too far`);
  }
  none(l, `the view from above opens at all ${places.length} of them, ${POSTS.length} posts and ${places.length - POSTS.length} map tables`); check(opened === places.length && places.length > POSTS.length, 'once each');
  at.x = POSTS[0].x + 1; at.z = POSTS[0].z; at.y = 0; const never = [];
  for (const [k, v] of [['indoors', true], ['flying', true], ['car', {}], ['rideState', 3]]) { const was = player[k]; player[k] = v; if (offer.hint || offer.act()) never.push(k); player[k] = was; }
  bikes.push({ x: at.x + 0.5, z: at.z }); if (offer.hint) never.push('at a bike'); bikes.length = 0; at.y = 6; if (offer.hint) never.push('on a bridge above'); at.y = 0;
  none(never, 'not in a house, in the air, at the wheel, on a bike, nor where a bike stands nearer'); check(offer.hint === MAP_HINT, 'and there again');
}
console.log(`\n${bad ? `${bad} FAILED` : 'all well'}, ${((performance.now() - t0) / 1000).toFixed(0)} s`);
process.exit(bad ? 1 : 0);
