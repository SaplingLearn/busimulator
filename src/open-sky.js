// What is overhead: the highest roof over every square metre of the campus, for snow that lies (src/snow.js) and rain that
// falls (nothing of either under a roof, a shelter, a bridge). Worked out by tools/bake_open_sky.mjs from what the game draws;
// 170 KB, asked for only by who needs it.
//
//   const sky = await loadOpenSky();     once for all who ask; null (and a line in the console) without the file
//   sky.at(x, z)                         metres above the street's level (the world's 0) of the highest thing there, in halves; 0: open sky
//   sky.intoDecks()                      the same for the shaders: into the blue of lookUniforms.lookDeck, which grows from RG to
//                                        RGBA. No sampler more. Again and again does no harm; before bakeDecks() it does nothing
//   SHUT_GLSL                            float skyShut(vec3 p): 0 under the open sky .. 1 under a roof, p in the world. It wants
//                                        lookDeck and lookAt() of src/look.js, which every Lambert shader has
//
// A square metre counts as covered when half of it is, a texel of 2 m when two of its four are: so an edge is on average where it is.
import * as THREE from 'three';
import { lookUniforms } from './look.js';
import { decodePack, unpacked } from './pack.js';

export const OPEN_SKY_PATH = 'data/open-sky.bin';
export const STEP = 0.5;     // m of one step of the numbers in the file, and of the blue channel
export const LEAST = 1.8;    // m: what is lower is no roof (a table, a wall, a car)

/** The numbers of the file as a thing one can ask. meta: { minX, minZ, w, h, cell }; top: Uint8, half metres. */
export function openSky(meta, top) {
  const { minX, minZ, w, h, cell } = meta;
  const at = (x, z) => { const c = Math.floor((x - minX) / cell), r = Math.floor((z - minZ) / cell); return c < 0 || r < 0 || c >= w || r >= h ? 0 : top[r * w + c] * STEP; };
  /** For a map of W x H texels that begins at the same corner and has two cells to a texel: the second highest of each four. */
  function halved(W, H) {
    const out = new Uint8Array(W * H), of = (c, r) => (c < w && r < h ? top[r * w + c] : 0);
    for (let r = 0, i = 0; r < H; r++) for (let c = 0; c < W; c++, i++) {
      const a = of(c * 2, r * 2), b = of(c * 2 + 1, r * 2), d = of(c * 2, r * 2 + 1), e = of(c * 2 + 1, r * 2 + 1);
      const x = Math.max(a, b), y = Math.max(d, e); // the second highest: the lower of the two winners, or what the higher one beat
      out[i] = Math.max(Math.min(x, y), x >= y ? Math.min(a, b) : Math.min(d, e));
    }
    return out;
  }
  function intoDecks() {
    const t = lookUniforms.lookDeck.value, { data, width: W, height: H } = t.image;
    if (W < 2 || t.format === THREE.RGBAFormat && t.userData.sky) return false;
    const blue = halved(W, H), px = new Uint8Array(W * H * 4);
    for (let i = 0; i < W * H; i++) { px[i * 4] = data[i * 2]; px[i * 4 + 1] = data[i * 2 + 1]; px[i * 4 + 2] = blue[i]; px[i * 4 + 3] = 255; }
    t.dispose(); // (a texture on the card keeps its format for good)
    t.image = { data: px, width: W, height: H }; t.format = THREE.RGBAFormat; t.userData.sky = true; t.needsUpdate = true;
    return true;
  }
  return { ...meta, top, at, halved, intoDecks };
}

export async function readOpenSky(bytes) { const { meta, arrays } = decodePack(await unpacked(new Uint8Array(bytes))); return openSky(meta, arrays.top); }

let once = null;
export function loadOpenSky() {
  return (once ??= (async () => {
    const res = await fetch(`${import.meta.env?.BASE_URL ?? '/'}${OPEN_SKY_PATH}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return readOpenSky(await res.arrayBuffer());
  })().catch((err) => { console.warn('[open sky] no file of the roofs, everything counts as open:', err); return null; }));
}

// Heights must not be mixed between two texels (halfway up to a tower would be a roof over the lawn before it): what is
// mixed is the answer. Four reads without a filter, of a texture that is bound anyway.
export const SHUT_GLSL = /* glsl */ `
float skyShut(vec3 p) {
  ivec2 last = textureSize(lookDeck, 0) - 1;
  vec2 q = lookAt(p.xz) * vec2(last + 1) - 0.5, f = fract(q); ivec2 i = ivec2(floor(q));
  #define SKY_TOP(x, y) texelFetch(lookDeck, clamp(i + ivec2(x, y), ivec2(0), last), 0).b
  vec4 over = smoothstep(1.4, 2.2, vec4(SKY_TOP(0, 0), SKY_TOP(1, 0), SKY_TOP(0, 1), SKY_TOP(1, 1)) * ${(255 * STEP).toFixed(1)} - p.y);
  #undef SKY_TOP
  vec2 s = mix(over.xz, over.yw, f.x);
  return mix(s.x, s.y, f.y);
}
`;
