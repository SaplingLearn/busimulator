// Image maths of the buildings' textures, without three.js or the DOM: src/world-worker.js runs it off
// the main thread, src/atlas.js and src/building-surface.js where there is no worker.

export const ATLAS_BANDS = 62; // NBANDS in tools/make_building_models.py
export const NOISE_SIZE = 512;

/** Halve an RGBA image with a 2 x 2 box filter (rows pair up inside each band). */
export function halve(src, w, h) {
  const w2 = Math.max(1, w >> 1);
  const h2 = h >> 1;
  const dst = new Uint8ClampedArray(w2 * h2 * 4);
  const sx = w > 1 ? 2 : 1;
  for (let y = 0; y < h2; y++) {
    const r0 = 2 * y * w * 4;
    const r1 = r0 + w * 4;
    let o = y * w2 * 4;
    for (let x = 0; x < w2; x++) {
      const a = x * sx * 4;
      const b = a + (sx - 1) * 4;
      for (let c = 0; c < 4; c++) {
        dst[o + c] = (src[r0 + a + c] + src[r0 + b + c] + src[r1 + a + c] + src[r1 + b + c] + 2) >> 2;
      }
      o += 4;
    }
  }
  return { data: dst, width: w2, height: h2 };
}

/** The atlas's pixels, scaled down until the device holds them (band by band, so no band bleeds). */
export function readPixels(img, limit, makeCanvas) {
  let w = img.width;
  let h = img.height;
  let k = 1;
  while ((w / k > limit || h / k > limit) && (h / k / ATLAS_BANDS) % 2 === 0) k *= 2;
  const canvas = makeCanvas();
  canvas.width = w / k;
  canvas.height = h / k;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingEnabled = true;
  if (k === 1) {
    g.drawImage(img, 0, 0);
  } else {
    const bh = h / ATLAS_BANDS;
    for (let b = 0; b < ATLAS_BANDS; b++) g.drawImage(img, 0, b * bh, w, bh, 0, (b * bh) / k, w / k, bh / k);
  }
  w /= k;
  h /= k;
  return { data: g.getImageData(0, 0, w, h).data, width: w, height: h };
}
/** The mip chain, down to one row per band. */
export function atlasLevels(level) {
  const levels = [level];
  while (level.height / ATLAS_BANDS >= 2 && level.height % (2 * ATLAS_BANDS) === 0) levels.push((level = halve(level.data, level.width, level.height)));
  return levels;
}

/** 512 x 512 tiling grain. Each channel averages 0.5, so it vanishes with distance on its own. */
export function noisePixels(n = NOISE_SIZE) {
  let s = 0x9e3779b9;
  const rnd = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const m = n - 1, ch = [0, 1, 2, 3].map(() => new Float32Array(n * n));
  const lattice = (cx, cy) => { // smooth value noise on a cx x cy lattice
    const g = Float32Array.from({ length: cx * cy }, () => rnd() * 2 - 1);
    const f = (t) => t * t * (3 - 2 * t);
    return (x, y) => {
      const u = (x * cx) / n, v = (y * cy) / n, i = Math.floor(u), j = Math.floor(v), a = f(u - i), b = f(v - j);
      const i1 = (i + 1) % cx, j1 = (j + 1) % cy;
      return (g[j * cx + i] * (1 - a) + g[j * cx + i1] * a) * (1 - b) + (g[j1 * cx + i] * (1 - a) + g[j1 * cx + i1] * a) * b;
    };
  };
  const fine = lattice(256, 256), b1 = lattice(8, 8), b2 = lattice(20, 20), b3 = lattice(52, 52), s1 = lattice(6, 128), s2 = lattice(14, 256);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const i = y * n + x;
      ch[0][i] = 0.75 * fine(x, y) + 0.5 * (rnd() * 2 - 1);
      ch[1][i] = 0.55 * b1(x, y) + 0.5 * b2(x, y) + 0.35 * b3(x, y);
      ch[2][i] = 0.8 * s1(x, y) + 0.6 * s2(x, y);
    }
  }
  for (let k = 0; k < 2600; k++) { // stones and pits: soft discs, two dark to one pale
    const cx = rnd() * n, cy = rnd() * n, r = 1.2 + 2.6 * rnd() * rnd(), v = rnd() < 0.67 ? -1 : 0.9;
    for (let y = Math.floor(cy - r); y <= cy + r; y++) {
      for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d < r) ch[3][(y & m) * n + (x & m)] = v * Math.min(1, (r - d) * 1.2);
      }
    }
  }
  const data = new Uint8Array(n * n * 4);
  ch.forEach((a, c) => {
    let mean = 0;
    for (const v of a) mean += v;
    mean /= a.length;
    for (let i = 0; i < a.length; i++) data[i * 4 + c] = Math.max(0, Math.min(255, Math.round(127.5 + 127.5 * (a[i] - mean))));
  });
  return data;
}

/** facade-surface.bin, inflated: its JSON and the class of every texel (write_surface_bin in the generator). */
export function readSurface(bytes) {
  if (bytes.length < 8 || String.fromCharCode(...bytes.subarray(0, 4)) !== 'SRF1') throw new Error('not a surface file');
  const jl = new DataView(bytes.buffer, bytes.byteOffset).getUint32(4, true);
  const head = JSON.parse(new TextDecoder().decode(bytes.subarray(8, 8 + jl)));
  if (head.bands !== ATLAS_BANDS) throw new Error(`${head.bands} bands, expected ${ATLAS_BANDS}`);
  const n = head.width * head.height, cls = bytes.subarray(8 + jl, 8 + jl + n);
  if (cls.length !== n) throw new Error('short class image');
  return { head, cls };
}

export const LEDGE_ROWS = 20; // rows of a band's 64 over which the mask's alpha falls from 1 to 0 below a sill
/** The mask texture, every size of it. */
export function maskLevels(cls, head) {
  const { width: w, height: h, cell } = head;
  // class image -> coverage per class, so it can be filtered and mipmapped like a colour
  const px = new Uint8ClampedArray(w * h * 4);
  const bh = h / ATLAS_BANDS;
  for (let i = 0; i < cls.length; i++) {
    const v = cls[i];
    if (v === 0) continue;
    const a = v & 3, share = v >> 4;
    if (a) px[i * 4 + a - 1] = 255 - share * 17;
    if (share) {
      const b = (v >> 2) & 3;
      if (b) px[i * 4 + b - 1] += share * 17;
    }
  }
  const sx = w / cell[0], sy = bh / cell[1];
  for (const [band, list] of Object.entries(head.ledges)) {
    for (const [x0, x1, y] of list) {
      for (let r = Math.round(y * sy); r < Math.min(bh, (y + LEDGE_ROWS) * sy); r++) {
        const v = 255 * (1 - (r + 0.5 - y * sy) / (LEDGE_ROWS * sy));
        for (let c = Math.round(x0 * sx); c < Math.round(x1 * sx); c++) {
          const o = ((Number(band) * bh + r) * w + c) * 4 + 3;
          if (px[o] < v) px[o] = v;
        }
      }
    }
  }
  let level = { data: px, width: w, height: h };
  const levels = [level];
  while (level.height / ATLAS_BANDS >= 2 && level.height % (2 * ATLAS_BANDS) === 0) levels.push((level = halve(level.data, level.width, level.height)));
  return levels;
}
