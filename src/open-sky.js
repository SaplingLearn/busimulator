// What is overhead: the highest roof over every square metre of the campus, for snow that lies (src/snow.js) and rain that
// falls (nothing of either under a roof, a shelter, a bridge). Worked out by tools/bake_open_sky.mjs from what the game draws;
// 170 KB, asked for only by who needs it.
//
//   const sky = await loadOpenSky();     once for all who ask; null (and a line in the console) without the file
//   sky.at(x, z)                         metres above the street's level (the world's 0) of the highest thing there, in halves; 0: open sky
//   sky.intoDecks()                      the same for the shaders: into the blue of lookUniforms.lookDeck, which grows from RG to
//                                        RGBA. No sampler more. Again and again does no harm; before bakeDecks() it does nothing.
//                                        With a list of [x, z, r]: circles that are 0 in alpha, 1 elsewhere (ways dug through the snow)
//   SHUT_GLSL                            float skyShut(vec3 p): 0 under the open sky .. 1 under a roof, p in the world. It wants
//                                        lookDeck and lookBox of src/look.js, which every Lambert shader has. The ground itself is a
//                                        roof too, for what lies under the streets: the turnpike's cutting counts as shut
//
// A square metre counts as covered when half of it is, a texel of 2 m when two of its four are: so an edge is on average where it is.
import * as THREE from 'three';
import { DECK_CELL, DECK_LOW, lookUniforms } from './look.js';
import { atOnce } from './baked.js';
import { decodePack, unpacked } from './pack.js';

export const OPEN_SKY_PATH = 'data/open-sky.bin';
export const STEP = 0.5;     // m of one step of the numbers in the file, and of the blue channel
export const LEAST = 1.8;    // m: what is lower is no roof (a table, a wall, a car)

/** The numbers of the file as a thing one can ask. meta: { minX, minZ, w, h, cell }; top: Uint8, half metres. */
export function openSky(meta, top) {
  const { minX, minZ, w, h, cell } = meta;
  const at = (x, z) => { const c = Math.floor((x - minX) / cell), r = Math.floor((z - minZ) / cell); return c < 0 || r < 0 || c >= w || r >= h ? 0 : top[r * w + c] * STEP; };
  /** For a map of W x H texels that begins at the same corner and has two cells to a texel: the second highest of each four. */
  const halved = (W, H) => atOnce(halfSteps(W, H));
  function* halfSteps(W, H) {
    const out = new Uint8Array(W * H), of = (c, r) => (c < w && r < h ? top[r * w + c] : 0);
    for (let r = 0; r < H; r += 64) { half(out, of, W, r, Math.min(H, r + 64)); yield; }
    return out;
  }
  function half(out, of, W, r0, r1) {
    for (let r = r0, i = r0 * W; r < r1; r++) for (let c = 0; c < W; c++, i++) {
      const a = of(c * 2, r * 2), b = of(c * 2 + 1, r * 2), d = of(c * 2, r * 2 + 1), e = of(c * 2 + 1, r * 2 + 1);
      const x = Math.max(a, b), y = Math.max(d, e); // the second highest: the lower of the two winners, or what the higher one beat
      out[i] = Math.max(Math.min(x, y), x >= y ? Math.min(a, b) : Math.min(d, e));
    }
  }
  const intoDecks = (ways) => atOnce(deckSteps(ways));
  /** The same, for inSteps() (src/baked.js). */
  function* deckSteps(ways = []) {
    const t = lookUniforms.lookDeck.value, { data, width: W, height: H } = t.image;
    if (W < 2 || t.format === THREE.RGBAFormat && t.userData.sky) return false;
    const blue = yield* halfSteps(W, H), px = new Uint8Array(W * H * 4), N = W * H, all = (i, to) => { for (; i < to; i++) { px[i * 4] = data[i * 2]; px[i * 4 + 1] = data[i * 2 + 1]; px[i * 4 + 2] = blue[i]; px[i * 4 + 3] = 255; } };
    for (let i = 0; i < N; i += 65536) { all(i, Math.min(N, i + 65536)); yield; }
    if (t.format === THREE.RGBAFormat && t.userData.sky) return false; // (somebody else did it meanwhile)
    for (const [x, z, r] of ways) { // from 0 inside to 255 a metre beyond
      const c0 = (x - minX) / cell / 2 - 0.5, r0 = (z - minZ) / cell / 2 - 0.5, n = (r + 1) / cell / 2;
      for (let b = Math.max(0, Math.ceil(r0 - n)); b <= Math.min(H - 1, r0 + n); b++) for (let a = Math.max(0, Math.ceil(c0 - n)); a <= Math.min(W - 1, c0 + n); a++) {
        const i = (b * W + a) * 4 + 3; px[i] = Math.min(px[i], 255 * Math.max(0, (Math.hypot(a - c0, b - r0) * cell * 2 - r + 1) / 2));
      }
    }
    t.dispose(); // (a texture on the card keeps its format for good)
    t.image = { data: px, width: W, height: H }; t.format = THREE.RGBAFormat; t.userData.sky = true; t.needsUpdate = true;
    return true;
  }
  return { ...meta, top, at, halved, intoDecks, deckSteps };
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
float skyTop(vec4 deck) { return deck.b > 0.0 ? deck.b * ${(255 * STEP).toFixed(1)} : deck.g * -${DECK_LOW.toFixed(1)}; }
float skyShut(vec3 p) {
  ivec2 last = textureSize(lookDeck, 0) - 1;
  vec2 q = (p.xz - lookBox.xy) / ${DECK_CELL.toFixed(1)} - 0.5, f = fract(q); ivec2 i = ivec2(floor(q));
  #define SKY_TOP(x, y) skyTop(texelFetch(lookDeck, clamp(i + ivec2(x, y), ivec2(0), last), 0))
  vec4 over = smoothstep(1.4, 2.2, vec4(SKY_TOP(0, 0), SKY_TOP(1, 0), SKY_TOP(0, 1), SKY_TOP(1, 1)) - p.y);
  #undef SKY_TOP
  vec2 s = mix(over.xz, over.yw, f.x);
  return mix(s.x, s.y, f.y);
}
`;
