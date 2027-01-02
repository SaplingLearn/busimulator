// The faces that stop the camera besides the buildings' outlines (src/collision.js): what is drawn outside of those (bays, piers,
// porches, canopies, Warren's covered walkway: tools/bake_camera.mjs picks them out of the models) and the raised ways, banks, piers
// and walls of the river side (src/streets/river-bridges.js hands over what it draws). src/camera-way.js asks. Pure: no three.js.
//
//   const F = createFaces(records)     records: pickFaces(...) or decodeFaces(...)
//   F.room(x, y, z, cap)               metres to the nearest of them, at most cap (and cap at most REACH)
//   F.cross(x, y, z, dx, dy, dz, len)  how many of them the line goes through; F.at[i]: how far out, F.side[i]: 1 seen from where
//                                      the line begins, -1 from its far end
// Nothing is allocated by either.

import { atOnce, inSteps } from './baked.js';

export const CAMERA_FACES_PATH = 'data/camera-faces.bin';
export const REACH = 0.8;
/** Smaller or thinner than this, metres: seen past, or it melts before the lens (src/lens-way.js). */
export const LEAST = { long: 0.6, wide: 0.25 };
/** What only stops the camera and is not drawn. */
export const bareFaces = (pos) => Object.assign(createFaces(pickFaces([{ pos, idx: null }])), { bare: true });
const MAGIC = 0x31534643; // 'CFS1'
const AT_ONCE = 4096; // faces between two pauses: about a millisecond
const CELL = 4, MARGIN = REACH + 0.02, MOST = 256;

/** Triangles (pos: x y z ..., idx: three a triangle, or null) -> flat records of nine numbers: a corner and the two sides from it. Two triangles in a row that make a rectangle become one (quad 1). */
export const pickFaces = (...o) => atOnce(pickSteps(...o));
/** The same, for inSteps() (src/baked.js). */
export function* pickSteps(list, keep = () => true, out = { at: [], quad: [] }) {
  const t = new Float64Array(18);
  for (const { pos, idx, from = 0, count = Infinity } of list) {
    const n = Math.min(count, (idx ? idx.length : pos.length / 3) - from);
    const read = (i, o) => { for (let c = 0; c < 3; c++) { const a = (idx ? idx[i + c] : i + c) * 3; t[o + c * 3] = pos[a]; t[o + c * 3 + 1] = pos[a + 1]; t[o + c * 3 + 2] = pos[a + 2]; } };
    const pick = (i, end) => { for (; i < end; i += 3) { // (a function of its own: a loop inside a generator runs slower); -> where it stopped
      read(i, 0); if (!big(t)) { continue; } if (!keep(t)) continue;
      let quad = -1;
      if (i + 3 < from + n) { read(i + 3, 9); quad = rectangle(t); if (quad >= 0) i += 3; }
      const a = quad < 0 ? 0 : quad, b = (a + 1) % 3, c = (a + 2) % 3;
      for (let d = 0; d < 3; d++) out.at.push(t[a * 3 + d]);
      for (let d = 0; d < 3; d++) out.at.push(t[b * 3 + d] - t[a * 3 + d]);
      for (let d = 0; d < 3; d++) out.at.push(t[c * 3 + d] - t[a * 3 + d]);
      out.quad.push(quad < 0 ? 0 : 1);
    } return i; };
    for (let i = from; i < from + n;) { i = pick(i, Math.min(from + n, i + 3 * AT_ONCE)); yield; }
  }
  return out;
}
const len = (t, a, b) => Math.hypot(t[a] - t[b], t[a + 1] - t[b + 1], t[a + 2] - t[b + 2]);
/** Long and wide enough to matter? */
export function big(t, least = LEAST) {
  const a = len(t, 0, 3), b = len(t, 3, 6), c = len(t, 6, 0), s = (a + b + c) / 2, long = Math.max(a, b, c);
  return long >= least.long && 2 * Math.sqrt(Math.max(0, s * (s - a) * (s - b) * (s - c))) / long >= least.wide;
}
/** Does the second triangle in t complete the first to a rectangle? The corner of the first with the right angle, or -1. */
function rectangle(t) {
  for (let a = 0; a < 3; a++) {
    const o = a * 3, p = ((a + 1) % 3) * 3, q = ((a + 2) % 3) * 3; let dot = 0, same = 0;
    for (let d = 0; d < 3; d++) dot += (t[p + d] - t[o + d]) * (t[q + d] - t[o + d]);
    if (Math.abs(dot) > 0.01 * len(t, o, p) * len(t, o, q)) continue;
    for (let v = 9; v < 18; v += 3) { // p, q and the fourth corner, each once
      const near = (x, y, z) => Math.hypot(t[v] - x, t[v + 1] - y, t[v + 2] - z) < 0.01;
      if (near(t[p], t[p + 1], t[p + 2])) same |= 1; else if (near(t[q], t[q + 1], t[q + 2])) same |= 2; else if (near(t[p] + t[q] - t[o], t[p + 1] + t[q + 1] - t[o + 1], t[p + 2] + t[q + 2] - t[o + 2])) same |= 4;
    }
    if (same === 7) return a;
  }
  return -1;
}

export const createFaces = (o) => atOnce(faceSteps(o));
/** The same, for inSteps() (src/baked.js). */
export function* faceSteps({ at, quad }) {
  const n = quad.length, P = Float32Array.from(at), N = new Float32Array(n * 3), L = new Float32Array(n * 2), Q = Uint8Array.from(quad);
  let gx = Infinity, gz = Infinity, hx = -Infinity, hz = -Infinity;
  const box = new Float32Array(n * 4);
  yield;
  const measure = (from, to) => { for (let i = from; i < to; i++) {
    const o = i * 9, ux = P[o + 3], uy = P[o + 4], uz = P[o + 5], vx = P[o + 6], vy = P[o + 7], vz = P[o + 8];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1;
    N[i * 3] = nx / l; N[i * 3 + 1] = ny / l; N[i * 3 + 2] = nz / l; L[i * 2] = ux * ux + uy * uy + uz * uz; L[i * 2 + 1] = vx * vx + vy * vy + vz * vz;
    const both = Q[i] ? ux + vx : 0, bothZ = Q[i] ? uz + vz : 0;
    const x0 = box[i * 4] = P[o] + Math.min(0, ux, vx, both), x1 = box[i * 4 + 1] = P[o] + Math.max(0, ux, vx, both), z0 = box[i * 4 + 2] = P[o + 2] + Math.min(0, uz, vz, bothZ), z1 = box[i * 4 + 3] = P[o + 2] + Math.max(0, uz, vz, bothZ);
    gx = Math.min(gx, x0); hx = Math.max(hx, x1); gz = Math.min(gz, z0); hz = Math.max(hz, z1);
  } };
  for (let i = 0; i < n; i += AT_ONCE) { measure(i, Math.min(n, i + AT_ONCE)); yield; }
  gx -= MARGIN; gz -= MARGIN;
  const nx = n ? Math.ceil((hx + MARGIN - gx) / CELL) + 1 : 0, nz = n ? Math.ceil((hz + MARGIN - gz) / CELL) + 1 : 0, start = new Uint32Array(nx * nz + 1);
  /** Each face lies in every cell that it comes within REACH of: whoever asks looks into one cell only. A slanting one leaves out the corners of its box. */
  const each = (fn, from, to) => {
    for (let i = from; i < to; i++) {
      const b = i * 4, o = i * 9, h = Math.hypot(N[i * 3], N[i * 3 + 2]), a = N[i * 3], c = N[i * 3 + 2], upright = h > 0.999, k0 = Math.floor((box[b] - MARGIN - gx) / CELL), k1 = Math.floor((box[b + 1] + MARGIN - gx) / CELL), m0 = Math.floor((box[b + 2] - MARGIN - gz) / CELL), m1 = Math.floor((box[b + 3] + MARGIN - gz) / CELL);
      for (let m = m0; m <= m1; m++) for (let k = k0; k <= k1; k++) {
        if (upright && Math.abs((gx + (k + 0.5) * CELL - P[o]) * a + (gz + (m + 0.5) * CELL - P[o + 2]) * c) > MARGIN + CELL / 2 * (Math.abs(a) + Math.abs(c))) continue;
        fn(m * nx + k, i);
      }
    }
  };
  const count = (c) => { start[c + 1]++; };
  for (let i = 0; i < n; i += AT_ONCE) { each(count, i, Math.min(n, i + AT_ONCE)); yield; }
  for (let i = 0; i < nx * nz; i++) start[i + 1] += start[i];
  const list = new Uint32Array(n ? start[nx * nz] : 0); { const fill = start.slice(), put = (c, i) => { list[fill[c]++] = i; }; for (let i = 0; i < n; i += AT_ONCE) { each(put, i, Math.min(n, i + AT_ONCE)); yield; } }
  const cellOf = (x, z) => { const k = Math.floor((x - gx) / CELL), m = Math.floor((z - gz) / CELL); return k >= 0 && m >= 0 && k < nx && m < nz ? m * nx + k : -1; };

  function room(x, y, z, cap) {
    const c = cellOf(x, z); if (c < 0) return cap;
    let best = cap * cap;
    for (let e = start[c], end = start[c + 1]; e < end; e++) {
      const i = list[e], o = i * 9, wx = x - P[o], wy = y - P[o + 1], wz = z - P[o + 2], h = wx * N[i * 3] + wy * N[i * 3 + 1] + wz * N[i * 3 + 2], h2 = h * h;
      if (h2 >= best) continue;
      const ux = P[o + 3], uy = P[o + 4], uz = P[o + 5], vx = P[o + 6], vy = P[o + 7], vz = P[o + 8], uu = L[i * 2], vv = L[i * 2 + 1], wu = wx * ux + wy * uy + wz * uz, wv = wx * vx + wy * vy + wz * vz;
      let d2 = h2;
      if (Q[i]) { // a rectangle: along each side on its own
        const a = wu < 0 ? wu * wu / uu : wu > uu ? (wu - uu) * (wu - uu) / uu : 0, b = wv < 0 ? wv * wv / vv : wv > vv ? (wv - vv) * (wv - vv) / vv : 0;
        d2 += a + b;
      } else {
        const uv = ux * vx + uy * vy + uz * vz, den = uu * vv - uv * uv, a = (wu * vv - wv * uv) / den, b = (wv * uu - wu * uv) / den;
        if (!(a >= 0 && b >= 0 && a + b <= 1)) { // beside it: the nearest of its three sides
          const ww = wx * wx + wy * wy + wz * wz, t = wu <= 0 ? 0 : wu >= uu ? 1 : wu / uu, s = wv <= 0 ? 0 : wv >= vv ? 1 : wv / vv;
          const cc = uu + vv - 2 * uv, q = (wv - uv - wu + uu) / cc, r = q <= 0 ? 0 : q >= 1 ? 1 : q; // along the third, from the end of u to the end of v
          const d0 = ww - 2 * t * wu + t * t * uu, d1 = ww - 2 * s * wv + s * s * vv, dd = ww - 2 * ((1 - r) * wu + r * wv) + (1 - r) * (1 - r) * uu + r * r * vv + 2 * r * (1 - r) * uv;
          d2 = d0 < d1 ? d0 : d1; if (dd < d2) d2 = dd;
        }
      }
      if (d2 < best) best = d2;
    }
    return best < cap * cap ? Math.sqrt(best > 0 ? best : 0) : cap;
  }

  const where = new Float64Array(MOST), side = new Int8Array(MOST), seen = new Int32Array(n); let now = 0;
  function cross(x, y, z, dx, dy, dz, far) {
    now++; let m = 0, last = -1; const steps = Math.ceil(far / MARGIN) + 1;
    for (let k = 0; k <= steps; k++) {
      const q = far * k / steps, c = cellOf(x + dx * q, z + dz * q); if (c < 0 || c === last) continue; last = c;
      for (let e = start[c], end = start[c + 1]; e < end; e++) {
        const i = list[e]; if (seen[i] === now) continue; seen[i] = now;
        const o = i * 9, j = i * 3, nd = dx * N[j] + dy * N[j + 1] + dz * N[j + 2]; if (nd > -1e-6 && nd < 1e-6) continue;
        const s = ((P[o] - x) * N[j] + (P[o + 1] - y) * N[j + 1] + (P[o + 2] - z) * N[j + 2]) / nd; if (!(s > 0 && s < far)) continue;
        const wx = x + dx * s - P[o], wy = y + dy * s - P[o + 1], wz = z + dz * s - P[o + 2], ux = P[o + 3], uy = P[o + 4], uz = P[o + 5], vx = P[o + 6], vy = P[o + 7], vz = P[o + 8];
        const uu = L[i * 2], vv = L[i * 2 + 1], uv = Q[i] ? 0 : ux * vx + uy * vy + uz * vz, wu = wx * ux + wy * uy + wz * uz, wv = wx * vx + wy * vy + wz * vz, den = uu * vv - uv * uv, a = (wu * vv - wv * uv) / den, b = (wv * uu - wu * uv) / den;
        if (a < 0 || b < 0 || (Q[i] ? a > 1 || b > 1 : a + b > 1)) continue;
        where[m] = s; side[m] = nd < 0 ? 1 : -1; if (++m === MOST) return m;
      }
    }
    return m;
  }
  return { n, room, cross, at: where, side, entries: list.length };
}

// ---- the file: centimetres, sorted so that what lies together stands together ------------------------------------------------
export function encodeFaces({ at, quad }, header = {}) {
  const n = quad.length, cm = (v) => Math.round(v * 100), order = Array.from({ length: n }, (_, i) => i), key = (i) => Math.floor((at[i * 9] + 4000) / 16) * 4096 + Math.floor((at[i * 9 + 2] + 4000) / 16), keys = Float64Array.from(order, key);
  order.sort((a, b) => keys[a] - keys[b] || a - b);
  let json = JSON.stringify({ ...header, count: n }); while ((8 + new TextEncoder().encode(json).length) % 4) json += ' ';
  const head = new TextEncoder().encode(json), out = new Uint8Array(8 + head.length + n * 23), dv = new DataView(out.buffer); dv.setUint32(0, MAGIC, true); dv.setUint32(4, head.length, true); out.set(head, 8);
  let o = 8 + head.length;
  for (const d of [0, 2]) { let last = 0; for (const i of order) { const v = cm(at[i * 9 + d]); dv.setInt32(o, v - last, true); last = v; o += 4; } }
  for (const d of [1, 3, 4, 5, 6, 7, 8]) for (const i of order) { const v = cm(at[i * 9 + d]); if (v < -32768 || v > 32767) throw new Error(`a face too large for the file: ${v} cm`); dv.setInt16(o, v, true); o += 2; }
  for (const i of order) out[o++] = quad[i];
  return out;
}
export function decodeFaces(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength); if (bytes.byteLength < 8 || dv.getUint32(0, true) !== MAGIC) throw new Error('not a file of camera faces: npm run collision');
  const hl = dv.getUint32(4, true), header = JSON.parse(new TextDecoder().decode(bytes.subarray(8, 8 + hl))), n = header.count, at = new Float32Array(n * 9); let o = 8 + hl;
  for (const d of [0, 2]) for (let i = 0, v = 0; i < n; i++, o += 4) { v += dv.getInt32(o, true); at[i * 9 + d] = v / 100; }
  for (const d of [1, 3, 4, 5, 6, 7, 8]) for (let i = 0; i < n; i++, o += 2) at[i * 9 + d] = dv.getInt16(o, true) / 100;
  return { header, at, quad: bytes.slice(o, o + n) };
}
/** The buildings' faces, or null without the file (the camera then goes by the outlines alone). */
export async function loadCameraFaces() {
  try {
    const res = await fetch((import.meta.env?.BASE_URL ?? '/') + CAMERA_FACES_PATH); if (!res.ok) throw new Error(`HTTP ${res.status}`);
    let b = new Uint8Array(await res.arrayBuffer()); if (b[0] === 0x1f && b[1] === 0x8b) b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    return await inSteps(faceSteps(decodeFaces(b)));
  } catch (err) { console.warn('[camera] the faces outside the outlines are not there (npm run collision):', err); return null; }
}
