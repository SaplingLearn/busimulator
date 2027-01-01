// What goes over the line between two who walk together (docs/together.md): short binary messages, the first byte says which kind. Pure: also in the
// server (server/together/) and under node. Nobody can send a word: names, phrases, clothes and poses are numbers of lists that both sides have.
//
//   write.hello({ code, self, version, name, look, day, hours, rate })   the first thing anybody says (name: what he was called over his last line, or NONE)     .state(s), .say(phrase), .look(look), .hour({ day, hours, rate })
//   write.you, .come, .gone, .moves, .says, .wears, .clock, .no    what the room answers and passes on (./room.js)
//   read(bytes) -> { kind, ... } or null        null for a wrong length, a wrong kind or a number out of its range; never throws
//   newCode(), isCode(text)                     the group: ten letters and digits without vowels, 31^10, some 50 bits
//
// A state: { t: s, x, y, z: m, vx, vz: m/s, h: rad, mode: of MODES, pose: of POSES, cut, away }. cut: he did not walk there, he was put there. away: his window is not
// looked at. Seated poses: x, y, z is the place on the seat, as the crowd wants it (src/poses.js).
// The time is a u16 in steps of 4 ms: it comes round every WRAP s, and ./smooth.js puts the rounds back.

export const PROTOCOL = 1;
export const KIND = { hello: 1, state: 2, say: 3, hour: 4, look: 5, you: 11, come: 12, gone: 13, moves: 14, says: 15, clock: 16, wears: 17, no: 18, was: 19 };
export const MODES = ['foot', 'bike', 'inside', 'car', 'tram', 'air', 'boat']; // (only ever add at the end)
/** Names of POSE in src/poses.js. Only ever add at the end: who does not know a number shows somebody standing. */
export const POSES = ['stand', 'wave', 'clap', 'cheer', 'point', 'phone', 'sit', 'sitStep', 'sitLegs', 'sitForward', 'cross', 'row', 'stretched', 'knees', 'lie', 'sitPhone'];
/** Game hours a second: as it goes by itself, a day a minute, standing (src/clock.js, src/daynight.js). */
export const RATES = [1 / 60, 24 / 60, 0];
export const NONE = 65535; // no name yet
export const NO = { full: 1, old: 2, shut: 3, many: 4 };
export const WRAP = 65536 * 0.004, CODE_LONG = 10, LONGEST = 64; // s; letters; bytes: nothing is ever longer
const LETTERS = 'bcdfghjklmnpqrstvwxyz0123456789';
const FAR = { x: 4000, z: 4000, low: -60, high: 300, fast: 80 }; // m, m/s: nobody is beyond that
const SLOTS_MOST = 12, NUMBERS = { who: 64, thing: 64, color: 64, bike: 64, name: 4096, phrase: 32, pose: 64 };

/** A new group. */
export function newCode(random = (a) => globalThis.crypto.getRandomValues(a)) {
  let s = ''; const a = new Uint8Array(16), fair = 256 - (256 % LETTERS.length);
  while (s.length < CODE_LONG) for (const b of random(a)) if (b < fair && s.length < CODE_LONG) s += LETTERS[b % LETTERS.length];
  return s;
}
export const isCode = (s) => typeof s === 'string' && s.length === CODE_LONG && [...s].every((c) => LETTERS.includes(c));

// ---- writing ---------------------------------------------------------------------------------------------------------------------------------------
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), TAU = 2 * Math.PI;
const open = (n, kind) => { const b = new Uint8Array(n); b[0] = kind; return new DataView(b.buffer); };
const done = (v) => new Uint8Array(v.buffer);
const put24 = (v, o, n) => { v.setInt16(o, n >> 8, true); v.setUint8(o + 2, n & 255); }, get24 = (v, o) => v.getInt16(o, true) * 256 + v.getUint8(o + 2);
const STATE = 20, CLOCK = 5, FIRST = 10;
function putState(v, o, s) {
  v.setUint16(o, Math.round(s.t / 0.004) & 65535, true);
  put24(v, o + 2, Math.round(clamp(s.x, -FAR.x, FAR.x) * 100)); put24(v, o + 5, Math.round(clamp(s.z, -FAR.z, FAR.z) * 100)); v.setInt16(o + 8, Math.round(clamp(s.y, FAR.low, FAR.high) * 100), true);
  v.setInt16(o + 10, Math.round(clamp(s.vx, -FAR.fast, FAR.fast) * 100), true); v.setInt16(o + 12, Math.round(clamp(s.vz, -FAR.fast, FAR.fast) * 100), true);
  v.setUint16(o + 14, Math.round((s.h / TAU) * 65536) & 65535, true); v.setUint8(o + 16, s.mode); v.setUint8(o + 17, s.pose); v.setUint8(o + 18, (s.cut ? 1 : 0) | (s.away ? 2 : 0));
}
const lookLong = (l) => 6 + l.on.length * 2;
/** { who, on: [[thing, colour]] by slot (0: nothing, else the number + 1), bike: [kind, colour] } */
function putLook(v, o, l) { v.setUint8(o, l.who); v.setUint8(o + 1, l.on.length); l.on.forEach(([t, c], i) => { v.setUint8(o + 2 + i * 2, t); v.setUint8(o + 3 + i * 2, c); }); o += 2 + l.on.length * 2; v.setUint8(o, l.bike[0]); v.setUint8(o + 1, l.bike[1] >> 16); v.setUint16(o + 2, l.bike[1] & 65535); }
function putClock(v, o, c) { v.setUint16(o, c.day % 65520, true); v.setUint16(o + 2, Math.floor((((c.hours % 24) + 24) % 24) * 2700) % 64800, true); v.setUint8(o + 4, c.rate); } // (65520: of sevens, so the weekday stays)
const codeIn = (v, o, code) => { for (let i = 0; i < CODE_LONG; i++) v.setUint8(o + i, code.charCodeAt(i)); };

export const write = {
  hello(h) { const v = open(FIRST + CODE_LONG + CLOCK + lookLong(h.look), KIND.hello); v.setUint8(1, PROTOCOL); v.setUint16(2, h.version, true); v.setUint32(4, h.self >>> 0, true); v.setUint16(8, h.name ?? NONE, true); codeIn(v, FIRST, h.code); putClock(v, FIRST + CODE_LONG, h); putLook(v, FIRST + CODE_LONG + CLOCK, h.look); return done(v); },
  state(s) { const v = open(STATE, KIND.state); putState(v, 1, s); return done(v); },
  say(phrase) { const v = open(2, KIND.say); v.setUint8(1, phrase); return done(v); },
  hour(c) { const v = open(1 + CLOCK, KIND.hour); putClock(v, 1, c); return done(v); },
  look(l) { const v = open(1 + lookLong(l), KIND.look); putLook(v, 1, l); return done(v); },
  // from the room; n: whose, 0 to 7
  you(n, name, c) { const v = open(4 + CLOCK, KIND.you); v.setUint8(1, n); v.setUint16(2, name, true); putClock(v, 4, c); return done(v); },
  come(n, name, fresh, look) { const v = open(5 + look.length, KIND.come); v.setUint8(1, n); v.setUint16(2, name, true); v.setUint8(4, fresh ? 1 : 0); new Uint8Array(v.buffer).set(look, 5); return done(v); },
  gone(n) { const v = open(2, KIND.gone); v.setUint8(1, n); return done(v); },
  moves(n, state, was = false) { const b = new Uint8Array(1 + state.length); b[0] = was ? KIND.was : KIND.moves; b[1] = n; b.set(state.subarray(1), 2); return b; },
  says(n, phrase) { const v = open(3, KIND.says); v.setUint8(1, n); v.setUint8(2, phrase); return done(v); },
  wears(n, look) { const b = new Uint8Array(2 + look.length); b[0] = KIND.wears; b[1] = n; b.set(look, 2); return b; },
  clock(n, c) { const v = open(2 + CLOCK, KIND.clock); v.setUint8(1, n); putClock(v, 2, c); return done(v); },
  no(why) { const v = open(2, KIND.no); v.setUint8(1, why); return done(v); },
};

// ---- reading ---------------------------------------------------------------------------------------------------------------------------------------
function getState(v, o) {
  const mode = v.getUint8(o + 16), pose = v.getUint8(o + 17), flags = v.getUint8(o + 18), x = get24(v, o + 2) / 100, z = get24(v, o + 5) / 100, y = v.getInt16(o + 8, true) / 100, vx = v.getInt16(o + 10, true) / 100, vz = v.getInt16(o + 12, true) / 100;
  if (mode >= MODES.length || pose >= NUMBERS.pose || flags > 3 || Math.abs(x) > FAR.x || Math.abs(z) > FAR.z || y < FAR.low || y > FAR.high || Math.abs(vx) > FAR.fast || Math.abs(vz) > FAR.fast) return null;
  return { t: v.getUint16(o, true) * 0.004, x, y, z, vx, vz, h: (v.getUint16(o + 14, true) / 65536) * TAU, mode, pose, cut: !!(flags & 1), away: !!(flags & 2) };
}
/** Exactly to the end of the message. */
function getLook(v, o) {
  const left = v.byteLength - o; if (left < 6) return null;
  const who = v.getUint8(o), n = v.getUint8(o + 1); if (who >= NUMBERS.who || n > SLOTS_MOST || left !== 6 + n * 2) return null;
  const on = []; for (let i = 0; i < n; i++) { const t = v.getUint8(o + 2 + i * 2), c = v.getUint8(o + 3 + i * 2); if (t >= NUMBERS.thing || c >= NUMBERS.color) return null; on.push([t, c]); }
  o += 2 + n * 2; const kind = v.getUint8(o); if (kind >= NUMBERS.bike) return null;
  return { who, on, bike: [kind, (v.getUint8(o + 1) << 16) | v.getUint16(o + 2)] };
}
function getClock(v, o) { const day = v.getUint16(o, true), h = v.getUint16(o + 2, true), rate = v.getUint8(o + 4); return day >= 65520 || h >= 64800 || rate >= RATES.length ? null : { day, hours: (h + 0.5) / 2700, rate }; }
function getCode(v, o) { let s = ''; for (let i = 0; i < CODE_LONG; i++) s += String.fromCharCode(v.getUint8(o + i)); return isCode(s) ? s : null; }
const long = (v, n) => v.byteLength === n;
const SEATS = 8, whose = (v) => (v.getUint8(1) < SEATS ? v.getUint8(1) : -1);

const READ = {
  [KIND.hello](v) { if (v.byteLength < FIRST + CODE_LONG + CLOCK + 6) return null; const code = getCode(v, FIRST), c = getClock(v, FIRST + CODE_LONG), look = getLook(v, FIRST + CODE_LONG + CLOCK), name = v.getUint16(8, true); return code && c && look && (name < NUMBERS.name || name === NONE) ? { protocol: v.getUint8(1), version: v.getUint16(2, true), self: v.getUint32(4, true), name, code, ...c, look } : null; },
  [KIND.state](v) { return long(v, STATE) ? getState(v, 1) : null; },
  [KIND.say](v) { return long(v, 2) && v.getUint8(1) < NUMBERS.phrase ? { phrase: v.getUint8(1) } : null; },
  [KIND.hour](v) { return long(v, 1 + CLOCK) ? getClock(v, 1) : null; },
  [KIND.look](v) { const look = getLook(v, 1); return look && { look }; },
  [KIND.you](v) { if (!long(v, 4 + CLOCK)) return null; const n = whose(v), name = v.getUint16(2, true), c = getClock(v, 4); return n < 0 || name >= NUMBERS.name || !c ? null : { n, name, ...c }; },
  [KIND.come](v) { if (v.byteLength < 11) return null; const n = whose(v), name = v.getUint16(2, true), look = getLook(v, 5); return n < 0 || name >= NUMBERS.name || v.getUint8(4) > 1 || !look ? null : { n, name, fresh: v.getUint8(4) === 1, look }; },
  [KIND.gone](v) { return long(v, 2) && whose(v) >= 0 ? { n: whose(v) } : null; },
  [KIND.moves](v) { if (!long(v, STATE + 1) || whose(v) < 0) return null; const s = getState(v, 2); return s && Object.assign(s, { n: whose(v) }); },
  [KIND.says](v) { return long(v, 3) && whose(v) >= 0 && v.getUint8(2) < NUMBERS.phrase ? { n: whose(v), phrase: v.getUint8(2) } : null; },
  [KIND.wears](v) { if (v.byteLength < 8 || whose(v) < 0) return null; const look = getLook(v, 2); return look && { n: whose(v), look }; },
  [KIND.clock](v) { if (!long(v, 2 + CLOCK) || whose(v) < 0) return null; const c = getClock(v, 2); return c && { n: whose(v), ...c }; },
  [KIND.no](v) { return long(v, 2) && v.getUint8(1) >= 1 && v.getUint8(1) <= 4 ? { why: v.getUint8(1) } : null; },
};
READ[KIND.was] = READ[KIND.moves];

export function read(bytes) {
  if (!(bytes instanceof Uint8Array)) { if (!(bytes instanceof ArrayBuffer)) return null; bytes = new Uint8Array(bytes); }
  if (bytes.length < 2 || bytes.length > LONGEST) return null;
  const kind = bytes[0], m = Object.hasOwn(READ, kind) ? READ[kind](new DataView(bytes.buffer, bytes.byteOffset, bytes.length)) : null;
  return m && Object.assign(m, { kind });
}
