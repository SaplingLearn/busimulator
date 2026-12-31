// The snow of winter (src/snow.js), as far as it can be held without a graphics card: in the other seasons no shader and no program's key knows
// of it; in winter it is in the ones that are meant and in no other; how bright it is; who sits on the lawns and what goes on then.
//   node tools/test_snow.mjs
import { readFileSync, readdirSync } from 'node:fs';
import * as THREE from 'three';
import { lookUniforms } from '../src/look.js';
import { KINDS, NIGHT, SHADE, SLUSH, SNOW, roadsWet, snow, snowy } from '../src/snow.js';
import { SEASONS, TIMES_OF_YEAR } from '../src/season-choice.js';
import { groundMaterial } from '../src/street-surface.js';
import { streetMaterial as kerbs } from '../src/street-kerbs.js';
import { streetMaterial as close } from '../src/streets.js';
import { beyondMaterial } from '../src/beyond-walls.js';
import { structureMaterial } from '../src/streets/mesh-kit.js';
import { trackMaterial, trackFenceMaterial } from '../src/transit-surface.js';
import { treeMaterial, treeUniforms } from '../src/trees/shade.js';
import { makeMaterial } from '../src/buildings.js';
import { leafy } from '../src/foliage.js';
import { EVENTS, eventsOf } from '../src/happenings/all.js';
import { openOn } from '../src/happenings/index.js';
import { randomLook } from '../src/character.js';
import { skyDir } from '../src/clock.js';
import { board, goalOf, goalsFor } from '../src/passport-today.js';
import { PLACES } from '../src/passport-places.js';

let failures = 0; const check = (ok, label, detail = '') => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}${detail !== '' ? `  (${detail})` : ''}`); if (!ok) failures++; };
const src = new URL('../src/', import.meta.url), files = (at = '') => readdirSync(new URL(at || '.', src), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${at}${e.name}/`) : e.name.endsWith('.js') ? [at + e.name] : []));
const lambert = () => new THREE.MeshLambertMaterial({ vertexColors: true });
const text = (m) => { const L = THREE.ShaderLib.lambert, sh = { uniforms: {}, vertexShader: L.vertexShader, fragmentShader: L.fragmentShader }; m.onBeforeCompile(sh); return { ...sh, key: m.customProgramCacheKey() }; };
const plain = { side: THREE.FrontSide, transparent: false, opacity: 1, alphaTest: 0, emissive: null };
/** Everything that takes snow, as it is made in the game. */
const MADE = {
  walls: () => makeMaterial(plain, null, true), town: beyondMaterial, kerbs, close, bridges: () => snowy(structureMaterial(), 'bridges'), line: trackMaterial, trees: () => treeMaterial(treeUniforms()),
  ground: () => groundMaterial('ground', 0x707070, false), road: () => groundMaterial('ground-road', 0x707070, true), marks: () => groundMaterial('markings', 0x707070, false, true),
  planting: () => snowy(leafy(lambert(), { mulch: true, bright: 0.3, lawn: true, cards: true }), 'green'), hedges: () => snowy(leafy(lambert(), { mulch: true, bright: 0.5, cards: true }), 'green'), benches: () => snowy(lambert(), 'roofs'),
};
const NEVER = { glass: () => makeMaterial({ ...plain, transparent: true, opacity: 0.4 }, null, true), fences: () => trackFenceMaterial([]) };

console.log('not in winter');
{
  snow.on = false;
  const bare = lambert(), was = [bare.onBeforeCompile, bare.customProgramCacheKey.toString(), JSON.stringify(Object.keys(bare)), Object.getOwnPropertySymbols(bare).length];
  snowy(bare, 'roofs'); check(bare.onBeforeCompile === was[0] && JSON.stringify(Object.keys(bare)) === was[2] && Object.getOwnPropertySymbols(bare).length === was[3], 'a material is handed back as it came, nothing on it is another');
  const touched = Object.entries({ ...MADE, ...NEVER }).filter(([, make]) => { const t = text(make()); return /gSnow|skyShut|snWave/.test(t.fragmentShader + t.vertexShader) || /snow/.test(t.key); }).map(([k]) => k);
  check(!touched.length, `no shader and no key knows of it: ${Object.keys(MADE).length + Object.keys(NEVER).length} materials`, touched.join(' '));
  check(!Object.values(THREE.ShaderChunk).some((c) => /gSnow|skyShut/.test(c)), 'nor any piece of three.js that all share');
  check(roadsWet() === 0, 'the roads are as wet as the hour has it');
}
const summer = Object.fromEntries(Object.entries(MADE).map(([k, make]) => [k, text(make())]));

console.log('in winter');
snow.on = true;
{ // two materials of one kind that differ in nothing but their own hook must not share a program
  const make = (hook) => { const m = lambert(); m.onBeforeCompile = hook; return snowy(m, 'roofs'); }, a = (sh) => { sh.fragmentShader += '// a'; }, b = (sh) => { sh.fragmentShader += '// b'; };
  check(make(a).customProgramCacheKey() !== make(b).customProgramCacheKey() && make(a).customProgramCacheKey() === make(a).customProgramCacheKey(), 'a key for every hook, the same for the same one');
}
{
  const once = (s, w) => s.split(w).length === 2, bad = [], keys = new Set();
  for (const [k, make] of Object.entries(MADE)) {
    const t = text(make()), f = t.fragmentShader; keys.add(t.key);
    if (!once(f, 'float skyShut(vec3 p)') || !once(f, 'float gSnow = 0.0;') || !/gSnow = (lie|all);/.test(f) || !once(f, 'gSnow);')) bad.push(`${k}: not there once`);
    if (t.vertexShader !== summer[k].vertexShader) bad.push(`${k}: its corners changed`);
    if (t.key === summer[k].key || !t.key.includes('snow-')) bad.push(`${k}: the same key as without it`);
    if (Object.keys(t.uniforms).join() !== Object.keys(summer[k].uniforms).join()) bad.push(`${k}: asks for more textures or numbers`);
    const own = (s) => s.replace(/^#define .*\n/gm, '').split('\n').map((l) => l.trim()); const lines = new Set(own(f)); if (own(summer[k].fragmentShader).some((l) => !lines.has(l))) bad.push(`${k}: something else is gone`);
  }
  check(!bad.length, `${Object.keys(MADE).length} materials have it, once, besides all they had, under a key of their own and without one more texture`, bad.join('; '));
  check(Object.values(NEVER).every((make) => !/gSnow/.test(text(make()).fragmentShader)), 'glass and fences do not');
  let threw = false; try { snowy(lambert(), 'pizza'); } catch { threw = true; } check(threw, 'a kind there is not is an error, not a black wall');
}
{ // who asks for it, by the names in the source: a new one has to be put on the list, so that nobody whitens a tram by accident
  const LIST = ['beyond-walls.js', 'buildings.js', 'lamp-models.js', 'people.js', 'planting.js', 'props-art.js', 'roof-sign.js', 'street-furniture.js', 'street-kerbs.js', 'street-lines.js', 'street-surface.js', 'streets.js', 'streets/mesh-kit.js', 'streets/river-bridges.js', 'transit-surface.js', 'trees-landscape.js', 'trees/shade.js'];
  const who = files().filter((f) => f !== 'snow.js' && /\bsnowy\(/.test(readFileSync(new URL(f, src), 'utf8'))).sort();
  check(who.join() === LIST.join(), 'the list of who takes snow holds: no people, animals, vehicles, trams, rooms, nothing of the arena', who.filter((f) => !LIST.includes(f)).concat(LIST.filter((f) => !who.includes(f))).join(' '));
  const used = new Set(files().flatMap((f) => [...readFileSync(new URL(f, src), 'utf8').matchAll(/\bsnowy\(.*?'(\w+)'\)/g)].map((m) => m[1])));
  check(Object.keys(KINDS).every((k) => used.has(k)), `every kind has something of it: ${Object.keys(KINDS).join(' ')}`, Object.keys(KINDS).filter((k) => !used.has(k)).join(' '));
}
{ // what it costs the ground, which is most of the picture
  const inc = (s) => s.replace(/^[ \t]*#include +<([\w\d./]+)>/gm, (m, k) => inc(THREE.ShaderChunk[k]));
  for (const k of ['ground', 'marks']) {
    const f = text(MADE[k]()).fragmentShader, names = new Set(['shadowMap']); for (const [, list] of f.concat(inc('#include <lights_lambert_pars_fragment>')).matchAll(/uniform (?:highp )?sampler\w+ ([\w, ]+);/g)) for (const n of list.split(',')) names.add(n.trim());
    check(names.size <= 13, `${k}: at most 13 textures`, names.size);
  }
}

console.log('how bright it is');
{ // three.js: light / PI times the colour; then the curve of src/look.js, copied here
  const look = readFileSync(new URL('look.js', src), 'utf8'), E = +/EXPOSURE = \{ day: ([\d.]+)/.exec(look)[1], N = +/EXPOSURE = \{[^}]*night: ([\d.]+)/.exec(look)[1];
  const day = readFileSync(new URL('daynight.js', src), 'utf8'), lin = (h) => new THREE.Color(h).toArray();
  const keyAt = (e) => { const m = day.split('\n').find((l) => l.trim().startsWith(`{ e: ${e},`)); const g = (k) => new RegExp(`\\b${k}: (0x[0-9a-f]+|[\\d.]+)`).exec(m)[1]; return { hs: lin(+g('hs')), hi: +g('hi'), sun: lin(+g('sun')), si: +g('si') }; };
  const tone = (c, exposure) => { c = c.map((x) => x * exposure); const l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; return c.map((x) => { x = l + (x - l) * 0.77; return Math.min(1, Math.max(0, (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14))); }); };
  const srgb = (x) => Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055));
  const seen = (k, sun, exposure, c = SNOW, dark = 0) => tone(c.map((a, i) => a * (k.hs[i] * k.hi * SHADE[i] * (1 + NIGHT * dark) + k.sun[i] * k.si * sun) / Math.PI), exposure).map(srgb);
  const high = keyAt(40), noon = seen(high, skyDir(12, 12 * Math.PI / 180).y, E), shade = seen(high, 0, E), dusk = seen(keyAt(4), Math.sin(4 * Math.PI / 180), E), night = seen(keyAt(-14), 0, N, SNOW, 1), wet = seen(high, 0.87, E, SLUSH);
  check(Math.max(...noon) < 250 && Math.min(...noon) > 205, 'on a lawn at noon: white, and not burnt out', noon);
  check(shade[2] - shade[0] > 18 && shade[2] > shade[1] && shade[1] > 120, 'in the shade of a house: blue, and still snow', shade);
  check(noon[1] - shade[1] > 30, 'a shadow on it can be seen'); check(dusk[2] - dusk[0] > 10, 'when the sun goes down', dusk);
  check(night[2] - night[0] > 25 && night[1] > 45, 'at night without a lamp: blue, neither grey nor black', night);
  check(Math.max(...wet) < Math.min(...shade) + 30, 'slush is darker than snow', wet);
}

console.log('people and what goes on');
{
  check(TIMES_OF_YEAR.summer.cold === 0.45 && TIMES_OF_YEAR.summer.lawns === 1 && TIMES_OF_YEAR.summer.seats === 1, 'summer is as it always was');
  check(TIMES_OF_YEAR.winter.lawns === 0 && TIMES_OF_YEAR.winter.cold > 1, 'in winter nobody sits on the lawns, everybody is dressed for it');
  const bare = (season) => { let n = 0; for (let i = 0; i < 400; i++) { const l = randomLook(i * 7919 + 11, { season }); if (['tshirt', 'tank', 'polo'].includes(l.top.kind) || l.bottom.kind === 'shorts') n++; } return n; };
  const coats = (season) => { let n = 0; for (let i = 0; i < 400; i++) if (['coat', 'puffer', 'jacket', 'vest'].includes(randomLook(i * 7919 + 11, { season }).top.kind)) n++; return n; };
  check(coats(TIMES_OF_YEAR.winter.cold) > 320 && coats(1) < 200, 'and in winter most wear a coat', `${coats(TIMES_OF_YEAR.winter.cold)} of 400, ${coats(1)} of those who are only warmly dressed in summer`);
  check(bare(1) === 0 && bare(0.45) > 80, 'of 400 people so many in short sleeves or shorts, summer and winter', `${bare(0.45)} and ${bare(1)}`);
  check(JSON.stringify(randomLook(5)) === JSON.stringify(randomLook(5, { season: 0.45 })), 'who asks for a look without a season gets the one of now, here summer');
  const known = EVENTS.every((e) => !e.seasons || (e.seasons.length && e.seasons.every((s) => SEASONS.includes(s)))); check(known, 'the seasons that events name exist');
  const week = [...Array(14).keys()], days = (list, id) => { const e = list.find((q) => q.id === id); return week.filter((d) => openOn(e, d)).length; };
  for (const s of SEASONS) {
    const list = eventsOf(s), wrong = list.filter((e) => e.seasons && !e.seasons.includes(s) && days(list, e.id)).map((e) => e.id), shut = list.filter((e) => e.usual).map((e) => e.id);
    check(!wrong.length && list.length === EVENTS.length && list.every((e, i) => e.id === EVENTS[i].id) && eventsOf(s) === list, `${s}: ${shut.length ? `closed: ${shut.join(' ')}` : 'everything goes on'}`, wrong.join(' '));
  }
  check(eventsOf('summer').every((e, i) => e === EVENTS[i]), 'in summer it is the very same list');
  const cold = eventsOf('winter'), closed = cold.filter((e) => e.usual).map((e) => e.id), sent = new Set(); for (let day = 0; day < 60; day++) for (const g of goalsFor({ day, hours: 10, x: 80, z: -30, events: cold, places: PLACES })) sent.add(g);
  check(closed.length === 4 && !closed.some((id) => sent.has(`event/${id}`) || goalOf(`event/${id}`, { events: cold, places: PLACES }) || board(cold, 12, 6).some((r) => r.id === id)) && [...sent].some((g) => g.startsWith('event/')), 'in winter nobody is sent to what is closed, and it is not on the board');
  const lost = EVENTS.filter((e) => !SEASONS.some((s) => days(eventsOf(s), e.id) > 0)).map((e) => e.id); check(!lost.length, `the mark of each of the ${EVENTS.length} can be had in at least one season`, lost.join(' '));
}
console.log(failures ? `\n${failures} FAILED` : '\nthe snow holds'); process.exit(failures ? 1 : 0);
