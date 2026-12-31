// Writes the file of a clip: one track of pictures that all last equally long, in the boxes of an .mp4, without any library. Pure: tools/test_film.mjs.
//
//   mp4({ width, height, fps, codec, description, color, samples }) -> [head, sample, sample, ...]      bytes, one after the other: new Blob(parts, { type: 'video/mp4' })
//     codec        what the encoder was asked for: 'avc1.640028' (H.264) or 'vp09.00.40.08' (VP9)
//     description  H.264: the encoder's avcC, from the first answer of a VideoEncoder (metadata.decoderConfig.description)
//     color        metadata.decoderConfig.colorSpace, so that nobody has to guess how the colours were turned into YUV; may be left out
//     samples      [{ data: Uint8Array, key, at }] as the encoder gives them; at: the number of the picture (another order than theirs is allowed: B-pictures)
//
// The list of the pictures (moov) stands before the pictures (mdat): who fetches the file can show it before all of it is there.

const text = (s) => Array.from(s, (c) => c.charCodeAt(0)), u16 = (...l) => l.flatMap((v) => [(v >> 8) & 255, v & 255]), u32 = (...l) => l.flatMap((v) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255]);
function box(name, ...parts) {
  const bytes = parts.map((p) => (p instanceof Uint8Array ? p : Uint8Array.from(p))), all = 8 + bytes.reduce((n, b) => n + b.length, 0), out = new Uint8Array(all);
  out.set(u32(all)); out.set(text(name), 4); let at = 8; for (const b of bytes) { out.set(b, at); at += b.length; }
  return out;
}
const full = (name, version, flags, ...parts) => box(name, [version, (flags >> 16) & 255, (flags >> 8) & 255, flags & 255], ...parts);
const UPRIGHT = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000); // (the picture as it is: not turned, not moved)
// the numbers of ISO/IEC 23001-8 for the names of WebCodecs
const PRIMARIES = { bt709: 1, bt470bg: 5, smpte170m: 6, bt2020: 9, smpte432: 12 }, TRANSFER = { bt709: 1, smpte170m: 6, linear: 8, 'iec61966-2-1': 13, pq: 16, hlg: 18 }, MATRIX = { rgb: 0, bt709: 1, bt470bg: 5, smpte170m: 6, 'bt2020-ncl': 9 };
const colours = (c) => (c && c.primaries && c.transfer && c.matrix ? [PRIMARIES[c.primaries] ?? 2, TRANSFER[c.transfer] ?? 2, MATRIX[c.matrix] ?? 2, c.fullRange ? 1 : 0] : null); // 2: not said

function entry({ width, height, codec, description, color }) {
  const c = colours(color), colr = c ? [box('colr', text('nclx'), u16(c[0], c[1], c[2]), [c[3] << 7])] : [], name = codec.slice(0, 4);
  const head = [...u32(0), ...u16(0, 1), ...u32(0, 0, 0, 0), ...u16(width, height), ...u32(0x480000, 0x480000, 0), ...u16(1), ...new Array(32).fill(0), ...u16(24, 0xffff)];
  if (name === 'avc1') { if (!description?.byteLength) throw new Error('H.264 without its avcC'); return box('avc1', head, box('avcC', ArrayBuffer.isView(description) ? new Uint8Array(description.buffer, description.byteOffset, description.byteLength) : new Uint8Array(description)), ...colr); }
  if (name === 'vp09') { const [, profile, level, depth] = codec.split('.').map(Number), [p, t, m, f] = c ?? [2, 2, 2, 0]; return box('vp09', head, full('vpcC', 1, 0, [profile, level, (depth << 4) | (1 << 1) | f, p, t, m], u16(0)), ...colr); }
  throw new Error(`no box for ${codec}`);
}

export function mp4({ width, height, fps, codec, description = null, color = null, samples }) {
  const n = samples.length, each = 1000, scale = Math.round(fps * each), last = n * each, late = Math.max(0, ...samples.map((s, i) => i - s.at)); // late: so many pictures the first one has to wait where they come in another order
  if (!n || !samples[0].key) throw new Error('a clip begins with a whole picture');
  const bytes = samples.reduce((s, x) => s + x.data.byteLength, 0), runs = []; // of equal delays
  for (let i = 0; i < n; i++) { const d = (samples[i].at - i + late) * each, r = runs[runs.length - 1]; if (r?.[1] === d) r[0]++; else runs.push([1, d]); }
  const keys = samples.flatMap((s, i) => (s.key ? [i + 1] : [])), ftyp = box('ftyp', text('isom'), u32(512), text(`isomiso2${codec.startsWith('avc1') ? 'avc1' : ''}mp41`));
  const moov = (from) => box('moov',
    full('mvhd', 0, 0, u32(0, 0, scale, last, 0x10000), u16(0x100, 0), u32(0, 0), UPRIGHT, u32(0, 0, 0, 0, 0, 0, 2)),
    box('trak',
      full('tkhd', 0, 3, u32(0, 0, 1, 0, last, 0, 0), u16(0, 0, 0, 0), UPRIGHT, u32(width * 65536, height * 65536)),
      ...(late ? [box('edts', full('elst', 0, 0, u32(1, last, late * each, 0x10000)))] : []),
      box('mdia',
        full('mdhd', 0, 0, u32(0, 0, scale, last), u16(0x55c4, 0)), // (no language)
        full('hdlr', 0, 0, u32(0), text('vide'), u32(0, 0, 0), text('Pictures'), [0]),
        box('minf', full('vmhd', 0, 1, u16(0, 0, 0, 0)), box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))),
          box('stbl',
            full('stsd', 0, 0, u32(1), entry({ width, height, codec, description, color })),
            full('stts', 0, 0, u32(1, n, each)),
            ...(late ? [full('ctts', 0, 0, u32(runs.length, ...runs.flat()))] : []),
            full('stss', 0, 0, u32(keys.length, ...keys)),
            full('stsc', 0, 0, u32(1, 1, n, 1)),
            full('stsz', 0, 0, u32(0, n, ...samples.map((s) => s.data.byteLength))),
            full('stco', 0, 0, u32(1, from)))))));
  const from = ftyp.length + moov(0).length + 8, list = moov(from), head = new Uint8Array(from); // (its length does not depend on what stands in it)
  head.set(ftyp); head.set(list, ftyp.length); head.set(u32(bytes + 8), from - 8); head.set(text('mdat'), from - 4);
  return [head, ...samples.map((s) => s.data)];
}

/**
 * A picture as every player and every app expects it: BT.709, in the limited range, three planes, the colours in half the size (I420). Left to themselves browsers
 * write whatever comes easiest to them (one the full range, another BT.601), and an app that does not look makes the clip pale or too dark. rgba: ImageData.data;
 * out: Uint8Array(width * height * 1.5), both sides even.
 */
export const YUV = { primaries: 'bt709', transfer: 'bt709', matrix: 'bt709', fullRange: false };
export function toYuv(rgba, width, height, out) {
  const all = width * height, half = width >> 1; let u = all, v = all + (all >> 2);
  for (let i = 0, k = 0; k < all; i += 4, k++) out[k] = (11966 * rgba[i] + 40254 * rgba[i + 1] + 4064 * rgba[i + 2] + 1081344) >> 16; // 65536 * 219/255 * (0.2126, 0.7152, 0.0722), + 16.5
  for (let y = 0; y < height; y += 2) for (let x = 0, a = y * width * 4, b = a + width * 4; x < half; x++, a += 8, b += 8) {
    const R = rgba[a] + rgba[a + 4] + rgba[b] + rgba[b + 4], G = rgba[a + 1] + rgba[a + 5] + rgba[b + 1] + rgba[b + 5], B = rgba[a + 2] + rgba[a + 6] + rgba[b + 2] + rgba[b + 6];
    out[u++] = (-6596 * R - 22189 * G + 28785 * B + 33685504) >> 18; out[v++] = (28785 * R - 26145 * G - 2640 * B + 33685504) >> 18; // (four pixels at once: / 4)
  }
  return out;
}
