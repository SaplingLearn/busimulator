// The fixed parts of the world are 490 MB of corners. Once the graphics card has them nobody reads them here again, so
// their arrays are let go: three.js needs only their length and their type from then on. Whoever changes
// a mesh after the start gives the attribute DynamicDrawUsage, a batch that takes
// more shapes later userData.grows; whoever still reads one says so to letGo().
//
// What was let go cannot be sent a second time: when the browser takes the graphics away and gives them back
// (webglcontextrestored) the page has to start anew, see comeBack().
import * as THREE from 'three';
import { atOnce } from './baked.js';
import { copiesIndices } from './multi-draw.js';

/** Meshes under this many bytes are not worth it. */
const LEAST = 100_000;
const box = new THREE.Box3(), ball = new THREE.Sphere();
const sent = new WeakSet(), leave = new WeakSet(), gone = new WeakSet();
const empty = new Map(); // one array without entries for each type

function drop(a) {
  if (gone.has(a)) return; // (graphics that came back are sent it once more before the page starts anew)
  gone.add(a);
  const T = a.array.constructor;
  if (!empty.has(T)) empty.set(T, new T(0));
  a.array = empty.get(T);
  Object.defineProperty(a, 'needsUpdate', { set() { console.error(`[let-go] ${a.name || 'an attribute'} was changed after its array was let go: give it DynamicDrawUsage`); } });
}
/** Called by three.js right after it has sent an attribute for the first time. Before anything is drawn. */
export function watchUploads() {
  THREE.BufferAttribute.prototype.onUploadCallback = function () { if (leave.has(this)) drop(this); else sent.add(this); };
}

const bytesOf = (g) => { let n = g.index?.array.byteLength ?? 0; for (const a of Object.values(g.attributes)) n += a.array?.byteLength ?? 0; return n; };
/** Bytes of indices that stay because the browser has no WEBGL_multi_draw (src/multi-draw.js copies from them). */
export let keptIndices = 0;
/** Lets go of everything fixed under `root`, but for what `keep(object)` says: at once what has been sent, the rest as soon as it is. Returns the bytes. */
export const letGo = (...o) => atOnce(letGoSteps(...o));
/** The same, for inSteps() (src/baked.js). */
export function* letGoSteps(root, keep = () => false) {
  let bytes = 0;
  const done = new Set(), all = [];
  root.traverse((o) => { if (o.isMesh) all.push(o); });
  for (const o of all) {
    yield;
    const g = o.geometry;
    if (!g || done.has(g) || keep(o)) continue;
    done.add(g);
    const arrays = fixedArrays(o); if (!arrays) continue;
    let n = bytesOf(g);
    if (g.index && !arrays.includes(g.index)) { n -= g.index.array.byteLength; keptIndices += g.index.array.byteLength; }
    yield* measure(o);
    for (const a of arrays) { if (sent.has(a)) drop(a); else leave.add(a); }
    bytes += n;
  }
  return bytes;
}
/** The attributes of a mesh that nobody changes, its index among them, or null: it is small, or somebody does. */
export function fixedArrays(o) {
  const g = o.geometry; if (!o.isMesh || !g || o.isSkinnedMesh || o.userData.grows || o.material?.wireframe) return null;
  const arrays = [...Object.values(g.attributes), ...(g.index && !copiesIndices(o) ? [g.index] : [])];
  return arrays.some((a) => !a.isBufferAttribute || a.isInstancedBufferAttribute || a.usage !== THREE.StaticDrawUsage || a.onUploadCallback !== THREE.BufferAttribute.prototype.onUploadCallback) || bytesOf(g) < LEAST ? null : arrays;
}
/** What three.js works out from the corners at the first picture, and the game now and then: while they are still here. */
export function* measure(o) {
  const g = o.geometry;
  if (o.isBatchedMesh && o._geometryInfo) {
    const whole = new THREE.Box3();
    for (let i = 0; i < o._geometryInfo.length; i++) { if (!(i & 63)) yield; if (o._geometryInfo[i].active) { whole.union(o.getBoundingBoxAt(i, box)); o.getBoundingSphereAt(i, ball); } }
    if (!g.boundingBox) g.boundingBox = whole;
  } else if (!g.boundingSphere) g.computeBoundingSphere(); // (whatever this object says: another may share the geometry, or ask later)
  if (!g.boundingBox) g.computeBoundingBox(); // the shadows ask for it (isFlat in src/daynight.js), at a change of the preset as well
}

/**
 * The same for the pixels of large pictures nobody changes: only those the graphics card has. The smallest level of a
 * picture stays (src/streets/skyline.js reads it). Returns the bytes.
 */
export function letGoPixels(renderer, textures) {
  let bytes = 0;
  for (const t of textures) {
    if (!t?.image?.data || renderer.properties.get(t).__version !== t.version) continue;
    const bare = (l, i, all) => { if (i > 0 && i === all.length - 1) return l; bytes += l.data?.byteLength ?? 0; return { data: null, width: l.width, height: l.height }; };
    if (t.mipmaps.length) { t.mipmaps = t.mipmaps.map(bare); t.image = t.mipmaps[0]; } else t.image = bare(t.image, 0, []);
  }
  return bytes;
}

const BACK = 'campus-come-back', SOON = 60_000;
/** The graphics are there again, their contents are not. Starts the page anew where the player stood; not twice within a minute: then the message with its button stays. */
export function comeBack(player, asked = false, more = {}) { // asked: the player wants it (src/updated.js), however soon; more: what else to know then, as the hour (src/season-choice.js)
  let last = null;
  try { last = JSON.parse(sessionStorage.getItem(BACK)); } catch { /* private window */ }
  if (!asked && last && Date.now() - last.at < SOON) return false;
  const p = player?.ashore ?? player?.position; // (from the river: where he got into the boat)
  try { sessionStorage.setItem(BACK, JSON.stringify({ ...more, at: Date.now(), ...(p ? { x: p.x, z: p.z, yaw: player.cameraYaw } : {}) })); } catch { return false; }
  location.reload();
  return true;
}
/** Where the player stood when the page had to start anew, once: { x, z, yaw, and what comeBack() was told besides } or null. */
export function cameBack() {
  try {
    const b = JSON.parse(sessionStorage.getItem(BACK));
    if (!b || b.used || !Number.isFinite(b.x + b.z)) return null;
    sessionStorage.setItem(BACK, JSON.stringify({ at: b.at, used: true }));
    return b;
  } catch { return null; }
}
