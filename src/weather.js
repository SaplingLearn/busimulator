// How wet the town is, and which street lamps stand in the wet ground as streaks of light.
//
// There is no rain to see: a shower has just passed when evening comes, the streets shine through the night and
// have dried by the middle of the morning. ?wet=0 .. ?wet=1 holds one state; the P key goes through
// by the hour -> dry -> damp -> after rain. Only the look: nobody walks or drives otherwise for it.
import * as THREE from 'three';
import { NEAR_LAMPS, lookUniforms } from './look.js';

const HOURS = [[0, 0.85], [6, 0.7], [8.5, 0.35], [11, 0], [18.6, 0], [19.4, 0.8], [20, 0.9], [24, 0.85]]; // hour, how wet
const STATES = [null, 0, 0.45, 1];
const LAMPS_FAR = 95;     // m
const KEY = 'KeyP';

export function wetAt(hours) {
  let i = 1; while (i < HOURS.length - 1 && HOURS[i][0] < hours) i++;
  const [a, x] = HOURS[i - 1], [b, y] = HOURS[i];
  return x + (y - x) * THREE.MathUtils.clamp((hours - a) / (b - a), 0, 1);
}

export function createWeather(ctx) {
  const read = (v) => (v === null || v === '' || !Number.isFinite(Number(v)) ? null : THREE.MathUtils.clamp(Number(v), 0, 1));
  let fixed = read(ctx.params.get('wet'));
  let state = 0, now = -1, wait = 0;
  addEventListener('keydown', (e) => {
    if (e.code !== KEY || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName ?? '')) return;
    state = (state + 1) % STATES.length; e.preventDefault();
  });
  const help = document.getElementById('help');
  if (help) help.textContent += ' · P puddles';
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
      const want = STATES[state] ?? fixed ?? wetAt(c.clock.hours);
      now = now < 0 || c.params.has('t') || c.params.has('view') ? want : now + THREE.MathUtils.clamp(want - now, -dt * 0.4, dt * 0.4);
      lookUniforms.lookWet.value = now;
      const heads = c.cityLights?.headPoints;
      if (heads && now > 0 && c.clock.night > 0.02 && (wait -= dt) <= 0) { wait = 0.15; lamps(heads, c.camera); }
    },
    /** 0..1 holds one state, null lets the hour decide (for pictures) */
    hold(v) { fixed = read(v); },
    get wet() { return now; },
  };
}
