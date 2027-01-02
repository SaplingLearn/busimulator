// The door of the admin page, and its files. Who may come in is Cloudflare Access's business (docs/crash-reports.md): it asks for the sign-in before a request gets here and leaves
// its word in ctx.access. Without that word nothing is answered, whatever was asked for: so the Worker is shut when Access is not switched on yet, or was switched off.
import { READS, WRITES } from './data.js';
import page from './page.html';
import css from './page.css';
import script from './page.js';
import font from '../../public/fonts/gabarito.woff2'; // (SIL Open Font License: public/fonts/gabarito-LICENSE.txt)

const HEADERS = {
  'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex, nofollow', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin', 'Cross-Origin-Resource-Policy': 'same-origin', 'Cross-Origin-Opener-Policy': 'same-origin',
  // (strangers wrote what the page shows: no script but its own file, and none of its lines can make markup out of a text)
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; require-trusted-types-for 'script'; trusted-types 'none'",
};
const say = (status, body, type = 'text/plain; charset=utf-8', more = {}) => new Response(body, { status, headers: { ...HEADERS, 'Content-Type': type, ...more } });
const json = (status, v) => say(status, JSON.stringify(v), 'application/json; charset=utf-8'), no = (status, error) => json(status, { error });
const ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="10" fill="#1b2634"/><g fill="#ffcf87"><rect x="8" y="17" width="4" height="7" rx="1.5"/><rect x="14" y="12" width="4" height="12" rx="1.5"/><rect x="20" y="8" width="4" height="16" rx="1.5"/></g></svg>';
const FILES = new Map([['/', [page, 'text/html; charset=utf-8']], ['/page.css', [css, 'text/css; charset=utf-8']], ['/page.js', [script, 'text/javascript; charset=utf-8']], ['/gabarito.woff2', [font, 'font/woff2']], ['/icon.svg', [ICON, 'image/svg+xml']]]);

/** A change comes from this page itself and is JSON: no other page can send that on a reader's behalf. */
async function change(request, url, env, name) {
  if (request.headers.get('Origin') !== url.origin) return no(403, 'Changes are made on this page only.');
  if (!/^application\/json\s*(;|$)/i.test(request.headers.get('Content-Type') ?? '')) return no(415, 'That is not JSON.');
  const body = await request.text(); let v = null; if (body.length > 2000) return no(413, 'That is too long.');
  try { v = JSON.parse(body); } catch { /* not JSON */ } if (!v || typeof v !== 'object') return no(400, 'That is not JSON.');
  const done = await WRITES[name](env.DB, v, Date.now()); return done ? json(200, { done: true }) : done === null ? no(404, 'That is not there any more.') : no(400, 'That cannot be set.');
}

export default {
  async fetch(request, env, ctx) {
    if (typeof ctx.access?.aud !== 'string' || !ctx.access.aud) return say(403, 'This page is private.'); // FIRST, before anything is looked at
    const url = new URL(request.url), file = FILES.get(url.pathname), name = url.pathname.startsWith('/api/') ? url.pathname.slice(5) : null, reads = request.method === 'GET' || request.method === 'HEAD';
    if (file) return reads ? say(200, request.method === 'HEAD' ? null : file[0], file[1]) : no(405, 'This is only read.');
    if (name === null) return no(404, 'There is nothing here.');
    if (name === 'me') { let who = null; try { who = await ctx.access.getIdentity(); } catch { /* (signed in all the same) */ } return json(200, { email: typeof who?.email === 'string' ? who.email : null }); }
    try {
      if (request.method === 'POST' && Object.hasOwn(WRITES, name)) return await change(request, url, env, name);
      if (!Object.hasOwn(READS, name)) return Object.hasOwn(WRITES, name) ? no(405, 'This is only changed.') : no(404, 'There is nothing here.');
      if (!reads) return no(405, 'This is only read.');
      const v = await READS[name](env.DB, url.searchParams, Date.now()); return v ? json(200, v) : no(404, 'That is not there any more.');
    } catch { return no(503, 'The database does not answer.'); } // (away, full, or enough read for today)
  },
};
