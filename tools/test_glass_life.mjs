// What a pane is like (src/glass-life.js): the rules that need no picture.
//   node tools/test_glass_life.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { KINDS, LIFE_GLSL, LONGEST, NOTICE_GLSL, SHEET_KINDS, WORDS, letterBits, lifeOf, wordBits } from '../src/glass-life.js';
import { SHEET, sheetRoom } from '../src/glass-sheets.js';
import { ATLAS_BANDS } from '../src/images.js';

let checks = 0;
const ok = (what, text) => { assert.ok(what, text); checks++; };

// every band has a kind, and the numbers go into the table as src/building-glass.js packs them
for (let b = 0; b < ATLAS_BANDS; b++) {
  const k = lifeOf(b);
  ok(k && k.old >= 0 && k.old <= 1 && k.dirt >= 0 && k.dirt <= 2, `band ${b}`);
  ok(k.coat >= 0 && k.coat < 1 && (k.two === 0 || k.two === 1), `band ${b}: coat and double glazing share a number`);
  const packed = Math.fround(k.coat + 2 * k.two);
  ok(Math.abs(packed % 1 - k.coat) < 1e-5 && (packed >= 1.5) === (k.two === 1), `band ${b} comes out as it went in`);
}
ok(SHEET_KINDS.length === 8 && Object.values(SHEET).every((n) => n < 8), 'a kind for every room behind a plain pane');
ok(KINDS.shop.dirt < KINDS.sash.dirt && SHEET_KINDS[SHEET.bays].dirt > KINDS.sash.dirt, 'a shop is cleaner than a dormitory, a garage dirtier');
ok(sheetRoom('glass_frosted', 2, 3, 0, 3, 0) === SHEET.frost && sheetRoom('glass_dark', 2, 3, 0, 3, 0) !== SHEET.frost, 'frosted glass by its name');

// the words: only these, whole, and each letter its own
ok(WORDS.join() === 'PULL,PUSH,OPEN,HOURS', 'no other word gets on the glass without a look at the rule about names');
const bits = wordBits(), seen = new Map();
ok(bits.length === WORDS.length * LONGEST, 'as long as the shader thinks');
WORDS.forEach((w, i) => { ok(w.length <= LONGEST, w); for (let k = 0; k < LONGEST; k++) ok((bits[i * LONGEST + k] > 0) === (k < w.length), `${w}: letter ${k}`); });
for (const c of new Set(WORDS.join(''))) { const n = letterBits(c); ok(n > 0 && n < 32768 && !seen.has(n), `${c} looks like ${seen.get(n)}`); seen.set(n, c); }

// a loop in a shader has a firm end, and no number is written as an integer where a float has to be
for (const [name, text] of [['notices', NOTICE_GLSL], ['life', LIFE_GLSL]]) {
  for (const [loop, end] of text.matchAll(/for \(int i = 0; i < ([^;]+);/g)) ok(/^\d+$/.test(end), `${name}: ${loop}`);
  ok(!/\bwhile\b|undefined|NaN|\$\{/.test(text), name);
}
// low and medium keep the glass they had: all of it hangs on GLASS_LEVEL 3, a constant of the shader (src/shader-level.js)
const wall = fs.readFileSync(new URL('../src/building-glass.js', import.meta.url), 'utf8');
ok(/const bool life = GLASS_LEVEL > 2;/.test(wall) && !/\ba\.life\b/.test(wall), 'high and ultra only');
for (const m of wall.matchAll(/^.*\b(?:lifeKind|lifeTilt|lifeDust|lifeSeal|lifeLamps|lifeNotice)\(.*$/gm)) ok(wall.lastIndexOf('GLASS_LEVEL > 2', m.index + m[0].length) > m.index - 1600, `not behind the level: ${m[0].trim().slice(0, 80)}`);
console.log(`glass life: ${checks} checks, all fine`);
