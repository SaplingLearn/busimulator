// The film behind the start menu: every scene named in play.html is there, small enough, and fits a stop and a time of day of the menu. node tools/test_menu_film.mjs
import fs from 'node:fs'; import path from 'node:path'; import { LINE, TIMES } from '../src/menu.js'; import { SHOTS } from './film/shots.mjs';
const ROOT = path.resolve(import.meta.dirname, '..'), page = fs.readFileSync(path.join(ROOT, 'play.html'), 'utf8'), dir = path.join(ROOT, 'public/menu/film');
let bad = 0; const check = (ok, what, more = '') => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? `  (${more})` : ''}`); if (!ok) bad++; };
const SCENES = new Function(`return ${/const SCENES = (\[[\s\S]*?\n {8}\]);/.exec(page)[1]}`)(), size = (n) => { try { return fs.statSync(path.join(dir, `${n}.mp4`)).size; } catch { return 0; } };
check(SCENES.every(([n]) => size(n) > 50e3), 'every scene has its file', SCENES.filter(([n]) => !size(n)).map((s) => s[0]).join());
check(SCENES.every(([n]) => SHOTS[n]), 'and is in tools/film/shots.mjs');
check(SCENES.every((s) => LINE[s[1]] && TIMES[s[2]] !== undefined && s[3]), 'each with a stop, a time of day and words');
check(Object.keys(LINE).every((id) => SCENES.some((s) => s[1] === id)), 'every stop has one'); check(Object.keys(TIMES).every((id) => SCENES.some((s) => s[2] === id)), 'and every time of day');
const most = Math.max(...SCENES.map(([n]) => size(n))), all = SCENES.reduce((n, s) => n + size(s[0]), 0); check(most < 2.2e6 && all < 14e6, 'small: the campus is loading at the same time', `at most ${(most / 1e6).toFixed(1)} MB, ${(all / 1e6).toFixed(1)} MB in all, the first ${(size(SCENES[0][0]) / 1e6).toFixed(1)} MB`);
for (const [n] of SCENES) { const b = size(n) ? fs.readFileSync(path.join(dir, `${n}.mp4`)) : Buffer.alloc(0), m = b.indexOf('moov'), d = b.indexOf('mdat'); if (m < 0 || m > d) check(false, `${n}: its index stands in front`); }
console.log(bad ? `${bad} CHECK(S) FAILED` : 'all good'); process.exit(bad ? 1 : 0);
