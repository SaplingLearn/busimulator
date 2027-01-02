// The counting (src/count-me.js) and the bug form (src/bug-form.js), with made-up browsers and clocks. node tools/test_count_me.mjs
import assert from 'node:assert/strict';
import { countMe, dayOf, firstOf } from '../src/count-me.js';
import { createBugForm } from '../src/bug-form.js';
assert.equal(dayOf(Date.parse('2027-01-31T04:59:00Z')), '2027-01-30'); assert.equal(dayOf(Date.parse('2027-01-31T05:01:00Z')), '2027-01-31'); assert.equal(dayOf(Date.parse('2027-07-01T04:01:00Z')), '2027-07-01');
assert.deepEqual(firstOf(null, '2027-01-31'), { day: true, month: true, ever: true }); assert.deepEqual(firstOf('rubbish', '2027-01-31'), { day: true, month: true, ever: true });
assert.deepEqual(firstOf('2027-01-31', '2027-01-31'), { day: false, month: false, ever: false }); assert.deepEqual(firstOf('2027-01-31', '2027-02-01'), { day: true, month: true, ever: false }); assert.deepEqual(firstOf('2026-02-01', '2027-02-01'), { day: true, month: true, ever: false });
const page = ({ kept = {}, blocked = false } = {}) => {
  const p = { t: Date.parse('2027-01-31T20:00:00Z'), told: [], on: true, playing: false, hidden: false, kept, n: 0 };
  const doc = { get visibilityState() { return p.hidden ? 'hidden' : 'visible'; }, addEventListener() {} }, win = { setInterval: (f) => { p.tick = f; }, get localStorage() { if (blocked) throw new Error('blocked'); return { getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } }; } };
  countMe({ crash: { get on() { return p.on; }, tell: (r) => { p.told.push(r); } }, what: () => ({ playing: p.playing, chip: 'X', quality: 'high' }), win, doc, now: () => p.t, newId: () => `v${++p.n}` });
  p.go = (s) => { for (let i = 0; i < s; i += 15) { p.t += 15_000; p.tick(); } }; return p;
};
{ const p = page(); assert.equal(p.told.length, 1); assert.deepEqual(p.told[0].first, { day: true, month: true, ever: true }); p.playing = true; p.go(15); assert.equal(p.told.length, 2, 'that he plays is said at once'); assert.equal(p.told[1].playing, true);
  p.go(1200); assert.equal(p.told.length, 12, 'every two minutes'); assert.equal(new Set(p.told.map((r) => r.visit)).size, 1);
  p.hidden = true; p.go(300); assert.equal(p.told.length, 12, 'nothing out of sight'); p.hidden = false; p.go(15); assert.equal(p.told.at(-1).visit, 'v1', 'five minutes away: the same visit');
  p.hidden = true; p.go(5 * 3600); p.hidden = false; p.go(15); assert.equal(p.told.at(-1).visit, 'v2', 'five hours are not playing'); assert.deepEqual(p.told.at(-1).first, { day: false, month: false, ever: false });
  p.t = Date.parse('2027-02-01T04:58:00Z'); p.go(15); const n = p.told.at(-1).visit; p.go(180); assert.notEqual(p.told.at(-1).visit, n, 'past midnight in Boston: a player of the new day too'); assert.deepEqual(p.told.at(-1).first, { day: true, month: true, ever: false });
  p.on = false; const m = p.told.length; p.go(600); assert.equal(p.told.length, m, 'switched off'); }
{ const p = page({ blocked: true }); assert.deepEqual(p.told[0].first, { day: false, month: false, ever: false }, 'who keeps nothing is not new each time'); }
{ const el = {}, mk = (id) => (el[id] = { value: '', textContent: '', addEventListener(_, f) { this.typed = f; }, focus() { this.focused = true; } }); for (const k of ['menu-bug', 'bug-what', 'bug-reach', 'bug-send', 'bug-said']) mk(k);
  const sent = []; let status = 0, n = 0; createBugForm({ crash: { tell: async (r, whole) => { sent.push([r, whole]); return status; } }, mode: () => 'in a car', doc: { getElementById: (k) => el[k] }, newId: () => `b${++n}` });
  const press = () => el['bug-send'].onclick(), said = () => el['bug-said'].textContent;
  el['bug-what'].value = ' .. '; await press(); assert.equal(sent.length, 0); assert.match(said(), /few words/); assert.equal(el['bug-what'].focused, true);
  el['bug-what'].value = 'The door\nis gone'; await press(); assert.deepEqual(sent[0], [{ kind: 'bug', id: 'b1', what: 'The door\nis gone', mode: 'in a car' }, true]); assert.match(said(), /did not get through/); assert.equal(el['bug-what'].value, 'The door\nis gone', 'the words stay');
  status = 429; await press(); assert.match(said(), /Too many/); assert.equal(sent[1][0].id, 'b1', 'the same words: the same report');
  status = 204; el['bug-reach'].value = ' someone '; el['bug-reach'].typed(); const two = [press(), press()]; await Promise.all(two); assert.equal(sent.length, 3, 'pressed twice: sent once'); assert.equal(sent[2][0].reach, 'someone'); assert.equal(sent[2][0].id, 'b2'); assert.match(said(), /Thank you/); assert.equal(el['bug-what'].value, '');
  el['bug-what'].value = 'another'; el['bug-what'].typed(); assert.equal(said(), ''); }
console.log('counting and bug form: ok');
