// The light of an inside that is made in two parts (src/interiors-make.js, `front`) is that of one made in one go, also when
// the first part has been taken away meanwhile, as src/interiors-worker.js does: a transferred array is empty for whoever sent it.
//   node tools/test_inside_light.mjs [way/29936567 ...]      (without: every building; a minute)
import fs from 'node:fs';
import { decodeBuilding, decodeKit } from '../src/interiors-data.js';
import { frontRooms, makeInside } from '../src/interiors-make.js';
import { panesOf } from '../src/glass-inside.js';

const DIR = new URL('../public/interiors/', import.meta.url), open = (f) => { const b = fs.readFileSync(new URL(f, DIR)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const buffers = (o) => [...new Set(Object.values(o).filter((v) => ArrayBuffer.isView(v)).map((v) => v.buffer))];
const kit = await decodeKit(open('kit.bin')), only = process.argv.slice(2).map((r) => `${r.replace('/', '-')}.bin`);
const list = only.length ? only : fs.readdirSync(DIR).filter((f) => /^(way|relation)-\d+\.bin$/.test(f));
let bad = 0, two = 0;
for (const f of list) {
  const run = async (halves) => { // what the main thread ends up with
    const b = await decodeBuilding(open(f)), cos = Math.cos(b.yaw), sin = Math.sin(b.yaw);
    const panes = halves && panesOf(b, (x, z) => [b.x + x * cos + z * sin, b.z - x * sin + z * cos]), eye = panes?.[0] ?? b;
    let got = null;
    for (const v of makeInside(b, kit, { empty: true, front: halves ? frontRooms(b, eye, 30, panes) : null })) {
      const part = v?.made ?? v?.rest; if (!part) continue;
      if (v.rest) two++;
      got = { ...got, ...structuredClone(part, { transfer: buffers(part) }) };
    }
    return got;
  };
  const a = await run(false), b = await run(true), off = [];
  for (const k of ['pos', 'nrm', 'aM', 'aL', 'inst', 'map', 'idx']) {
    let n = a[k].length === b[k].length ? 0 : Infinity; if (!n) for (let i = 0; i < a[k].length; i++) if (a[k][i] !== b[k][i]) n++;
    if (n) off.push(`${k}: ${n} of ${a[k].length}`);
  }
  if (off.length) { bad++; console.log(`  FAIL ${f}: made in two parts it is another (${off.join(', ')})`); }
}
if (!two) { bad++; console.log('  FAIL no building was made in two parts'); }
console.log(bad ? `inside light: ${bad} of ${list.length} FAILED` : `inside light: all passed, ${list.length} buildings, ${two} of them made in two parts`);
process.exit(bad ? 1 : 0);
