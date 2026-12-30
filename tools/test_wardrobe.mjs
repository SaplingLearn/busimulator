#!/usr/bin/env node
// What the player has earned to wear and use (src/wardrobe.js): node tools/test_wardrobe.mjs (a second)
import { EVENTS } from '../src/happenings/all.js';
import { BIKE_COLORS, BIKE_KIND, BIKE_OPT } from '../src/bicycle.js';
import { compileLook, LOOKS } from '../src/character.js';
import { createPassport, TITLES } from '../src/passport.js';
import { portrait } from '../src/passport-portrait.js';
import { PLACES, STRETCHES } from '../src/passport-places.js';
import { createWardrobe, KEY, SLOTS, THINGS } from '../src/wardrobe.js';

let bad = 0;
const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? ` (${more})` : ''}`); };
const shop = (o = {}) => { const m = new Map(Object.entries(o)); return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const marks = (p, n) => { for (let i = p.marks(); i < n; i++) p.add('gift', `x/${i}`); };
const make = (store = shop()) => { const passport = createPassport({ storage: null, events: EVENTS }); return { passport, store, w: createWardrobe({ passport, storage: store }) }; };

console.log('what is open');
{
  const { passport: p, w } = make(), when = []; let told = 0; w.on(() => told++);
  check(new Set(THINGS.map((t) => t.id)).size === THINGS.length && THINGS.every((t) => t.name && (t.stop ? t.stop < TITLES.length : STRETCHES.some((s) => s.id === t.district))), 'each thing has a name and a place where it is earned', `${THINGS.length}`);
  check(!w.openIds().length && THINGS.every((t) => !w.wear(t.id)) && SLOTS.every((s) => !w.worn(s)) && LOOKS.every((l) => w.dress(l) === l), 'nothing at first, and all twelve characters are as they are');
  for (let i = 1; i < TITLES.length; i++) { const was = w.openIds(); marks(p, TITLES[i][0] - 1); if (w.openIds().length !== was.length) when.push(`early ${i}`); marks(p, TITLES[i][0]); const now = w.openIds().filter((id) => !was.includes(id)); if (!now.length || !w.gives('stop', String(i)) || now.some((id) => THINGS.find((t) => t.id === id).stop !== i)) when.push(i); }
  check(!when.length, 'every stop gives something, at its mark and not before', when.join() || `${told} times told`);
  check(told >= 7 && w.worn('bell') && w.trail && w.leave('trail') && !w.trail && w.wear('trail') && w.trail, 'the bell and the trail are in use at once, and can be put away');
}
{
  const { passport: p, w } = make(), wrong = []; STRETCHES.forEach((s, i) => { const l = PLACES.filter((q) => q.stretch === s.id); l.slice(1).forEach((q) => p.add('place', q.id)); const hat = THINGS.find((t) => t.district === s.id); if (w.open(hat.id) || w.flying) wrong.push(s.id); p.add('place', l[0].id); if (!w.open(hat.id) || w.flying !== (i === 3) || /fly/.test(w.gives('district', s.id)) !== (i === 3)) wrong.push(s.id); });
  check(!wrong.length, 'every stretch gives a hat, and all four together the air', wrong.join());
}

console.log('wearing');
{
  const { passport: p, store, w } = make(); marks(p, 200); for (const q of PLACES) p.add('place', q.id); const wrong = []; let looks = 0;
  for (const l of LOOKS) for (const t of THINGS) for (const c of t.colors ?? [null]) {
    w.wear(t.id, c); const d = w.dress(l), k = compileLook(d); looks++; if (!/^<svg/.test(portrait(d)) || /NaN|undefined/.test(portrait(d)) || !k.colors.every(Number.isFinite) || d.name !== l.name || d.skin !== l.skin || d.top !== l.top || d.hair !== l.hair) wrong.push(`${l.name} ${t.id}`);
    if (l.headwear?.kind === 'hijab' && d.headwear !== l.headwear) wrong.push(`${l.name}: ${t.id}`);
  }
  check(!wrong.length && JSON.stringify(LOOKS).length > 0, 'everything goes on everybody, and they stay who they are', wrong.slice(0, 5).join('; ') || `${looks} looks`);
  const bare = LOOKS.find((l) => !l.headwear); w.wear('headphones'); w.wear('helmet'); check(w.dress(bare).headphones === bare.headphones && w.dress(bare).headwear.kind === 'helmet', 'no headphones under a helmet'); w.wear('cap'); check(w.dress(bare).headphones !== undefined && w.dress(bare).headwear.kind === 'cap', 'one hat at a time');
  check(w.dress(bare) === w.dress(bare), 'the same look is the same object until something changes'); w.wear('scarf', 0x123456); check(w.worn('neck').color === THINGS[0].colors[0], 'only in the colours there are');
  const again = createWardrobe({ passport: p, storage: store }); check(SLOTS.every((s) => JSON.stringify(again.worn(s)) === JSON.stringify(w.worn(s))), 'all of it is on the next time'); w.leave('bell'); check(!createWardrobe({ passport: p, storage: store }).worn('bell'), 'and what was put away stays away');
  check(!createWardrobe({ passport: make().passport, storage: store }).worn('neck'), 'what is not earned is not worn, whatever the store says');
  p.clear(); check(SLOTS.every((s) => !w.worn(s)) && w.dress(bare) === bare, 'starting the passport over takes it all off');
  const broken = ['', '{', 'null', '7', '{"v":1}', '{"v":1,"on":7}', '{"v":1,"on":{"neck":3,"head":["scarf",1],"back":[null]}}'].filter((t) => { try { const q = make(shop({ [KEY]: t })); marks(q.passport, 200); return q.w.worn('neck') || q.w.worn('head') || !q.w.wear('scarf'); } catch { return true; } }); check(!broken.length, 'a broken store is an empty one', broken.join(' '));
}

console.log('the bike');
{
  const { passport: p, w } = make(), bikes = [BIKE_KIND.city, BIKE_KIND.share, BIKE_KIND.electric].map((kind) => ({ kind, color: 1, o: 2 })), crowd = { getKind: (k) => bikes[k].kind, setColor: (k, c) => { bikes[k].color = c; }, getOptions: (k) => bikes[k].o, setOptions: (k, m) => { bikes[k].o = m; } };
  const take = () => bikes.forEach((_, k) => w.bike(crowd, k)); take(); check(bikes.every((b) => b.color === 1 && b.o === 2), 'nothing changes before it is earned');
  marks(p, 200); w.wear('paint', BIKE_COLORS[6]); take(); check(bikes[0].color === BIKE_COLORS[6] && bikes[1].color === 1 && bikes[2].color === BIKE_COLORS[6] && bikes.every((b) => b.o === (2 | BIKE_OPT.bell)), 'then it has his colour, but for the shared ones, and a bell');
}
console.log(bad ? `\n${bad} checks FAILED` : '\nall good'); process.exit(bad ? 1 : 0);
