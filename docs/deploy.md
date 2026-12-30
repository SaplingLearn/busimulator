# Putting the game online

Address: https://campus.proto.boston (`routes` in `wrangler.jsonc`; Cloudflare account: Saplinglearn). The old address,
https://busim.saplinglearn.com, sends everybody on to the same page there.

The address hangs on both Cloudflare accounts, because the game is in one and the domain `proto.boston` in the other
(a plain CNAME between two accounts is refused, error 1014). If one of these is deleted, the address is down:

| Where | What |
|---|---|
| Saplinglearn, zone `saplinglearn.com`, DNS | `campus-origin`, AAAA `100::`, proxied: the fallback origin, a stand-in with nothing behind it |
| Saplinglearn, `saplinglearn.com`, SSL/TLS, Custom Hostnames | `campus.proto.boston` (Cloudflare for SaaS; renews the certificate) |
| Saplinglearn, `saplinglearn.com`, Rules, Redirect Rules | `busim.saplinglearn.com` to `campus.proto.boston`, path and query kept |
| Andres's account, zone `proto.boston`, DNS | `campus`, CNAME `campus-origin.saplinglearn.com`, DNS only (not proxied) |

The game is static files on Cloudflare Workers (`wrangler.jsonc`, no Worker script). Workers Builds makes and publishes it
on every push to `main`:

| Setting | Value |
|---|---|
| Repository | `SaplingLearn/busimulator`, production branch `main` |
| Build command | `npm run build` (about 2 min: it bakes the world and the street's close tier, neither is committed) |
| Deploy command | `npx wrangler deploy` |
| Worker name | `busimulator` (must match `name` in `wrangler.jsonc`) |

Two pages: `index.html` at `/` (the front page: pictures and a film from the game, `public/front/`) and `play.html` at `/play`
(the game). An old link into the game (`/?view=...`, `/?inside=...`) goes on to `/play` by itself; what apps hang on to a link
(`utm_source`, `fbclid`) does not. A wrong address answers 404 with `public/404.html`.

Seven more addresses are the game too, one for each stop: `/packards`, `/babcock`, `/amory`, `/bu-central`, `/bu-east`, `/blandford`, `/kenmore`
(`src/share-pages.js`). The build writes `play.html` once more for each as `dist/<stop>.html`, with its own title, description and link picture
(`tools/vite-share.mjs`), because a chat reads those from the path alone. Cloudflare serves `kenmore.html` at `/kenmore`, as it does `play.html` at `/play`;
nothing is set for it. So a file or folder in `public/` must not have the name of a stop. The link pictures (`public/share/`, `public/preview.jpg`; 1200 x 630,
under 140 kB, the credits on them) are made by `python tools/make_previews.py` and committed. Apps keep a picture and its words for days: to see a new one, ask with
the app's own checker, or hang `?1` on the link.

By hand, signed in with `npx wrangler login`: `npm run deploy`. To try it in Cloudflare's own runtime: `npm run preview:cloudflare`.

- `public/_headers`: names with a hash (`/assets`, `/world`) are asked for again each time as well (a 404 gets the same header, and in the seconds of a deploy a new page can meet one: kept for a day it locked a browser out); so is everything else, that is, asked for
  again and answered with 304 when unchanged. A big new file under a fixed name belongs in the second group.
- No file may be over 25 MiB (Cloudflare's limit). The largest are the buildings glb, `streets-close.bin` and `later.bin`, about 14 MB each.
- A first visit to `/play` loads about 62 MB, the front page about 5 MB. The `.bin` packs are gzipped by the bakes, so the host cannot make them smaller.
