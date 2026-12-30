// What the player has earned to wear and to use: a layer over whichever of the twelve characters he plays (LOOKS of
// src/character.js, all open to everybody). Which of it is open follows from the campus passport (src/passport.js): the stops of
// its line and its stretches. Nothing is ever taken away again but by starting the passport over.
//
//   const wardrobe = createWardrobe({ passport })
//   wardrobe.things                      THINGS, in order       .open(id), .openIds()
//   wardrobe.wear(id, colour?)           puts it on (or into use) in one of its colours; false when it is not open
//   wardrobe.leave(slot), .worn(slot)    takes off; -> { id, color } or null
//   wardrobe.dress(look) -> look         the same object while nothing is worn
//   wardrobe.bike(crowd, k)              what a bike gets that he takes: his colour (never a shared one), the bell
//   wardrobe.flying                      may he fly? For all four stretches (the typed word is src/cheat.js)
//   wardrobe.gives('stop' | 'district', id) -> what one is told
//   wardrobe.on(fn) -> off()             after every change
//
// Kept in localStorage: { v, on: { slot: [id, colour] } }, [id, 'off'] for what is in use by itself and was put away. What is kept and not (or no longer) open is not worn.
// Pure, but for the bits of BIKE_OPT: tools/test_wardrobe.mjs.
import { BIKE_COLORS, BIKE_KIND, BIKE_OPT } from './bicycle.js';

export const KEY = 'busimulator.wardrobe', VERSION = 1;
const CLOTHS = [0xa8322d, 0xc79a37, 0xe7e1d2, 0x27344f, 0x2e4a38, 0x7f8389, 0x86a8cc, 0x6a2430];
const PACKS = [0x222327, 0x27344f, 0x2e4a38, 0x6a2430, 0x7b5a3c, 0xc79a37, 0x86a8cc, 0xc2ad8a];

/** id: kept in the browser. slot: where it goes, one thing each. self: in use as soon as it is open, until he puts it away. stop: from which stop of TITLES on; district: for which stretch. */
export const THINGS = [
  { id: 'scarf', slot: 'neck', name: 'Scarf', stop: 1, colors: CLOTHS },
  { id: 'bell', slot: 'bell', name: 'Bicycle bell', stop: 2, self: true },
  { id: 'headphones', slot: 'ears', name: 'Headphones', stop: 3, colors: [0x222327, 0xe7e5e0, 0x7f8389, 0xa8322d, 0x2d6b70, 0xc79a37] },
  { id: 'shades', slot: 'eyes', name: 'Sunglasses', stop: 3 },
  { id: 'paint', slot: 'bike', name: 'Bicycle colour', stop: 4, colors: BIKE_COLORS },
  ...[['backpack', 'Backpack'], ['daypack', 'Small backpack'], ['rolltop', 'Roll-top pack'], ['messenger', 'Messenger bag'], ['shoulder', 'Shoulder bag'], ['sling', 'Sling'], ['tote', 'Tote bag']]
    .map(([id, name]) => ({ id, slot: 'back', name, stop: 5, colors: PACKS })),
  { id: 'shoes', slot: 'feet', name: 'Shoes', stop: 6, colors: [0xeeeeea, 0x222327, 0xa8322d, 0xc79a37, 0x2f3d57, 0x3f7fa8, 0x2e5a44, 0xc46a8a, 0x7b5a3c, 0x8a8f96] },
  { id: 'trail', slot: 'trail', name: 'A trail', stop: 7, self: true },
  { id: 'helmet', slot: 'head', name: 'Helmet', district: 'west', colors: [0xe7e5e0, 0x222327, 0xa8322d, 0x2d6b70, 0xc79a37, 0x9cc4b2] },
  { id: 'bucket', slot: 'head', name: 'Bucket hat', district: 'bridge', colors: CLOTHS },
  { id: 'beanie', slot: 'head', name: 'Beanie with a pompom', district: 'chapel', colors: CLOTHS },
  { id: 'cap', slot: 'head', name: 'Cap', district: 'east', colors: CLOTHS },
];
export const SLOTS = [...new Set(THINGS.map((t) => t.slot))];
const BY_ID = new Map(THINGS.map((t) => [t.id, t])), OF_ITSELF = new Map(THINGS.filter((t) => t.self).map((t) => [t.slot, { id: t.id, color: null, off: false }]));
const SHARED = new Set([BIKE_KIND.share, BIKE_KIND.shareElectric]);
const GIVES = { 1: 'A scarf is yours.', 2: 'Every bike you take has a bell now: R.', 3: 'Headphones and sunglasses are yours.', 4: 'Your bikes come in twelve colours now.', 5: 'Seven bags are yours.', 6: 'Shoes in ten colours are yours.', 7: 'You leave a trail when you fly, or ride fast.' };

export function createWardrobe({ passport, storage } = {}) {
  let store = null; try { store = storage === undefined ? globalThis.localStorage ?? null : storage; } catch { /* forbidden */ }
  const on = new Map(), told = new Set(), dressed = new Map();
  try {
    const v = JSON.parse(store?.getItem(KEY) ?? 'null');
    if (v?.v === VERSION && v.on && typeof v.on === 'object') for (const s of SLOTS) { const t = BY_ID.get(v.on[s]?.[0]); if (t?.slot === s) on.set(s, { id: t.id, color: colorOf(t, v.on[s][1]), off: !!t.self && v.on[s][1] === 'off' }); }
  } catch { /* nothing is worn then */ }
  function colorOf(t, c) { return t.colors ? (t.colors.includes(c) ? c : t.colors[0]) : null; }
  const open = (id) => { const t = BY_ID.get(id); return !!t && (t.district ? passport.whole(t.district) : passport.stop >= t.stop); };
  const worn = (slot) => { const w = on.get(slot) ?? OF_ITSELF.get(slot); return w && !w.off && open(w.id) ? w : null; };
  const changed = () => {
    dressed.clear(); try { store?.setItem(KEY, JSON.stringify({ v: VERSION, on: Object.fromEntries([...on].map(([s, w]) => [s, [w.id, w.off ? 'off' : w.color]])) })); } catch { /* full or forbidden */ }
    for (const fn of [...told]) try { fn(); } catch (e) { console.error('wardrobe:', e); }
  };
  passport.on((what) => { if (!what) { on.clear(); changed(); } else if (what.kind === 'stop' || what.kind === 'district') changed(); });

  const api = {
    things: THINGS, open, openIds: () => THINGS.filter((t) => open(t.id)).map((t) => t.id), worn,
    wear(id, color) { const t = BY_ID.get(id); if (!t || !open(id)) return false; on.set(t.slot, { id, color: colorOf(t, color), off: false }); changed(); return true; },
    leave(slot) { if (!worn(slot)) return false; const s = OF_ITSELF.get(slot); if (s) on.set(slot, { ...s, off: true }); else on.delete(slot); changed(); return true; },
    dress(look) {
      if (!look) return look; const was = dressed.get(look); if (was) return was;
      const w = (s) => worn(s), out = { ...look }; let any = false; const put = (o) => { Object.assign(out, o); any = true; };
      if (w('neck')) put({ scarf: w('neck').color });
      if (w('head') && look.headwear?.kind !== 'hijab') put({ headwear: { kind: w('head').id, color: w('head').color, pompom: w('head').id === 'beanie' } });
      if (w('ears') && out.headwear?.kind !== 'helmet') put({ headphones: w('ears').color }); // (they do not go under a helmet)
      if (w('eyes')) put({ glasses: 'shades' });
      if (w('back')) put({ bag: { kind: w('back').id, color: w('back').color, strap: 0x222327 } });
      if (w('feet')) put({ shoes: { color: w('feet').color, sole: 0xe3e1dc } });
      const d = any ? out : look; dressed.set(look, d); return d;
    },
    bike(crowd, k) {
      const paint = worn('bike'); if (paint && !SHARED.has(crowd.getKind(k))) crowd.setColor(k, paint.color);
      if (worn('bell')) crowd.setOptions(k, crowd.getOptions(k) | BIKE_OPT.bell);
    },
    get trail() { return !!worn('trail'); },
    get flying() { return passport.districts().length === new Set(passport.places.map((p) => p.stretch)).size; },
    gives(kind, id) {
      if (kind === 'stop') return GIVES[id] ?? '';
      const t = THINGS.find((q) => q.district === id); return `${t ? `${t.name}: yours.` : ''}${api.flying ? ' That was the last of them. You can fly now: F.' : ''}`.trim();
    },
    on(fn) { told.add(fn); return () => told.delete(fn); },
  };
  return api;
}
