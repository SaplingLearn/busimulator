// The automatic quality (src/auto-quality.js) against computers of every speed. Each is a rule for how long a frame takes.
import { AUTO, createAutoQuality, weakGraphics } from '../src/auto-quality.js';

const PIXELS = { low: 0.42, medium: 1, high: 2.1, ultra: 5 };          // millions
const EACH = { low: 2.2, medium: 4, high: 7, ultra: 7 };               // what a million of them costs, relative
let failed = 0;
const check = (what, ok, more = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${more ? `: ${more}` : ''}`); };
/** Screen at 60 Hz. gpu: how many times slower than the reference; cpu: ms; cap: the browser's shortest frame. */
function play({ gpu = 1, cpu = 6, cap = 16.7, start = 'high', seconds = 120, loading = 0, hiccup = 0, later = null }) {
  const auto = createAutoQuality({ presets: ['low', 'medium', 'high', 'ultra'], start }), log = [];
  let s = { preset: start, scale: 1 }, slowFor = 0, ms = 0;
  for (let i = 0; i < seconds * 2; i++) {
    const g = later && i > later.at * 2 ? later.gpu : gpu, busy = i < loading * 2;
    const real = Math.max(cap, cpu, 2 + g * PIXELS[s.preset] * s.scale * EACH[s.preset]);
    ms = busy ? real + hiccup : real;
    if (real > AUTO.slow) slowFor += 0.5;
    const r = auto.window({ ms, best: real, busy });
    if (r) { s = r; log.push(`${i / 2} s ${r.preset} ${r.scale}`); }
  }
  return { ...s, ms, slowFor, log };
}
const tell = (r) => `${r.preset} ${r.scale}, ${r.ms.toFixed(1)} ms, slow for ${r.slowFor} s [${r.log.join(', ')}]`;
let r = play({ gpu: 0.6 }); check('a quick computer stays as it is', r.preset === 'high' && r.scale === 1 && !r.log.length, tell(r));
r = play({ gpu: 0.6, loading: 15, hiccup: 40 }); check('long frames while the world is made cost it nothing', r.preset === 'high' && !r.log.length, tell(r));
r = play({ gpu: 1.4 }); check('a little too slow: fewer pixels, the same preset', r.preset === 'high' && r.scale < 1 && r.ms < AUTO.slow, tell(r));
r = play({ gpu: 2.6 }); check('built-in graphics: medium holds 60', r.preset === 'medium' && r.ms < AUTO.slow, tell(r));
r = play({ gpu: 9 }); check('very slow: down to low in a few seconds', r.preset === 'low' && r.slowFor <= 8, tell(r));
r = play({ gpu: 9, loading: 15, hiccup: 40 }); check('very slow while loading: does not wait for the end', r.log.length && parseFloat(r.log[0]) < 4, tell(r));
r = play({ gpu: 0.6, cap: 33.3 }); check('the browser holds 30 a second: back to high in the end', r.preset === 'high' && r.scale === 1 && r.log.length < 12, tell(r));
r = play({ gpu: 1.4, seconds: 300, later: { at: 30, gpu: 0.6 } }); check('faster again (charger in): the pixels come back', r.preset === 'high' && r.scale === 1, tell(r));
r = play({ gpu: 1.4, seconds: 900 }); check('no see-saw in a quarter of an hour', r.log.length <= 7 && r.slowFor < 15, tell(r));
r = play({ gpu: 0.5, cpu: 28 }); check('a slow processor ends on low and stays there', r.preset === 'low' && r.log.length <= 8, tell(r));
for (const [n, weak] of [['ANGLE (Intel, Intel(R) UHD Graphics 620 (0x00005917) Direct3D11', true], ['ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11', true], ['ANGLE (AMD, AMD Radeon(TM) Graphics Direct3D11', true],
  ['ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Laptop GPU Direct3D11', false], ['ANGLE (AMD, AMD Radeon RX 6700 XT Direct3D11', false], ['ANGLE (Apple, ANGLE Metal Renderer: Apple M2', false], ['Apple GPU', false], ['ANGLE (Intel, Intel(R) Arc(TM) A770 Graphics Direct3D11', false]]) check(`${weak ? 'built in' : 'its own '}  ${n}`, weakGraphics(n) === weak);
if (failed) { console.log(`${failed} failed`); process.exit(1); }
