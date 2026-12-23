// The street's close tier: covers, bolts, hinges, feet, plates, kerb stones - what a player sees within
// a few tens of metres and what is no flat pattern (those are the ground shader's). Baked by
// tools/bake_streets.mjs (`npm run streets`) from the parts in tools/streets/parts, one file each.
//
//   const streets = await createStreets(ctx)   null where the file has not been baked
//   streets.update(dt, camera)                 once a frame, after culling.update(), before the render
//
// It is the buildings' CloseTier (src/buildings-close.js) with its own numbers: 25 m cells streamed in
// round the camera, one draw call, no shadows cast. What a part calls solid goes into the player's
// collision here, from the same file, so the two cannot disagree.
import * as THREE from 'three';
import { CloseTier, isClose, parseClose } from './buildings-close.js';
import { createLampLight, lampLit } from './lamp-light.js';
import { STREET_KINDS, STREET_MATERIALS } from './street-materials.js';
import { stepFloor } from './street-steps.js';
import { createStreetLines } from './street-lines.js';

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
 * The material of every piece. Crew `look` gives it the street shader (src/street-surface.js). A vertex has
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
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uStreetNight = streetNight;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 streetKind;\nvarying float vSheeting;\nvarying vec3 vTube;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvSheeting = abs(streetKind.x - ${sheeting}) < 0.5 ? 1.0 : 0.0;\nvTube = vec3(uv, abs(streetKind.x - ${tube}) < 0.5 ? 1.0 : 0.0);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uStreetNight;\nvarying float vSheeting;\nvarying vec3 vTube;')
      // the holes of a sign tube, 11 mm every 25.4 mm; from afar only the tone they leave
      .replace('#include <color_fragment>', `#include <color_fragment>
if (vTube.z > 0.5) {
  vec2 q = vec2(vTube.x, (fract(vTube.y / 0.0254) - 0.5) * 0.0254);
  float w = max(fwidth(vTube.x), fwidth(vTube.y)), hole = 1.0 - smoothstep(0.0055 - w * 0.6, 0.0055 + w * 0.6, length(q));
  diffuseColor.rgb *= 1.0 - 0.86 * mix(hole, 0.09, smoothstep(0.006, 0.016, w));
}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vSheeting * uStreetNight * 0.42 * diffuseColor.rgb;');
  };
  return m;
}

/** Adds colour and streetKind to a page of quads (CloseTier's addAttributes). Exported for the look page. */
export function streetAttributes(pack, lamps = null) {
  const lit = lamps ? createLampLight(lamps) : null;
  const c = new THREE.Color();
  const mats = pack.materials.map((m) => {
    const t = STREET_MATERIALS[m.name]; // today's table wins over the baked colour
    if (t) c.setHex(t.color); else c.setRGB(m.color[0], m.color[1], m.color[2]);
    return { rgb: [c.r, c.g, c.b], kind: Math.max(0, STREET_KINDS.indexOf(t?.kind ?? m.kind)), vary: t?.vary ?? m.vary ?? 0 };
  });
  return (geometry, ranges) => {
    const n = geometry.attributes.position.count, color = new Uint16Array(n * 3), kind = new Uint8Array(n * 4), P = geometry.attributes.position, lamp = lit ? new Uint8Array(n * 4) : null;
    for (const [first, count, , , run] of ranges) {
      const m = mats[run === undefined ? 0 : pack.runMat[run]], own = run === undefined ? 128 : pack.runTone[run];
      const k = 65535 * (1 + m.vary * (own - 128) / 127), r = Math.min(65535, m.rgb[0] * k), g = Math.min(65535, m.rgb[1] * k), b = Math.min(65535, m.rgb[2] * k);
      if (lamp) { lit.write(lamp, first, P.getX(first), P.getY(first), P.getZ(first)); for (let i = first * 4 + 4; i < (first + count) * 4; i++) lamp[i] = lamp[i - 4]; } // one light a piece
      for (let i = first; i < first + count; i++) {
        color[i * 3] = r; color[i * 3 + 1] = g; color[i * 3 + 2] = b;
        kind[i * 4] = m.kind; kind[i * 4 + 1] = own;
      }
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(color, 3, true));
    geometry.setAttribute('streetKind', new THREE.BufferAttribute(kind, 4));
    if (lamp) geometry.setAttribute('aLamp', new THREE.BufferAttribute(lamp, 4, true));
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

async function fetchTier() {
  try {
    // tools/look_street.mjs --game shows a file of its own (dev server only), so that several can look at once
    const own = import.meta.env?.DEV ? new URLSearchParams(location.search).get('streetsFile') : null;
    const res = await fetch(own ? `/${own}` : `${import.meta.env?.BASE_URL ?? '/'}models/streets-close.bin`);
    if (!res.ok) return null;
    let buf = new Uint8Array(await res.arrayBuffer());
    if (buf[0] === 0x1f && buf[1] === 0x8b) buf = new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    return isClose(buf) ? buf : null; // a dev server answers a missing file with index.html
  } catch { return null; }
}

/** extra.lamps: cityLights.lamps, whose light falls on the pieces after dark (src/lamp-light.js). */
export async function createStreets(ctx, extra = {}) {
  const bytes = await fetchTier();
  if (!bytes) { console.info('[streets] no public/models/streets-close.bin: npm run streets'); return null; }
  const { far, ...numbers } = STREETS;
  let tier, head;
  try {
    head = JSON.parse(new TextDecoder().decode(bytes.subarray(8, 8 + new DataView(bytes.buffer, bytes.byteOffset).getUint32(4, true))));
    const pack = parseClose(bytes);
    if (!pack.cells) return null;
    tier = new CloseTier(pack, { plain: null, atlas: lampLit(streetMaterial()) }, streetAttributes(pack, extra.lamps ?? null), { name: 'streets-close', kind: KIND, far, ...numbers });
  } catch (err) {
    console.warn('[streets] streets-close.bin is unreadable, drawing without it:', err);
    return null;
  }
  ctx.scene.add(tier);
  const band = { far, always: true, pad: tier.tune.hysteresis + 12 }; // the tier keeps its own distance state
  const bands = ctx.culling?.tunables?.bands;
  if (bands) bands[KIND] = bands[KIND] ? { ...band, ...bands[KIND] } : band;
  ctx.culling?.manage(tier);
  const walls = ctx.collision?.addWalls ? ctx.collision.addWalls(solidWalls(head.solids), 'street') : 0;
  const lines = createStreetLines(ctx, head.far); // poles, wires and fences, seen from afar
  console.info(`[streets] ${tier.pack.cells} cells, ${head.solids?.length ?? 0} solids (${walls} walls), ${(bytes.length / 1e6).toFixed(1)} MB in memory`);
  return {
    tier, lines, solids: head.solids ?? [],
    /** types of src/furniture whose close-up is in the file (parts say `replaces`) */
    replaces: head.replaces ?? [],
    /** The height of a stair tread at (x, z) above the paving; null when there are no stairs. */
    stairs: head.floors?.length ? stepFloor(head.floors) : null,
    update(dt, camera) { streetNight.value = ctx.clock?.night ?? 0; tier.update(dt, camera, bands?.[KIND].far ?? far); },
    stats: () => tier.stats() + (lines ? `\n${lines.stats()}` : ''),
  };
}
