// Which sound when: tables and small sums, pure. src/sound.js asks them ten times a second; tools/test_sound.mjs holds them against
// the game's lists, so that a happening, an errand or a kind of door that is new and has no sound here (or a reason) fails the test.
// The whole list, with where each is hooked in: docs/sound.md.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** How loud something is d metres off that is itself (1) at ref metres or nearer; nothing from far on. */
export const near = (d, ref, far) => (d >= far ? 0 : (ref / Math.max(ref, d)) * Math.min(1, (far - d) / (far * 0.35)));
/** How dull: the air and the walls between take the high tones first. Hz. */
export const dullAt = (d, inside) => (inside ? 620 : clamp(15000 - d * 170, 1800, 15000));
/** How much higher something sounds that comes nearer at v m/s (the real thing, a little less of it). */
export const doppler = (v) => 1 + clamp(v, -30, 30) / 343 * 0.8;

export const LIMIT = { holds: 10, hits: 6, music: 12 }; // voices at once: things that go on, things that happen, notes: 28
export const EVERY = 0.1; // s between two looks round

// ---- when it pleases ---------------------------------------------------------------------------------------------------------------
// Nothing comes in a beat of its own (owner, 30 December 2026: "its in patterns very repetitive"). Two rules for everything that sounds by itself:
/** s till the next one: mostly soon, now and then not for a long while; mean s on average, never under a quarter nor over four times that. */
export const pause = (mean, random = Math.random) => mean * clamp(-Math.log(1 - random()), 0.25, 4);
/** The same from the least and the usual most of a table; both alike: exactly so (a clock). */
export const gap = (lo, hi, random = Math.random) => (lo === hi ? lo : lo + pause((hi - lo) * 0.6, random));
/** Noises that go on: after some seconds they melt into another part of themselves, so that no two stretches are the same (src/sound-engine.js). What has a beat of its own, an engine or a tune, is left as it is. */
export const MELTS = new Set(['air', 'leaves', 'rain', 'river', 'fountain', 'crickets', 'tyre_dry', 'tyre_wet', 'tyre_brick', 'tyre_grass', 'car_skid', 'bike_tyre', 'bike_brick', 'bike_chain', 'wind_fly', 'wind_fast', 'room_quiet', 'room_air', 'pool', 'fire', 'crowd', 'claps', 'skates']);

// ---- what is remembered ------------------------------------------------------------------------------------------------------
export const KEY = 'busimulator.sound', DEFAULT = { music: 0.35, effects: 0.6, mute: false };
export function read(store) {
  try { const v = JSON.parse(store.getItem(KEY)) ?? {}, n = (x, d) => (typeof x === 'number' && x >= 0 && x <= 1 ? x : d); return { music: n(v.music, DEFAULT.music), effects: n(v.effects, DEFAULT.effects), mute: v.mute === true }; } catch { return { ...DEFAULT }; }
}
export function write(store, s) { try { store.setItem(KEY, JSON.stringify({ music: s.music, effects: s.effects, mute: s.mute })); } catch { /* private window */ } }
/** A slider's way to a loudness: the ear counts in steps, not in amounts. */
export const FULL = { music: 3, effects: 2.1, ui: 1.3, fast: 0.25 }; // at the top of its slider; fast: the roar of flying fast
export const loudness = (v) => (v <= 0 ? 0 : v ** 1.7);

// ---- underfoot -----------------------------------------------------------------------------------------------------------------
export const GROUNDS = ['pave', 'brick', 'grass', 'gravel', 'tile', 'wood', 'carpet', 'soft'];
/** The sound of a floor by the name of its material (tools/interiors/, kit). */
export const floorOf = (name = '') => (/carpet|rug|felt|fabric/.test(name) ? 'carpet' : /rubber|mat(_|$)|vinyl|cork|studio/.test(name) ? 'soft' : /board|wood|oak|maple|parquet|ply|college|walnut|court/.test(name) ? 'wood' : /slab|cellar|concrete|brick|stand|pave/.test(name) ? 'pave' : 'tile');
/** Metres from one footfall to the next, for people whose legs nobody asks. */
export const strideOf = (v) => (v > 2.2 ? 1.25 : 0.72);

// ---- engines -------------------------------------------------------------------------------------------------------------------
export const CAR = 3, BUS = 4; // (KIND in src/obstacles.js)
/** What a passing vehicle sounds like: src/sound.js gives each one voice, the one that is loudest at that speed. half: half its length, m. */
export function vehicle(kind, half, v, wet, seed, out) {
  const big = kind === BUS || half > 3.4;
  if (big) { out.name = v < 1 ? 'diesel_idle' : 'diesel_run'; out.rate = v < 1 ? 1 : 0.72 + 0.32 * gears(v, 3.6); out.gain = v < 1 ? 0.5 : 0.8; out.ref = 5; out.far = 85; } else if (v < 2.5) { out.name = seed % 5 === 0 ? 'car_electric' : 'car_idle'; out.rate = (0.92 + (seed % 7) * 0.03) * (1 + v * 0.12); out.gain = seed % 5 === 0 ? 0.12 : 0.22; out.ref = 3; out.far = 26; } else { out.name = wet > 0.3 ? 'tyre_wet' : 'tyre_dry'; out.rate = 0.62 + v * 0.045; out.gain = clamp(v / 14, 0.15, 1) * 0.85; out.ref = 4; out.far = 70; }
  return out;
}
/** The freewheel's ticks follow the wheel (20 teeth, 2.1 m round): which of the three, and how much faster or slower than it was made. */
export function freewheel(v, out) { const n = (v / 2.1) * 20, i = n < 18 ? 0 : n < 39 ? 1 : 2; out.name = ['bike_free_slow', 'bike_free', 'bike_free_fast'][i]; out.rate = clamp(n / [12, 26, 56][i], 0.35, 1.7); return out; }
/** A bicycle's tyres by the ground: sound, how loud at full speed, how dull (Hz). */
export const TYRES = { pave: ['bike_tyre', 0.2, 9000], brick: ['bike_brick', 0.26, 5000], grass: ['bike_tyre', 0.3, 1500], gravel: ['bike_brick', 0.34, 9000] };
/** Up through the gears: 0.6 after a change .. 1.6 before the next. */
export function gears(v, each = 4.4) { const g = Math.floor(v / each); return 0.6 + (v / each - g) * (g ? 0.75 : 1) + (g ? 0.25 : 0); }

/** A car's tyres by the ground: sound, how loud at full speed; and how much they cry when they slide. */
export const WHEELS = { pave: ['tyre_dry', 0.5, 1], brick: ['tyre_brick', 0.55, 0.9], gravel: ['tyre_brick', 0.7, 0.15], grass: ['tyre_grass', 0.62, 0.08] };
/** The gearbox of the player's car is the one that drives it. The stretches of sound round its revs: motorAt(). */
export { createGearbox } from './car-pace.js';
const STRETCH = [['car_idle', 26], ['car_low', 48], ['car_mid', 86], ['car_high', 140]];
/** Which two recordings of the motor, how much of each (equal power) and how fast. */
export function motorAt(revs, out) {
  let i = 0; while (i < 2 && revs > STRETCH[i + 1][1]) i++; const a = STRETCH[i], b = STRETCH[i + 1], u = clamp((Math.log(revs / a[1]) / Math.log(b[1] / a[1]) - 0.2) / 0.6, 0, 1);
  out.a = a[0]; out.b = b[0]; out.ga = Math.cos(u * 1.5708); out.gb = Math.sin(u * 1.5708); out.ra = revs / a[1]; out.rb = revs / b[1]; return out;
}
/** How much the tyres slide, 0..1. v m/s, turn rad/s; gas, brake 0..1, hard: with Shift; hand: the hand brake. */
export function slide(v, turn, { gas = 0, brake = 0, hand = false, hard = false }) {
  const side = smooth(4.3, 6.4, Math.abs(turn) * v) * smooth(3.5, 7, v), stop = Math.max(brake * smooth(5.5, 12.5, v), hand ? smooth(1.5, 6, v) : 0), go = gas * (hard ? 0.8 : 0.3) * (v > 0.05 ? 1 - smooth(1.6, 3.6, v) : 0);
  return Math.min(1, Math.max(side * 0.7, stop, go) + 0.3 * Math.min(side, stop));
}
/** The same in three kinds, for src/car-voice.js: slip the wheels stand, side it slides through a bend, spin they turn on the spot. grip: of the ground (WHEELS), less when wet. */
/** tail: what the back wheels alone do, out in a drift (`drift` rad, src/car-pace.js), swinging round the front (`swing` m/s) or spinning while the car stands (`burn` 0..1). */
export function rubber(v, turn, { gas = 0, brake = 0, hand = false, hard = false, drift = 0, burn = 0, loose = 0, swing = 0 }, grip, out) {
  const s = Math.abs(v); out.slip = grip * Math.max(brake * smooth(5.5, 12.5, s), hand ? smooth(1.5, 6, s) : 0); out.side = grip * smooth(4.3, 6.4, Math.abs(turn) * s) * smooth(3.5, 7, s);
  out.tail = grip * Math.max(smooth(0.05, 0.34, Math.abs(drift)) * smooth(1.5, 5, s), 0.9 * smooth(0.5, 2.2, Math.abs(swing))); out.spin = Math.max(grip * burn, v > 0.05 ? grip * Math.max(gas * (hard ? 0.85 : 0.22) * clamp((7.5 - v) / 4, 0, 1), gas * loose * 0.6 * smooth(0.04, 0.2, Math.abs(drift))) : 0); return out;
}

// ---- doors ---------------------------------------------------------------------------------------------------------------------
/** By its leaf (tools/interiors/kit: '~leaf|<kind>|...', '~slide...') and what it leads to. */
export const doorOf = (part, port = '') => (port === 'lift' ? 'lift' : /^~slide/.test(part) ? 'slide' : /\|(glass|half|vision)\|/.test(part) ? 'glass' : /\|flush\|/.test(part) ? 'steel' : 'wood');
export const DOORS = { lift: ['lift_door', 'lift_door'], slide: ['door_slide', 'door_slide'], glass: ['door_glass_open', 'door_glass_close'], steel: ['door_steel_open', 'door_steel_close'], wood: ['door_wood_open', 'door_wood_close'] };
export const LEAVES = ['panel', 'flush', 'glass', 'vision', 'half']; // every kind there is; a new one has to be thought of above

// ---- rooms: [what one hears of its air, how loud], and what happens in it now and then: [sound, how loud, least and most s between two] ----------
export const ROOMS = [
  [/lift/, 'room_air', 0.35, []],
  [/gym|court|fitness|weight|studio|dance|climb/, 'room_air', 0.6, [['clank', 0.16, 5, 14], ['ball', 0.2, 2, 7], ['squeak', 0.14, 3, 9]]],
  [/pool|natator|spa/, 'pool', 0.7, [['splash', 0.3, 3, 9]]],
  [/dining|food|caf|servery|coffee|restaurant|kitchen|pantry|bar\b|shop|store ?front|market|grill|bakery|pizza|counter/, 'room_air', 0.55, [['dishes', 0.2, 3, 10]]],
  [/library|reading|study|quiet|archive|stack/, 'room_quiet', 0.45, [['page', 0.14, 7, 22], ['typing', 0.1, 8, 24]]],
  [/office|open office|computer|lab|meeting|copy|reception|workshop|studio/, 'room_air', 0.42, [['typing', 0.13, 5, 16]]],
  [/class|seminar|lecture|auditorium|theat/, 'room_air', 0.4, [['page', 0.1, 9, 24]]],
  [/practice|music|rehears/, 'room_quiet', 0.3, []],
  [/chapel|nave|sanctuary|chancel/, 'room_quiet', 0.5, [['organ', 0.22, 45, 110]]],
  [/laundry|boiler|mechanical|cellar|garage|loading|plant/, 'room_air', 0.7, []],
  [/concourse|bowl|arena|seats/, 'room_air', 0.7, []],
  [/bedroom|living|suite|lounge|common|parlou?r|drawing|family/, 'room_quiet', 0.45, []],
  [/./, 'room_air', 0.36, []],
];
export const roomOf = (text) => { const name = text.toLowerCase(); for (const r of ROOMS) if (r[0].test(name)) return r; return ROOMS[ROOMS.length - 1]; };
/** What stands in a room and can be heard: [its name in the kit, sound, how loud, m, goes on or: least and most s between two]. */
export const MACHINES = [
  [/treadmill|elliptical/, 'treadmill', 0.35, 9], [/washer|dryer/, 'washer', 0.4, 8], [/vending|fridge_drinks|drinks_machine|freezer_chest|sv_freezer|fridge_reach|auto_fridges/, 'hum', 0.32, 5], [/^boiler|server/, 'hum', 0.6, 8],
  [/fireplace_wood|fireplace_marble/, 'fire', 0.4, 7], [/fan_floor/, 'room_air', 0.5, 5], [/^fountain$/, 'hum', 0.12, 3],
  [/espresso_machine|coffee_grinder/, 'coffee', 0.3, 10, 9, 26], [/copier|printer/, 'copier', 0.16, 7, 25, 80], [/clock_tall|clock_wall|qu_clock|auto_clock/, 'clock', 0.1, 4, 1, 1], [/rack_dumbbells|cable_machine|machine_press|rack_kettlebells/, 'clank', 0.25, 12, 5, 15], [/dishwasher|rack_dishes|dish_drainer/, 'dishes', 0.2, 9, 5, 15],
];
export const SILENT = { // furniture somebody might expect here, and why not
  piano: 'nobody sits at them in the game; somebody practises behind the wall of the practice rooms', drum_kit: 'nobody plays it', organ_console: 'heard in the chapel now and then', mu_gate: 'the gates in the library stand open, nothing on them moves', wd_gate: 'stands open',
  tv: 'its picture stands still', microwave: 'not running', shower: 'nobody takes one', hand_dryer: 'nobody uses it', foosball: 'nobody plays', bike_spin: 'whoever rides one is quieter than the room',
};

// ---- events: what goes on while one is there, what happens now and then ------------------------------------------------------------
/** voices: [how loud, heard from m, s between two that speak]: people talking there, one at a time; hold: [sound, how loud, heard from m]; hits: [sound, how loud, heard from m, least and most s between two]; timed: src/sound.js has the moment from the event itself. */
export const HAPPENING = {
  'club-tables': { voices: [0.4, 22, 6], hits: [['laugh', 0.22, 22, 20, 60]] },
  clubfair: { voices: [0.45, 28, 9], hits: [['laugh', 0.24, 26, 12, 40], ['page', 0.2, 14, 5, 14]] },
  busker: { hold: [['guitar', 0.75, 48]] },
  eggdrop: { voices: [0.35, 18, 7], timed: 'the egg lands, and they cheer or not' },
  census: { hits: [['squirrel', 0.3, 18, 6, 15]] },
  filmcrew: { timed: 'the clapper before each take, and somebody calls' },
  firealarm: { hold: [['alarm', 0.42, 75]], voices: [0.45, 24, 3] },
  tour: { hits: [['megaphone', 0.35, 28, 4, 9]] },
  beach: { voices: [0.35, 20, 7], hits: [['laugh', 0.3, 26, 14, 45], ['ball', 0.2, 20, 4, 9]] },
  movie: { hits: [['film', 0.45, 34, 6, 7.5], ['laugh', 0.3, 26, 14, 35]] },
  market: { voices: [0.42, 24, 3.5], hits: [['page', 0.2, 10, 5, 12]] },
  brass: { hold: [['brass', 0.75, 58]] },
  dogs: { voices: [0.32, 16, 8], hits: [['bark', 0.4, 32, 4, 20]] },
  arenaline: { voices: [0.42, 24, 3.5], hits: [['laugh', 0.3, 24, 12, 40]] },
  gameboard: { silent: 'a lit board that only shows the score' },
  gamecall: { hold: [['crowd', 0.24, 60]] }, // out of the arena's doors
  couch: { silent: 'a couch; who sits on it gets the sound of sitting down' },
  boatrace: { voices: [0.35, 20, 5], hits: [['cheer', 0.3, 40, 9, 22]] },
  seal: { silent: 'what one hears for stepping on it is a line of text: the babble of whoever says it' },
  longnight: { voices: [0.3, 14, 9], hits: [['dishes', 0.16, 12, 9, 26]] },
};
/** Errands: taking one, each step and the end sound the same for all; this is what is their own at each step. */
export const ERRAND = { book: 'page', coffee: 'dishes', dog: 'bark', 'first-day': 'page', keys: 'clank', posters: 'page', sample: 'dishes', trumpet: 'bike_stand' };
/** What the passport keeps (KINDS in src/passport.js), and what comes of it: a stretch that is whole, the next stop. */
export const STAMP = { place: 'stamp', gift: 'gift', event: 'stamp', errand: 'errand_done', encounter: 'stamp', first: 'stamp', secret: 'stamp', day: 'stamp', district: 'errand_done', stop: 'errand_done' };

/** ctx.sound.play(name, x, y, z): what others may ask for by a word of their own, [sound, how loud, pitch, heard from m]. Every sound of the bank can be asked
 *  for by its own name too; a name that is neither is silent. New words (docs/encounters.md): a line here. */
export const WORDS = {
  dog: ['bark', 0.5, 1, 35], 'small-dog': ['bark', 0.4, 1.35, 30], goose: ['goose', 0.6, 1, 42], duck: ['goose', 0.4, 1.4, 30], turkey: ['gobble', 0.5, 1, 42], 'goose-band': ['honk_band', 0.5, 1, 45], 'pigeon-huff': ['coo_huff', 0.45, 1, 20], 'squirrel-cheek': ['cheeky', 0.45, 1, 24], hiss: ['goose', 0.5, 0.8, 30], gull: ['goose', 0.35, 1.7, 45], pigeon: ['wings', 0.45, 1, 25], sparrow: ['wings', 0.25, 1.7, 16], squirrel: ['squirrel', 0.4, 1, 22], bird: ['bird', 0.4, 1, 60], flutter: ['wings', 0.5, 1, 30],
  voice: ['talk', 0.7, 1, 18], laugh: ['laugh', 0.45, 1, 20], giggle: ['giggle', 0.4, 1, 18], gasp: ['gasp', 0.5, 1, 24], yelp: ['yelp', 0.5, 1, 22], sneeze: ['sneeze', 0.45, 1, 26], yawn: ['yawn', 0.35, 1, 18], sigh: ['sigh', 0.4, 1, 12], boing: ['boing', 0.5, 1, 30], cheer: ['cheer', 0.5, 1, 45], gift: ['gift', 0.5, 1, 20], bell: ['bike_bell', 0.5, 1, 25], whistle: ['whistle', 0.4, 1, 40], page: ['page', 0.4, 1, 10], bump: ['car_bump', 0.4, 1, 30], splash: ['splash', 0.5, 1, 25],
  // the encounters (src/encounters/): animals, voices without words, things
  'squirrel-run': ['squirrel', 0.3, 1.2, 20], 'squirrel-chatter': ['cheeky', 0.45, 1, 26], 'goose-hiss': ['goose', 0.45, 0.8, 28], 'goose-honk': ['honk_band', 0.5, 1, 42], 'cat-meow': ['cat_meow', 0.45, 1, 20], 'cat-purr': ['cat_purr', 0.4, 1, 7], 'rabbit-thump': ['land_soft', 0.35, 1.3, 16], 'rabbit-sniff': ['breath', 0.25, 1.8, 8], 'hawk-cry': ['hawk_cry', 0.45, 1, 80], 'pigeons-up': ['wings', 0.6, 1, 40], 'pigeon-coo': ['coo_huff', 0.4, 1, 20], 'turkey-gobble': ['gobble', 0.5, 1, 42], 'raccoon-chitter': ['cheeky', 0.4, 0.7, 20], 'snail-pop': ['bike_stand', 0.15, 2, 8], 'duck-quack': ['goose', 0.4, 1.5, 28], 'duck-march': ['walk_tick', 0.2, 1.4, 14],
  oh: ['oooh', 0.4, 1, 20], hey: ['yay', 0.4, 1, 40], hm: ['syl_nose', 0.4, 1, 14], psst: ['syl_whisper', 0.4, 1.2, 12], pant: ['huff', 0.45, 1, 18], 'snore-small': ['snore', 0.35, 1.1, 14], 'voice-whisper': ['syl_whisper', 0.4, 1, 10], 'voice-speech': ['talk', 0.6, 1.02, 24], 'voice-phone': ['talk', 0.5, 1.1, 18], 'voice-angry': ['talk', 0.7, 1, 26],
  'paper-bag': ['page', 0.4, 0.9, 12], 'bin-rattle': ['bin_rattle', 0.45, 1, 28], 'camera-click': ['typing', 0.4, 1.3, 12], 'balloon-squeak': ['squeak', 0.35, 1.4, 16], 'applause-one': ['clapper', 0.35, 1, 24], bonk: ['clank', 0.45, 0.6, 26], splat: ['land_soft', 0.4, 0.9, 20], 'machine-hum': ['rumble', 0.3, 1.2, 14], 'can-drop': ['clank', 0.35, 1.5, 18],
};

// ---- outdoors --------------------------------------------------------------------------------------------------------------------
/** The wind in the ears: on a calm day next to nothing, more over water, on roofs and high up. blow: createWind(). up: m above the ground. */
export const breeze = (blow, up, overWater, byRiver) => (0.002 + 0.065 * blow) * (1 + 0.9 * smooth(3, 30, up) + 0.8 * overWater + 0.45 * byRiver);
/** The shower: how loud, and how dull (Hz). where: 'open', 'roof' (a canopy, a shelter), 'car', 'tram', 'room'; ajar 0..1: a door stands open; up: m above the ground. Snow makes none. */
export const RAIN = { open: [1, 9000], roof: [0.8, 2400], car: [0.55, 1100], tram: [0.35, 900], room: [0.14, 480] };
export function shower(falls, where, ajar, up, out) { const [g, dull] = RAIN[where], a = where === 'room' ? ajar : 0; out.gain = 0.07 * falls * (g + 0.3 * a) * (1 - 0.75 * smooth(25, 110, up)); out.dull = dull + 1600 * a; return out; }
/** How windy it is by the weather, 0..1: a wet night a little, a clear day not at all. */
export const windy = (wet) => 0.5 * smooth(0.5, 1, wet);
/**
 * How it blows, as one hears it: long stretches of nearly nothing, and a gust when it pleases, each of another length, height and colour. On a calm
 * day minutes lie between two, in the wet or in the air seconds. Never by a sine: the ear finds every period (the leaves one sees go by src/wind.js).
 * update(dt, windy, air) -> blow, 0.1 .. 1.6; .tone -1..1: dark or light.
 */
export function createWind(random = Math.random) {
  const between = (a, b) => a + (b - a) * random(); let t = 0, next = between(15, 90), h = 0, rise = 1, hold = 0, fall = 1, rest = 0.12, tone = 0, goal = 0;
  const W = { blow: 0.12, tone: 0, update(dt, windy = 0, air = 0) {
    const w = Math.max(windy, air); t += dt; if (t < 0) t = 0; rest += (0.12 + 0.35 * windy + 0.45 * air - rest) * Math.min(1, dt / 3); tone += (goal - tone) * Math.min(1, dt / 2.5);
    const end = rise + hold + fall; if (h && t > end) { h = 0; t = 0; next = between(50 - 46 * w, 190 - 165 * w); } else if (!h && t > Math.min(next, 190 - 165 * w)) { t = 0; h = between(0.25, 0.7) * (1 + 0.7 * w) * (random() < 0.3 ? 0.5 : 1); rise = between(2, 8); hold = between(0, 4); fall = between(3, 13); goal = between(-1, 1); }
    W.tone = tone; return (W.blow = rest + (h ? h * smooth(0, rise, t) * (1 - smooth(rise + hold, end, t)) : 0));
  } }; return W;
}
/** Flying: how loud the rush is, and how fast it runs (its pitch), by m/s and m of height. */
export const rush = (v, up) => 0.04 + 0.16 * smooth(0, 16, v) + 0.13 * smooth(16, 46, v) + 0.045 * smooth(10, 120, up);
export const rushRate = (v) => 0.75 + 0.013 * Math.min(50, v);
/** Birds between two songs, s: early in the morning there is one after the other, at night none. */
export const birdsEvery = (hours, night, leaves) => (night > 0.6 || leaves <= 0 ? Infinity : (hours > 4.5 && hours < 9 ? 1.6 : hours < 17 ? 4.5 : 3.2) / clamp(leaves, 0.25, 1));
/** Among n people within some metres somebody says something every so many s: single, clear, quiet voices; no bed of murmur, which was noise in waves. */
export const talkEvery = (n) => (n < 1.5 ? Infinity : clamp(15 - 0.8 * n, 3.6, 13));
