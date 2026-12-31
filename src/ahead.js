// The page about the game (about.html) fetches the first files of the game while somebody reads it, so that /play finds them in the browser's
// store: the game's own scripts (their names stand in play.html) and the world's first two files. One after the other, at the
// lowest priority, and not on a line that is slow or paid by the byte. The far files stay: who only reads never needs them.
import { NAMED, worldFile } from './world-files.js';

const FILES = NAMED ? ['first.bin', 'atlas.png', 'near.bin'].map((name) => worldFile(name)) : []; // (none on the dev server, where they change)

export const mayAhead = (line) => !line?.saveData && (!line?.effectiveType || line.effectiveType === '4g');

/** The names of what was fetched. `files`: the world's, after the scripts. */
export async function fetchAhead({ get = fetch, line = globalThis.navigator?.connection, files = FILES, base = '/' } = {}) {
  const got = [];
  if (!files.length || !mayAhead(line)) return got;
  try {
    const page = await (await get(`${base}play`, { priority: 'low' })).text(), scripts = [...new Set([...page.matchAll(/(?:src|href)="([^"]*\/assets\/[^"]+\.(?:js|css))"/g)].map((m) => m[1]))];
    for (const url of [...scripts, ...files]) {
      if (!mayAhead(line)) break; // it may have changed by now
      const r = await get(url, { priority: 'low' }); if (!r.ok) break;
      await r.arrayBuffer(); got.push(url); // to its end, or the browser does not keep it
    }
  } catch { /* the game fetches what is missing */ }
  return got;
}
