// The cars' horns: funny ones, each model its own (src/car-models.js). Pure: how each goes on while the key is held, and when the others honk.
// src/driving.js has the key (H) and says cue('horn'), src/sound.js makes it sound, the sounds are in tools/sound/effects.mjs.

/**
 * way: loop goes on while it is held, `most` s at the longest; once has an end of its own; again: once more, and again, `gap` s after each other.
 * tap: how long a short press makes it, s (again: how many times). size: 1 tiny, 2 as cars have it, 3 much too large.
 */
export const HORNS = {
  bulb: { sound: 'horn_bulb', way: 'again', tap: 2, gap: [0.27, 0.36], size: 1 },     // a clown's rubber bulb: honk-honk
  duck: { sound: 'horn_duck', way: 'again', tap: 1, gap: [0.2, 0.38], size: 1 },      // a duck that has something to say
  squeak: { sound: 'horn_squeak', way: 'again', tap: 1, gap: [0.36, 0.5], size: 1 },  // a rubber toy, pressed and let go
  wah: { sound: 'horn_wah', way: 'once', tap: 0.36, size: 3 },                        // wah, wah, wah, waaah: a sad slide down
  wheeze: { sound: 'horn_wheeze', way: 'once', tap: 0.45, size: 2 },                  // an old one that dies half way
  ship: { sound: 'horn_ship', way: 'loop', tap: 0.6, most: 5, size: 3 },              // an ocean liner's
  goose: { sound: 'horn_goose', way: 'again', tap: 1, gap: [0.32, 0.55], size: 2 },   // a goose whose voice breaks
  kazoo: { sound: 'horn_kazoo', way: 'loop', tap: 0.4, most: 4, size: 1 },            // a kazoo that looks for its note
  wobble: { sound: 'horn_wobble', way: 'loop', tap: 0.5, most: 4, size: 2 },          // one that wobbles like jelly
  fanfare: { sound: 'horn_fanfare', way: 'once', tap: 0.3, size: 3 },                 // a small fanfare of our own that ends in a blunder
  train: { sound: 'horn_train', way: 'loop', tap: 0.6, most: 6, size: 3 },            // a freight train's: five chimes at once
};
const NAMES = Object.keys(HORNS), TINY = NAMES.filter((n) => HORNS[n].size === 1), HUGE = NAMES.filter((n) => HORNS[n].size === 3);
export const BIG = 2.42, SMALL = 2.28; // m, half a car's length: over it large, under it small
const bits = (h, k) => { let x = Math.imul((h + 1) ^ (k * 0x9e3779b9), 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
/** A horn for a car whose model nobody knows, by its number and half its length. Two large cars in three have a tiny one, two small ones in three a huge one. */
export function hornOf(id, half) { const own = bits(id, 1) < 0.66, l = own && half > BIG ? TINY : own && half < SMALL ? HUGE : NAMES; return l[Math.floor(bits(id, 2) * l.length)]; }

export const HONK = { car: 22, gap: 5, answer: 0.22, near: 45, front: 9, side: 1.9 }; // s for the same car at least, s between any two but an answer, how often one answers, m to who answers, m before the car, m to its side
/**
 * When the others honk: honk(car) makes it sound. A car is an object that src/sound.js keeps: { x, z, v, half, slow m/s^2, stood s }; this adds hornAt, blocked, patience.
 *   ready(car)                a new one
 *   see(car, dt, f, s, now)   the player is f m before its middle and s m beside it (f NaN: nowhere near its way)
 *   update(now, cars)         who answers
 */
export function createHonking(honk, random = Math.random) {
  const long = (mean) => Math.min(mean * 4, -Math.log(1 - random() * 0.999) * mean); let any = 6, standing = 25, answerAt = Infinity, to = null, count = 0;
  function blow(c, now) { c.hornAt = now + HONK.car + long(14); c.blocked = 0; c.patience = 5 + 9 * random(); any = now + HONK.gap + long(5); count++; honk(c); }
  return {
    get count() { return count; },
    ready(c) { c.hornAt = 0; c.blocked = 0; c.patience = 3.5 + 4.5 * random(); c.cut = false; },
    see(c, dt, f, s, now) {
      const inWay = f > c.half - 0.6 && f < c.half + HONK.front && Math.abs(s) < HONK.side; if (!inWay) { c.blocked = Math.max(0, c.blocked - dt * 2); c.cut = false; } else if (c.v < 0.5) c.blocked += dt;
      const cut = inWay && c.slow > 3.8 && c.v > 0.5, first = cut && !c.cut; if (cut) c.cut = true;
      if (now < c.hornAt || now < any) return; let why = first ? random() < 0.6 : c.blocked > c.patience;
      if (!why && c.stood > 70 && now > standing) { why = true; standing = now + 45 + long(40); }
      if (why) { blow(c, now); if (random() < HONK.answer) { answerAt = now + 0.6 + 1.4 * random(); to = c; } }
    },
    update(now, cars) {
      if (now < answerAt) return; answerAt = Infinity; let who = null, n = 0;
      for (const c of cars) if (c.on && c !== to && now >= c.hornAt && (c.x - to.x) ** 2 + (c.z - to.z) ** 2 < HONK.near ** 2 && random() * ++n < 1) who = c;
      if (who) blow(who, now);
    },
  };
}
