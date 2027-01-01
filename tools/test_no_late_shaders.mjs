// A shader made in the middle of the game stops it: 4 s at dusk on a good card, a quarter of a minute on graphics inside a processor.
// three.js makes one anew for a material as soon as the scene has another number of lights, or the material another key. So:
//   node tools/test_no_late_shaders.mjs
globalThis.window ??= globalThis; globalThis.addEventListener ??= () => {};
import fs from 'node:fs';
import * as THREE from 'three';
const { setShaderLevel } = await import('../src/shader-level.js');
const { createDayNight } = await import('../src/daynight.js');
const { createClock } = await import('../src/clock.js');
let bad = 0;
const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? ` (${more})` : ''}`); };

console.log('the lights, a whole day in steps of ten seconds');
{
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(), params = new URLSearchParams(), clock = createClock(params, () => 0);
  const renderer = new Proxy({ shadowMap: { enabled: true, autoUpdate: true, needsUpdate: false, render() {} }, info: { render: { calls: 0, triangles: 0 } }, getContext: () => null, domElement: null, properties: new WeakMap(), toneMappingExposure: 1 }, { get: (o, k) => (k in o ? o[k] : () => null) });
  const ctx = { scene, renderer, params, clock, camera, focus: new THREE.Vector3(), preset: 'high' }, day = createDayNight(ctx), key = scene.getObjectByName('daynight-key');
  day.setShadowEvery?.(2); key.shadow.map = {};
  const number = () => { let n = ''; scene.traverse((o) => { if (o.isLight && o.visible) n += `${o.type} ${o.castShadow}, `; }); return n; };
  const seen = new Set(); let dark = 0, drawn = 0, late = 0, was = false;
  for (let s = 0; s < 86400; s += 10) {
    clock.hours = s / 3600; clock.update?.(0, ctx); renderer.shadowMap.needsUpdate = false; day.update(0.016, ctx); seen.add(number());
    const off = key.intensity <= 0.001, map = renderer.shadowMap.needsUpdate || renderer.shadowMap.autoUpdate;
    if (off) { dark++; if (map) drawn++; } else if (was && !map) late++;
    was = off;
  }
  check(seen.size === 1, 'the same lights at every moment', [...seen].join(' | '));
  check(dark > 0 && !drawn && !late, 'no shadow map between sun and moon, and a new one at once after it', `${dark} moments without either`);
}

console.log('the key of a shader that does not ask for the preset');
{
  const made = (m) => { const k = m.customProgramCacheKey(); m.onBeforeCompile({ vertexShader: 'void main() {}', fragmentShader: m.userData.asks ? 'LOOK_LEVEL' : 'void main() {}', uniforms: {} }, null); return [k, m.customProgramCacheKey()]; };
  const own = (asks) => { const m = new THREE.MeshLambertMaterial(); m.userData.asks = asks; m.onBeforeCompile = asks ? () => { /* asks */ } : () => { /* does not */ }; return m; };
  setShaderLevel(2); const a = made(new THREE.MeshBasicMaterial()), b = made(own(true)), c = made(own(false));
  setShaderLevel(0); const a2 = made(new THREE.MeshBasicMaterial()), b2 = made(own(true)), c2 = made(own(false));
  check(new Set([...a, ...a2]).size === 1 && new Set([...c, ...c2]).size === 1, 'is the same for the material of a house that comes after a change of the preset');
  check(b[1] !== b2[1], 'and another for one that does ask');
}

console.log('the scenes an inside is drawn in');
{
  const text = fs.readFileSync(new URL('../src/interiors.js', import.meta.url), 'utf8'), sets = [...text.matchAll(/(\w+)\.children = \[([^\]]*I\.group[^\]]*)\]/g)];
  check(sets.length > 0 && sets.every((s) => /\bsun\b/.test(s[2]) && /\bsky\b/.test(s[2])), 'have its lights', sets.map((s) => s[1]).join());
}
console.log(bad ? `no late shaders: ${bad} FAILED` : 'no late shaders: all good'); process.exit(bad ? 1 : 0);
