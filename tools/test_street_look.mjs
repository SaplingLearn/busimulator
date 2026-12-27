// The look of the street, as far as it can be held without a graphics card: the shapes of what is painted, the sheet
// they are drawn from, and what the ground's shader may cost at most (samplers, texture reads, memory).
//   node tools/test_street_look.mjs
import * as THREE from 'three';
import { GLYPHS } from '../src/road-marks.js';
import { SHEET, glyph, glyphSheet } from '../src/road-glyphs.js';
import { RELIEF_TILE } from '../src/look-grain.js';
import { boxMark, signMark } from '../src/street-paint.js';
import { groundMaterial } from '../src/street-surface.js';
import { FlatBuilder, chunkFlat } from '../src/ground.js';

let failures = 0;
const check = (ok, label, detail = '') => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}${detail !== '' ? `  (${detail})` : ''}`); if (!ok) failures++; };
const area = (g) => g.polys.reduce((a, p) => a + Math.abs((p[2] - p[0]) * (p[5] - p[1]) - (p[4] - p[0]) * (p[3] - p[1])) / 2, 0);

console.log('shapes');
{ // painted areas on the city's sheets (docs/streets/markings_covers.md 1c), m2; lengths in metres
  for (const [k, m2, h] of [['arrow_s', 1.1, 2.44], ['arrow_r', 1.47, 2.44], ['arrow_l', 1.47, 2.44], ['arrow_sr', 2.61, 3.96], ['arrow_sl', 2.61, 3.96]]) { const g = glyph(k), a = area(g); check(Math.abs(a / m2 - 1) < 0.16 && Math.abs(g.h - h) < 0.02, `${k}: as much paint and as long as on the city's sheet`, `${a.toFixed(2)} of ${m2} m2, ${g.h.toFixed(2)} m`); }
  for (const k of GLYPHS.filter((n) => n.startsWith('word:'))) { const g = glyph(k), n = k.length - 5; check(Math.abs(g.h - 2.44) < 0.05 && Math.abs(g.w - (n * 0.4064 + (n - 1) * 0.1016)) < 0.02, `${k}: letters 0.41 m wide and 2.44 m long`, `${g.w.toFixed(2)} x ${g.h.toFixed(2)} m`); }
  const b = glyph('bike'); check(Math.abs(b.w - 1.02) < 0.03 && Math.abs(b.h - 1.83) < 0.03, 'bicycle 1.02 x 1.83 m', `${b.w.toFixed(2)} x ${b.h.toFixed(2)}`);
}
console.log('the sheet');
{
  const s = glyphSheet(GLYPHS), T = SHEET.texel ** 2, off = [], rim = [], twins = [];
  for (const k of GLYPHS) {
    const c = s.cells[k], x0 = Math.round(c.u * s.n), y0 = Math.round(c.v * s.m), w = Math.round(c.w * s.n), h = Math.round(c.h * s.m); let ink = 0, wrong = 0;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = ((y0 + j) * s.n + x0 + i) * 2; ink += s.data[o + 1] / 255; if (s.data[o + 1] === 255 && s.data[o] < 127) wrong++; if (s.data[o + 1] === 0 && s.data[o] > 128) wrong++; if ((!i || !j || i === w - 1 || j === h - 1) && s.data[o + 1]) wrong++; }
    if (wrong) rim.push(`${k} ${wrong}`);
    const g = glyph(k); if (!['bike', 'wheelchair'].includes(k) && Math.abs(ink * T / area(g) - 1) > 0.04) off.push(`${k} ${(ink * T).toFixed(2)} of ${area(g).toFixed(2)}`); // (the strokes of those two lie over each other)
    if (/arrow_s?l$/.test(k) !== c.flip) twins.push(k);
  }
  check(!off.length, 'holds as much paint as the outlines', off.join(', '));
  check(!rim.length, 'distance and paint agree, every sign has an empty rim', rim.join(', '));
  check(!twins.length, 'left arrows are the right ones turned over', twins.join(', '));
  check(s.data.length * 4 / 3 < 1e6, 'under 1 MB', `${(s.data.length / 1e6).toFixed(2)} MB`);
}
console.log('what a marking carries');
{
  const un = ([, b, , d]) => ({ half: b % 8, age: Math.floor(b / 8) / 15, under: d < 0 ? -d - 1 : Math.floor(d / 1024), long: d % 1024 });
  const a = un(boxMark(0.05, 0.06, 3, 12, 0.6, 4)), b = un(signMark(0.3, 0.7, 1, 5)), c = boxMark(0, 0.05, -900, 900, 0);
  check(Math.abs(a.half - 0.06) < 1e-9 && Math.abs(a.age - 0.6) < 0.01 && a.under === 4 && a.long === 12, 'a stripe: width, age, what is under it, length');
  check(Math.abs(b.half - 0.7) < 1e-9 && b.age === 1 && b.under === 5, 'a sign: place in the sheet, age, what is under it');
  check(Math.abs(c[2]) === c[3], 'the end of a very long line is still its end');
  // cut to the ground's cells, the numbers stay where they were
  const B = new FlatBuilder(true); B.y = 0; const v = (x, z) => { B.mark = boxMark(z - 10, 0.5, x - 200, 150, 0.4); return B.vert(x, 0, z, [1, 1, 1]); }; B.quad(v(50, 9.5), v(350, 9.5), v(350, 10.5), v(50, 10.5));
  let bad = 0, n = 0; for (const { geometry: g } of chunkFlat(B, { minX: -500, maxX: 500, minZ: -500, maxZ: 500 })) { const p = g.attributes.position, m = g.attributes.mark; for (let i = 0; i < p.count; i++) { n++; if (Math.abs(m.getX(i) - (p.getZ(i) - 10)) > 1e-3 || Math.abs(m.getZ(i) - (p.getX(i) - 200)) > 1e-3) bad++; } }
  check(n > 4 && !bad, 'cut to the cells of the ground they stay true', `${n} corners`);
}
console.log('what it costs');
{
  const inc = (s) => s.replace(/^[ \t]*#include +<([\w\d./]+)>/gm, (m, k) => inc(THREE.ShaderChunk[k]));
  for (const marks of [false, true]) {
    const L = THREE.ShaderLib.lambert, sh = { uniforms: {}, vertexShader: L.vertexShader, fragmentShader: L.fragmentShader }; groundMaterial('x', 0x707070, true, marks).onBeforeCompile(sh);
    const name = marks ? 'markings' : 'ground', own = sh.fragmentShader, f = inc(own);
    const samplers = new Set(); for (const [, list] of own.concat(inc('#include <lights_lambert_pars_fragment>')).matchAll(/uniform (?:highp )?sampler\w+ ([\w, ]+);/g)) for (const n of list.split(',')) samplers.add(n.trim());
    samplers.add('shadowMap');
    check(samplers.size <= 13, `${name}: at most 13 of the 16 textures a shader may count on`, [...samplers].join(' '));
    const body = own.slice(own.indexOf('vec3 E = lookFromEye(vViewPosition)'), own.indexOf('gOpen = 1.0 - 0.3')), reads = (body.match(/texture(Grad|Lod)?\(/g) ?? []).length, relief = (body.match(/sRelief\(/g) ?? []).length;
    check(reads <= 20 && relief <= 5, `${name}: no more places that read a texture than now`, `${reads} and ${relief} of the relief, two of them for a pixel`);
    const free = body.split('\n').filter((l) => l.includes('sRelief(') && !/near_/.test(l) && !/road_/.test(l) && !/vec4 R = /.test(l)); check(!free.length, `${name}: the relief is read near by only`, free.join(' / '));
    check(f.includes('discard') || !marks, `${name}: ${marks ? 'lets go of what is beside a sign' : 'its stencil is asked before it is shaded'}`); if (!marks) check(!/discard/.test(own), 'ground: nothing is thrown away after shading');
  }
  const mb = (1024 * 1024 * 4 * RELIEF_TILE.length + 2 * 512 * 512 * 4) * 4 / 3 / 1e6; check(mb < 30, 'textures made at the start: under 30 MB of graphics memory', `${mb.toFixed(1)} MB`);
}
console.log(failures ? `\n${failures} FAILED` : '\nthe look of the street holds');
process.exit(failures ? 1 : 0);
