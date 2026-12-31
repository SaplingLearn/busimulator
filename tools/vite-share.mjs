// Vite plugin: the seven short addresses /packards ... /kenmore (src/share-pages.js). At the very end of a build dist/play.html, as it then is, is written
// once more for each stop as dist/<id>.html, with its own title, description, link picture and first picture; the scripts, styles and data are the same
// files. Cloudflare serves <id>.html at /<id>, as it serves play.html at /play. The dev server does the same in passing.
//
// Flat names, not folders like /at/kenmore: src/interiors.js asks for 'interiors/...' beside the page it is on.
import fs from 'node:fs';
import path from 'node:path';
import { SHARE, SITE } from '../src/share-pages.js';

const PAGE = 'play.html', safe = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const rowOf = (url = '') => { const id = /^\/([\w-]+)(?:[?#]|$)/.exec(url)?.[1]; return SHARE.find((r) => r.id === id) ?? null; };

/** The game's page for one stop. Pure. Throws where a line it changes is not there, or more than once: then a change of play.html needs one here. */
export function variant(html, row) {
  const once = (what, find, to) => { const n = html.match(new RegExp(find.source, 'g'))?.length ?? 0; if (n !== 1) throw new Error(`vite-share: ${what} stands ${n} times in ${PAGE}, not once`); html = html.replace(find, () => to); };
  const meta = (key, name, text) => once(name, new RegExp(`<meta ${key}="${name}" content="[^"]*" ?/?>`), `<meta ${key}="${name}" content="${safe(text)}" />`), title = `${row.name} · Proto Campus`;
  once('the page itself', /<html lang="en">/, `<html lang="en" data-start-from="${row.id}" data-start-at="${row.at}">`); // read by src/menu.js
  once('the title', /<title>[^<]*<\/title>/, `<title>${safe(title)}</title>`);
  meta('name', 'description', row.text); meta('property', 'og:title', title); meta('property', 'og:description', row.text);
  once('og:url', /\s*<meta property="og:url" content="[^"]*" ?\/?>/, ''); // (it would stand for every link to a spot here, without what is behind its question mark)
  meta('property', 'og:image', `${SITE}/share/${row.id}.jpg`); meta('property', 'og:image:alt', row.alt);
  if (!html.includes('/menu/campus.webp')) throw new Error(`vite-share: ${PAGE} has no /menu/campus.webp any more`);
  return html.replaceAll('/menu/campus.webp', `/front/${row.id}.webp`); // (asked for early, and shown)
}

export default function share() {
  let out = null, written = false;
  return {
    name: 'share', enforce: 'post',
    configResolved(c) { out = path.resolve(c.root, c.build.outDir); },
    configureServer(server) { server.middlewares.use((req, res, next) => { if (rowOf(req.url)) req.url = req.url.replace(/^\/[\w-]+/, `/${PAGE}`); next(); }); },
    transformIndexHtml(html, ctx) { const row = ctx.server ? rowOf(ctx.originalUrl) : null; return row ? variant(html, row) : html; },
    writeBundle() { written = true; },
    closeBundle: { order: 'post', sequential: true, handler() { // (last of all: whatever else changes the page has done it)
      if (!written) return; // the build has failed, and says so itself
      const html = fs.readFileSync(path.join(out, PAGE), 'utf8');
      for (const row of SHARE) fs.writeFileSync(path.join(out, `${row.id}.html`), variant(html, row));
    } },
  };
}
