// The word that lets the player fly (src/cheat.js), typed on a made-up page. Plain node:  node tools/test_cheat.mjs
import { createCheat, WORD } from '../src/cheat.js';
import { nextState } from '../src/weather.js';
import { Pose, poseFly } from '../src/character.js';
let failures = 0; const check = (ok, label) => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}`); if (!ok) failures++; };
const L = []; let time = 0, ups = 0;
const target = { addEventListener: (_, fn) => L.push(fn) }, player = { canFly: false, takeOff() { ups++; } }, heard = [];
const send = (key, more = {}) => {
  let go = true; const e = { key, code: `Key${key.toUpperCase()}`, repeat: false, target: {}, preventDefault() {}, stopImmediatePropagation() { go = false; }, ...more };
  for (const fn of L) if (go) fn(e); if (go) heard.push(e.code); time += 100;
};
globalThis.KeyboardEvent = class { constructor(type, o) { Object.assign(this, o); } };
target.dispatchEvent = (e) => send(e.key, { code: e.code, shiftKey: e.shiftKey });
let puddles = 0; // as src/weather.js counts them
createCheat({ player, target, now: () => time });
L.push((e) => { if (e.code === 'KeyP') puddles = nextState(puddles, e); });
const type = (word) => { heard.length = 0; for (const c of word) send(c); };
type('wasdpob'); check(!player.canFly && heard.length === 7, 'other keys go on to the game');
type(WORD.slice(0, -1)); time += 5000; type('n'); check(!player.canFly, 'a long pause starts it again');
type(WORD.toUpperCase()); check(player.canFly && ups === 1, 'the word lets him fly, in capitals too');
check(heard.join() === 'KeyP,KeyP', `the puddles are switched back, nothing else is heard (${heard.join()})`);
for (const before of [0, 1, 2, 3]) for (const shiftKey of [false, true]) { puddles = before; for (const c of WORD) send(c, { shiftKey }); check(puddles === before, `puddles ${before} are what they were after the word${shiftKey ? ' in capitals' : ''}`); }
player.canFly = false; type(`pp${WORD.slice(1)}`); check(player.canFly, 'a P before it does no harm');
player.canFly = false; heard.length = 0; for (const c of WORD) send(c, { target: { tagName: 'INPUT', type: 'text' } }); check(!player.canFly, 'not while writing in a field');
type('pw'); check(heard.length === 2, 'a P alone stays a P');
const p = new Pose(); let ok = true; for (const l of [0, 0.5, 1]) for (const up of [-1.5, 0, 1.5]) for (const b of [0, 1]) { poseFly(p, 1, l, up, 0.3, b); ok &&= p.q.every((q) => Math.abs(q.length() - 1) < 1e-6); } check(ok, 'the pose in the air is sound');
console.log(failures ? `${failures} failed` : 'all good'); process.exit(failures ? 1 : 0);
