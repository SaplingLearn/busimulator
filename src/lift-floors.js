// Which floors a lift goes to and what is on them: for the panel (src/lift-panel.js) and its test. No browser needed.

/** The floor chosen after a press of an arrow key. At the top a new press goes round to the foot, and a held key stops there. */
export function choose(pick, step, n, held = false) {
  const to = pick + step;
  if (to >= 0 && to < n) return to;
  return held || n < 2 ? pick : (to + n) % n;
}

/** The floor chosen after a key, by its code; null: not a key of the list. Home is the lowest floor, End the highest. */
export function keyed(code, pick, n, held = false) {
  if (code === 'Home') return 0;
  if (code === 'End') return n - 1;
  return code === 'ArrowUp' ? choose(pick, 1, n, held) : code === 'ArrowDown' ? choose(pick, -1, n, held) : null;
}

const label = (name) => name.replace(/ \(\d+\)$/, '').replace(/ -?\d+[a-z]?$/, '');
// what a floor has that somebody would go there for, in the order it is told
const WORTH = [[/laundry/, 'laundry'], [/shared kitchen/, 'kitchen'], [/study (room|lounge)|library|reading/, 'study'], [/games room/, 'games'], [/music|practice/, 'music'], [/gym|fitness/, 'gym'], [/dining|servery/, 'dining'], [/lounge|common room/, 'lounge']];

/** The rooms one gets to from room r without a lift or a stair and through no locked door. */
export function around(b, r) {
  const seen = new Set([r]), todo = [r];
  while (todo.length) {
    const q = todo.pop();
    for (const o of b.ports) {
      if (o.b < 0 || o.kind === 'shut' || o.kind === 'window' || o.kind === 'lift' && q !== r || o.door?.state === 'shut') continue;
      const p = o.a === q ? o.b : o.b === q ? o.a : -1;
      if (p >= 0 && !seen.has(p)) { seen.add(p); todo.push(p); }
    }
  }
  return seen;
}

/** The stops of a lift from the lowest to the highest: [{ stop (its number in l.stops), label, what }]. */
export function floorsOf(b, l) {
  return l.stops.map((s, stop) => {
    const near = [...around(b, s.room)].map((i) => b.rooms[i]).filter((r) => Math.abs(r.y - b.rooms[s.room].y) < 1.5).map((r) => label(r.name));
    const what = near.some((n) => /^(lobby|residents' lobby|entrance hall)$/.test(n)) ? ['lobby'] : [];
    for (const [is, word] of WORTH) if (what.length < 3 && near.some((n) => is.test(n))) what.push(word);
    return { stop, y: b.rooms[s.room].y, label: b.floors[s.floor].label, what: what.join(', ') };
  }).sort((p, q) => p.y - q.y);
}

/** Seconds between the doors for a ride of so many metres: a floor takes about as long as it always did, and nobody waits long for the top. */
export const rideTime = (m) => 1.1 + Math.min(2.6, Math.abs(m) * 0.12);
