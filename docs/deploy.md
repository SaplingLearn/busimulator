# Putting the game online

Address: https://busim.saplinglearn.com (`routes` in `wrangler.jsonc`; Cloudflare account: Saplinglearn).

The game is static files on Cloudflare Workers (`wrangler.jsonc`, no Worker script). Workers Builds makes and publishes it
on every push to `main`:

| Setting | Value |
|---|---|
| Repository | `SaplingLearn/busimulator`, production branch `main` |
| Build command | `npm run build` (about 2 min: it bakes the world and the street's close tier, neither is committed) |
| Deploy command | `npx wrangler deploy` |
| Worker name | `busimulator` (must match `name` in `wrangler.jsonc`) |

Two pages: `index.html` at `/` (the front page: pictures and a film from the game, `public/front/`) and `play.html` at `/play`
(the game). An old link into the game (`/?view=...`, `/?inside=...`) goes on to `/play` by itself.

By hand, signed in with `npx wrangler login`: `npm run deploy`. To try it in Cloudflare's own runtime: `npm run preview:cloudflare`.

- `public/_headers`: names with a hash (`/assets`, `/world`) are kept by the browser for a year; everything else is asked for
  again and answered with 304 when unchanged. A big new file under a fixed name belongs in the second group.
- No file may be over 25 MiB (Cloudflare's limit). The largest are the buildings glb, `streets-close.bin` and `later.bin`, about 14 MB each.
- A first visit to `/play` loads about 56 MB, the front page about 5 MB. The `.bin` packs are gzipped by the bakes, so the host cannot make them smaller.
