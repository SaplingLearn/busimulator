// What a friend looks like, as numbers and back: one of the twelve characters, for each slot of the wardrobe a thing and one of its colours, and the bike. Only clothes that exist can come out.
//
//   numbersOf(name, worn, bike) -> { who, on, bike }        name: of LOOKS; worn: wardrobe.worn; bike: { kind, color }
//   lookOf(numbers) -> look or null                         null: a number no list has
//   VERSION                                                 another list, another number: the room lets only the same together (./room.js)
import { LOOKS } from '../character.js';
import { BIKE_COLORS, BIKE_KIND } from '../bicycle.js';
import { createWardrobe, KEY, SLOTS, THINGS, VERSION as KEPT } from '../wardrobe.js';
import { PROTOCOL } from './wire.js';

const KINDS = new Set(Object.values(BIKE_KIND));
export const VERSION = (() => {
  let h = 2166136261; const text = [PROTOCOL, ...LOOKS.map((l) => l.name), ...SLOTS, ...THINGS.map((t) => `${t.id}:${t.slot}:${t.colors?.join() ?? ''}`), Object.values(BIKE_KIND).join()].join('|');
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619) >>> 0;
  return (h ^ (h >>> 16)) & 65535;
})();
export const PLAIN = { kind: BIKE_KIND.city, color: BIKE_COLORS[0] };
const open = { stop: 99, whole: () => true, on() {}, districts: () => [], places: [] };

export function numbersOf(name, worn, bike = PLAIN) {
  const on = SLOTS.map((slot) => { const w = worn(slot), k = w ? THINGS.findIndex((t) => t.id === w.id) : -1; return k < 0 ? [0, 0] : [k + 1, Math.max(0, THINGS[k].colors?.indexOf(w.color) ?? 0)]; });
  return { who: Math.max(0, LOOKS.findIndex((l) => l.name === name)), on, bike: [bike.kind, bike.color] };
}

export function lookOf({ who, on, bike }) {
  const look = LOOKS[who]; if (!look || on.length !== SLOTS.length || !KINDS.has(bike[0])) return null;
  const kept = {};
  for (let i = 0; i < SLOTS.length; i++) {
    const [k, c] = on[i], t = THINGS[k - 1]; if (k === 0) { if (THINGS.some((q) => q.slot === SLOTS[i] && q.self)) kept[SLOTS[i]] = [THINGS.find((q) => q.slot === SLOTS[i]).id, 'off']; continue; }
    if (!t || t.slot !== SLOTS[i] || c >= (t.colors?.length ?? 1)) return null;
    kept[SLOTS[i]] = [t.id, t.colors ? t.colors[c] : null];
  }
  const wardrobe = createWardrobe({ passport: open, storage: { getItem: (k) => (k === KEY ? JSON.stringify({ v: KEPT, on: kept }) : null), setItem() {} } });
  return wardrobe.dress(look);
}
