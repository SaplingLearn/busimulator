// How wet the town is, and which street lamps stand in the wet ground as streaks of light.
//
// A light shower falls through the low sun early in the evening (src/shower.js), with a rainbow opposite the sun (src/sky.js); the
// streets shine through the night and have dried by the middle of the morning. In winter it snows a little instead, in the
// morning and in the evening. ?wet=0 .. ?wet=1 holds one state; the P key goes through by the hour -> dry -> damp -> after
// rain, and while one is held nothing falls. ?rain=0 .. ?rain=1 holds how much falls. Only the look: nobody walks or drives otherwise for it.
//
// And how much mist there is: a bank over the river and the railway's cut in the early morning, gone by the middle
// of the morning, a little at night. ?fog=0 .. ?fog=1 holds it. After rain (P, ?wet) there is some at any hour, on
// ground held dry half as much. Where it lies is one small map (bakeMist); src/picture.js and src/look.js draw it.
import * as THREE from 'three';
import { NEAR_LAMPS, lookUniforms } from './look.js';
import { seasonNow } from './trees/season.js';
import { roadsWet } from './snow.js';

const HOURS = [[0, 0.85], [6, 0.7], [8.5, 0.35], [11, 0], [18.2, 0], [18.95, 0.8], [20, 0.9], [24, 0.85]]; // hour, how wet
const RAIN = [[0, 0], [18.15, 0], [18.25, 1], [18.8, 1], [19, 0], [24, 0]];                                  // hour, how much falls: 50 s of a day of 24 minutes
const SNOWFALL = [[0, 0], [9, 0], [9.4, 0.9], [10.7, 0.9], [11.2, 0], [17.5, 0], [17.8, 0.85], [21.8, 0.9], [22.1, 0.6], [22.4, 0], [24, 0]]; // in winter: less than a third of the day
const FOG = [[0, 0.3], [4, 0.45], [5, 0.85], [5.8, 1], [6.6, 0.85], [8.2, 0.3], [9.6, 0], [18.4, 0], [20, 0.2], [24, 0.3]]; // hour, how much mist
const AFTER_RAIN = 0.35;  // mist that a wet town gives off at any hour
const STATES = [null, 0, 0.45, 1];
const LAMPS_FAR = 95;     // m
const KEY = 'KeyP';

function along(table, hours) {
  let i = 1; while (i < table.length - 1 && table[i][0] < hours) i++;
  const a = table[i - 1], b = table[i];
  return a[1] + (b[1] - a[1]) * THREE.MathUtils.clamp((hours - a[0]) / (b[0] - a[0]), 0, 1);
}
/** What P makes of it: the next one, with Shift the one before (so whoever pressed it by mistake can take it back: src/cheat.js). */
export const nextState = (state, e) => (state + (e.shiftKey ? STATES.length - 1 : 1)) % STATES.length;
export const wetAt = (hours) => along(HOURS, hours);
/** How much falls, 0..1: rain, in winter snow. held: how wet somebody wants the ground, or null; ground that is held gets nothing. */
export const fallAt = (hours, season = 'summer', held = null) => (held === null ? along(season === 'winter' ? SNOWFALL : RAIN, hours) : 0);
/** How strong the rainbow is, 0..1. rain: how much falls; up: the sine of the sun's height. Gone when the sun touches the horizon. */
export const bowAt = (rain, up) => rain * THREE.MathUtils.smoothstep(Math.asin(up) * 180 / Math.PI, 0, 3);
/** held: how wet somebody wants it (0..1), or null: the hour decided that too. */
export const fogAt = (hours, held = null) => (held === null ? along(FOG, hours) : Math.min(1, along(FOG, hours) * (0.5 + 0.5 * held) + AFTER_RAIN * held * held));

// Where the mist lies, a share: all of it on water, much in the cut of the turnpike and the railway beside it, some on
// open grass, a trace in the streets. A map of MIST_W x MIST_H over the box of the other maps (lookUniforms.lookBox).
const MIST_W = 380, MIST_H = 160, LIES = { water: 1, cut: 0.7, grass: 0.4, town: 0.14 }, CUT = 24, LAWN = 1500; // m to either side; m2
export function bakeMist(data) {
  const box = lookUniforms.lookBox.value, W = MIST_W, H = MIST_H, m = new Float32Array(W * H).fill(LIES.town), cross = [];
  const cx = 1 / (box.z * W), cz = 1 / (box.w * H), put = (i, v) => { if (m[i] < v) m[i] = v; };
  const fill = (ring, v) => { // the cells whose middle lies inside
    for (let r = 0; r < H; r++) {
      const z = box.y + (r + 0.5) * cz; cross.length = 0;
      for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
        const az = ring[j + 1], bz = ring[i + 1]; if ((az > z) !== (bz > z)) cross.push(ring[j] + (ring[i] - ring[j]) * (z - az) / (bz - az));
      }
      cross.sort((a, b) => a - b);
      for (let k = 0; k + 1 < cross.length; k += 2) for (let c = Math.max(0, Math.ceil((cross[k] - box.x) / cx - 0.5)), e = Math.min(W - 1, Math.floor((cross[k + 1] - box.x) / cx - 0.5)); c <= e; c++) put(r * W + c, v);
    }
  };
  const area = (ring) => { let s = 0; for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) s += ring[j] * ring[i + 1] - ring[i] * ring[j + 1]; return Math.abs(s) / 2; };
  for (const kind of ['grass', 'pitch', 'water']) for (const a of data.areas?.[kind] ?? []) {
    const ring = Array.isArray(a[0]) ? a[0] : a; if (kind === 'water' || area(ring) > LAWN) fill(ring, LIES[kind] ?? LIES.grass);
  }
  for (const road of data.roads ?? []) {
    if (road.k !== 'motorway' || road.w < 11 || road.l) continue; // the turnpike where it lies in its cut
    const p = road.pts;
    for (let i = 2; i < p.length; i += 2) {
      const dx = p[i] - p[i - 2], dz = p[i + 1] - p[i - 1], n = Math.ceil(Math.hypot(dx, dz) / cx);
      for (let k = 0; k <= n; k++) {
        const x = (p[i - 2] + dx * k / n - box.x) / cx, z = (p[i - 1] + dz * k / n - box.y) / cz, rx = CUT / cx, rz = CUT / cz;
        for (let r = Math.max(0, Math.ceil(z - rz)); r <= Math.min(H - 1, z + rz); r++) for (let c = Math.max(0, Math.ceil(x - rx)); c <= Math.min(W - 1, x + rx); c++) put(r * W + c, LIES.cut);
      }
    }
  }
  // it spills over its banks: blurred three times, across and down
  const t = new Float32Array(W * H), at = (v, n) => (v < 0 ? 0 : v >= n ? n - 1 : v);
  for (let k = 0; k < 3; k++) {
    for (let r = 0, i = 0; r < H; r++) for (let c = 0; c < W; c++, i++) t[i] = (m[r * W + at(c - 1, W)] + m[i] + m[r * W + at(c + 1, W)]) / 3;
    for (let r = 0, i = 0; r < H; r++) for (let c = 0; c < W; c++, i++) m[i] = (t[at(r - 1, H) * W + c] + t[i] + t[at(r + 1, H) * W + c]) / 3;
  }
  const px = new Uint8Array(W * H), tex = lookUniforms.lookLow.value;
  for (let i = 0; i < px.length; i++) px[i] = Math.round(255 * Math.min(1, m[i]));
  tex.image = { data: px, width: W, height: H }; tex.format = THREE.RedFormat; tex.type = THREE.UnsignedByteType; tex.unpackAlignment = 1;
  tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
}

export function createWeather(ctx) {
  const read = (v) => (v === null || v === '' || !Number.isFinite(Number(v)) ? null : THREE.MathUtils.clamp(Number(v), 0, 1));
  let fixed = read(ctx.params.get('wet')), fogFixed = read(ctx.params.get('fog')), rainFixed = read(ctx.params.get('rain')), falls = 0;
  const season = seasonNow(ctx.params), snows = season === 'winter', bow = ctx.dayNight?.sky?.material.uniforms.uBow ?? null;
  let state = 0, now = -1, fog = -1, wait = 0, mapped = false;
  addEventListener('keydown', (e) => {
    if (e.code !== KEY || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName ?? '')) return;
    state = nextState(state, e); e.preventDefault();
  });
  const near = lookUniforms.lookNearLamps.value, pick = new Int32Array(NEAR_LAMPS), dist = new Float32Array(NEAR_LAMPS);

  function lamps(heads, camera) {
    const x = camera.position.x, z = camera.position.z, m = camera.matrixWorld.elements;
    let n = 0;
    for (let i = 0; i < heads.n; i++) {
      const dx = heads.x[i] - x, dz = heads.z[i] - z; let d = dx * dx + dz * dz;
      if (d > LAMPS_FAR * LAMPS_FAR || heads.y[i] > 14) continue;
      if (-(dx * m[8] + dz * m[10]) < -4) continue;           // behind the eye
      d = Math.sqrt(d);
      if (n === NEAR_LAMPS && dist[n - 1] <= d) continue;
      let k = n < NEAR_LAMPS ? n++ : n - 1;
      while (k > 0 && dist[k - 1] > d) { dist[k] = dist[k - 1]; pick[k] = pick[k - 1]; k--; }
      dist[k] = d; pick[k] = i;
    }
    // the farthest one that found a place is faded out, so that none jumps in or out
    const last = n === NEAR_LAMPS ? dist[n - 1] : LAMPS_FAR;
    for (let k = 0; k < NEAR_LAMPS; k++) {
      if (k >= n) { near[k].w = 0; continue; }
      const i = pick[k]; near[k].set(heads.x[i], heads.y[i], heads.z[i], 1 - THREE.MathUtils.smoothstep(dist[k], last * 0.7, last));
    }
  }
  return {
    update(dt, c = ctx) {
      const held = STATES[state] ?? fixed, much = STATES[state] === null && rainFixed !== null && fixed !== 0 ? rainFixed : fallAt(c.clock.hours, season, held);
      const want = held ?? Math.max(roadsWet(), wetAt(c.clock.hours), rainFixed !== null && !snows ? much * 0.85 : 0), mist = fogFixed ?? fogAt(c.clock.hours, held), jump = now < 0 || c.params.has('t') || c.params.has('view');
      now = jump ? want : now + THREE.MathUtils.clamp(want - now, -dt * 0.4, dt * 0.4);
      fog = jump ? mist : fog + THREE.MathUtils.clamp(mist - fog, -dt * 0.15, dt * 0.15);
      lookUniforms.lookWet.value = now; lookUniforms.lookFog.value = fog;
      falls = jump ? much : falls + THREE.MathUtils.clamp(much - falls, -dt * 0.5, dt * 0.5);
      if (bow) bow.value = snows ? 0 : bowAt(falls, c.clock.sunDir.y);
      this.fall?.update(dt, c, falls, snows);
      if (!mapped && !(c.pictures < 2) && c.ground?.data && lookUniforms.lookBox.value.z > 1e-5) { mapped = true; bakeMist(c.ground.data); } // (the box: src/look-fields.js)
      const heads = c.cityLights?.headPoints;
      if (heads && now > 0 && c.clock.night > 0.02 && (wait -= dt) <= 0) { wait = 0.15; lamps(heads, c.camera); }
    },
    /** 0..1 holds one state, null lets the hour decide (for pictures) */
    hold(v) { fixed = read(v); },
    holdFog(v) { fogFixed = read(v); },
    holdRain(v) { rainFixed = read(v); },
    /** src/shower.js, once it is there (src/world-start.js). */
    fall: null,
    /** How much falls just now, 0..1, and whether it is snow. */
    get falling() { return falls; }, get snows() { return snows; },
    get wet() { return now; },
    get fog() { return fog; },
  };
}
