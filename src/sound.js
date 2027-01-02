// Everything one hears (docs/sound.md). It comes after Play, by itself; the game does not wait for it and knows nothing of it: this file looks
// at what the others show anyway (bodies, doors, trains, the player's state) and makes the sound that belongs to it. What cannot be seen from
// outside is said through src/sound-cue.js.
//
//   const S = createSound(ctx, { systems, settings, book, overview })     once the player is in
//   ctx.sound.play(name, x, y, z)      from anywhere, once it is there: ctx.sound?.play(...); names: WORDS in src/sound-rules.js
//   S.update(dt)      every picture; ten times a second it looks round, else it only waits for a footfall
//
// Rules and tables: src/sound-rules.js. Voices: src/sound-engine.js. Music: src/sound-music.js. Nothing is allocated in update() but what a
// new sound itself needs; when it is muted, hidden or paused nothing is done at all.
import { createEngine } from './sound-engine.js';
import { createMusic } from './sound-music.js';
import { HUMAN, createFunny, gibberish, moodOf, seedOf, voiceOf } from './sound-funny.js';
import { createCarSound } from './car-sound.js';
import { createHonking } from './horns.js';
import { createSoundGround } from './sound-ground.js';
import { listen } from './sound-cue.js';
import { createFeet, plan, shoesOf } from './footsteps.js';
import { DOORS, ERRAND, EVERY, FULL, HAPPENING, MACHINES, STAMP, TYRES, WHEELS, WORDS, birdsEvery, createGearbox, breeze, createWind, doorOf, doppler, dullAt, floorOf, freewheel, gap, loudness, rubber, slide, motorAt, near, pause, roomOf, rush, rushRate, shower, smooth, strideOf, talkEvery, vehicle, windy } from './sound-rules.js';
import { DRIVEN, KIND } from './obstacles.js';
import { isCovered } from './shower.js';
import { createFrame, frameAt } from './tram-car.js';
import { fountainAt } from './com-plaza.js';
import { drop } from './happenings/eggdrop.js';
import { ARENA, PLAY, WARMUP } from './arena/schedule.js';
import { seasonNow } from './trees/season.js';

const STEP = 0.1, CARS = 14, WALKERS = 3, TAKE = 44, CLAP = 13, HEARD = 70; // how loud a step is; cars followed at once; people whose steps one hears; s: src/happenings/filmcrew.js; m
const keysFor = (p, n) => Array.from({ length: n }, (_, i) => `${p}${i}`), CAR_KEYS = keysFor('car', CARS), PULL_KEYS = keysFor('pull', CARS), TRAM_KEYS = keysFor('tram', 8), MOTOR_KEYS = keysFor('motor', 8), HAPPEN = keysFor('happening', 8), MACHINE = keysFor('machine', 6);
const hyp = (x, z) => Math.sqrt(x * x + z * z), clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function createSound(ctx, { systems, settings, book = null, overview = null, context = null, early = null, base = import.meta.env?.BASE_URL ?? '/', doc = globalThis.document, random = Math.random }) {
  let C = context ?? early?.context; // early: the music of the start menu goes on (src/menu-music.js)
  if (!C) { const Make = globalThis.AudioContext ?? globalThis.webkitAudioContext; if (!Make) return null; try { C = new Make({ sampleRate: 32000, latencyHint: 'interactive' }); } catch { try { C = new Make(); } catch { return null; } } }
  const live = !context, E = early?.engine ?? createEngine({ context: C, base, random }), music = early?.music ?? createMusic(E), { player, clock } = ctx, season = seasonNow(ctx.params), wind = createWind(random);
  const loading = doc?.getElementById?.('loading') ?? null, V = { name: '', rate: 1, gain: 0, ref: 1, far: 1 }, world = early?.world ?? { hours: 12, wet: 0, mist: 0, gust: 1, air: 0, inside: false };
  let hushed = false, earth = null, off = false, awake = true, wait = 0, t = 0, px = 0, py = 0, pz = 0, rx = 1, rz = 0, inside = false, ducked = 0, sleeping = 0, previewing = 0, now = 0;

  // ---- loud, quiet, asleep ----------------------------------------------------------------------------------------------------------
  const paused = () => !!loading && !loading.hidden, silent = () => settings.mute || (settings.music === 0 && settings.effects === 0);
  const cars = createCarSound({ context: C, to: E.buses.near, base, random }); let sings = false; // a car's tune plays: the music makes room
  function levels(fade = 0.3) { E.level('music', loudness(settings.music) * FULL.music * (sings ? 0.08 : 1), fade); E.level('effects', hushed ? 0 : loudness(settings.effects) * FULL.effects, fade); E.level('ui', loudness(settings.effects) * FULL.ui, fade); }
  /** Awake or not: a hidden page, a mute. The context sleeps then and costs nothing. In the menu the music goes on alone. */
  function look() {
    if (!live) return; const t0 = performance.now(), hidden = !!doc.hidden, still = paused() && t0 > previewing, want = !hidden && !silent() && !(still && settings.music === 0); if (still !== hushed) { hushed = still; levels(0.35); }
    if (want !== awake) { awake = want; E.level('all', want ? 1 : 0, hidden || settings.mute ? 0.03 : 0.35); if (!want) sleeping = t0 + 450; }
    if (want || (t0 < sleeping && !hidden)) { if (C.state !== 'running' && want) C.resume().catch(() => {}); } else if (C.state === 'running') C.suspend().catch(() => {});
  }
  levels(0.01); if (!early) E.level('all', 0, 0.001); E.level('all', 1, live ? 2.5 : 0.05); E.ready('street').then(() => E.ready('air')).then(() => E.need('funny')); E.need('music'); // (what is heard at once first; 0.1 MB for the air, so that taking off is not missed)
  settings.on((what, by) => { levels(); if (by === 'slider' && paused() && !settings.mute) { previewing = performance.now() + 5000; look(); if (what === 'effects') E.hit('bird', 0.5, 1, 0, 12000, 'ui'); } look(); });
  if (live) {
    doc.addEventListener('visibilitychange', look); for (const e of ['pointerdown', 'pointerup', 'touchend', 'keydown']) addEventListener(e, () => { if (awake && C.state !== 'running') C.resume().catch(() => {}); }, true); // (Safari: only out of a press)
    loading?.addEventListener('click', (e) => { if (settings.mute || !e.target.closest?.('button, a, label')) return; if (!awake) previewing = Math.max(previewing, performance.now() + 350); look(); E.hit('ui_click', 0.6, 1, 0, 9000, 'ui'); }, true);
    addEventListener('keydown', (e) => { if (inside && /^Arrow(Up|Down)$/.test(e.code) && /lift/.test(systems.interiors?.room?.use ?? '')) E.hit('ui_click', 0.4, 1, 0, 9000, 'ui'); }, true);
  }

  // ---- where a sound is ------------------------------------------------------------------------------------------------------------------
  let D = 0, high = 0; // how far the last place asked for is; how far under one the street is
  const pan = (x, z) => { const dx = x - px, dz = z - pz; D = Math.sqrt(dx * dx + dz * dz + high * high); return D < 0.5 ? 0 : clamp(((dx * rx + dz * rz) / D) * Math.min(1, D / 3) * 0.85, -0.85, 0.85); };
  /** Once, at a place. out: it is outdoors (dull and quiet for who is inside). */
  function at(name, x, z, level, ref, far, rate = 1, out = false) { const p = pan(x, z), wall = out && inside; return E.hit(name, level * near(D, ref, far) * (wall ? 0.22 : 1), rate, p, dullAt(D, wall)); }
  function goes(key, name, x, z, level, ref, far, rate = 1, out = true) { const p = pan(x, z), wall = out && inside; E.want(key, name, level * near(D, ref, far) * (wall ? 0.2 : 1), rate, p, dullAt(D, wall)); }
  /** For everything that is not looked at here: encounters and what is to come. y: its height; an unknown name is silent. */
  function play(name, x = px, y = py, z = pz) {
    if (!awake || off || paused()) return false; const p = WORDS[name]; if (!p && (!Object.hasOwn(E.bank, name) || E.bank[name].loop)) return false; if (name === 'voice' || name === 'talk') { chatter(x, z, 0.6, 2.5, 18); return true; }
    return !!at(p ? p[0] : name, x, z, (p ? p[1] : 0.5) * (Math.abs((y ?? py) - py) > 6 ? 0.5 : 1), 3, p ? p[3] : 25, (p ? p[2] : 1) * vary(0.06));
  }
  /** The same again from a wall far off, twice, each time duller: under the bridge. */
  function echo(name) { [0.42, 0.86].forEach((s, i) => setTimeout(() => { if (awake && !off && !paused()) E.hit(name, i ? 0.09 : 0.2, 0.985, i ? 0.4 : -0.3, i ? 1100 : 2200); }, s * 1000)); }
  ctx.sound = { play, echo };
  const vary = (w = 0.08) => 1 + (random() - 0.5) * 2 * w, between = (a, b) => a + (b - a) * random();
  const VOICE = {}, BLAH = 'something about nothing at all, and then some more of it';
  /** Somebody says a line, in gibberish of his own (src/sound-funny.js). */
  function speak(x, z, level, ref, far, line, seed, mood) {
    voiceOf(seed, VOICE); const p = pan(x, z), g = level * near(D, ref, far) * (mood === 'shout' ? 1.5 : mood === 'whisper' ? 0.8 : 1); let long = 0;
    if (!E.phrase((put) => { long = gibberish(line, VOICE, mood, put, random); }, g, p, Math.min(VOICE.dull, dullAt(D, false)))) { long = 1.2; at('talk', x, z, level, ref, far, VOICE.pitch); } // (its file is still on the way)
    return long;
  }
  /** Whoever stands there: the same voice as long as he does. */
  const whoAt = (x, z) => seedOf(`${Math.round(x * 2)},${Math.round(z * 2)}`);
  const chatter = (x, z, level, ref, far) => speak(x, z, level, ref, far, BLAH.slice(0, 7 + Math.floor(random() ** 1.6 * 40)), whoAt(x, z), library ? 'whisper' : random() < 0.25 ? 'ask' : random() < 0.2 ? 'excited' : random() < 0.15 ? 'bored' : 'plain');
  const duck = (s) => { ducked = Math.max(ducked, now + s); };

  // ---- said by the others (src/sound-cue.js) ------------------------------------------------------------------------------------------------
  listen((what, x, z, n, who) => {
    if (!awake) return;
    if (what === 'bell') { if (!cars.bell()) E.hit('bike_bell', 0.44, vary(0.025), 0, 15000); }
    else if (what === 'say') duck(0.6 + speak(x, z, 0.75, 2.5, 20, n, seedOf(`${who}`), moodOf(n, library)));
    else if (what === 'bump' && who === 'other') at('car_bump', x, z, clamp(0.3 + n * 0.1, 0, 0.9), 4, 60, (n > 4 ? 0.85 : 1.1) * vary(), true); // (one his has run into, at the next one or at a wall)
    else if (what === 'bump') { const hard = n > 7, soft = n < 2; E.hit('car_bump', clamp(0.14 + n * 0.1, 0, 0.9), (hard ? 0.84 : soft ? 1.3 : 1) * vary(), 0, soft ? 2200 : 15000); if (hard) E.hit('car_kerb', 0.5, 0.72 * vary()); if (n > 4) F2.react('ow'); } // (three of them: a scrape, a bump, a crash)
    else if (what === 'kerb') E.hit('car_kerb', 0.5 * (n || 1), vary());
    else if (what === 'fall') { const me = who === 'me'; if (me) E.hit('car_bump', 0.3 + 0.35 * n, 1.5 * vary(0.1), 0, 1400); else at('car_bump', x, z, 0.35 + 0.35 * n, 3, 40, 1.5 * vary(0.1)); if (me) F2.react('ow'); else F2.react(random() < 0.6 ? 'oof' : 'yelp', x, z); } // (src/falls.js)
    else if (what === 'leap' || what === 'land') { TREAD.floor = floor = underfoot(); TREAD.wet = inside ? 0 : world.wet; if (what === 'land') { TREAD.hard = 0.12 * n; E.step(feet.land(PLAN, TREAD), 0.17 * PLAN.level); } else { TREAD.v = 2.4; TREAD.every = 0.5; TREAD.climb = 0; E.step(feet.step(PLAN, TREAD), STEP * PLAN.level); } } // (src/leap.js)
    else if (what === 'laughs') F2.react(random() < 0.75 ? 'laugh' : 'gasp', x, z);
    else if (what === 'oar') at('splash', x, z, 0.05 + 0.06 * n, 3, 30, 1.3 * vary(0.1)); // (src/row-boat.js)
    else if (what === 'horn') horn(n); else if (what === 'cheat') { E.need('air'); cheats = 25; } else if (what === 'wings') { if (!(random() < 0.2 && F2.react('offended', x, z))) at('wings', x, z, 0.55, 3, 32, vary(), true); } else if (what === 'sparrows') at('wings', x, z, 0.25, 2, 16, 1.7 * vary(), true); else if (what === 'goose') { if (!(random() < 0.4 && F2.react('band', x, z))) at('goose', x, z, 0.5, 4, 40, vary(), true); } else if (what === 'squirrel') { if (!(random() < 0.35 && F2.react('cheeky', x, z))) at('squirrel', x, z, 0.35, 3, 22, vary(), true); }
  });
  let cheats = 0; // (its file may still be on its way)
  ctx.passport?.on?.((w) => { if (w && awake && STAMP[w.kind]) E.hit(STAMP[w.kind], 0.5, 1, 0, 14000, 'ui'); });

  // ---- what makes one smile (src/sound-funny.js) ------------------------------------------------------------------------------------------------------
  const W = { x: 0, z: 0, near: 0, hours: 12, inside: false, library: false, food: false, desk: false, air: false, busker: false, busy: false }; let library = false, food = false, desk = false, busker = null, nearI = -1, nearQ = Infinity, nearV = 0, stillFor = 0, sighAt = 0, ranInto = false;
  const F2 = createFunny((name, who, level, far, rate, x, z) => {
    if (who === 'me') return E.hit(name, level, 0.98 + 0.05 * random()); if (who === 'busker') { if (!busker) return false; x = busker.x; z = busker.z; }
    else if (!Number.isFinite(x)) { if (who === 'other' && !inside) { if (nearI < 0 || nearI >= ctx.obstacles.count) return false; x = ctx.obstacles.x[nearI]; z = ctx.obstacles.z[nearI]; } else { const a = random() * 6.28, q = who === 'far' ? 9 : 4; x = px + Math.cos(a) * q; z = pz + Math.sin(a) * q; } }
    if (HUMAN.has(name)) rate *= 0.94 + 0.46 * (voiceOf(whoAt(x, z), VOICE).pitch - 0.85); return at(name, x, z, level, 2.5, far, rate);
  }, random);
  function funny(dt) {
    const o = ctx.obstacles, up = high, one = nearI >= 0, x = one ? o.x[nearI] : NaN, z = one ? o.z[nearI] : NaN, on = !player.rideState && !player.flying, v = one ? hyp(o.vx[nearI], o.vz[nearI]) : 0; stillFor = player.speed < 0.1 && on ? stillFor + dt : 0;
    if (one && !inside) {
      if (on && nearQ < 0.75 && player.speed > 1) F2.react('oof', x, z); if (stillFor > 1.5 && nearQ < 2.4 && v < 0.15 && nearV > 0.5) F2.react('huff', x, z); // (he had to stop for who stands in the way)
      if (player.flying && up < 14 && v3 > 10 && nearQ < 150) F2.react(random() < 0.6 ? 'gasp' : 'oooh', x, z);
    }
    nearV = v; if (ranInto) { ranInto = false; F2.react('ow'); } if (player.flyingFast && v3 > 38 && random() < 0.04) F2.react('wheee'); if (sighAt && now > sighAt) { sighAt = 0; F2.react('sigh'); }
    W.x = px; W.z = pz; W.near = inside ? peopleIn : up > 15 ? 0 : crowdN; W.hours = clock.hours; W.inside = inside; W.library = library; W.food = food; W.desk = desk; W.air = !!player.flying; W.busker = !!busker; W.busy = now < ducked; F2.update(dt, W);
  }

  // ---- the player's own ------------------------------------------------------------------------------------------------------------------------
  const takes = (name) => E.bank[name].at.length, PLAN = plan(), TREAD = { floor: 'pave', v: 0, every: 0.5, climb: 0, wet: 0, hard: 0 }, feet = createFeet(takes, random); let stepAt = 0, stepY = 0;
  let half = -1, side = 1, ranFor = 0, breathAt = 0, ride = 0, car = null, flew = false, fast = false, fellY = 0, lx = 0, ly = 0, lz = 0, v3 = 0, vh = 0, turnWas = 0, turnAt = 0, seated = false, floor = 'pave', floorAt = 0, vCar = 0, crying = 0, steps = 0, nextAt = 0; const doors = [0, 0], box = createGearbox(), MOTOR = {}; // steps: 1 door open, 2 shut, 3 it starts, 4 runs; 5, 6: out again
  function underfoot() {
    if (systems.ride?.on) return 'soft'; const I = systems.interiors, H = I?.inside, r = I?.room;
    if (H && r) { const m = H.floors?.[r.i] ?? -1; return floorOf(m >= 0 ? H.data.names[m] : r.use); }
    return !earth ? 'pave' : earth.under(px, pz);
  }
  function footfall() { // every picture
    const ph = player.rideState || player.flying ? -1 : player.character?.phase ?? -1, h = ph < 0 ? -1 : ph < 0.5 ? 0 : 1;
    if (h === half) return; half = h; if (h < 0) return;
    const v = player.speed; if (v < 0.25) return; if (now > floorAt) { floor = underfoot(); floorAt = now + 0.28; }
    side = -side; const every = Math.min(1, now - stepAt), climb = every < 0.9 ? py - stepY : 0; stepAt = now; stepY = py; TREAD.floor = floor; TREAD.v = v; TREAD.every = every; TREAD.climb = climb; TREAD.wet = inside ? 0 : world.wet;
    E.step(feet.step(PLAN, TREAD), STEP * PLAN.level, side * 0.05); if (inside && v > 2.6 && random() < 0.06 && /gym|court/.test(systems.interiors?.room?.use ?? '')) E.hit('squeak', 0.2, vary());
  }
  /** The motor starts, stops: as recorded for this car, or (where a browser cannot) the older one. */
  const starts = () => { if (!cars.on) return E.hit('car_start', 0.5, vary(0.04)); cars.key(true); return true; }, halt = () => { if (cars.on) cars.key(false); else E.hit('car_stop', 0.5); }, RUBBER = { slip: 0, side: 0, spin: 0 };
  /** In every picture, so that it follows the foot at once. */
  function motor() {
    cars.update(); const c = player.car; if (c && cars.on) cars.set(c.motor ?? box, c.v, rubber(c.v, c.turn, c, (WHEELS[floor] ?? WHEELS.pave)[2] * (world.wet > 0.3 ? 0.55 : 1), RUBBER), c.air ?? 0, c.thrust ?? 0);
    if (cars.tune !== sings) { sings = cars.tune; levels(sings ? 0.5 : 1.6); }
  }
  function self(dt) {
    // on foot: out of breath after a long run
    const v = player.speed; ranFor = clamp(ranFor + (v > 2.8 && !player.rideState && !player.flying ? dt : -dt * 1.6), 0, 26); if (ranFor > 13 && now > breathAt) { breathAt = now + (v > 2.8 ? between(0.55, 0.85) : between(0.8, 1.5)); E.hit('breath', 0.07 * smooth(13, 24, ranFor) * vary(0.3), 1.15 * vary(0.1)); }
    // the bicycle
    const r = player.rideState, P = player.bikePace;
    if (r !== ride) { if (r === 2) E.hit('bike_stand', 0.4, vary()); else if (r === 4) E.hit('car_brake', 0.12, 1.5); else if (r === 0 && ride === 4) { E.hit(/share/.test(ridden) ? 'bike_dock' : 'bike_stand', 0.45, vary()); if (crowdN >= 1 && random() < 0.4) F2.react('yay'); } ride = r; }
    if (P) ridden = P.pace?.name ?? ''; if (r === 3 && P) {
      if (now > floorAt) { floor = underfoot(); floorAt = now + 0.3; } const G = TYRES[floor] ?? TYRES.pave, turning = P.pedals ? v * (P.turn || 0.2) : 0; // crank turns a second
      if (v > 0.3) { E.want('tyre', G[0], G[1] * smooth(0.2, 9, v), 0.85 + v * 0.03, 0, G[2]); if (turning > 0) E.want('chain', 'bike_chain', 0.16 * smooth(0.1, 1.4, turning), 0.8 + 0.2 * Math.min(1.8, turning)); else { freewheel(v, V); E.want('free', V.name, 0.17 * smooth(0.3, 2.5, v), V.rate); } }
      const m = P.pace?.motor; if (m && P.pedals && v > 0.3 && v < m.limit) E.want('assist', 'bike_motor', 0.17 * Math.min(1, (m.limit - v) / 0.9), 0.7 + v * 0.05); // (only while it helps)
      const pull = (v - vBike) / dt; vBike = v; if (pull < -2.6 && v > 0.8 && now > rubAt) { rubAt = now + between(0.7, 1.5); E.hit('bike_brake', clamp(-pull * 0.022, 0.05, 0.14), vary(0.12)); }
    } else vBike = 0;
    // at the wheel: the engine by speed and gear, the tyres by the ground
    const c = player.car; if (!!c !== !!car) {
      if (c) { box.reset(); vCar = 0; doors[0] = doors[1] = 0; if (c.model) cars.take(c.model.body, c.k); if (c.opened === undefined) { E.hit('car_open', 0.5); steps = 1; nextAt = now + 0.55; } else steps = 0; } else if (car.opened !== undefined) { if (steps > 2) halt(); steps = 0; cars.leave(); } else { if (steps === 4) halt(); steps = 5; cars.leave(); nextAt = now + 0.35; } car = c;
    }
    if (c && c.opened !== undefined) { // (the doors and the motor as one sees them: src/driving.js)
      if (c.opened !== doors[0]) { doors[0] = c.opened; E.hit('car_open', 0.5); } if (c.shut !== doors[1]) { doors[1] = c.shut; E.hit('car_close', 0.55); }
      if (c.runs && !steps) { steps = 2; nextAt = now + 0.12; } else if (!c.runs && steps) { if (steps > 2) halt(); steps = 0; }
    }
    if (steps && steps !== 4 && now > nextAt) { // the door, the starter, then it runs; and back
      if (steps === 1) { E.hit('car_close', 0.55); steps = 2; nextAt = now + 0.5; } else if (steps === 2) { if (starts() || now > nextAt + 6) { steps = 3; nextAt = now + 1.05; } } else if (steps === 3) steps = 4;
      else if (steps === 5) { E.hit('car_open', 0.45); steps = 6; nextAt = now + 0.6; } else { E.hit('car_close', 0.55); steps = 0; }
    }
    if (c && steps > 2) {
      const s = Math.abs(c.v), pull = (s - vCar) / dt, gas = c.gas ?? (pull > 0.3 ? 1 : 0); if (now > floorAt) { floor = underfoot(); floorAt = now + 0.2; }
      let cry = Math.max(RUBBER.slip, RUBBER.side, RUBBER.spin, RUBBER.tail ?? 0);
      if (cars.on) { const G = WHEELS[floor] ?? WHEELS.pave, wet = world.wet > 0.3, n = wet && G[0] === 'tyre_dry' ? 'tyre_wet' : G[0]; if (n !== 'tyre_dry') E.want('tyres', n, 0.7 * G[1] * smooth(0.4, 13, s) * (1 - (c.air ?? 0)), 0.62 + Math.min(s, 13) * 0.04, 0, 15000, 'near'); if (!c.motor) box.step(dt, s, gas); } else { // (on asphalt they are in the car's own voice)
      const B = c.motor ?? box, revs = c.motor ? B.revs : box.step(dt, s, gas * (s < 1 ? 1 : 0.35 + 0.65 * clamp(pull / 1.6, 0, 1))), M = motorAt(revs, MOTOR), loud = (0.34 + 0.34 * B.load + 0.1 * smooth(40, 130, revs)) * (steps === 3 ? 0.35 : 1), dull = 1100 + 1500 * smooth(30, 130, revs) + 5200 * B.load; // pulling: open and loud; rolling: dull
      if (M.ga > 0.02) E.want(M.a, M.a, loud * M.ga, M.ra, 0, dull, 'near'); if (M.gb > 0.02) E.want(M.b, M.b, loud * M.gb, M.rb, 0, dull, 'near');
      const G = WHEELS[floor] ?? WHEELS.pave, wet = world.wet > 0.3; E.want('tyres', wet && G[0] === 'tyre_dry' ? 'tyre_wet' : G[0], G[1] * smooth(0.4, 13, s), 0.62 + Math.min(s, 13) * 0.04 + Math.max(0, s - 13) * 0.016, 0, 15000, 'near');
      cry = slide(s, c.turn, c) * G[2] * (wet ? 0.55 : 1); if (cry > 0.06 && s > 0.3) { if (!crying) crying = vary(0.12); E.want('skid', 'car_skid', 0.95 * cry, crying * (0.9 + 0.16 * cry), 0, 15000, 'near'); } else crying = 0; }
      if (vCar > 1.5 && s <= 1.5 && pull < -0.8 && cry < 0.06 && random() < 0.55) E.hit('car_squeal', 0.13 * vary(0.3), vary(0.06)); vCar = s;
    }
    // in the air
    const dx = px - lx, dy = py - ly, dz = pz - lz, moved = Math.sqrt(dx * dx + dy * dy + dz * dz) / dt; lx = px; ly = py; lz = pz; { const m = hyp(dx, dz) / dt; if (!r && !player.flying && player.pushing && wentAt > 2.7 && m < 0.7) ranInto = true; wentAt = m < 9 ? m : 0; } if (moved < 90) { v3 += (moved - v3) * 0.45; vh += (dy / dt - vh) * 0.45; }
    if (cheats > 0) { cheats--; if (E.hit('cheat', 0.6, 1, 0, 14000, 'ui')) cheats = 0; }
    const up = player.flying ? Math.max(0, py - (player.groundAt?.(px, pz) ?? 0)) : 0;
    if (player.flying) {
      if (!flew) { E.need('air'); E.hit('fly_up', 0.6); F2.react('hup'); turnWas = Math.atan2(dx, dz); } const f = player.flyingFast; if (f && !fast) { E.hit('fly_burst', 0.75); if (nearI >= 0 && nearQ < 400 && up < 25) F2.react('scream', ctx.obstacles.x[nearI], ctx.obstacles.z[nearI]); } fast = f; fellY = Math.min(fellY * 0.9, vh);
      const fastness = smooth(17, 40, v3); E.want('rush', 'wind_fly', rush(v3, up) * (1 - 0.45 * fastness), rushRate(v3), 0, 15000); if (fastness > 0) E.want('rush2', 'wind_fast', FULL.fast * fastness, 0.8 + v3 * 0.007);
      const a = hyp(dx, dz) > 0.3 ? Math.atan2(dx, dz) : turnWas, d = a - turnWas - Math.round((a - turnWas) / 6.2832) * 6.2832; turnWas = a; if (Math.abs(d) / dt * v3 > 13 && v3 > 6 && now > turnAt) { if (now > bentAt) E.hit('fly_turn', clamp(0.06 + v3 * 0.003, 0, 0.18), vary() * (0.85 + v3 * 0.008), clamp(-d * 2, -0.6, 0.6)); bentAt = now + 1.2; turnAt = now + 0.2; } // (going into a bend, not all the way round it)
    } else if (flew) { const hard = smooth(4, 26, -fellY); TREAD.floor = floor = underfoot(); TREAD.hard = hard; TREAD.wet = inside ? 0 : world.wet; E.step(feet.land(PLAN, TREAD), (0.26 + 0.44 * hard) * PLAN.level); if (!(fellY < -25 && F2.react('boing')) && nearI >= 0 && nearQ < 16) F2.react('yelp', ctx.obstacles.x[nearI], ctx.obstacles.z[nearI]); fellY = 0; fast = false; }
    flew = !!player.flying; world.air = flew ? clamp(0.25 + 0.4 * smooth(4, 60, up) + 0.45 * smooth(8, 42, v3), 0, 1) : 0; return up;
  }
  let ridden = '', bentAt = 0, vBike = 0, rubAt = 0, wentAt = 0;

  // ---- the player's horn (src/car-sound.js): who stands near by jumps, or laughs -----------------------------------------------------------------------
  let startleAt = 0, startled = Infinity, tuned = false;
  function horn(on) { const what = cars.horn(!!on && !!player.car); if (what && nearI >= 0 && nearQ < 170 && (now > startleAt || what === 'tune')) { startleAt = now + 8 + pause(9, random); startled = now + between(0.2, 0.45) + (what === 'tune' ? 0.8 : 0); tuned = what === 'tune'; } }
  function startle() { if (now <= startled) return; startled = Infinity; if (nearI >= 0 && nearI < ctx.obstacles.count) { const u = random() + (tuned ? 0.5 : 0); F2.react(u < 0.35 ? 'yelp' : u < 0.65 ? 'gasp' : 'laugh', ctx.obstacles.x[nearI], ctx.obstacles.z[nearI]); } }

  // ---- cars, buses, trucks: found again by where they must be by now; each has one voice ------------------------------------------------------------
  const T = Array.from({ length: CARS }, () => ({ on: false, x: 0, z: 0, vx: 0, vz: 0, v: 0, kind: 0, half: 0, y: 0, stood: 0, seed: 0, open: 0, seen: false, slow: 0, pull: 0, hornAt: 0, blocked: 0, patience: 5, cut: false })); let singAt = 4, cryAt = 0, bellAt = 10;
  /** Somebody else's horn: short, now and then twice. */
  const honking = createHonking((c) => {
    const p = pan(c.x, c.z), one = { at: 0, body: systems.traffic?.modelAt?.(c.x, c.z)?.body ?? 'sedanA', level: 0.7 * near(D, 7, 95) * (inside ? 0.2 : 1), pan: p, dull: dullAt(D, inside), s: between(0.35, 0.8) };
    cars.honk(one.body, one.level, p, one.dull, one.s); if (random() < 0.35) { one.at = now + one.s + between(0.12, 0.25); again = one; }
  }, random); let again = null;
  function traffic(dt) {
    const o = ctx.obstacles; for (const c of T) c.seen = false; let n = 0, walkers = 0; look3++; crowdN = 0; stand = 0; chat = -1; nearI = -1; nearQ = Infinity; let cycling = Infinity;
    for (let i = 0; i < o.count; i++) {
      const k = o.kind[i], dx = o.x[i] - px, dz = o.z[i] - pz, q = dx * dx + dz * dz; if (q > HEARD * HEARD || k === KIND.player || o.open[i] === DRIVEN) continue; const v = hyp(o.vx[i], o.vz[i]);
      if (k === KIND.car || k === KIND.bus) {
        let c = null, best = 9; for (const h of T) if (h.on && !h.seen && h.kind === k) { const a = h.x + h.vx * dt - o.x[i], b = h.z + h.vz * dt - o.z[i], g = a * a + b * b; if (g < best) { best = g; c = h; } }
        if (!c) { if (v < 0.4 && !o.open[i]) continue; let least = q; for (const h of T) { if (!h.on) { c = h; break; } const g = (h.x - px) ** 2 + (h.z - pz) ** 2; if (g > least && !h.seen) { least = g; c = h; } } if (!c) continue; c.on = true; c.seed = Math.floor(random() * 1000); c.stood = 0; c.open = o.open[i]; c.v = v; c.slow = c.pull = 0; honking.ready(c); }
        c.seen = true; c.kind = k; c.half = o.hl[i]; c.x = o.x[i]; c.z = o.z[i]; c.vx = o.vx[i]; c.vz = o.vz[i]; c.y = o.y[i];
        if (k === KIND.bus) { if (o.open[i] && !c.open) { at('air_brake', c.x, c.z, 0.5, 4, 45, vary(), true); at('bus_door', c.x, c.z, 0.5, 4, 32, vary(), true); if (c.seed % 3 === 0) at('bus_kneel', c.x, c.z, 0.35, 4, 30, 1, true); } else if (!o.open[i] && c.open) at('bus_door', c.x, c.z, 0.5, 4, 32, vary(), true); c.open = o.open[i]; }
        if (c.v > 2.5 && v < 1 && k === KIND.bus) at('air_brake', c.x, c.z, 0.4, 4, 45, vary(), true); if (k === KIND.car && !inside) { // it brakes for a light: now and then the brakes sing; hard, before the player: the tyres
          const slow = (c.v - v) / dt; c.slow += (slow - c.slow) * 0.5; if (c.v > 1.4 && v <= 1.4 && c.slow > 0.5 && now > singAt) { singAt = now + pause(9, random); at(random() < 0.6 ? 'car_squeal' : 'car_brake', c.x, c.z, 0.16, 3, 30, vary(), true); }
          if (c.slow > 4.2 && v > 1.5 && q < 500 && now > cryAt) { cryAt = now + pause(25, random); at('car_chirp', c.x, c.z, 0.4, 4, 45, vary(0.12), true); }
          c.pull += ((v - c.v) / dt - c.pull) * 0.3; }
        c.stood = v < 0.2 ? c.stood + dt : 0; c.v = v; n++;
        if (!o.open[i]) { const s = Math.sin(o.heading[i]), e = Math.cos(o.heading[i]), near = !inside && !player.flying && !systems.ride?.on && Math.abs(py - c.y) < 2; honking.see(c, dt, near ? dx * s + dz * e - (player.car ? player.car.hl : 0) : NaN, dz * s - dx * e, now); }
      } else if (k === KIND.person) {
        if (q < nearQ) { nearQ = q; nearI = i; }
        if (q < 200) { crowdN += q < 80 ? 1 : 0.5; if (v < 0.2 && q < 150 && random() * ++stand < 1) chat = i; } if (q < 81 && v > 0.4 && walkers < WALKERS && !inside) { walkers++; tread(o.x[i], o.z[i], v, dt); }
      } else if (k === KIND.bike && q < 170) { const close = -(dx * o.vx[i] + dz * o.vz[i]) / (Math.sqrt(q) || 1); if (v > 2 && q < cycling) { cycling = q; freewheel(v, V); goes('cyclist', V.name, o.x[i], o.z[i], 0.14, 2, 11, V.rate); } if (close > 2.6 && close > v * 0.93 && now > bellAt && !inside && !player.flying) { bellAt = now + pause(40, random); if (!(random() < 0.4 && F2.react('whoa', o.x[i], o.z[i]))) at('bike_bell', o.x[i], o.z[i], 0.2, 3, 20, vary(0.05)); } }
    }
    honking.update(now, T); if (again && now > again.at) { cars.honk(again.body, again.level, again.pan, again.dull, again.s); again = null; }
    for (let i = 0; i < CARS; i++) { const c = T[i]; if (!c.on) continue; if (!c.seen) { c.on = false; continue; } vehicle(c.kind, c.half, c.v, world.wet, c.seed, V); const dx = px - c.x, dz = pz - c.z, d = hyp(dx, dz) || 1, high = Math.abs(py - c.y) > 2.5 ? 0.55 : 1; goes(CAR_KEYS[i], V.name, c.x, c.z, V.gain * high, V.ref, V.far, V.rate * doppler((c.vx * dx + c.vz * dz) / d));
      if (c.kind === KIND.car && c.pull > 0.5 && c.v > 0.8 && c.seed % 5) { goes(PULL_KEYS[i], c.v < 5 ? 'car_low' : 'car_mid', c.x, c.z, 0.2 * smooth(0.5, 1.6, c.pull) * high, 3.5, 40, (30 + 13 * (c.v % 4.6) + 5 * c.v) / (c.v < 5 ? 48 : 86), 3200); } } // pulling away
    return n;
  }
  // people close by: each in his own shoes, softer than the player
  const WALK = Array.from({ length: WALKERS }, () => ({ x: Infinity, z: 0, gone: 0, stride: 0.7, seen: 0, feet: createFeet(takes, random) })); let look3 = 0;
  function tread(x, z, v, dt) {
    let w = null, best = (0.6 + v * dt * 2) ** 2; for (const h of WALK) { const q = (h.x - x) ** 2 + (h.z - z) ** 2; if (h.seen !== look3 && q < best) { best = q; w = h; } }
    if (!w) { for (const h of WALK) if (h.seen !== look3 && (!w || h.seen < w.seen)) w = h; if (!w) return; w.gone = random() * 0.6; w.feet.wear(shoesOf(1 + Math.floor(random() * 997))); w.stride = strideOf(v) * vary(0.1); } // (somebody else)
    w.seen = look3; w.x = x; w.z = z; w.gone += v * dt; if (w.gone < w.stride) return; w.gone -= w.stride; w.stride = strideOf(v) * vary(0.05); const p = pan(x, z);
    TREAD.floor = earth ? earth.under(x, z) : 'pave'; TREAD.v = v; TREAD.every = w.stride / v; TREAD.climb = 0; TREAD.wet = world.wet; E.step(w.feet.step(PLAN, TREAD), 0.55 * STEP * PLAN.level * near(D, 1.6, 9), p, dullAt(D, false));
  }
  let crowdN = 0, stand = 0, chat = -1, laughAt = 30;
  /** People who talk with each other: one says something, often another answers, and then for a while nobody. x, z: who has just spoken. */
  const TALKS = Array.from({ length: 2 }, (_, i) => ({ at: 2 + 5 * i, turns: 0, x: 0, z: 0 })), other = { x: 0, z: 0 };
  function beside(x, z) { const o = ctx.obstacles; let n = 0; for (let i = 0; i < o.count; i++) { if (o.kind[i] !== KIND.person || hyp(o.vx[i], o.vz[i]) > 0.2) continue; const q = (o.x[i] - x) ** 2 + (o.z[i] - z) ** 2; if (q > 0.16 && q < 6 && random() * ++n < 1) { other.x = o.x[i]; other.z = o.z[i]; } } return n > 0; }
  function people() {
    if (inside || player.flying) return; const o = ctx.obstacles, every = talkEvery(crowdN);
    TALKS.forEach((T, k) => {
      if (now < T.at) return; if (every === Infinity || chat < 0 || chat >= o.count || (k && crowdN < 9)) { T.at = now + pause(6, random); T.turns = 0; return; }
      if (T.turns > 0 && beside(T.x, T.z)) { T.turns--; T.x = other.x; T.z = other.z; } else { T.turns = random() < 0.6 ? 1 + Math.floor(random() * 3) : 0; T.x = o.x[chat]; T.z = o.z[chat]; }
      const long = chatter(T.x, T.z, between(0.24, 0.36), 2, 15); if (now > laughAt) { laughAt = now + pause(70, random); at(random() < 0.5 ? 'laugh' : 'giggle', T.x, T.z, 0.24, 2, 14, vary(0.1)); }
      T.at = now + long + (T.turns > 0 ? between(0.15, 1.1) : pause(every * (k ? 1.6 : 1), random));
    });
  }

  // ---- the trolleys, seen from outside and from within -------------------------------------------------------------------------------------------------
  const F = createFrame(), trains = new Map();
  function trolleys(dt) {
    const L = ctx.transit?.layout, list = ctx.transit?.state?.trains, R = systems.ride, mine = R?.on ? R.at : null; if (!L || !list) return; let j = 0;
    for (const tr of list) {
      if (j >= 8) break; if (tr.s < -50 || tr.s > L.outside - 40) continue; frameAt(L, tr.dir, tr.s, F); let x = 0, z = 0, d = Infinity; for (let k = 0; k < F.p.length; k += 6) { const a = (F.p[k] + F.p[k + 3]) / 2, b = (F.p[k + 2] + F.p[k + 5]) / 2, q = hyp(a - px, b - pz); if (q < d) { d = q; x = a; z = b; } }
      const on = !!mine && mine.dir === tr.dir && mine.n === tr.n; let M = trains.get(tr.id); if (!M) trains.set(tr.id, (M = { v: tr.v, stood: tr.dwelling, u: tr.u, seen: 0, brakes: false })); M.seen = now; const pull = (tr.v - M.v) / dt; if (on) { x = px; z = pz; d = 0; }
      if (d < 110) {
        if (tr.v > 0.2) { goes(TRAM_KEYS[j], 'tram_roll', x, z, (on ? 0.5 : 0.85) * smooth(0, 9, tr.v), 6, 95, 0.6 + tr.v * 0.055, !on); if (pull > 0.15 || on) goes(MOTOR_KEYS[j], 'tram_motor', x, z, (on ? 0.22 : 0.4) * (pull > 0.15 ? 1 : 0.4), 6, 70, 0.55 + tr.v * 0.09, !on); }
        const b = pull < -0.3 && tr.v < 6 && tr.v > 0.5; if (b && !M.brakes) at('tram_brake', x, z, on ? 0.22 : 0.4, 6, 80, vary(0.05), !on); M.brakes = b;
        if (tr.dwelling && !M.stood) { at('air_brake', x, z, 0.25, 5, 40, 1.1, !on); at('tram_chime', x, z, 0.4, 5, 32, 1, !on); } if (tr.dwelling && M.u < 1.2 && tr.u >= 1.2) at('tram_door', x, z, 0.5, 5, 34, 1, !on); if (tr.dwelling && M.u < 16 && tr.u >= 16) { at('tram_chime', x, z, 0.35, 5, 32, 0.94, !on); at('tram_door', x, z, 0.5, 5, 34, 0.95, !on); }
        if (!tr.dwelling && M.stood) at('tram_bell', x, z, on ? 0.25 : 0.42, 7, 85, 1, !on);
      }
      M.v = tr.v; M.stood = tr.dwelling; M.u = tr.dwelling ? tr.u : -1; j++;
    }
    for (const [id, M] of trains) if (now - M.seen > 20) trains.delete(id);
    if (R) { if (R.sits !== seated) { seated = R.sits; E.hit('sit', 0.3, vary()); } }
  }

  // ---- outdoors: wind, leaves, water, birds, crickets, signals ----------------------------------------------------------------------------------------------
  const river = { x: 0, z: 0, d: Infinity }, drip = { gain: 0, dull: 0 }, spring = fountainAt(-1.4, 4.4); let leaves = 0, over = false, slow = 0, birdAt = 3, tickAt = 0, sign = null, doorAjar = 0;
  function outdoors(up) {
    const { blow, tone } = wind, day = clock.night;
    if (--slow <= 0 && earth) { slow = 7; leaves = season === 'winter' ? 0 : earth.leaves(px, pz); earth.river(px, pz, river); over = river.d < 160 && earth.overWater(px, pz); sign = null; let d = 15 * 15; if (!inside && !flew) for (const h of ctx.signals?.pedHeads ?? []) { const q = (h.x - px) ** 2 + (h.z - pz) ** 2; if (q < d) { d = q; sign = h; } } }
    const w = breeze(blow, flew ? 0 : Math.max(0, py - 1), over && !flew ? 1 : 0, 1 - smooth(12, 50, river.d)), low = inside ? 0.05 + 0.3 * doorAjar : systems.ride?.on ? 0.12 : player.car ? 0.4 : 1;
    E.want('wind', 'air', w * low, 0.95 + 0.12 * tone, 0, inside ? 500 : 2600 + 1400 * tone);
    if (ctx.weather?.falling > 0 && !ctx.weather.snows) { const s = shower(ctx.weather.falling, inside ? 'room' : systems.ride?.on ? 'tram' : player.car ? 'car' : isCovered(px, py + 1.7, pz) ? 'roof' : 'open', doorAjar, up, drip); E.want('rain', 'rain', s.gain, 1, 0, s.dull); }
    if (leaves > 0 && up < 25) E.want('leaves', 'leaves', leaves * 0.09 * blow * low * (1 - up / 25), 1 + 0.12 * tone, 0.3 * tone, inside ? 700 : 12000);
    if (river.d < 45 || over) goes('river', 'river', over ? px : river.x, over ? pz : river.z, 0.4 * (1 - smooth(20, 70, up)), 7, 45); goes('fountain', 'fountain', spring[0], spring[1], 0.7 * (1 - smooth(10, 40, up)), 4, 38);
    if (season !== 'winter' && day > 0.5) E.want('crickets', 'crickets', (0.04 + 0.1 * leaves) * smooth(0.5, 1, day) * (1 - smooth(15, 60, up)) * low, 1, 0.3, inside ? 900 : 15000);
    if (now > birdAt) { const e = birdsEvery(clock.hours, day, leaves + 0.12); birdAt = now + (e < Infinity ? pause(e * (random() < 0.12 ? 4 : 1.2), random) : 5); if (e < Infinity && up < 60 && !systems.ride?.on) { const a = random() * 6.28, r = between(6, 34); at('bird', px + Math.cos(a) * r, pz + Math.sin(a) * r, between(0.12, 0.34) * (1 - smooth(20, 60, up)), 7, 60, vary(0.15), true); } }
    if (sign && now > tickAt) { const s = ctx.signals.crossing(sign.crossing), go = s === 'walk'; if (s) at(go ? 'walk_tick' : 'walk_wait', sign.x, sign.z, go ? 0.9 : 0.45, 2.5, 15, 1, true); tickAt = now + (go ? 0.17 : s === 'flash' ? 0.5 : 1.05); }
  }

  // ---- doors, rooms, machines ----------------------------------------------------------------------------------------------------------------------------------
  let house = null, spots = null, room = null, kind = null, hitAt = 0, rode = false; const MX = 0, near6 = Array.from({ length: 6 }, () => ({ s: null, d: Infinity }));
  function machines(H) { // of a building the player has come into: once
    const b = H.data, P = b.placed, out = [], is = b.parts.map((p) => MACHINES.find((m) => m[0].test(p)) ?? null);
    for (let i = 0; i < P.n; i++) { const m = is[P.part[i]]; if (m) { const [x, z] = H.toWorld(P.x[i], P.z[i]); out.push({ m, x, z, y: b.rooms[P.room[i]]?.y ?? P.y[i], at: random() * (m[4] ?? 0) }); } }
    return out;
  }
  function indoors() {
    const I = systems.interiors; if (!I) return; doorAjar = 0;
    for (const h of I.houses.values()) {
      const H = h.inside; if (!H?.ready || !H.fronts) continue;
      for (const d of H.data.doors) {
        if (d.state !== 'auto') continue; const was = d.heard ?? 0, is = d.open > 0 ? (d.want ? 1 : 2) : 0; if (is === was && !(is && d.port.kind === 'entry')) continue; const o = d.port, [x, z] = H.toWorld((o.pa[0][0] + o.pb[1][0]) / 2, (o.pa[0][1] + o.pb[1][1]) / 2), k = (d.sort ??= doorOf(d.leaves[0].part, o.kind));
        if (is && o.kind === 'entry') { const q = hyp(x - px, z - pz); if (q < 7) doorAjar = Math.max(doorAjar, d.open * (1 - q / 7)); } if (is === was) continue; d.heard = is;
        if (Math.abs(o.y0 - py) > 3.5) continue; if (is === 1 && was === 0) at(DOORS[k][0], x, z, 0.5, 2, 18, vary(0.05)); else if (k === 'lift' || k === 'slide' ? is === 2 : is === 0) at(DOORS[k][1], x, z, 0.5, 2, 18, vary(0.05)); // (a leaf that swings bangs at the end, one that slides is heard on its way)
      }
    }
    if (inside) E.need('inside'); const H = I.inside; if (H !== house) { house = H; spots = H ? machines(H) : null; room = null; }
    if (!H) { rode = library = food = desk = false; return; } const r = I.room;
    if (r !== room) { room = r; const what = `${r.use} ${r.name}`; kind = roomOf(what); library = /library|reading|study|quiet|stack/i.test(what); food = /dining|food|caf|coffee|restaurant|bakery|pizza|grill|servery/i.test(what); desk = /class|office|lecture|seminar/i.test(what); hitAt = now + pause(5, random); }
    E.want('room', kind[1], kind[2] * 0.35, 1, 0, 9000);
    const L = I.riding; if (L && !rode) sighAt = now + 2.4; if (L) E.want('lift', 'lift_ride', 0.5); else if (rode) E.hit('lift_arrive', 0.45); rode = L;
    if (I.insiders) { let n = 0; if (r) n = peopleIn; if (n > 1.4 && now > chatAt) { const a = Math.floor(random() * 9) * 0.7 + (r?.i ?? 0), q = 3 + (a * 2.7) % 4; chatAt = now + chatter(px + Math.cos(a) * q, pz + Math.sin(a) * q, between(0.22, 0.34), 2.5, 14) + (random() < 0.4 ? between(0.2, 1.2) : pause(talkEvery(n) * (library ? 3 : 1), random)); } }
    if (kind[3].length && now > hitAt && peopleIn > 0) { const h = kind[3][Math.floor(random() * kind[3].length)]; hitAt = now + gap(h[2], h[3], random); const a = random() * 6.28, q = between(3, 8); at(h[0], px + Math.cos(a) * q, pz + Math.sin(a) * q, h[1] * 1.6, 3, 20, vary()); }
    if (/practice|rehears/.test(r.name) || /practice/.test(r.use)) E.want('practice', 'practice', clock.hours > 8 && clock.hours < 22 ? 0.3 : 0, 1, -0.4, 1300);
    for (const q of near6) { q.s = null; q.d = Infinity; }
    for (const s of spots) { const d = hyp(s.x - px, s.z - pz); if (d > s.m[3] || Math.abs(s.y - py) > 1.6) continue; let w = near6[0]; for (const q of near6) { if (q.s?.m === s.m) { w = q; break; } if (q.d > w.d) w = q; } if (d < w.d) { w.d = d; w.s = s; } } // the nearest of each sort
    for (let i = 0; i < 6; i++) { const s = near6[i].s; if (!s) continue; const m = s.m; if (m[4] === undefined) goes(MACHINE[i], m[1], s.x, s.z, m[2], 1.5, m[3], 1, false); else if (now > s.at) { s.at = now + gap(m[4], m[5], random); at(m[1], s.x, s.z, m[2] * 1.4, 1.5, m[3], m[1] === 'clock' ? 1 : vary()); } }
  }
  let peopleIn = 0, countAt = 0, chatAt = 6;
  // ---- a game in the arena: the crowd, the skates, the puck, whistle and horn ------------------------------------------------------------------------------------------
  let scored = false, stopped = false, pvx = 0, pvz = 0, puckAt = 0;
  function arena() {
    const N = systems.interiors?.night, H = systems.interiors?.inside; if (!N || H?.ref !== ARENA || !N.now.phase) return; E.need('events'); const m = N.match, bowl = /bowl|seat|stand|ice|concourse/.test(systems.interiors.room?.name ?? '') ? 1 : 0.4, play = N.now.phase === PLAY;
    E.want('crowd', 'crowd', N.now.fill * (0.45 + 0.7 * Math.min(1, m.cheer)) * bowl, 1, 0, 9000); if (play && !m.stopped || N.now.phase === WARMUP) E.want('skates', 'skates', 0.32 * bowl, 1, 0.1, 9000); if (play && m.stopped && !m.scored) E.want('claps', 'claps', 0.3 * N.now.fill * bowl);
    if (!play) return; if (m.scored && !scored) { E.hit('goal_horn', 0.6 * bowl); E.hit('cheer', 0.7 * bowl); } if (m.stopped !== stopped && !m.scored && !scored) E.hit('whistle', 0.32 * bowl, vary(0.02)); scored = m.scored; stopped = m.stopped;
    const dv = hyp(m.P[2] - pvx, m.P[3] - pvz); pvx = m.P[2]; pvz = m.P[3]; if (dv > 5 && now > puckAt && !m.stopped) { puckAt = now + 0.3; E.hit('puck', clamp(dv * 0.036, 0.16, 0.8) * bowl, vary()); }
  }

  // ---- happenings and errands ---------------------------------------------------------------------------------------------------------------------------------------------
  let going = [], goAt = 0, err = null, step = -1, erring = null, runWas = -1, landed = true, takeWas = -1; const nextOf = new Map();
  function events() {
    if (now > goAt) { goAt = now + 1; going = systems.happenings?.active ?? []; busker = null; for (const e of going) if (e.ev.id === 'busker' && !e.closing && hyp(e.ev.at.x - px, e.ev.at.z - pz) < 35) busker = e.ev.at; } let k = 0;
    for (const e of going) {
      const id = e.ev.id, H = HAPPENING[id], a = e.ev.at; if (!H || H.silent || e.closing || !e.on) continue; const d = hyp(a.x - px, a.z - pz); if (d > 90) continue; E.need('events');
      for (const h of H.hold ?? []) if (k < 8) goes(HAPPEN[k++], h[0], a.x, a.z, h[1], 5, h[2]);
      let L = nextOf.get(id); if (!L) nextOf.set(id, (L = new Float64Array((H.hits?.length ?? 0) + 1).map(() => now + 6 * random())));
      (H.hits ?? []).forEach((h, i) => { if (now > L[i] && h[1] > 0) { L[i] = now + (h[0] === 'film' ? between(h[3], h[4]) : gap(h[3], h[4], random)); at(h[0], a.x + between(-1.5, 1.5), a.z + between(-1.5, 1.5), h[1] * 1.3, 4, h[2] + 5, h[0] === 'film' ? 1 : vary(), true); } });
      const W = H.voices, w = H.hits?.length ?? 0; if (W && now > L[w]) { const n = Math.floor(random() * 11), q = 1.2 + (n * 1.7) % 3.6; L[w] = now + chatter(a.x + Math.cos(n * 2.4) * q, a.z + Math.sin(n * 2.4) * q, W[0] * between(0.75, 1.1), 2.5, W[1]) + (random() < 0.4 ? between(0.2, 1.2) : pause(W[2], random)); } // (the same dozen people, each with a voice of his own)
      if (id === 'eggdrop') { const o = drop(clock.seconds); if (o.run !== runWas) { runWas = o.run; landed = o.since > 0; } if (!landed && o.since >= 0) { landed = true; at('egg', a.x, a.z, 0.5, 5, 40, 1, true); at(o.lives ? 'cheer' : 'laugh', a.x, a.z, 0.32, 5, 45, vary(), true); if (o.lives) at('claps', a.x, a.z, 0.3, 5, 40); } }
      if (id === 'filmcrew') { const s = clock.seconds, n = Math.floor((s - CLAP) / TAKE); if (n !== takeWas) { if (takeWas >= 0) { at('megaphone', a.x, a.z, 0.3, 4, 36, vary(), true); at('clapper', a.x, a.z, 1.1, 4, 36, 1, true); } takeWas = n; } }
    }
    const s = systems.errands?.state ?? null, id = s?.id ?? null;
    if (id !== err) { if (err === null) { if (step !== -2) E.hit('errand_take', 0.5, 1, 0, 14000, 'ui'); } else if (id === null && !systems.errands.isDone(err)) E.hit('ui_close', 0.4, 1, 0, 9000, 'ui'); err = id; step = s?.step ?? -1; } else if (s && s.step !== step) { step = s.step; E.hit('errand_step', 0.45, 1, 0, 14000, 'ui'); E.hit(ERRAND[id] ?? 'page', 0.3, vary()); }
    if (systems.errands?.along && id === 'dog' && now > (erring ?? 0)) { erring = now + gap(9, 24, random); at('bark', px + between(-1, 1), pz + between(-1, 1), 0.3, 2, 12, vary(0.1)); }
  }
  // ---- the book, the map from above ------------------------------------------------------------------------------------------------------------------------------------------
  let opened = false, page = null, above = false, chosen = null;
  function pages() {
    if (book) { const o = !!book.isOpen; if (o !== opened) { opened = o; E.hit(o ? 'page' : 'ui_close', 0.4, 0.9, 0, 12000, 'ui'); page = book.page; } else if (o && book.page !== page) { page = book.page; E.hit('page', 0.45, vary(), 0, 12000, 'ui'); } }
    if (overview) { const o = !!overview.isOpen; if (o !== above) { above = o; E.hit(o ? 'ui_open' : 'ui_close', 0.45, 1, 0, 12000, 'ui'); } const c = o ? overview.chosen ?? null : null; if (c !== chosen) { if (c) E.hit('ui_click', 0.5, 1, 0, 9000, 'ui'); chosen = c; } }
  }

  let cost = 0, first = true; { const s = systems.errands?.state; if (s) { err = s.id; step = s.step; } }
  function update(dt) {
    if (off) return; try { const t0 = performance.now(); wait += dt; now += dt;
      if (awake && !paused()) { footfall(); motor(); startle(); }
      if (wait >= EVERY - 0.004) { const d = wait; wait = 0; look(); if (awake) round(d); }
      cost += (performance.now() - t0 - cost) * 0.02;
    } catch (e) { off = true; console.warn('sound:', e); E.level('all', 0); } // (whatever it is: the game goes on, quietly)
  }
  function round(dt) {
    const p = player.position, y = player.cameraYaw; px = p.x; py = p.y; pz = p.z; rx = Math.cos(y); rz = -Math.sin(y); inside = systems.interiors?.mode === 'inside' || !!systems.interiors?.inside;
    if (first) { first = false; lx = px; ly = py; lz = pz; } earth ??= ctx.ground?.data ? createSoundGround({ data: ctx.ground.data, trees: ctx.ground.treePlan?.trees, surface: ctx.surface }) : null;
    world.hours = clock.hours; world.wet = ctx.weather?.wet ?? 0; world.mist = ctx.weather?.fog ?? 0; world.gust = 0.8 + 0.5 * wind.update(dt, windy(world.wet), player.flying ? 1 : 0.5 * smooth(8, 50, py)); world.inside = inside; music.update(world);
    if (paused()) return; if (ducked !== t) { t = ducked; } E.level('bed', now < ducked ? 0.62 : 1, now < ducked ? 0.25 : 0.9);
    if (inside && now > countAt) { countAt = now + 1; const c = systems.interiors?.insiders?.info; peopleIn = c ? c.near + c.far * 0.6 : 0; } else if (!inside) peopleIn = 0;
    E.begin(); const up = self(dt); high = inside || systems.ride?.on ? 0 : player.flying ? up : py > 3 ? py : 0; traffic(dt); people(); trolleys(dt); outdoors(up); indoors(); arena(); events(); pages(); funny(dt); E.end();
  }
  return { update, engine: E, music, world, cars, get ms() { return cost; }, get awake() { return awake; }, get failed() { return off; }, stats: () => (off ? 'sound: failed' : awake ? `sound: ${E.count} effects, ${music.voices} notes, wind ${world.gust.toFixed(1)}, ${cost.toFixed(2)} ms` : 'sound: off') };
}
