#!/usr/bin/env node
// What of the outdoors is left out for a camera in a room (src/pane-gap.js, src/culling.js): all that lies behind the wall between two windows, and nothing that shows.
//   node tools/test_pane_gap.mjs
import fs from 'node:fs';
import * as THREE from 'three';
import { createGap, createSpans, widestGap } from '../src/pane-gap.js';

let failed = 0; const check = (ok, what, more = '') => { if (!ok) failed++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? ` (${more})` : ''}`); };
const spans = (...l) => { const s = createSpans(); for (const [a, b] of l) s.add(a, b); return s; }, near = (a, b) => Math.abs(a - b) < 0.02, o = [0, 0];

console.log('between the panes');
widestGap([spans([-1, -0.9], [0.8, 1])], -1, 1, o); check(near(o[0], -0.9) && near(o[1], 0.8) && o[0] > -0.9 && o[1] < 0.8, 'two slits at the edges: all between them', o.map((v) => v.toFixed(3)).join(' .. '));
widestGap([spans([-1, -0.5], [-0.6, 0.1], [0.5, 1])], -1, 1, o); check(near(o[0], 0.1) && near(o[1], 0.5), 'panes that lie over each other are one');
widestGap([spans([-1, -0.5]), spans([0, 0.2], [0.9, 1])], -1, 1, o); check(near(o[0], 0.2) && near(o[1], 0.9), 'the panes of two houses count together');
widestGap([spans([-1, 1], [0, 0.1])], -1, 1, o); check(o[1] <= o[0], 'one that fills the picture: none');
widestGap([spans([-1, 0], [0.05, 1])], -1, 1, o); check(o[1] <= o[0], 'a narrow one is not worth it');
{ const s = createSpans(); for (let i = 0; i < 60; i++) s.add(-1, -0.9); s.add(0.9, 1); widestGap([s], -1, 1, o); check(o[1] <= o[0], 'more panes than it can hold: none'); s.clear(); s.add(-1, -0.9); s.add(0.9, 1); widestGap([s], -1, 1, o); check(o[1] > o[0], 'and in the next picture it counts anew'); }

console.log('the wedge behind it');
{
  const cam = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 3000), gap = createGap(), p = new THREE.Vector3(), b = new Float32Array(6); let inside = 0, wrong = 0, missed = 0, seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let n = 0; n < 40000; n++) {
    if (n % 400 === 0) { cam.position.set(rnd() * 400 - 200, rnd() * 80, rnd() * 400 - 200); cam.rotation.set((rnd() - 0.5) * 1.2, rnd() * 6.28, 0, 'YXZ'); cam.updateMatrixWorld(); cam.updateProjectionMatrix(); cam.projectionMatrix.elements[8] = n % 800 ? 0 : 0.2; gap.set(cam, -0.6, 0.5); }
    for (let k = 0; k < 3; k++) { b[k] = cam.position.getComponent(k) + (rnd() - 0.5) * 600; b[k + 3] = b[k] + rnd() * 30; }
    // as the picture has it: every corner before the eye and between the two lines
    let all = true; for (let c = 0; c < 8; c++) { p.set(b[c & 1 ? 3 : 0], b[c & 2 ? 4 : 1], b[c & 4 ? 5 : 2]).applyMatrix4(cam.matrixWorldInverse); const P = cam.projectionMatrix.elements, x = (P[0] * p.x + P[8] * p.z) / -p.z; if (p.z >= 0 || x < -0.6 || x > 0.5) all = false; }
    const said = gap.box(b, 0); if (said) inside++; if (said && !all) wrong++; if (!said && all) missed++;
    const r = 3, cx = b[0], cy = b[1], cz = b[2]; if (gap.sphere(cx, cy, cz, r)) { p.set(cx, cy, cz).applyMatrix4(cam.matrixWorldInverse); const P = cam.projectionMatrix.elements, x = (P[0] * p.x + P[8] * p.z) / -p.z; if (p.z > -r || x < -0.6 || x > 0.5) wrong++; }
  }
  check(!wrong && inside > 500, 'nothing that shows in a pane is left out', `${inside} boxes left out`); check(missed < inside * 0.01, 'and what lies behind the wall is', `${missed} missed`);
  const t = gap.turn; gap.set(cam, -0.6, 0.5); check(gap.turn === t, 'the same view again is no change: the culling may rest'); gap.off(); check(gap.turn !== t && !gap.box(b, 0) && !gap.sphere(0, 0, 0, 1), 'outdoors there is none');
}

console.log('from a room high up');
{ // (the flag was once put on the wrong object, and nothing said so)
  const main = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), culling = fs.readFileSync(new URL('../src/culling.js', import.meta.url), 'utf8');
  check(/culling\.api\.indoors = systems\.interiors\?\.mode === 'inside'/.test(main) && /api\.indoors/.test(culling), 'the culling is told that he is in a room, where it reads it');
}
console.log(failed ? `${failed} FAILED` : 'all well'); process.exit(failed ? 1 : 0);
