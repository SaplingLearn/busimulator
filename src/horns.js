// When the other cars honk at the player and answer each other. Pure. Which horn a car has: tools/sound/horn-voices.mjs; how it sounds in the game: src/car-sound.js.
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
