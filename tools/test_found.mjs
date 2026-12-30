#!/usr/bin/env node
// Texts and pictures of what one meets (src/passport-found.js):  node tools/test_found.mjs
//   every encounter has a name, a hint, a note and a picture of its own; the hint does not give away what the note tells.
import { ENCOUNTERS } from '../src/encounters/all.js';
import { HINTS, foundList, markSvg } from '../src/passport-found.js';
let bad = 0; const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? ` (${more})` : ''}`); };
const L = foundList(ENCOUNTERS), without = (k) => L.filter((e) => !e[k]).map((e) => e.id).join(' ');
check(L.length >= 31, 'all of them', `${L.length}`); for (const k of ['name', 'hint', 'note', 'svg']) check(!without(k), `each has a ${k}`, without(k));
check(new Set(L.map((e) => e.svg)).size === L.length && new Set(L.map((e) => e.hint)).size === L.length, 'no two alike'); const long = L.filter((e) => e.hint.length > 74 || e.note.length > 64 || e.name.length > 36).map((e) => e.id); check(!long.length, 'short enough for their place', long.join(' '));
check(Object.keys(HINTS).every((id) => L.some((e) => e.id === id)), 'no hint without an encounter'); check(L.every((e) => !/NaN|undefined/.test(e.svg) && (e.svg.match(/<g/g) ?? []).length === (e.svg.match(/<\/g>/g) ?? []).length), 'the pictures are whole'); check(markSvg('nobody') === '', 'none for what is not known');
const words = (t) => new Set(t.toLowerCase().match(/[a-z]{5,}/g) ?? []); const told = L.filter((e) => [...words(e.hint)].filter((w) => words(e.note).has(w)).length > 1).map((e) => e.id); check(!told.length, 'no hint tells the end', told.join(' '));
console.log(bad ? `\n${bad} FAILED` : '\nall good'); process.exit(bad ? 1 : 0);
