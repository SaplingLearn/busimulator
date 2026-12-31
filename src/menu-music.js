// The music from the start menu on (owner, 30 December 2026). The same endless piece as in the game (src/sound-music.js), at the hour that is
// chosen in the menu; src/sound.js takes over context, voices and music once the player is in, so it goes on without a break.
//
//   const early = createMenuMusic({ settings, screen })     null where the browser knows no sound
//   early.over()      -> { context, engine, music, world }: from now on the caller drives it
//
// A browser lets nothing sound before the first click, tap (Safari: only when the finger is up again) or key on the page; where it allows it at once (a site one plays often), it begins at once.
// Muted, or with the music at nothing, not even its file is fetched.
import { createEngine } from './sound-engine.js';
import { createMusic } from './sound-music.js';
import { FULL, loudness } from './sound-rules.js';
import { TIMES } from './menu.js';

const TURN = 100, IN = 1.6; // ms; s in which it comes up
export function createMenuMusic({ settings, screen = globalThis.document?.getElementById('loading'), doc = globalThis.document, base = import.meta.env?.BASE_URL ?? '/', target = globalThis, context = null }) {
  let C = context;
  if (!C) { const Make = target.AudioContext ?? target.webkitAudioContext; if (!Make) return null; try { C = new Make({ sampleRate: 32000, latencyHint: 'interactive' }); } catch { try { C = new Make(); } catch { return null; } } }
  const engine = createEngine({ context: C, base }), music = createMusic(engine), world = { hours: 12, wet: 0, mist: 0, gust: 1, air: 0, inside: false };
  let on = false, sleeps = 0, done = false;
  engine.level('all', 0, 0.001); engine.level('effects', 0, 0.001);
  const look = () => {
    if (done) return; const want = !settings.mute && settings.music > 0 && !doc?.hidden, t = performance.now();
    engine.level('music', loudness(settings.music) * FULL.music, 0.3);
    if (want !== on) { on = want; engine.level('all', on ? 1 : 0, on ? IN : 0.05); sleeps = t + 300; if (on) engine.need('music'); }
    if (on) { if (C.state !== 'running') C.resume().catch(() => {}); } else if (t > sleeps && C.state === 'running') C.suspend().catch(() => {});
  };
  const turn = () => {
    look(); if (!on || C.state !== 'running') return;
    world.hours = TIMES[screen?.querySelector('input[name="time"]:checked')?.value] ?? 12; music.update(world);
  };
  const heard = ['pointerdown', 'pointerup', 'touchend', 'keydown'], undo = settings.on(look), clock = setInterval(turn, TURN);
  for (const e of heard) target.addEventListener(e, look, true); doc?.addEventListener('visibilitychange', look); look();
  return {
    engine, music, world, context: C, get on() { return on; },
    over() { done = true; clearInterval(clock); undo(); for (const e of heard) target.removeEventListener(e, look, true); doc?.removeEventListener('visibilitychange', look); return { context: C, engine, music, world }; },
  };
}
