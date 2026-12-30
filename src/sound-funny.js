// What makes one smile (docs/sound.md, "Funny"): everybody's own gibberish, and the noises people, the player and the animals make. Pure: it is told
// what goes on ten times a second and says what is to be heard; src/sound.js makes it sound. The timing is the joke: each noise has a pause of its own,
// none comes twice in a row, and in ordinary walking there is one in 10 to 20 s at most.
export const GAP = [10, 20], REACT = 2.5; // s: between two noises that just happen; at least between any two

// ---- voices -----------------------------------------------------------------------------------------------------------------------------------------------
const MOUTH = ['syl_plain', 'syl_plain', 'syl_nose', 'syl_air'], bits = (h, k) => { let x = Math.imul(h ^ (k * 0x9e3779b9), 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
export const seedOf = (text) => { let h = 7; for (let i = 0; i < text.length; i++) h = Math.imul(h, 31) + text.charCodeAt(i) | 0; return h; };
/** The voice of a person for good: pitch, how fast, which mouth, how much of a mumble (Hz over which nothing comes), how sing-song. Light and high, 240 to 370 Hz, each another; the mouth goes with it. */
export function voiceOf(seed, out = {}) { out.pitch = 0.85 * 2 ** (bits(seed, 1) * 0.62); out.quick = 0.95 + 0.4 * bits(seed, 2); out.mouth = MOUTH[Math.floor(bits(seed, 3) * MOUTH.length)]; out.dull = bits(seed, 4) < 0.12 ? 4200 : 12000; out.sing = 0.05 + 0.08 * bits(seed, 5); return out; }
export const MOODS = { plain: [1, 1, 1], ask: [1.03, 1, 1], shout: [1.2, 1.08, 1.6], whisper: [1, 0.95, 0.75], bored: [0.95, 0.85, 0.8], excited: [1.13, 1.25, 1.2] }; // pitch, speed, loudness
/** The mood of a line, as it is written. */
export function moodOf(line, quiet = false) { if (quiet) return 'whisper'; const s = line.trim(), caps = s.replace(/[^A-Za-z]/g, ''); if (caps.length > 5 && caps === caps.toUpperCase() || /!!/.test(s)) return 'shout'; if (/!/.test(s)) return 'excited'; if (/\?["')]*$/.test(s)) return 'ask'; if (/\.\.\.|…|\b(whatever|tired|bored|again|still|yawn|sleep)\b/i.test(s)) return 'bored'; return 'plain'; }
export const MOST = 22; // syllables: longer lines get no longer talk
/** A line in gibberish: put(sound, seconds from now, pitch, loudness) for each syllable; back comes how long it takes. */
export function gibberish(line, voice, mood, put, random = Math.random) {
  const [p, q, g] = MOODS[mood], n = Math.max(2, Math.min(MOST, Math.round(line.length / 4.2))), mouth = mood === 'whisper' ? 'syl_whisper' : voice.mouth; let t = 0, word = 2 + Math.floor(random() * 2), first = true;
  for (let i = 0; i < n; i++) {
    const u = i / Math.max(1, n - 1), tune = mood === 'ask' ? 1 + 0.42 * Math.max(0, u - 0.7) / 0.3 : mood === 'bored' ? 1.04 - 0.14 * u : 1.07 - 0.15 * u, beat = 1 + voice.sing * (first ? 1.2 : -0.5) + (random() - 0.5) * voice.sing * 1.4; first = false; // (each word begins higher)
    put(mouth, t, voice.pitch * p * tune * beat, g * (0.75 + 0.25 * random())); t += (0.125 + random() * 0.04) / (voice.quick * q); if (--word <= 0) { first = true; t += (0.05 + random() * 0.05) / q; word = 1 + Math.floor(random() * 4); }
  }
  return t;
}

// ---- noises: sound, pause in s, loudness, heard from m, and when --------------------------------------------------------------------------------------------------
/** who: 'other' somebody near, 'me' the player, 'far' a few metres off. when(w): w is what goes on, see src/sound.js. */
export const JUST_SO = {
  sneeze: { sound: 'sneeze', pause: 95, level: 0.45, far: 26, when: (w) => w.near > 0 }, hiccup: { sound: 'hiccup', pause: 150, level: 0.35, far: 14, when: (w) => w.near > 0 && !w.library },
  yawn: { sound: 'yawn', pause: 80, level: 0.35, far: 18, when: (w) => w.near > 1 && w.hours > 5.5 && w.hours < 10 }, giggle: { sound: 'giggle', pause: 60, level: 0.35, far: 18, when: (w) => w.near > 1 },
  humming: { sound: 'hum_tune', pause: 110, level: 0.3, far: 14, when: (w) => w.near > 0 && !w.library }, whistling: { sound: 'whistle_tune', pause: 130, level: 0.28, far: 24, when: (w) => w.near > 0 && !w.inside },
  slurping: { sound: 'slurp', pause: 45, level: 0.4, far: 12, when: (w) => w.inside && w.food && w.near > 0 }, chewing: { sound: 'chew', pause: 55, level: 0.32, far: 9, when: (w) => w.inside && w.food && w.near > 0 },
  rumbling: { sound: 'rumble', pause: 140, level: 0.34, far: 10, me: true, when: (w) => w.hours > 11 && w.hours < 12.7 && !w.air }, bored: { sound: 'bored', pause: 90, level: 0.35, far: 12, when: (w) => w.near > 0 && w.inside && w.desk },
  wrong: { sound: 'wrong_note', pause: 40, level: 0.4, far: 45, at: 'busker', when: (w) => w.busker }, 'sad horn': { sound: 'sad_horn', pause: 75, level: 0.35, far: 70, at: 'stuck', when: (w) => w.stuck && !w.inside },
};
/** What answers something that has just happened: at once, but each with its pause. */
export const REACTIONS = {
  oof: { sound: 'oof', pause: 4, level: 0.5, far: 16 }, huff: { sound: 'huff', pause: 22, level: 0.45, far: 10 }, gasp: { sound: 'gasp', pause: 9, level: 0.6, far: 26 }, oooh: { sound: 'oooh', pause: 14, level: 0.6, far: 34 },
  yelp: { sound: 'yelp', pause: 6, level: 0.6, far: 22 }, scream: { sound: 'scream', pause: 30, level: 0.55, far: 45 }, sigh: { sound: 'sigh', pause: 50, level: 0.4, far: 10 }, yay: { sound: 'yay', pause: 60, level: 0.35, far: 14 }, whoa: { sound: 'whoa', pause: 25, level: 0.5, far: 20 },
  hup: { sound: 'hup', pause: 6, level: 0.35, me: true }, wheee: { sound: 'wheee', pause: 35, level: 0.4, me: true }, ow: { sound: 'ow', pause: 8, level: 0.4, me: true }, boing: { sound: 'boing', pause: 3, level: 0.6, me: true },
  band: { sound: 'honk_band', pause: 25, level: 0.5, far: 42 }, offended: { sound: 'coo_huff', pause: 30, level: 0.4, far: 18 }, cheeky: { sound: 'cheeky', pause: 30, level: 0.4, far: 22 }, snort: { sound: 'snort', pause: 20, level: 0.45, far: 12, always: true },
};
/** Which of all these come out of a person: they get the pitch of whoever it is (src/sound.js). */
export const HUMAN = new Set(['sneeze', 'hiccup', 'yawn', 'giggle', 'hum_tune', 'bored', 'oof', 'huff', 'gasp', 'oooh', 'yelp', 'scream', 'sigh', 'yay', 'whoa', 'snort', 'bless', 'laugh']);
export const SPOKEN = { bless: 'bless', snore: 'snore', gobble: 'gobble' }; // follow from another, or are asked for by name

/** out(sound, 'me' | 'other' | 'far' | a place's name, level, far, pitch, x, z): makes it sound; false: it could not. */
export function createFunny(out, random = Math.random) {
  const free = new Map(), soon = Array.from({ length: 6 }, () => ({ at: Infinity, s: '', who: '', level: 0, far: 0, rate: 1, x: 0, z: 0 })), names = Object.keys(JUST_SO); let now = 0, next = 8, any = -99, last = '', snores = 0, snoreAt = 0, sleepAt = 20, sx = 0, sz = 0, count = 0;
  const later = (s, sound, who, level, far, rate = 1, x = NaN, z = NaN) => { for (const q of soon) if (q.at === Infinity) { q.at = now + s; q.s = sound; q.who = who; q.level = level; q.far = far; q.rate = rate; q.x = x; q.z = z; return; } };
  function told(name, f) { last = name; any = now; count++; free.set(name, now + f.pause * (0.8 + 0.6 * random())); next = Math.max(next, now + GAP[0] + (GAP[1] - GAP[0]) * random()); }
  const api = {
    /** Something has happened to somebody at x, z (or to the player). */
    react(name, x = NaN, z = NaN) { const f = REACTIONS[name]; if (!f || now < (free.get(name) ?? 0) || (!f.always && (now - any < REACT || name === last && now - any < 30))) return false; if (out(f.sound, f.me ? 'me' : 'other', f.level, f.far ?? 1, 0.96 + 0.1 * random(), x, z) === false) return false; told(name, f); return true; },
    update(dt, w) {
      now += dt; for (const q of soon) if (now >= q.at) { q.at = Infinity; out(q.s, q.who, q.level, q.far, q.rate, q.x, q.z); }
      // somebody sleeps over his books: heard from some metres, silent as soon as one comes near
      if (snores > 0) { const d = Math.hypot(sx - w.x, sz - w.z); if (!w.library || d > 16) snores = 0; else if (d < 3.2) { snores = 0; api.react('snort', sx, sz); } else if (now > snoreAt) { snores--; snoreAt = now + 3.3 + random() * 0.5; out('snore', 'at', 0.4, 14, 0.92 + 0.05 * random(), sx, sz); } } else if (w.library && w.near > 0 && now > sleepAt && now > next) { sleepAt = now + 90 + 80 * random(); snores = 7; snoreAt = now; const a = random() * 6.28; sx = w.x + Math.cos(a) * 7; sz = w.z + Math.sin(a) * 7; told('snore', { pause: 90 }); }
      if (now < next || now - any < REACT || w.busy) return; let k = Math.floor(random() * names.length);
      for (let i = 0; i < names.length; i++, k = (k + 1) % names.length) {
        const name = names[k], f = JUST_SO[name]; if (name === last || now < (free.get(name) ?? 0) || !f.when(w)) continue; const rate = 0.96 + 0.1 * random(); if (out(f.sound, f.me ? 'me' : f.at ?? 'other', f.level, f.far, rate) === false) continue; told(name, f);
        if (name === 'sneeze' && w.near > 1) later(1.5, 'bless', 'far', 0.3, 22, 0.98 + 0.16 * random()); if (name === 'hiccup') { later(1.7, 'hiccup', 'other', 0.35, 14, rate); later(3.1, 'hiccup', 'other', 0.38, 14, rate * 1.04); if (random() < 0.4) later(6.2, 'hiccup', 'other', 0.4, 14, rate * 1.1); } if (name === 'yawn') { later(2.1, 'yawn', 'far', 0.3, 20, 0.97 + 0.2 * random()); if (random() < 0.6) later(4.6, 'yawn', 'far', 0.26, 24, 0.97 + 0.2 * random()); }
        return;
      }
      next = now + 2; // (nothing fits here: look again)
    },
    get count() { return count; }, get last() { return last; },
  };
  return api;
}
