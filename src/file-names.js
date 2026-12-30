/* global __FILE_NAMES__ */
// In the built game every file of public/models, data and interiors has a hash of its bytes in its name
// (tools/vite-world.mjs), so a page never gets another
// build's file: it gets none, and src/updated.js sees to it. The rest of the game asks for them by their plain names; fetch() is told the
// true ones here. Imported first by src/main.js and by each worker that fetches such a file. No file is renamed on the dev server.
import { gone } from './updated.js';

const NAMES = typeof __FILE_NAMES__ === 'undefined' ? null : __FILE_NAMES__;

/** 'https://.../models/a.bin?x' -> 'https://.../models/a.<hash>.bin?x'; anything else as it is. Pure. */
export function trueName(url, names = NAMES) {
  const m = names && /^(.*?)((?:models|data|interiors)\/[^?#]+)(.*)$/.exec(url), hash = m && names[m[2]];
  return hash ? m[1] + withHash(m[2], hash) + m[3] : url;
}
export const withHash = (name, hash) => name.replace(/(\.[^./]+)$/, `.${hash}$1`);

const ours = (url) => { try { const u = new URL(url, globalThis.location?.href); return u.origin === globalThis.location.origin && /^https?:/.test(u.protocol); } catch { return false; } };
/**
 * While the site is updated a file may be missing for some seconds, and a browser may have kept the 404. So an answer that is not ok is asked for
 * again, past what the browser keeps ({ cache: 'reload' }, which also replaces it), after each of these pauses (ms). Pure.
 */
export async function again(first, ask, pauses = [1000, 3000]) {
  let r = await first;
  for (const ms of pauses) { if (r.ok || (r.status !== 404 && r.status < 500)) break; await new Promise((ok) => { setTimeout(ok, ms); }); r = await ask(); }
  return r;
}

if (NAMES) {
  const real = globalThis.fetch;
  globalThis.fetch = (input, init) => {
    const url = String(input?.url ?? input), to = trueName(url);
    const ask = (how) => real.call(globalThis, to === url ? input : typeof input === 'object' && input.url ? new Request(to, input) : to, how), first = ask(init);
    if (!ours(to) || (init?.method ?? input?.method ?? 'GET') !== 'GET') return first;
    return again(first, () => ask({ ...init, cache: 'reload' })).then((r) => (r.status === 404 && to !== url && gone(to.split('/').pop()) ? new Promise(() => {}) : r)); // (the page goes: nobody needs an answer)
  };
}
