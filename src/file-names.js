/* global __FILE_NAMES__ */
// In the built game every file of public/models, data and interiors has a hash of its bytes in its name
// (tools/vite-world.mjs), so a browser may keep it and need not ask again at each visit (public/_headers), and a page never
// gets another build's file: it gets none. The rest of the game asks for them by their plain names; fetch() is told the
// true ones here. Imported first by src/main.js and by each worker that fetches such a file. No file is renamed on the dev server.
import { gone } from './updated.js';

const NAMES = typeof __FILE_NAMES__ === 'undefined' ? null : __FILE_NAMES__;

/** 'https://.../models/a.bin?x' -> 'https://.../models/a.<hash>.bin?x'; anything else as it is. Pure. */
export function trueName(url, names = NAMES) {
  const m = names && /^(.*?)((?:models|data|interiors)\/[^?#]+)(.*)$/.exec(url), hash = m && names[m[2]];
  return hash ? m[1] + withHash(m[2], hash) + m[3] : url;
}
export const withHash = (name, hash) => name.replace(/(\.[^./]+)$/, `.${hash}$1`);

if (NAMES) {
  const real = globalThis.fetch;
  globalThis.fetch = (input, init) => {
    const url = String(input?.url ?? input), to = trueName(url);
    const answer = real.call(globalThis, to === url ? input : typeof input === 'object' && input.url ? new Request(to, input) : to, init);
    return to === url ? answer : answer.then((r) => (r.status === 404 && gone(to.split('/').pop()) ? new Promise(() => {}) : r)); // (the page goes: nobody needs an answer)
  };
}
