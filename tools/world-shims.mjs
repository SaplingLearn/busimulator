// The few browser things that the game's modules touch while they build the world, for node: fetch of
// files of public/, a canvas to paint on. Import it before the game. Every file that is read, or asked
// for and missing, is noted in `files`: tools/vite-world.mjs decides by them whether a bake is stale.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = path.join(ROOT, 'public');
/** Path from the root of the project -> hash of what was read, or 'missing'. */
export const files = {};
export const hashOf = (bytes) => (bytes ? crypto.createHash('sha1').update(bytes).digest('hex') : 'missing');

/** A file of public/, or null. */
export function read(rel) {
  const f = path.join(PUBLIC, rel);
  if (!f.startsWith(PUBLIC)) throw new Error(`outside public/: ${rel}`);
  const bytes = fs.existsSync(f) ? fs.readFileSync(f) : null;
  files[path.relative(ROOT, f)] = hashOf(bytes);
  return bytes;
}
export function installShims() {
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (/^[a-z]+:\/\//i.test(u)) throw new Error(`the bake has no network: ${u}`);
    const b = read(decodeURIComponent(u.split('?')[0]));
    return b ? new Response(b) : new Response('', { status: 404 });
  };
  // any property, any call: what a 2D canvas context is to code that only paints a texture
  const anything = () => new Proxy(function () {}, {
    get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : k === 'data' ? new Uint8ClampedArray(4) : anything()),
    apply: () => anything(), set: () => true,
  });
  const element = () => ({ width: 1, height: 1, style: {}, getContext: () => anything(), addEventListener() {}, toDataURL: () => '' });
  globalThis.document ??= { createElement: element, getElementById: () => null, addEventListener() {} };
}
