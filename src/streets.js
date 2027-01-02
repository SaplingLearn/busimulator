// The street's close tier: covers, bolts, hinges, feet, plates, kerb stones - what a player sees within
// a few tens of metres and what is no flat pattern (those are the ground shader's). Baked by
// tools/bake_streets.mjs (`npm run streets`) from the parts in tools/streets/parts, one file each.
//
//   const streets = await createStreets(ctx)   null where the file has not been baked
//   streets.update(dt, camera)                 once a frame, after culling.update(), before the render
//   streets.ask(); await streets.arrive()      the file, 9 MB, and what is drawn of it: nobody waits for them (src/close-later.js).
//                                              At once where ctx.closeNow says so (a picture with a fixed camera)
//
// It is the buildings' CloseTier (src/buildings-close.js) with its own numbers: 25 m cells streamed in
// round the camera, one draw call, no shadows cast. What a part calls solid goes into the player's
// collision here, from the same file, so the two cannot disagree. That, and what is seen from afar, stands in the
// file's head, which is worked out with the baked world: nobody walks through a bin whose close-up is still on its way.
import { meltBeforeLens } from './lens-way.js';
import { GONE_GLSL, gone } from './light-things.js';
import * as THREE from 'three';
import { CLOSE, CloseTier, closeSteps, isClose } from './buildings-close.js';
import { readClose } from './world-pack.js';
import { baked, inSteps } from './baked.js';
import { addWallsSlowly } from './collision.js';
import { STREET_KINDS, STREET_MATERIALS } from './street-materials.js';
import { createStreetLines } from './street-lines.js';
import { lookUniforms } from './look.js';
import { KERB_PARS, RELIEF_GLSL, closeSurface } from './street-surface.js';
import { snowy } from './snow.js';

// ---- Tunables ------------------------------------------------------------------------------
export const STREETS = {
  far: 40,            // m, until the quality preset sets it (src/main.js QUALITY streetFar)
  capacity: 60_000,   // quads on the GPU at most
  budgetMs: 1.5,      // decoding per frame while walking
  budgetQuads: 4096,
};
const KIND = 'street-close';
// --------------------------------------------------------------------------------------------

/**
 * The material of every piece: what each kind is made of is in closeSurface(), src/street-surface.js. A vertex has
 *   color        the material's flat colour times the item's own tone
 *   uv           metres on the piece (a lid: from its middle; an upright face: along, up)
 *   streetKind   x: the place in STREET_KINDS; y: 0..255, the item's own number (equal within one item)
 */
export const streetNight = { value: 0 }; // clock.night, for what answers headlights
export function streetMaterial() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.name = 'street';
  // sign sheeting shows 0.42 of its own colour after dark, as src/street-signs.js SIGN_SHINE does for the far shapes
  const sheeting = STREET_KINDS.indexOf('sheeting').toFixed(1), tube = STREET_KINDS.indexOf('perforated').toFixed(1);
  const put = (src, at, text) => { if (!src.includes(at)) throw new Error(`streets: ${at} is gone from three.js`); return src.replace(at, () => text); };
  m.onBeforeCompile = (sh) => {
    meltBeforeLens(sh);
    Object.assign(sh.uniforms, lookUniforms);
    sh.uniforms.uStreetNight = streetNight; Object.assign(sh.uniforms, gone);
    sh.vertexShader = put(put(sh.vertexShader, '#include <common>', '#include <common>\nattribute vec4 streetKind;\nvarying vec2 vUvS;\nflat varying vec2 vKind;\n' + GONE_GLSL),
      '#include <begin_vertex>', '#include <begin_vertex>\n  transformed = goneBy(transformed); // (a bin that a car has hit lies somewhere else)\n  vUvS = uv; vKind = vec2(streetKind.x, streetKind.y / 255.0);');
    let f = put(sh.fragmentShader, '#include <lights_lambert_pars_fragment>', `#include <lights_lambert_pars_fragment>\nuniform float uStreetNight;\nvarying vec2 vUvS;\nflat varying vec2 vKind;\n${KERB_PARS}`);
    // the holes of a sign tube, 11 mm every 25.4 mm; from afar only the tone they leave
    f = put(f, '#include <color_fragment>', `${closeSurface(STREET_KINDS)}
  if (abs(vKind.x - ${tube}) < 0.5) {
    vec2 q = vec2(vUvS.x, (fract(vUvS.y / 0.0254) - 0.5) * 0.0254);
    float w = max(fwidth(vUvS.x), fwidth(vUvS.y)), hole = 1.0 - smoothstep(0.0055 - w * 0.6, 0.0055 + w * 0.6, length(q));
    diffuseColor.rgb *= 1.0 - 0.86 * mix(hole, 0.09, smoothstep(0.006, 0.016, w));
  }`);
    f = put(f, '#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${RELIEF_GLSL}`);
    sh.fragmentShader = put(f, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n  if (abs(vKind.x - ${sheeting}) < 0.5) totalEmissiveRadiance += uStreetNight * 0.42 * diffuseColor.rgb;`);
  };
  m.customProgramCacheKey = () => 'street-close';
  return snowy(m, 'close');
}

/** Adds colour and streetKind to a page of quads (CloseTier's addAttributes). Exported for the look page. */
export function streetAttributes(pack) {
  const c = new THREE.Color();
  const mats = pack.materials.map((m) => {
    const t = STREET_MATERIALS[m.name]; // today's table wins over the baked colour
    if (t) c.setHex(t.color); else c.setRGB(m.color[0], m.color[1], m.color[2]);
    return { rgb: [c.r, c.g, c.b], kind: Math.max(0, STREET_KINDS.indexOf(t?.kind ?? m.kind)), vary: t?.vary ?? m.vary ?? 0 };
  });
  return (geometry, ranges) => {
    const n = geometry.attributes.position.count, color = new Uint16Array(n * 3), kind = new Uint8Array(n * 4);
    for (const [first, count, , , run] of ranges) {
      const m = mats[run === undefined ? 0 : pack.runMat[run]], own = run === undefined ? 128 : pack.runTone[run];
      const k = 65535 * (1 + m.vary * (own - 128) / 127), r = Math.min(65535, m.rgb[0] * k), g = Math.min(65535, m.rgb[1] * k), b = Math.min(65535, m.rgb[2] * k);
      for (let i = first; i < first + count; i++) {
        color[i * 3] = r; color[i * 3 + 1] = g; color[i * 3 + 2] = b;
        kind[i * 4] = m.kind; kind[i * 4 + 1] = own;
      }
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(color, 3, true));
    geometry.setAttribute('streetKind', new THREE.BufferAttribute(kind, 4));
  };
}

/** Thin walls closing each solid: { x, z, h, w, d, top } a box, or r > 0 an eight-sided post. */
export function solidWalls(solids) {
  const walls = [];
  for (const s of solids ?? []) {
    const C = Math.cos(s.h), N = Math.sin(s.h), pts = [];
    if (s.r > 0) for (let i = 0; i < 8; i++) { const a = (i + 0.5) * Math.PI / 4, r = s.r / Math.cos(Math.PI / 8); pts.push([r * Math.cos(a), r * Math.sin(a)]); }
    else pts.push([-s.w / 2, -s.d / 2], [s.w / 2, -s.d / 2], [s.w / 2, s.d / 2], [-s.w / 2, s.d / 2]);
    const P = pts.map(([x, z]) => [s.x + x * C + z * N, s.z - x * N + z * C]);
    P.forEach((a, i) => { const b = P[(i + 1) % P.length]; walls.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], base: 0, top: s.top, name: s.part }); });
  }
  return walls;
}

/** The file, read: in a worker; else here. null: there is none. */
async function readTier(url) {
  try {
    const pack = await readClose(url); if (pack) return pack;
    const res = await fetch(url);
    if (!res.ok) return null;
    let buf = new Uint8Array(await res.arrayBuffer());
    if (buf[0] === 0x1f && buf[1] === 0x8b) buf = new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    if (!isClose(buf)) return null; // a dev server answers a missing file with index.html
    return Object.assign(await inSteps(closeSteps(buf)), { bytes: buf.length });
  } catch (err) { console.warn('[streets] streets-close.bin is unreadable, drawing without it:', err); return null; }
}

export async function createStreets(ctx) {
  // tools/look_street.mjs --game shows a file of its own (dev server only), so that several can look at once
  const own = import.meta.env?.DEV ? new URLSearchParams(location.search).get('streetsFile') : null;
  let file = null, tier = null;
  const ask = () => (file ??= readTier(own ? `/${own}` : `${import.meta.env?.BASE_URL ?? '/'}models/streets-close.bin`)); // once
  const read = async () => { const p = await ask(); return p?.cells ? { solids: p.head.solids ?? [], replaces: p.head.replaces ?? [], far: p.head.far ?? [] } : null; };
  const head = own ? await read() : await baked('streets-head', read);
  if (!head) { console.info('[streets] no public/models/streets-close.bin: npm run streets'); return null; }
  const { far, ...numbers } = STREETS, material = streetMaterial();
  const band = { far, always: true, pad: (numbers.hysteresis ?? CLOSE.hysteresis) + 12 }; // the tier keeps its own distance state
  const bands = ctx.culling?.tunables?.bands;
  if (bands) bands[KIND] = bands[KIND] ? { ...band, ...bands[KIND] } : band;
  const walls = ctx.collision?.addWalls ? await addWallsSlowly(ctx.collision, solidWalls(head.solids), 'street') : 0;
  let standIn = null; // never drawn: whoever has shaders made finds the tier's here, long before there is a tier
  if (ctx.renderer?.render && !ctx.closeNow) {
    standIn = new THREE.BatchedMesh(1, 1, 1, material);
    for (const [name, k] of Object.entries({ position: 3, normal: 4, color: 3, streetKind: 4 })) standIn.geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(3 * k), k)); // (three.js takes another shader for a shape without them)
    Object.assign(standIn, { name: 'streets-close-to-come', visible: false, receiveShadow: true, matrixAutoUpdate: false });
    standIn.userData.shadowSeen = true; // (src/daynight.js: leave these choices alone)
    ctx.scene.add(standIn);
  }
  const system = {
    /** The CloseTier; null until arrive() has been through. */
    get tier() { return tier; },
    lines: null, solids: head.solids,
    /** types of src/furniture whose close-up is in the file (parts say `replaces`) */
    replaces: head.replaces,
    ask,
    /** What the file draws joins the scene. Resolves with the tier, or null when the file did not come. Once. */
    async arrive() {
      const pack = await ask(); if (!pack?.cells) return null;
      try { tier = new CloseTier(pack, { plain: null, atlas: material }, streetAttributes(pack), { name: 'streets-close', kind: KIND, far, ...numbers }); } catch (err) { console.warn('[streets] streets-close.bin is unreadable, drawing without it:', err); return null; }
      standIn?.removeFromParent(); standIn?.dispose(); standIn = null;
      ctx.scene.add(tier); ctx.culling?.manage(tier);
      console.info(`[streets] ${tier.pack.cells} cells, ${(pack.bytes / 1e6).toFixed(1)} MB in memory`);
      return tier;
    },
    update(dt, camera) { streetNight.value = ctx.clock?.night ?? 0; tier?.update(dt, camera, bands?.[KIND].far ?? far); },
    stats: () => (tier ? tier.stats() : 'streets-close: on its way') + (system.lines ? `\n${system.lines.stats()}` : ''),
  };
  if (ctx.closeNow) await system.arrive();
  system.lines = await createStreetLines(ctx, head.far); // poles, wires and fences, seen from afar
  console.info(`[streets] ${head.solids.length} solids (${walls} walls)`);
  return system;
}
