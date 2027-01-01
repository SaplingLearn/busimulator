// The groups of those who walk together: who is in which, who is called what, what is passed on to whom, which hour it is. The same code runs in the server
// (server/together/campus.js), in the one tab that stands in for it (./tabs.js) and in the tests. Pure: no timer, no clock of its own, nothing stored.
//
//   const rooms = createRooms({ most, now, random, send, close })
//     send(key, bytes)     to that person's line (key: whatever the caller calls a line by); close(key): the room is done with that line
//     now() -> ms          of a clock that goes on while the caller sleeps
//   rooms.message(key, bytes) -> true, or false for something nobody here can have sent      the first one has to be HELLO
//   rooms.leave(key)                          the line is gone
//   rooms.keep(key) -> plain object or null   all there is to know of somebody; rooms.restore(key, kept) puts it back after the caller has slept
//   rooms.mates(key) -> keys                  everybody in the same group       rooms.people, rooms.groups: how many
//
// A group is a code of ten letters (./wire.js) and lasts as long as somebody is in it. Whoever comes back over a new line (`self`, a number the page has made up for this visit) takes the place,
// the number and the name the old line still holds. Who says nothing for QUIET s is gone: everybody says something every 5 s (./index.js), and a line can die without a word.
import { freeName } from './names.js';
import { KIND, NO, PROTOCOL, RATES, read, write } from './wire.js';

export const ROOM = {
  most: 8,                     // in a group
  each: 8, reserve: 16,        // messages a second from one person, and so many at once when there was quiet before: what is over that is dropped
  over: 200,                   // ... and so many dropped ones are no accident any more
  phrase: 1.2,                 // s between two phrases of one person, at least
  near: 150, farther: 2,       // m: beyond that a place goes over at most every so many s: enough for the arrow and the map
  quiet: 45,                   // s without a word: gone. (A hidden window may be let wait most of a minute by the browser: it says so before, ./index.js)
  away: 130,                   // ... for who has said that the window is hidden
};

export function createRooms({ most = ROOM.most, now = () => Date.now(), random = Math.random, send, close = () => {} }) {
  const lines = new Map(), groups = new Map(); // key -> person; code -> { code, version, day, hours, rate, at, people: [] in the order they came }

  const hour = (g) => { const h = g.hours + RATES[g.rate] * Math.max(0, now() - g.at) / 1000; return { day: g.day + Math.floor(h / 24), hours: h % 24, rate: g.rate }; };
  const tell = (g, bytes, but = null) => { for (const p of g.people) if (p !== but) send(p.key, bytes); };
  function drop(p) {
    const g = p.group; lines.delete(p.key); g.people.splice(g.people.indexOf(p), 1);
    if (g.people.length) tell(g, write.gone(p.n)); else groups.delete(g.code);
  }
  /** Lines that have died without a word. Asked whenever somebody of the group says something. */
  function sweep(g, but) { const T = now(); for (let i = g.people.length - 1; i >= 0; i--) { const p = g.people[i]; if (p !== but && T - p.heard > (p.away ? ROOM.away : ROOM.quiet) * 1000) { drop(p); close(p.key); } } }
  const refuse = (key, why) => { send(key, write.no(why)); close(key); return true; };

  function join(key, m, bytes) {
    if (m.protocol !== PROTOCOL) return refuse(key, NO.old);
    let g = groups.get(m.code); if (g) sweep(g, null);
    g = groups.get(m.code); if (g && g.version !== m.version) return refuse(key, NO.old);
    const again = g?.people.find((p) => p.self === m.self), look = bytes.slice(bytes.length - (6 + m.look.on.length * 2));
    if (!again && g && g.people.length >= most) return refuse(key, NO.full);
    if (!g) groups.set(m.code, g = { code: m.code, version: m.version, day: m.day, hours: m.hours, rate: m.rate, at: now(), people: [] });
    const p = again ?? { key, self: m.self, n: 0, name: 0, group: g, look, last: null, x: NaN, z: NaN, away: false, heard: 0, left: 0, filled: 0, over: 0, said: -1e9, sent: null };
    if (again) { const old = p.key; lines.delete(old); p.key = key; p.look = look; if (old !== key) close(old); } else {
      const used = new Set(g.people.map((q) => q.n)); while (used.has(p.n)) p.n++;
      p.name = freeName(g.people.map((q) => q.name), random, m.name); g.people.push(p);
    }
    p.heard = p.filled = now(); p.left = ROOM.reserve; p.sent = new Float64Array(8).fill(-1e12); lines.set(key, p);
    send(key, write.you(p.n, p.name, hour(g)));
    for (const q of g.people) if (q !== p) { send(key, write.come(q.n, q.name, false, q.look)); if (q.last) send(key, write.moves(q.n, q.last, true)); send(q.key, again ? write.wears(p.n, p.look) : write.come(p.n, p.name, true, p.look)); }
    return true;
  }

  /** May they say one more thing just now? */
  function allowed(p) { const T = now(); p.left = Math.min(ROOM.reserve, p.left + (Math.max(0, T - p.filled) / 1000) * ROOM.each); p.filled = T; if (p.left < 1) return false; p.left--; return true; }

  function message(key, bytes) {
    const m = read(bytes), p = lines.get(key);
    if (!m || m.kind > KIND.look) return false;
    if (!p) return m.kind === KIND.hello ? join(key, m, new Uint8Array(bytes.buffer ?? bytes, bytes.byteOffset ?? 0, bytes.byteLength)) : false;
    if (m.kind === KIND.hello) return false;
    if (!allowed(p)) return ++p.over < ROOM.over; // (dropped: who keeps to ./smooth.js's own measure never gets here)
    p.over = Math.max(0, p.over - 1);
    const g = p.group, T = now(); p.heard = T;
    if (m.kind === KIND.state) {
      const b = Uint8Array.from(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)), turned = !p.last || b[17] !== p.last[17] || b[18] !== p.last[18] || m.cut || b[19] !== p.last[19]; // (the mode, the pose, or the window)
      p.last = b; p.x = m.x; p.z = m.z; p.away = m.away;
      const out = write.moves(p.n, b);
      for (const q of g.people) if (q !== p) {
        const far = (m.x - q.x) ** 2 + (m.z - q.z) ** 2 > ROOM.near ** 2;
        if (far && !turned && T - p.sent[q.n] < ROOM.farther * 1000) continue;
        p.sent[q.n] = T; send(q.key, out);
      }
    } else if (m.kind === KIND.say) { if (T - p.said < ROOM.phrase * 1000) return true; p.said = T; tell(g, write.says(p.n, m.phrase), p); }
    else if (m.kind === KIND.look) { p.look = Uint8Array.from(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)).slice(1); tell(g, write.wears(p.n, p.look), p); }
    else if (m.kind === KIND.hour) { g.day = m.day; g.hours = m.hours; g.rate = m.rate; g.at = T; tell(g, write.clock(p.n, hour(g))); } // (to everybody, whoever turned it too: in the order the room has heard them, so all end at the same hour)
    sweep(g, p);
    return true;
  }

  function keep(key) {
    const p = lines.get(key); if (!p) return null; const g = p.group;
    return { code: g.code, version: g.version, day: g.day, hours: g.hours, rate: g.rate, at: g.at, self: p.self, n: p.n, name: p.name, since: g.people.indexOf(p), look: [...p.look], last: p.last && [...p.last], x: p.x, z: p.z, away: p.away, heard: p.heard };
  }
  function restore(key, k) {
    if (!k || lines.has(key)) return false;
    let g = groups.get(k.code); if (!g) groups.set(k.code, g = { code: k.code, version: k.version, day: k.day, hours: k.hours, rate: k.rate, at: k.at, people: [] });
    if (k.at > g.at) Object.assign(g, { day: k.day, hours: k.hours, rate: k.rate, at: k.at }); // (not everybody's was written down since it was turned)
    const p = { key, self: k.self, n: k.n, name: k.name, group: g, look: Uint8Array.from(k.look), last: k.last && Uint8Array.from(k.last), x: k.x ?? NaN, z: k.z ?? NaN, away: k.away, heard: k.heard, left: ROOM.reserve, filled: now(), over: 0, said: -1e9, sent: new Float64Array(8).fill(-1e12), since: k.since };
    g.people.push(p); g.people.sort((a, b) => (a.since ?? 0) - (b.since ?? 0) || a.n - b.n); lines.set(key, p);
    return true;
  }

  /** The lines of a person's whole group, his too. */
  const mates = (key) => lines.get(key)?.group.people.map((p) => p.key) ?? [];
  return { message, mates, leave(key) { const p = lines.get(key); if (p) drop(p); return !!p; }, keep, restore, has: (key) => lines.has(key), /** Every group at once: when there is no line left for who comes. */ sweep() { for (const g of [...groups.values()]) sweep(g, null); }, get people() { return lines.size; }, get groups() { return groups.size; } };
}
