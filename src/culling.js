// Per-frame visibility for the static world: frustum, distance bands and occlusion per grid cell.
//
// Contract (docs/plan-life-and-light.md): createCulling(ctx) -> { update(dt, ctx), stats() }.
//
// The loaders cut the static world into CELL_SIZE cells (src/chunks.js): buildings, the flat
// ground, trees and the rail line's static meshes are ChunkedBatches, one instance per cell and
// distance class, and all instances of one material are drawn with one multi-draw call. Every
// frame this module decides which instances the camera pass draws:
//   1. frustum: the instance's world box against ctx.frustum
//   2. distance: the nearest point of the box must lie in the instance's band [near, far), so
//      small things stop before big ones and trees switch to a cheaper canopy far away. The
//      bands have hysteresis, and only apply while the scene has fog (see TUNABLES).
//   3. occlusion (src/occlusion.js): hidden when certainly behind building walls. Shown again
//      the same frame it stops being certainly hidden; hidden only after OCC.hideAfter frames.
// The shadow pass keeps only the distance bands (src/chunks.js). The overhead wires are one line
// mesh sorted by cell; they get the one draw range that covers every cell in view.
//
// For other systems, ctx.culling (set here, before cityLights, traffic and people are created):
//   ctx.culling.sphereVisible(x, y, z, radius = 0, maxDist = Infinity) -> boolean
//       inside the camera frustum, nearer than maxDist, and not certainly hidden by buildings
//   ctx.culling.pointVisible(x, y, z, maxDist)  the same with radius 0
//   ctx.culling.occluded(x, y, z, radius)       only the occlusion part (false when it is off)
//   ctx.culling.distance(x, y, z)               metres from the camera
//   ctx.culling.tunables                        TUNABLES below (live)
//   ctx.culling.manage(group, ...)              cull the ChunkedBatches under these roots too:
//                                               for systems created after culling (markings.js)
// They use the state of this frame's culling.update(), which runs just before the render; a
// system updated earlier in the frame gets last frame's occlusion buffer (one frame old, same
// camera unless it moved). Call it with a radius that bounds the whole object.
//
// Debug: ?occlusion=0 turns occlusion off. ?cullDebug=1 (or F7) keeps occluded chunks drawn but
// tinted red; F8 freezes the culling so you can step back (or fly up) and see what the frozen view
// dropped. ?cullBands=kind:metres,... overrides a band. The F3 overlay shows stats().
//
// Cell size (CELL_SIZE in src/chunks.js), measured with tools/measure_culling.cjs: 200 m. With
// occlusion on, 150 m drew the same triangles at street level for 1.5x the chunks and 4 % more
// clipped ground; 100 m drew ~10 % fewer for 2.7x the chunks, 13 % more ground triangles and a
// slower update; 300 m and 400 m drew 10-40 % more.
// The ground's areas (lawns, yards, courts: src/ground.js) went to 100 m once there were many more of them: a fifth fewer
// triangles in busy views; at 50 m their own cuts cost what they save.

import { createGap } from './pane-gap.js';
import * as THREE from 'three';
import { SUB, findChunkedBatches } from './chunks.js';
import { GROUND_OPTIONS } from './ground.js';
import { STREETS_LOD } from './street-kerbs.js';
import { TIERS } from './streets/mesh-kit.js';
import { PLANTING } from './planting.js';
import { TRANSIT_LOD } from './transit.js';
import { STATIONS_LOD } from './transit.js';
import { DETAIL_FAR } from './buildings.js';
import { CLOSE, CLOSE_FAR } from './buildings-close.js';
import { createOccluders, OCC } from './occlusion.js';
import { beyond } from './world-edge.js';
import { FLAT_THINGS, SMALL_THINGS, lean } from './lean.js';

// ---- Tunables ------------------------------------------------------------------------------
// Distance bands per kind, metres from the camera to the nearest point of a cell's box. The day
// fog runs 500 -> 2600 m (src/daynight.js); everything below is dropped where it is under about
// a pixel wide at the game's render size AND at least ~15 % fogged. If the night fog comes in
// closer, these can come in with it (they are read every frame).
// `far`: not drawn from this distance on. `near`: not drawn before it (the far LOD of a pair).
export const TUNABLES = {
  bands: {
    'transit-shelter': { far: TRANSIT_LOD.shelterFar },  // 900: stop shelters, benches, cabinets
    'transit-detail': { far: TRANSIT_LOD.detailFar },    // 320: fence bars, railings, roof ribs
    'transit-pole': { far: TRANSIT_LOD.poleFar },        // 800: 0.26 m overhead poles
    'transit-wire': { far: TRANSIT_LOD.wireFar },        // never: 1-pixel lines, cost nothing
    'transit-station': { far: STATIONS_LOD.near, always: true },       // 130: platform furniture, close-up only
    'transit-station-lamp': { far: STATIONS_LOD.lamps, always: true }, // 300: shelter lamp lenses, at night
    // the buildings' detail tier (frames, sills, door surrounds; src/buildings.js). `far` is set
    // by the quality preset (src/main.js QUALITY); `always`: applies without fog too, so the
    // fog-free ?view=top overview does not draw every sill on campus
    'building-detail': { far: DETAIL_FAR, always: true },
    'building-aloft': { far: 0, always: true },          // what lies on the flat roofs: from up high only (ALOFT in src/main.js)
    // the close tier (src/buildings-close.js), `far` from the preset too. It is streamed and fades,
    // so it keeps its own distance state: here its cells only leave the camera pass `pad` metres
    // beyond the far edge, and frustum and occlusion work as for everything else
    'building-close': { far: CLOSE_FAR, always: true, pad: CLOSE.hysteresis + 12 },
    // small things of the streets, not drawn from high above either
    'street-flat': { far: STREETS_LOD.flat, always: true },   // ramps, aprons, warning panels
    'river-mid': { far: TIERS.mid.far, always: true },        // rails, fences, steps of the bridges and the parkway
    'river-close': { far: TIERS.close.far, always: true },
    planting: { far: PLANTING.far, always: true },            // hedges, front gardens
    // the ground's footpaths (src/ground.js). `high`: metres farther for every metre the eye is above a man's height; highIn: the same from a room
    // (from the top floors the whole town would be drawn with them, behind panes that hide how far they go)
    'ground-paths': { far: GROUND_OPTIONS.far['ground-paths'], high: 60, highIn: 0 },
  },
  // From a room high up (from 14 m on, fully at 40 m) the small things of the houses end nearer, at half the distance, and the rails at `rails` m: from there one looks at all the
  // campus at once, through a pane, and they are a few pixels of it (floor 17 of the computing tower: src/interiors.js)
  highRoom: { from: 14, to: 40, least: 0.5, kinds: new Set(['building-detail', 'building-aloft', 'building-strip', 'building-small-4', 'building-small-8', 'building-close', 'planting']), rails: 900 },
  hysteresis: 10,          // metres either side of a band edge before an instance switches
  bandsNeedFog: true,      // distance bands only apply while the scene has fog: the fog-free
                           // ?view=top overview then draws everything, as before
  fogCull: false,          // also drop instances wholly beyond the fog's far end. Off: a fully
                           // fogged building still differs a little from the sky above the horizon
  occlusion: true,         // ?occlusion=0 turns it off
  outside: { 'building-detail': 90, 'building-aloft': 90 }, // m past the border of the player's world (src/world-edge.js): what lies farther out never gets it
};
// --------------------------------------------------------------------------------------------

export async function createCulling(ctx) {
  const { camera, params } = ctx;
  const T = TUNABLES;
  if (params?.get('occlusion') === '0') T.occlusion = false;
  // ?cullBands=tree-trunk:300,transit-wire:inf (experiments; 'inf' = never distance-culled)
  for (const item of (params?.get('cullBands') ?? '').split(',').filter(Boolean)) {
    const [kind, v] = item.split(':');
    const dist = v === 'inf' ? Infinity : Number(v);
    if (!T.bands[kind]) T.bands[kind] = {};
    if (kind.endsWith('-far')) T.bands[kind].near = dist; else T.bands[kind].far = dist;
  }

  const batches = findChunkedBatches(ctx.ground?.group, ctx.buildings?.group, ctx.transit?.group, ctx.props?.group);
  let wires = null;
  const findWires = (root) => root?.traverse((o) => { if (o.isLineSegments && o.userData.chunks) wires = o; });
  findWires(ctx.transit?.group);

  // per-instance state, flattened over every batch; rebuilt when a system created later hands
  // its own batches over (api.manage)
  const LATE = 8; let turn = 0;
  let total = 0, never, band, hiddenRun, occludedNow, kindOf, kNear, kFar, kPad, wake, trisAll = 0, witness, asked, verdict, live, starts, lives, soonest;
  const kinds = [], defNear = [], defFar = [];
  let listed = 0; // so many batches have been looked at part by part: what was found of them stays when others come
  function rebuild() {
    const was = { never, kindOf };
    total = 0;
    for (const b of batches) { total += b.chunks.count; b.chunks.managed = true; b.chunks.camera = camera; }
    never = new Uint8Array(total);       // too far beyond the border: left out for good
    band = new Uint8Array(total);        // inside its distance band (with hysteresis)
    hiddenRun = new Uint8Array(total);   // frames in a row the occlusion test said hidden
    occludedNow = new Uint8Array(total);
    // kinds, resolved to numbers so the per-frame loop reads typed arrays only
    kindOf = new Uint8Array(total);
    // Most of the 15,000 instances are far outside their band, and the camera has to travel a while before that
    // changes: `wake` says how far (on the scale of path[0]). Until then nothing about their distance is worked out
    wake = new Float64Array(total);
    // and those that are inside it, batch by batch: all that a frame looks at until the first of the others wakes (`soonest`)
    live = new Int32Array(total); starts = new Int32Array(batches.length); lives = new Int32Array(batches.length); soonest = new Float64Array(batches.length).fill(-1);
    asked = new Int32Array(total); verdict = new Uint8Array(total); // for which buffer (occ.epoch) it was asked whether a part is hidden, and what the answer was
    witness = new Uint8Array(total);     // which of a part's sub-boxes was in sight
    if (listed) { never.set(was.never); kindOf.set(was.kindOf); }
    let s = 0, k = -1;
    for (const [bi, b] of batches.entries()) {
      const ch = b.chunks;
      starts[bi] = s; ch.bands++;
      if (bi < listed) { s += ch.count; continue; }
      for (let i = 0; i < ch.count; i++, s++) {
        if (k < 0 || kinds[k] !== ch.kind[i] || defNear[k] !== ch.near[i] || defFar[k] !== ch.far[i]) k = kinds.findIndex((q, j) => q === ch.kind[i] && defNear[j] === ch.near[i] && defFar[j] === ch.far[i]); // parts of one kind may have bands of their own
        if (k < 0) { k = kinds.length; kinds.push(ch.kind[i]); defNear.push(ch.near[i]); defFar.push(ch.far[i]); }
        kindOf[s] = k;
        const lim = T.outside[ch.kind[i]], o = i * 6;
        if (lim !== undefined && beyond(ch.box[o], ch.box[o + 2], ch.box[o + 3], ch.box[o + 5]) > lim) { never[s] = 1; ch.main[i] = ch.shadow[i] = 0; }
        if (!(ch.near[i] > 0)) trisAll += ch.tris[i];
      }
    }
    listed = batches.length;
    kNear = new Float64Array(kinds.length); kFar = new Float64Array(kinds.length);
    kPad = new Float64Array(kinds.length); // over 0: no hysteresis, drawn to far + pad
    inited = false;
  }
  let inited = false;
  rebuild();

  const occ = await createOccluders(ctx);

  const sphere = new THREE.Sphere();
  const cam = new THREE.Vector3();
  const C = new Float64Array(3);   // camera position, unboxed
  const FP = new Float64Array(24); // frustum planes: nx ny nz d
  const path = new Float64Array(1); // metres the camera has travelled
  const seen = new Float64Array(33); // the last frame's view, projection and whether occlusion was on
  let same = 0;                     // frames in a row that everything has been as it was
  const SAFE = 0.001;               // m: rounding of `wake`
  const N = new Int32Array(8);     // counters: drawn, trisDrawn, trisAll, occluded, trisOccluded, trisFrustum
  const times = new Float32Array(600); // last update() durations, ms
  let tn = 0;
  let debugTint = params?.get('cullDebug') === '1';
  let frozen = false; // F8: keep this frame's culling while the camera moves on (to inspect it)
  let tinted = false;
  const red = new THREE.Color(1, 0.15, 0.15), white = new THREE.Color(1, 1, 1);

  // is the box (6 numbers at bx[i]) nearer than `far`?
  function nearerThan(bx, i, far) {
    const x = Math.max(bx[i] - C[0], 0, C[0] - bx[i + 3]);
    const y = Math.max(bx[i + 1] - C[1], 0, C[1] - bx[i + 4]);
    const z = Math.max(bx[i + 2] - C[2], 0, C[2] - bx[i + 5]);
    return x * x + y * y + z * z < far * far;
  }

  // box (6 floats at bx[i]) at least partly inside the frustum planes in FP
  function inFrustum(bx, i) {
    for (let p = 0; p < 24; p += 4) {
      const nx = FP[p], ny = FP[p + 1], nz = FP[p + 2];
      if (nx * (nx > 0 ? bx[i + 3] : bx[i]) + ny * (ny > 0 ? bx[i + 4] : bx[i + 1]) + nz * (nz > 0 ? bx[i + 5] : bx[i + 2]) + FP[p + 3] < 0) return false;
    }
    return true;
  }

  /** Is it the view of the last call? Exact: a camera that is still easing into place is a new view. */
  let gapSeen = 0;
  function sameView(doOcc) {
    const V = camera.matrixWorldInverse.elements, P = camera.projectionMatrix.elements, on = doOcc ? 1 : 2;
    let eq = seen[32] === on;
    seen[32] = on;
    if (gapSeen !== api.gap.turn) { gapSeen = api.gap.turn; eq = false; }
    for (let i = 0; i < 16; i++) {
      if (seen[i] !== V[i]) { seen[i] = V[i]; eq = false; }
      if (seen[16 + i] !== P[i]) { seen[16 + i] = P[i]; eq = false; }
    }
    return eq;
  }

  let leanSet = 0;
  function update(dt, c = ctx) {
    if (frozen) return;
    const t0 = performance.now();
    cam.setFromMatrixPosition(camera.matrixWorld);
    // after a jump (a query view, getting off a train) the hysteresis would leave both shapes of a pair undrawn
    const dx = cam.x - C[0], dy = cam.y - C[1], dz = cam.z - C[2];
    const fresh = !inited || Math.abs(dx) + Math.abs(dz) > 6;
    path[0] += Math.sqrt(dx * dx + dy * dy + dz * dz);
    C[0] = cam.x; C[1] = cam.y; C[2] = cam.z;
    const frustum = c.frustum;
    for (let p = 0; p < 6; p++) {
      const pl = frustum.planes[p];
      FP[p * 4] = pl.normal.x; FP[p * 4 + 1] = pl.normal.y; FP[p * 4 + 2] = pl.normal.z; FP[p * 4 + 3] = pl.constant;
    }
    const h = T.hysteresis;
    const fog = c.scene?.fog;
    const fogFar = T.fogCull && fog && fog.isFog ? fog.far : Infinity;
    const noBands = T.bandsNeedFog && !fog;
    let changed = fresh || lean.set !== leanSet; leanSet = lean.set; // look at every instance anew
    const nearer = api.indoors ? Math.max(T.highRoom.least, 1 - (1 - T.highRoom.least) * Math.max(0, 4 * Math.floor(cam.y / 4) - T.highRoom.from) / (T.highRoom.to - T.highRoom.from)) : 1;
    api.nearer = nearer;
    for (let k = 0; k < kinds.length; k++) {
      const wasNear = kNear[k], wasFar = kFar[k];
      const o = T.bands[kinds[k]];
      const off = noBands && !(o && o.always);
      kNear[k] = off ? (defNear[k] > 0 ? Infinity : 0) : (o && o.near !== undefined ? o.near : defNear[k]);
      kPad[k] = o && o.pad !== undefined ? o.pad : 0;
      const small = lean.small < 1 && SMALL_THINGS.test(kinds[k]) ? lean.small : 1; // (both ends: the two shapes of a pair still meet)
      kNear[k] *= small;
      const up = o && o.high ? (api.indoors && o.highIn !== undefined ? o.highIn : o.high) * 4 * Math.max(0, Math.floor((cam.y - 3) / 4)) : 0; // in steps of 4 m: every change looks at all instances anew
      kFar[k] = off ? Infinity : Math.min(o && o.far !== undefined ? o.far * small + kPad[k] + up : defFar[k] * small, fogFar);
      if (lean.small < 1 && !off && FLAT_THINGS[kinds[k]]) kFar[k] = Math.min(kFar[k], FLAT_THINGS[kinds[k]] * lean.small + 60 * 4 * Math.max(0, Math.floor((cam.y - 3) / 4)));
      if (nearer < 1 && !off) { if (T.highRoom.kinds.has(kinds[k])) kFar[k] = (kFar[k] - kPad[k]) * nearer + kPad[k]; else if (kinds[k] === 'transit-track') kFar[k] = Math.min(kFar[k], T.highRoom.rails); }
      if (kNear[k] !== wasNear || kFar[k] !== wasFar) changed = true;
    }
    if (changed) api.looks++;
    const doOcc = T.occlusion && occ.enabled;
    // the same view as the last frames, and everything that was to be hidden after a few of them is: nothing to do
    if (sameView(doOcc) && !changed && !debugTint && !tinted) same++; else same = 0;
    if (same > OCC.hideAfter + LATE + 1) { times[tn++ % times.length] = performance.now() - t0; return; }
    if (doOcc) occ.update(camera, frustum);
    const hideAfter = OCC.hideAfter, epoch = occ.epoch; turn++;

    N.fill(0);
    N[2] = trisAll;
    for (let bi = 0; bi < batches.length; bi++) {
      const batch = batches[bi];
      if (batch.painter) batch.orderBackToFront(C[0], C[2]);
      const ch = batch.chunks;
      const bx = ch.box, tris = ch.tris, main = ch.main, shadow = ch.shadow, sub = ch.sub;
      const s0 = starts[bi], all = changed || !(path[0] < soonest[bi]), many = all ? ch.count : lives[bi];
      let nLive = 0, first = Infinity, moved = false;
      for (let q = 0; q < many; q++) {
        const i = all ? q : live[s0 + q], s = s0 + i;
        if (never[s] === 1) continue;
        let inBand = band[s] === 1;
        if (all && (changed || !(path[0] < wake[s]))) {
          const near = kNear[kindOf[s]], far = kFar[kindOf[s]], slack = kPad[kindOf[s]] > 0 ? 0 : h;
          // distance from the camera to the nearest point of the box (inlined: no boxed doubles)
          const o6 = i * 6;
          const ex = Math.max(bx[o6] - C[0], 0, C[0] - bx[o6 + 3]);
          const ey = Math.max(bx[o6 + 1] - C[1], 0, C[1] - bx[o6 + 4]);
          const ez = Math.max(bx[o6 + 2] - C[2], 0, C[2] - bx[o6 + 5]);
          const d = Math.sqrt(ex * ex + ey * ey + ez * ez);
          if (fresh || near === Infinity || slack === 0) inBand = d >= near && d < far;
          else if (inBand) inBand = !(d >= far + slack || d < near - slack);
          else inBand = d < far - slack && (near <= 0 || d >= near + slack); // no near edge: also when a jump of the camera lands in it
          if (shadow[i] !== (inBand ? 1 : 0)) moved = true;
          band[s] = shadow[i] = inBand ? 1 : 0;
          // no box comes nearer, or gets farther away, by more than the camera travels
          const room = inBand ? Math.min(far + slack - d, near > 0 ? d - near + slack : Infinity) : d >= far - slack ? d - far + slack : near + slack - d;
          wake[s] = path[0] + room - SAFE;
          if (!inBand) { if (wake[s] < first) first = wake[s]; main[i] = 0; occludedNow[s] = 0; hiddenRun[s] = 0; continue; }
        }
        if (all) { if (wake[s] < first) first = wake[s]; if (!inBand) continue; live[s0 + nLive++] = i; }

        occludedNow[s] = 0;
        let vis = inFrustum(bx, i * 6) && !api.gap.box(bx, i * 6);
        if (!vis) N[5] += tris[i];
        if (vis && doOcc) {
          // the whole box first (cheap, and settles far cells at once), then its tight sub-boxes
          const o = i * SUB * SUB * 6;
          // who was hidden is asked for every new buffer, who was seen within LATE pictures: drawn a little too long is no fault
          if (asked[s] !== epoch && (verdict[s] === 1 || epoch - asked[s] > LATE || (turn + s) % LATE === 0)) {
            asked[s] = epoch;
            verdict[s] = !(sub !== null && occ.inSight(sub, o + witness[s] * 6)) && (occ.boxHidden(bx, i * 6) || (sub !== null && occ.boxesHidden(sub, o, SUB * SUB, witness, s))) ? 1 : 0;
          }
          if (verdict[s] === 1) {
            if (hiddenRun[s] < 255) hiddenRun[s]++;
            if (hiddenRun[s] >= hideAfter) {
              vis = false;
              occludedNow[s] = 1;
              N[3]++;
              N[4] += tris[i];
            }
          } else hiddenRun[s] = 0;
        } else hiddenRun[s] = 0;
        if (debugTint && occludedNow[s]) vis = true; // drawn, tinted below
        main[i] = vis ? 1 : 0;
        if (vis && !occludedNow[s]) { N[0]++; N[1] += tris[i]; }
      }
      if (all) { lives[bi] = nLive; soonest[bi] = first; if (moved) ch.bands++; }
    }
    inited = true;

    if (debugTint || tinted) {
      // instance colours (debug only): red where occlusion would hide the chunk
      let s = 0;
      for (const batch of batches) {
        const ch = batch.chunks;
        if (!batch.order) { s += ch.count; continue; } // the close tier: no instance colours
        for (let i = 0; i < ch.count; i++, s++) {
          const k = batch.order.indexOf(i);
          batch.setColorAt(k, debugTint && occludedNow[s] ? red : white);
        }
      }
      tinted = debugTint;
    }

    if (wires) {
      const w = wires.userData.chunks;
      const wb = T.bands['transit-wire'];
      const far = noBands ? Infinity : (wb && wb.far !== undefined ? wb.far : w.far);
      let first = -1, last = -1;
      for (let i = 0; i < w.count; i++) {
        if (!nearerThan(w.box, i * 6, far)) continue;
        if (!inFrustum(w.box, i * 6)) continue;
        if (first < 0) first = i;
        last = i;
      }
      if (first < 0) wires.geometry.setDrawRange(0, 0);
      else wires.geometry.setDrawRange(w.start[first], w.start[last] + w.size[last] - w.start[first]);
    }

    times[tn++ % times.length] = performance.now() - t0;
  }

  const api = {
    tunables: T,
    distance(x, y, z) { return Math.hypot(x - C[0], y - C[1], z - C[2]); },
    occluded(x, y, z, r = 0) { return T.occlusion && occ.enabled ? occ.sphereHidden(x, y, z, r) : false; },
    sphereVisible(x, y, z, r = 0, maxDist = Infinity) {
      const dx = x - C[0], dy = y - C[1], dz = z - C[2];
      const lim = maxDist + r;
      if (dx * dx + dy * dy + dz * dz > lim * lim) return false;
      sphere.center.set(x, y, z);
      sphere.radius = r;
      if (!ctx.frustum.intersectsSphere(sphere) || api.gap.sphere(x, y, z, r)) return false;
      return !(T.occlusion && occ.enabled && occ.sphereHidden(x, y, z, r));
    },
    pointVisible(x, y, z, maxDist = Infinity) { return api.sphereVisible(x, y, z, 0, maxDist); },
    /** How far off (m) part i of a batch is drawn now; 0: never. `looks` counts up whenever that has changed for anybody. (src/stow.js) */
    farOf(batch, i) { const s = starts[batches.indexOf(batch)] + i; return never[s] === 1 ? 0 : kFar[kindOf[s]]; },
    /** The same before the first picture, and without what height adds. */
    reachOf(batch, i) { const s = starts[batches.indexOf(batch)] + i, k = kindOf[s], o = T.bands[kinds[k]]; return never[s] === 1 ? 0 : o?.far !== undefined ? o.far : defFar[k]; },
    /** He is in a room (src/main.js says): see highIn. */ indoors: false,
    /** How much of their distance the houses' small things keep in a high room (highRoom), 1 elsewhere: the close tier fades by it. */ nearer: 1,
    /** From a room: the widest part of the picture between its panes, where nothing of the outdoors shows (src/interiors.js says; src/pane-gap.js). */ gap: createGap(),
    looks: 0,
    /** Cull the ChunkedBatches under these roots too (systems created after culling: markings). */
    manage(...roots) {
      let added = 0;
      for (const r of roots) findWires(r);
      for (const b of findChunkedBatches(...roots)) if (!batches.includes(b)) { batches.push(b); added++; }
      if (added) rebuild();
      return added;
    },
  };
  ctx.culling = api;

  globalThis.addEventListener?.('keydown', (e) => {
    if (!import.meta.env?.DEV) return; // (not for players: F8 makes houses vanish)
    if (e.code === 'F7') { e.preventDefault(); debugTint = !debugTint; }
    if (e.code === 'F8') { e.preventDefault(); frozen = !frozen; }
  });

  return {
    update,
    api,
    setOcclusion(on) { T.occlusion = !!on; hiddenRun.fill(0); same = 0; },
    freeze(on) { frozen = !!on; },
    hiddenCount: () => N[3],
    occluders: occ,
    timing() {
      const n = Math.min(tn, times.length);
      if (!n) return null;
      const a = Array.from(times.subarray(0, n)).sort((p, q) => p - q);
      return { frames: n, mean: a.reduce((p, q) => p + q, 0) / n, p50: a[n >> 1], p95: a[Math.floor(n * 0.95)], max: a[n - 1] };
    },
    numbers: () => ({ drawn: N[0], total, trisDrawn: N[1], trisAll: N[2], trisFrustum: N[5], nOccluded: N[3], trisOccluded: N[4], occluderWalls: occ.stats.walls }),
    stats() {
      const ms = times[(tn + times.length - 1) % times.length];
      return `culling: ${N[0]}/${total} chunks, ${(N[2] - N[1]).toLocaleString()} static tris culled` +
        (T.occlusion && occ.enabled ? ` (${N[3]} occluded)` : '') + `, ${ms.toFixed(2)} ms`;
    },
  };
}
