// Lamp light on what stands and lies in the street: the ground gets its pools from src/citylights.js, which add
// light to flat ground only, so without this a hydrant under a lantern is a black hole after dark.
//
//   const L = createLampLight(cityLights.lamps)          the posts [x, z, height, kind, ...]
//   L.write(array, i, x, y, z)                           4 bytes of the attribute aLamp for vertex i: how much
//                                                        light, and the direction it comes from
//   lampLit(material)                                    makes a vertexColors Lambert material use them
//   LAMP_NIGHT.value = clock.night                       once a frame (street-furniture.js does it)
// Computed once an item, not once a frame. A vertex without the attribute gets no light.
export const LAMP_LIGHT = {
  reach: 17,          // m from the post: nothing beyond
  gain: 0.62,         // light on a face turned to the lantern, right under it
  ambient: 0.3,       // share of it on faces turned away (light from the ground and the fronts)
  color: [1.0, 0.86, 0.68],
};
export const LAMP_NIGHT = { value: 0 };
const CELL = 20;

export function createLampLight(lamps, T = LAMP_LIGHT) {
  const grid = new Map(), key = (i, j) => i * 100003 + j;
  for (let i = 0; i + 3 < (lamps?.length ?? 0); i += 4) {
    const k = key(Math.floor(lamps[i] / CELL), Math.floor(lamps[i + 1] / CELL)), l = grid.get(k), e = [lamps[i], lamps[i + 1], lamps[i + 2]];
    if (l) l.push(e); else grid.set(k, [e]);
  }
  return {
    write(to, i, x, y, z) {
      let level = 0, dx = 0, dy = 0, dz = 0; const a = Math.floor(x / CELL), b = Math.floor(z / CELL);
      for (let p = a - 1; p <= a + 1; p++) for (let q = b - 1; q <= b + 1; q++) for (const L of grid.get(key(p, q)) ?? []) {
        const ux = L[0] - x, uz = L[1] - z, d = Math.hypot(ux, uz); if (d >= T.reach) continue;
        const uy = Math.max(1.5, L[2] - y), r = Math.hypot(d, uy), edge = 1 - (d / T.reach) ** 2, w = edge * edge * (uy / r);
        level += w; dx += (ux / r) * w; dy += (uy / r) * w; dz += (uz / r) * w;
      }
      const n = Math.hypot(dx, dy, dz) || 1, o = i * 4;
      to[o] = Math.min(255, Math.round(Math.min(1.6, level) / 1.6 * 255));
      to[o + 1] = Math.round((dx / n * 0.5 + 0.5) * 255); to[o + 2] = Math.round((dy / n * 0.5 + 0.5) * 255); to[o + 3] = Math.round((dz / n * 0.5 + 0.5) * 255);
    },
  };
}

export function lampLit(material, T = LAMP_LIGHT) {
  const before = material.onBeforeCompile, keep = `${before}`;
  material.onBeforeCompile = (sh, renderer) => {
    before?.call(material, sh, renderer);
    sh.uniforms.uLampNight = LAMP_NIGHT;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aLamp; // light 0..1, the way to it\nvarying float vLamp;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvLamp = aLamp.x * ${(1.6 * T.gain).toFixed(3)} * (${T.ambient.toFixed(3)} + ${(1 - T.ambient).toFixed(3)} * max(0.0, dot(objectNormal, aLamp.yzw * 2.0 - 1.0)));
if (objectNormal.y > 0.9 && transformed.y < 0.036) vLamp = 0.0; // lies under the pool of light already (citylights.js poolY)`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLampNight;\nvarying float vLamp;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(${T.color.map((c) => c.toFixed(3)).join(', ')}) * (vLamp * uLampNight);`);
  };
  material.customProgramCacheKey = () => `lamp-lit ${keep}`;
  return material;
}
