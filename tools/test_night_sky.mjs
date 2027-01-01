#!/usr/bin/env node
// The light of the city in the night sky (src/town-glow.js), over the colours of KEYS in src/daynight.js, sent through the curve of src/look.js as the screen does:
//   node tools/test_night_sky.mjs        a second
import fs from 'node:fs';
import * as THREE from 'three';
import { TOWN_GLSL, TOWN_WAY, glowAt } from '../src/town-glow.js';

let bad = 0; const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? ` (${more})` : ''}`); };
const text = (f) => fs.readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const KEYS = [...text('daynight.js').matchAll(/\{ e: (-?\d+),\s+zen: (0x\w+), hor: (0x\w+), below: (0x\w+),/g)].map((m) => ({ e: +m[1], zen: new THREE.Color(+m[2]), hor: new THREE.Color(+m[3]), below: new THREE.Color(+m[4]) }));
const EXPOSURE = 1.25; // by night
/** lookTone() and the way to the screen: 0 to 255 in each channel. */
function seen(c) {
  let v = [c.r, c.g, c.b].map((q) => q * EXPOSURE); const l = v[0] * 0.2126 + v[1] * 0.7152 + v[2] * 0.0722; v = v.map((q) => l + (q - l) * 0.77);
  const t = new THREE.Color(...v.map((q) => Math.max(0, Math.min(1, (q * (2.51 * q + 0.03)) / (q * (2.43 * q + 0.59) + 0.14))))).convertLinearToSRGB(); return [t.r, t.g, t.b].map((q) => q * 255);
}
const at = (e) => { let i = 1; while (i < KEYS.length - 1 && KEYS[i].e < e) i++; const a = KEYS[i - 1], b = KEYS[i], t = Math.max(0, Math.min(1, (e - a.e) / (b.e - a.e))); return { zen: a.zen.clone().lerp(b.zen, t), hor: a.hor.clone().lerp(b.hor, t) }; };
const grey = (c) => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722, dir = (a, up) => { const c = Math.cos(up); return [(TOWN_WAY[0] * Math.cos(a) - TOWN_WAY[1] * Math.sin(a)) * c, Math.sin(up), (TOWN_WAY[1] * Math.cos(a) + TOWN_WAY[0] * Math.sin(a)) * c]; };
const sum = (d, night) => glowAt(d, night).reduce((a, b) => a + b, 0), show = (l) => l.map((q) => q.toFixed(0)).join(', ');

check(KEYS.length > 8 && /col \+= townGlow\(d, night\)/.test(text('sky.js')) && !/townGlow/.test(text('streets/river.js')), 'the sky has it, the river keeps its dark', `${KEYS.length} rows`);
const hor = seen(at(-30).hor), zen = seen(at(-30).zen); check(hor.every((q) => q < 50), 'the horizon away from downtown is as dark as it was', show(hor)); check(zen.every((q) => q < 16), 'and overhead it stays dark for the stars', show(zen));
{ let up = 0; for (let e = 0; e > -30; e -= 0.5) if (grey(at(e - 0.5).hor) > grey(at(e).hor) + 1e-6) up++; check(!up, 'from sunset on it only gets darker'); }
check(TOWN_WAY[0] > 0.9 && TOWN_WAY[1] < 0 && Math.abs(Math.hypot(...TOWN_WAY) - 1) < 1e-9, 'downtown is in the east, a little north', TOWN_WAY.map((q) => q.toFixed(2)).join(', '));
check(sum(dir(Math.PI, 0.02), 1) < sum(dir(0, 0.02), 1) * 0.15, 'behind one\'s back there is next to nothing of it'); check(sum(dir(0, 1), 1) < sum(dir(0, 0.02), 1) * 0.03, 'nor overhead'); check(sum(dir(0, 0), 0) === 0, 'by day exactly nothing');
{ const g = glowAt(dir(0, 0), 1), c = seen({ r: at(-30).hor.r + g[0], g: at(-30).hor.g + g[1], b: at(-30).hor.b + g[2] }); check(c[0] > hor[0] + 20 && c[0] > c[2] * 0.85 && c.every((q) => q < 75), 'toward downtown it is warmer, and no more than dim', show(c)); }
check(!/NaN|undefined/.test(TOWN_GLSL), 'the shader\'s text is whole'); console.log(bad ? `${bad} FAILED` : 'all well'); process.exit(bad ? 1 : 0);
