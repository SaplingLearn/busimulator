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
//   changeShaderLevel(n, renderer, ask)   the same without a stop: the new programs are asked for first, and what is there goes on
//                                   being drawn until they are ready. ask() has the renderer compile what is in view. Resolves true once changed
import * as THREE from 'three';

const LEVEL = { low: 0, medium: 1 };
export const levelOf = (preset) => LEVEL[preset] ?? 2;
export const shaderLevel = { value: 2, surface: null, glass: null }; // surface, glass: forced by the address, else null

const surfaceLevel = () => shaderLevel.surface ?? shaderLevel.value + 1;
const defines = () => `#define LOOK_LEVEL ${shaderLevel.value}\n#define LOOK_F ${shaderLevel.value}.0\n#define SURF_LEVEL ${surfaceLevel()}\n#define GLASS_LEVEL ${shaderLevel.glass ?? surfaceLevel()}\n`;
/** Shadows are the same at every level. */
const plain = (m) => m.isMeshDepthMaterial || m.isMeshDistanceMaterial || m.isRawShaderMaterial;

const made = new Set(); // WeakRefs of the materials that have a program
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
      if (!known.has(m)) { known.add(m); made.add(new WeakRef(m)); }
      for (const k of ['vertexShader', 'fragmentShader']) if (!sh[k].startsWith('#define LOOK_LEVEL')) sh[k] = defines() + sh[k];
    };
  },
});
Object.defineProperty(THREE.Material.prototype, 'customProgramCacheKey', {
  configurable: true,
  set(f) { this[KEY] = f; },
  get() {
    const m = this, key = m[KEY];
    return () => { const own = key ? key.call(m) : (m[OWN] ?? nothing).toString(); return plain(m) ? own : `${shaderLevel.value}/${own}`; };
  },
});

function touch() { for (const ref of made) { const m = ref.deref(); if (m) m.needsUpdate = true; else made.delete(ref); } }
export function setShaderLevel(n) { if (n !== shaderLevel.value) { shaderLevel.value = n; touch(); } }

let turn = 0;
export async function changeShaderLevel(n, renderer, ask, patience = 60_000) {
  const mine = ++turn, was = shaderLevel.value;
  if (n === was) return true;
  // three.js keeps every program a material has had: it is made to ask for the new ones, then given its old one back
  shaderLevel.value = n; touch();
  const waiting = [];
  try {
    ask();
    for (const ref of made) { const m = ref.deref(), p = m && renderer.properties.get(m).currentProgram; if (p && !waiting.includes(p)) waiting.push(p); }
  } finally { shaderLevel.value = was; touch(); }
  for (const end = performance.now() + patience; waiting.length && performance.now() < end;) {
    while (waiting.length && waiting.at(-1).isReady()) waiting.pop();
    if (waiting.length) await new Promise((ok) => { setTimeout(ok, 50); });
    if (mine !== turn) return false; // another change has been asked for meanwhile
  }
  setShaderLevel(n);
  return true;
}
