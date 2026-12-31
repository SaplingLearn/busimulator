// What is overhead (src/open-sky.js, public/data/open-sky.bin): roofs, shelters and bridges are there at their height, streets,
// squares, lawns and the river lie open, and the file is what today's buildings and stops give.
//   node tools/test_open_sky.mjs        a quarter of a minute: it bakes the file once more, without writing it
import fs from 'node:fs';
import * as THREE from 'three';
import { DECK_CELL, lookUniforms } from '../src/look.js';
import { toWorld } from '../src/frame.js';
import { OPEN_SKY_PATH, SHUT_GLSL, STEP, openSky, readOpenSky } from '../src/open-sky.js';
import { bakeOpenSky } from './bake_open_sky.mjs';
import { installShims } from './world-shims.mjs';

let failures = 0;
const check = (ok, label, detail = '') => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}${detail !== '' ? `  (${detail})` : ''}`); if (!ok) failures++; };
const file = (f) => fs.readFileSync(new URL(`../public/${f}`, import.meta.url)), bytes = file(OPEN_SKY_PATH), sky = await readOpenSky(bytes);

console.log('the file');
{
  installShims(); const info = console.info; console.info = () => {}; const now = await bakeOpenSky(); console.info = info;
  let other = 0; for (let i = 0; i < now.top.length; i++) if (now.top[i] !== sky.top[i]) other++;
  check(now.meta.w === sky.w && now.meta.h === sky.h && !other, 'is what the buildings, stops and bridges of today give (else: npm run open-sky)', `${other} of ${now.top.length} square metres are other ones`);
  check(bytes.length < 250 * 1024, 'under 250 KB', `${(bytes.length / 1024).toFixed(0)} KB`);
}
console.log('roofs');
{
  const at = (what, x, z, y) => check(Math.abs(sky.at(x, z) - y) <= 1, what, `${sky.at(x, z)} m, expected ${y}`);
  at('the ridge of the chapel', 88, -75, 17.5);
  at('a shelter at the stop before the chapel', 12, -15, 3.4);
  at('the glass canopy at Kenmore', 975, 122, 5);
  // every tower against the list of buildings: the top of its highest part, where it has parts (its height counts the mast on it)
  const { buildings } = JSON.parse(file('data/building-models.json')).campuses[0], want = (b) => (b.volumes ? Math.max(...b.volumes.map((v) => v.top)) : b.height), tall = buildings.filter((b) => !b.partOf && want(b) > 60), low = [];
  for (const b of tall) { const [x, z] = toWorld(...b.center); let most = 0; for (let i = -70; i <= 70; i++) for (let j = -70; j <= 70; j++) most = Math.max(most, sky.at(x + i, z + j)); if (most < want(b) - 3) low.push(`${b.name ?? b.osm}: ${most} of ${want(b)}`); }
  check(tall.length > 5 && !low.length, 'every tower reaches its height', low.join(', ') || `${tall.length} of over 60 m`);
}
console.log('open');
for (const [what, x, z] of [['the middle of the avenue', 575, 12], ['the square before the chapel', 78, -30], ['the lawn above the river', 88, -165], ['the river', 300, -330], ['beyond the map', 9000, 0]]) check(sky.at(x, z) === 0, what, `${sky.at(x, z)} m`);
{ // under the bridge over the river, and on it
  let n = 0; for (let x = -290; x < -240; x++) if (sky.at(x, -300) > 4 && sky.at(x, -300) < 14) n++;
  check(n > 10, 'the bridge over the river is a roof for who stands under it', `${n} m wide`);
}
console.log('for the shaders');
{
  const small = openSky({ minX: 0, minZ: 0, w: 5, h: 4, cell: 1 }, Uint8Array.from([9, 1, 0, 0, 7, 0, 0, 0, 60, 7, 8, 8, 5, 5, 0, 8, 8, 5, 5, 0]));
  check(small.halved(3, 2).join() === '1,0,7,8,5,0', 'a texel has the second highest of its four square metres', small.halved(3, 2).join());
  const t = lookUniforms.lookDeck.value, W = Math.ceil(sky.w / 2), H = Math.ceil(sky.h / 2), was = new Uint8Array(W * H * 2).map((_, i) => (i * 7) % 251);
  check(!sky.intoDecks(), 'before the map of the decks is there nothing happens');
  t.image = { data: was, width: W, height: H }; t.format = THREE.RGFormat;
  const did = sky.intoDecks([[120, 40, 2.5]]), px = t.image.data; let bad = 0, roofs = 0;
  for (let i = 0; i < W * H; i++) { if (px[i * 4] !== was[i * 2] || px[i * 4 + 1] !== was[i * 2 + 1]) bad++; if (px[i * 4 + 2]) roofs++; }
  check(did && t.format === THREE.RGBAFormat && !bad && roofs > 5e4, 'the heights go into its blue, the rest of it stays', `${roofs} texels under a roof`);
  check(!sky.intoDecks() && t.image.data === px, 'asked again it does nothing');
  const [x, z] = [88, -75], i = Math.floor((z - sky.minZ) / 2) * W + Math.floor((x - sky.minX) / 2);
  check(Math.abs(px[i * 4 + 2] * STEP - sky.at(x, z)) <= 1.5, 'the chapel is in its place there', `${px[i * 4 + 2] * STEP} m`);
  const dug = (x, z) => px[(Math.floor((z - sky.minZ) / 2) * W + Math.floor((x - sky.minX) / 2)) * 4 + 3]; let ways = 0; for (let i = 3; i < px.length; i += 4) if (px[i] < 255) ways++;
  check(dug(120, 40) < 40 && dug(126, 40) === 255 && dug(120, 46) === 255 && ways > 3 && ways < 20, 'a way dug through the snow is 0 in its alpha, elsewhere that is 1', `${ways} texels`);
  check(!/uniform/.test(SHUT_GLSL) && SHUT_GLSL.includes((255 * STEP).toFixed(1)) && SHUT_GLSL.includes(`(p.xz - lookBox.xy) / ${DECK_CELL.toFixed(1)}`), 'the shader takes no texture of its own, the same step and the same cells');
}
console.log(failures ? `open sky: ${failures} failed` : 'open sky: all passed');
process.exit(failures ? 1 : 0);
