// The material arrays of the look test: thirteen layers, each a colour (over its own average, x 0.4,
// sRGB) and a surface (normal x, y and roughness). photo: decoded from public/look. made: grown here
// from random cells and strokes, no picture involved.
import * as THREE from 'three';
import { FANCY, LAYERS, PHOTO, lookUniforms } from './look.js';

function arrays(n, col, nrm, colorSpace) {
  const mk = (data, space) => {
    const t = new THREE.DataArrayTexture(data, n, n, LAYERS.length);
    t.format = THREE.RGBAFormat; t.colorSpace = space;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
    t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; // the copy on the CPU side is not needed again
    return t;
  };
  lookUniforms.lookC.value = mk(col, colorSpace);
  lookUniforms.lookN.value = mk(nrm, THREE.NoColorSpace);
}

async function photo(small) {
  const base = import.meta.env?.BASE_URL ?? '/', n = small ? 512 : 1024;
  const col = new Uint8Array(n * n * 4 * LAYERS.length), nrm = new Uint8Array(col.length);
  await Promise.all(LAYERS.flatMap((name, i) => [['c', col], ['n', nrm]].map(async ([k, out]) => {
    const blob = await (await fetch(`${base}look/${name}.${k}.avif`)).blob();
    const img = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none', ...(small ? { resizeWidth: n, resizeHeight: n, resizeQuality: 'high' } : {}) });
    const g = new OffscreenCanvas(n, n).getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    out.set(g.getImageData(0, 0, n, n).data, n * n * 4 * i);
    img.close();
  })));
  arrays(n, col, nrm, THREE.SRGBColorSpace);
}

function made(n = 512) {
  let s = 12345;
  const rnd = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const col = new Uint8Array(n * n * 4 * LAYERS.length).fill(0), nrm = new Uint8Array(col.length), m = n - 1, N2 = n * n;
  const noise = (cx) => {
    const g = Float32Array.from({ length: cx * cx }, () => rnd() * 2 - 1), out = new Float32Array(N2), f = (t) => t * t * (3 - 2 * t);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const u = x * cx / n, v = y * cx / n, i = Math.floor(u), j = Math.floor(v), a = f(u - i), b = f(v - j), i1 = (i + 1) % cx, j1 = (j + 1) % cx;
      out[y * n + x] = (g[j * cx + i] * (1 - a) + g[j * cx + i1] * a) * (1 - b) + (g[j1 * cx + i] * (1 - a) + g[j1 * cx + i1] * a) * b;
    }
    return out;
  };
  /** Cells: distance to the nearest and second nearest seed (in cells), and which one it is. */
  const cells = (k) => {
    const px = new Float32Array(k * k), py = new Float32Array(k * k), id = new Float32Array(k * k);
    for (let i = 0; i < k * k; i++) { px[i] = rnd(); py[i] = rnd(); id[i] = rnd(); }
    const d1 = new Float32Array(N2), gap = new Float32Array(N2), who = new Float32Array(N2);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const u = (x + 0.5) * k / n, v = (y + 0.5) * k / n, ci = Math.floor(u), cj = Math.floor(v);
      let a = 9, b = 9, w = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const q = ((cj + j + k) % k) * k + ((ci + i + k) % k), dx = ci + i + px[q] - u, dy = cj + j + py[q] - v, d = dx * dx + dy * dy;
        if (d < a) { b = a; a = d; w = id[q]; } else if (d < b) b = d;
      }
      const o = y * n + x; d1[o] = Math.sqrt(a); gap[o] = Math.sqrt(b) - Math.sqrt(a); who[o] = w;
    }
    return { d1, gap, who };
  };
  const enc = (v) => { v = Math.max(0, Math.min(1, v)); return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)); };
  /** c(i): [r, g, b] in any scale, height(i), rough(i); deep: how steep the relief is. */
  const put = (layer, c, height, rough, deep) => {
    const L = LAYERS.indexOf(layer) * N2 * 4, v = new Float32Array(N2 * 3), mean = [0, 0, 0];
    for (let i = 0; i < N2; i++) { const q = c(i); for (let k = 0; k < 3; k++) { v[i * 3 + k] = q[k]; mean[k] += q[k] / N2; } }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = y * n + x, o = L + i * 4;
      for (let k = 0; k < 3; k++) col[o + k] = enc(v[i * 3 + k] / mean[k] * 0.4);
      const sx = (height[y * n + ((x + 1) & m)] - height[y * n + ((x - 1) & m)]) * deep, sy = (height[((y + 1) & m) * n + x] - height[((y - 1) & m) * n + x]) * deep;
      nrm[o] = Math.max(0, Math.min(255, 127.5 - 114 * sx)); nrm[o + 1] = Math.max(0, Math.min(255, 127.5 - 114 * sy)); nrm[o + 2] = 255 * rough(i);
      col[o + 3] = nrm[o + 3] = 255;
    }
  };
  const fine = noise(256), mid = noise(64), slow = noise(12), broad = noise(5);
  const h = new Float32Array(N2);
  { // asphalt: stones of two sizes in a dark binder
    for (const [name, k, dark] of [['asphalt_worn', 88, 0.42], ['asphalt', 120, 0.62]]) {
      const a = cells(k), b = cells(k * 2 - 7);
      for (let i = 0; i < N2; i++) h[i] = Math.min(1, a.gap[i] * 2.2) * (0.5 + 0.5 * a.who[i]) * 0.7 + Math.min(1, b.gap[i] * 2) * 0.3;
      put(name, (i) => {
        const w = a.who[i], stone = Math.min(1, a.gap[i] * 3.2) * (w < 0.62 ? 1 : 0.35);
        const t = dark + stone * (0.35 + 0.85 * w * w) + 0.12 * fine[i] + 0.08 * slow[i], warm = (((w * 57.3) % 1) - 0.5) * 0.16 * stone;
        return [t * (1 + warm), t, t * (1 - warm)];
      }, h.slice(), () => 0.8, 1.5);
    }
  }
  { // concrete: sand, a few pits, clouds of tone
    const p = cells(34);
    for (let i = 0; i < N2; i++) h[i] = 0.12 * fine[i] + 0.1 * mid[i] - (p.who[i] > 0.6 ? Math.max(0, 0.13 - p.d1[i]) * 5 : 0);
    const c = (i) => { const t = 1 + 0.07 * fine[i] + 0.06 * mid[i] + 0.09 * slow[i] + 0.07 * broad[i] - (p.who[i] > 0.6 && p.d1[i] < 0.11 ? 0.3 : 0); return [t, t * (1 + 0.012 * slow[i]), t * (1 + 0.03 * broad[i])]; };
    put('concrete', c, h.slice(), () => 0.85, 1.1); put('limestone', c, h.slice(), () => 0.85, 0.8); put('brownstone', c, h.slice(), () => 0.9, 1.3);
  }
  { // granite: crystals of black, white, grey and pink
    const a = cells(150), b = cells(90);
    put('granite', (i) => {
      const w = a.who[i], k = b.who[i] > 0.8 ? 1.25 : 1, t = (w < 0.16 ? 0.28 : w < 0.6 ? 0.95 : 1.3) * k + 0.05 * fine[i];
      return w > 0.86 ? [t * 1.06, t * 0.95, t * 0.9] : [t, t, t];
    }, mid, () => 0.6, 0.25);
  }
  { // grass and leaves: strokes laid over each other, the later ones on top and paler
    const strokes = (name, count, len, wide, tint) => {
      const t = new Float32Array(N2).fill(0.22), hue = new Float32Array(N2); h.fill(0);
      for (let k = 0; k < count; k++) {
        const a = rnd() * 6.283, L = len * (0.5 + rnd()), x0 = rnd() * n, y0 = rnd() * n, up = k / count, v = 0.3 + 0.95 * up + 0.35 * (rnd() - 0.5), hu = rnd(), bend = (rnd() - 0.5) * 0.03;
        let an = a, x = x0, y = y0;
        for (let q = 0; q < L; q += 0.7) {
          an += bend; x += Math.cos(an) * 0.7; y += Math.sin(an) * 0.7;
          const r = wide * Math.sin(Math.PI * Math.min(0.96, q / L + 0.1));
          for (let e = -r; e <= r; e += 0.8) {
            const i = (Math.floor(y + Math.cos(an) * e) & m) * n + (Math.floor(x - Math.sin(an) * e) & m);
            t[i] = v * (0.75 + 0.35 * q / L) * (1 - 0.18 * Math.abs(e) / r); hue[i] = hu; h[i] = up + 0.2 * (1 - Math.abs(e) / r);
          }
        }
      }
      put(name, (i) => { const q = (hue[i] - 0.5) * tint; return [t[i] * (1 + q), t[i], t[i] * (1 - q * 0.8)]; }, h.slice(), () => 0.8, 0.5);
    };
    strokes('grass', 15000, 26, 1.3, 0.7);
    strokes('leaves', 4200, 24, 7, 0.5);
  }
  { // bark: plates split along the trunk
    const a = cells(14), long = new Float32Array(N2);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) long[y * n + x] = Math.abs(Math.sin((x / n * 9 + 0.5 * slow[y * n + x] + 0.25 * mid[y * n + x]) * Math.PI));
    for (let i = 0; i < N2; i++) h[i] = Math.min(1, long[i] * 1.7) * 0.8 + 0.2 * Math.min(1, a.gap[i] * 3) + 0.12 * fine[i];
    put('bark', (i) => { const t = 0.25 + 0.85 * h[i] + 0.12 * mid[i]; return [t, t * 0.97, t * 0.93]; }, h.slice(), () => 0.95, 0.9);
  }
  const flat = (i) => { const t = 1 + 0.04 * fine[i] + 0.05 * slow[i]; return [t, t, t]; };
  for (const name of ['brick', 'brick_old', 'slate', 'metal']) put(name, flat, slow, () => 0.7, 0.2);
  arrays(n, col, nrm, THREE.SRGBColorSpace);
}

/** Cracks: the edges of big crooked cells. r: metres / 0.25 to the nearest one, g: a finer net, b: blotches. */
function cracks(n = 1024, tile = 9) {
  let s = 777;
  const rnd = () => { s = (s * 1664525 + 1013904223) | 0; return (s >>> 0) / 4294967296; };
  const lat = (c) => { const g = Float32Array.from({ length: c * c }, () => rnd() * 2 - 1), f = (t) => t * t * (3 - 2 * t); return (x, y) => { x = ((x % 1) + 1) % 1 * c; y = ((y % 1) + 1) % 1 * c; const i = Math.floor(x), j = Math.floor(y), a = f(x - i), b = f(y - j), i1 = (i + 1) % c, j1 = (j + 1) % c; return (g[(j % c) * c + (i % c)] * (1 - a) + g[(j % c) * c + i1] * a) * (1 - b) + (g[j1 * c + (i % c)] * (1 - a) + g[j1 * c + i1] * a) * b; }; };
  const w1 = lat(14), w2 = lat(14), w3 = lat(70), w4 = lat(70), blot = lat(6), blot2 = lat(17);
  const net = (k) => { const px = Float32Array.from({ length: k * k }, rnd), py = Float32Array.from({ length: k * k }, rnd); return (u, v) => {
    u *= k; v *= k; const ci = Math.floor(u), cj = Math.floor(v); let a = 9, b = 9, ax = 0, ay = 0, bx = 0, by = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const q = ((cj + j + k * 2) % k) * k + ((ci + i + k * 2) % k), dx = ci + i + px[q] - u, dy = cj + j + py[q] - v, d = dx * dx + dy * dy; if (d < a) { b = a; bx = ax; by = ay; a = d; ax = dx; ay = dy; } else if (d < b) { b = d; bx = dx; by = dy; } }
    return (b - a) / (2 * Math.hypot(bx - ax, by - ay) || 1) * tile / k; // metres to the border between the two
  }; };
  const big = net(5), small = net(34), d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n, o = (y * n + x) * 4;
    const a = u + 0.018 * w1(u, v) + 0.0035 * w3(u, v), b = v + 0.018 * w2(u, v) + 0.0035 * w4(u, v);
    d[o] = Math.min(255, 255 * big(a, b) / 0.25); d[o + 1] = Math.min(255, 255 * small(a, b) / 0.25);
    d[o + 2] = 127.5 + 90 * blot(u, v) + 37 * blot2(u, v); d[o + 3] = 255;
  }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  lookUniforms.lookCrack.value = t;
}

export async function loadLookMaterials(quality) {
  if (!FANCY) return;
  cracks();
  if (PHOTO) await photo(quality === 'low' || quality === 'medium'); else made();
}
