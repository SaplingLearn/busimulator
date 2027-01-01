// The quality level inside the shaders: a constant, not a number they are given while they run.
//
// A driver works through the whole text of a program whatever a uniform says later. As long as the low preset only switched its
// effects off by uniform, a weak chip had to make exactly the programs of the high one, over a minute of work. So every
// material's shaders begin with
//
//   #define LOOK_LEVEL n     0 low, 1 medium, 2 high and ultra; LOOK_F the same as a float
//   #define SURF_LEVEL n     how the walls are drawn (src/building-surface.js), GLASS_LEVEL their glass: 0 off, 1 .. 3; ?surface= and ?glass= win
//
// and what stands behind `if (LOOK_LEVEL > 0)` is gone before the driver sees it (the browser's own translator folds constants).
// It is done here for every material there is or will be: the two members three.js asks a material for when it makes a program
// are given to it in this file. IMPORT IT BEFORE ANY MATERIAL IS MADE that sets them (src/look.js does).
//
//   levelOf(preset)                 0 .. 2
//   setShaderLevel(n)               from now on; materials already drawn change at their next picture
//   changeShaderLevel(n, renderer, steps)   the same without a stop: the new programs are asked for first, a material a turn, and
//                                   what is there goes on being drawn until they are ready. Resolves true once changed
import * as THREE from 'three';

const LEVEL = { low: 0, medium: 1 };
export const levelOf = (preset) => LEVEL[preset] ?? 2;
export const shaderLevel = { value: 2, surface: null, glass: null }; // surface, glass: forced by the address, else null

const surfaceLevel = () => shaderLevel.surface ?? shaderLevel.value + 1;
const defines = () => `#define LOOK_LEVEL ${shaderLevel.value}\n#define LOOK_F ${shaderLevel.value}.0\n#define SURF_LEVEL ${surfaceLevel()}\n#define GLASS_LEVEL ${shaderLevel.glass ?? surfaceLevel()}\n`;
/** Shadows are the same at every level. */
const plain = (m) => m.isMeshDepthMaterial || m.isMeshDistanceMaterial || m.isRawShaderMaterial;

const made = new Set(); // WeakRefs of the materials that have a program
// A third of all shaders never asks for the level: those keep the program they have (a new one of the same text takes the driver as long as any other).
const same = new WeakSet(); // the materials
const first = new Map(); // what such a shader is made from -> the level its first program was made at. By the text, not by the material: every house brings materials of its own, and after a change of the preset each of them had its shader made anew
const textOf = (m, own) => `${m.type}|${own}|${m.vertexShader ?? ''}|${m.fragmentShader ?? ''}`;
const ownKey = (m) => (m[KEY] ? m[KEY].call(m) : (m[OWN] ?? nothing).toString());
const WORDS = /\b(LOOK_LEVEL|LOOK_F|SURF_LEVEL|GLASS_LEVEL)\b/, INCLUDE = /^[ \t]*#include +<([\w\d./]+)>/gm;
const asks = (text, deep = 0) => WORDS.test(text) || (deep < 6 && [...text.matchAll(INCLUDE)].some((m) => asks(THREE.ShaderChunk[m[1]] ?? '', deep + 1)));
const known = new WeakSet(), OWN = Symbol('onBeforeCompile'), KEY = Symbol('cacheKey'), WRAP = Symbol('wrapped');
const nothing = THREE.Material.prototype.onBeforeCompile;
Object.defineProperty(THREE.Material.prototype, 'onBeforeCompile', {
  configurable: true,
  set(f) { this[OWN] = f; this[WRAP] = null; },
  get() {
    const m = this, own = m[OWN] ?? nothing; // (bound now: some materials call the former one from their new one)
    return m[WRAP] ??= (sh, renderer) => {
      own.call(m, sh, renderer);
      if (plain(m)) return;
      if (!known.has(m)) { known.add(m); if (asks(sh.vertexShader) || asks(sh.fragmentShader)) made.add(new WeakRef(m)); else { same.add(m); const t = textOf(m, ownKey(m)); if (!first.has(t)) first.set(t, shaderLevel.value); } }
      for (const k of ['vertexShader', 'fragmentShader']) if (!sh[k].startsWith('#define LOOK_LEVEL')) sh[k] = defines() + sh[k];
    };
  },
});
Object.defineProperty(THREE.Material.prototype, 'customProgramCacheKey', {
  configurable: true,
  set(f) { this[KEY] = f; },
  get() {
    const m = this, key = m[KEY]; // (the one of now: a new one may call it, and would else call itself without end: src/snow.js)
    return () => { const own = key ? key.call(m) : (m[OWN] ?? nothing).toString(); return plain(m) ? own : `${first.get(textOf(m, own)) ?? shaderLevel.value}/${own}`; };
  },
});

function touch() { for (const ref of made) { const m = ref.deref(); if (m) m.needsUpdate = true; else made.delete(ref); } }
export function setShaderLevel(n) { if (n !== shaderLevel.value) { shaderLevel.value = n; touch(); } }

/** The meshes under `root` that need a program of their own, one for each. */
function samples(root) {
  const seen = new Set(), out = [];
  root.traverse((o) => {
    if (!o.material) return;
    const all = Array.isArray(o.material) ? o.material : [o.material];
    const key = `${all.map((m) => m.id)}/${!!o.isBatchedMesh}${!!o.isInstancedMesh}${!!o.instanceColor}${!!o.isSkinnedMesh}${o.receiveShadow}/${Object.keys(o.geometry?.attributes ?? {})}`;
    if (!seen.has(key)) { seen.add(key); out.push(o); }
  });
  return out;
}

let turn = 0;
/** quiet(): is the driver at none just now (src/patient-programs.js)? A question asked meanwhile would wait for that one.
 *  steps: [root, compile(object)] pairs; compile has the renderer make the programs of one object, for the target it is drawn to. */
export async function changeShaderLevel(n, renderer, steps, { patience = 60_000, pause = 16, quiet = () => true, tell = null } = {}) {
  const mine = ++turn, was = shaderLevel.value, waiting = new Set(), rest = () => new Promise((ok) => { setTimeout(ok, pause); });
  if (n === was) return true;
  // three.js keeps every program a material has had: each is made to ask for its new one, then given its old one back
  for (const [root, compile] of steps) for (const o of samples(root)) {
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    if (!mats.some((m) => known.has(m) && !same.has(m) && !plain(m))) continue;
    const again = () => { for (const m of mats) m.needsUpdate = true; };
    shaderLevel.value = n; again();
    try { compile(o); for (const m of mats) { const p = renderer.properties.get(m).currentProgram; if (p) waiting.add(p); } } finally { shaderLevel.value = was; again(); }
    await rest();
    if (mine !== turn) return false; // another change has been asked for meanwhile
  }
  // One a turn: the first question to a program waits for the driver where it cannot say whether it is ready (no KHR_parallel_shader_compile,
  // then isReady() is always true), and even for a ready one it takes a moment. All in one picture would be the stop this is to avoid.
  const all = waiting.size;
  for (const end = performance.now() + patience; waiting.size && performance.now() < end;) {
    if (quiet()) for (const p of waiting) if (p.isReady()) { waiting.delete(p); p.getUniforms(); break; }
    if (tell) { let n = all; for (const p of waiting) n -= p.isReady() ? 0.1 : 1; tell(n, all); } // (being made is what takes long, not being asked)
    await rest();
    if (mine !== turn) return false;
  }
  setShaderLevel(n);
  return true;
}
