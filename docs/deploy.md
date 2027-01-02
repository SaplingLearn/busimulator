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

One address of the site is not the game's: `/report` belongs to the Worker `busimulator-reports` (`server/reports/`, `docs/crash-reports.md`), published by hand.

The game is static files on Cloudflare Workers (`wrangler.jsonc`, no Worker script). Workers Builds makes and publishes it
on every push to `main`:

| Setting | Value |
|---|---|
| Repository | `SaplingLearn/busimulator`, production branch `main` |
| Build command | `npm run build` (about 2 min: it bakes the world and the street's close tier, neither is committed) |
| Deploy command | `npx wrangler deploy` |
| Worker name | `busimulator` (must match `name` in `wrangler.jsonc`) |

The game with its one menu is `play.html` at `/play`; `index.html` at `/` only leads there, with whatever the link carries. `about.html` at `/about` is the
page about the game (pictures and a film, `public/front/`), the front page until 30 December 2026. A wrong address answers 404 with `public/404.html`.

Seven more addresses are the game too, one for each stop: `/packards`, `/babcock`, `/amory`, `/bu-central`, `/bu-east`, `/blandford`, `/kenmore`
(`src/share-pages.js`). The build writes `play.html` once more for each as `dist/<stop>.html`, with its own title, description and link picture
(`tools/vite-share.mjs`), because a chat reads those from the path alone. Cloudflare serves `kenmore.html` at `/kenmore`, as it does `play.html` at `/play`;
nothing is set for it. So a file or folder in `public/` must not have the name of a stop. The link pictures (`public/share/`, `public/preview.jpg`; 1200 x 630,
under 140 kB, the credits on them) are made by `python tools/make_previews.py` and committed. Apps keep a picture and its words for days: to see a new one, ask with
the app's own checker, or hang `?1` on the link.

By hand, signed in with `npx wrangler login`: `npm run deploy`. To try it in Cloudflare's own runtime: `npm run preview:cloudflare`.

- `public/_headers`: names with a hash (`/assets`, `/world`) are asked for again each time as well (a 404 gets the same header, and in the seconds of a deploy a new page can meet one: kept for a day it locked a browser out); so is everything else, that is, asked for
  again and answered with 304 when unchanged. A big new file under a fixed name belongs in the second group.
- No file may be over 25 MiB (Cloudflare's limit). The largest are the buildings glb (15 MB, not asked for in the built game), `streets-close.bin` (9 MB) and the world's `detail.bin` (8 MB).
- A first visit to `/play` loads about 55 MB, 41 of them before the player is in; `/about` about 5 MB. The film behind the start menu comes on top, scene by scene (0.5 to 1.8 MB each, 11 MB for all nine), only while the menu is up. The `.bin` packs are gzipped by the bakes, so the host cannot make them smaller.

## What a first visit waits for

The close-up files of walls (5 MB) and street (9 MB) are drawn 18 to 80 m far and are asked for last, at the lowest priority
(`src/close-later.js`). On a quick line they are there before the first picture, and nothing is different. On a slow one the player
comes in without them, and the finest parts come out of the walls and the ground around them when the files are there, also while
they still read the menu. What of the street is solid, and what of it is seen from afar, is part of the baked world (`streets-head`),
so nobody walks through a post whose close-up is still on its way. A picture with a fixed camera (`?view`, `?t`) and `?bench` wait
for both, as ever.

## What an update costs who comes back

Every file of the game is called after a hash of its own bytes: scripts (`/assets`), models, data and insides, and the baked world
(`/world`, `src/world-files.js`). So an update costs its scripts (about 1 MB) and the files that really are other ones. The world is
cut into pieces for that: `first`, `near`, `detail`, and of the rest `river`, `life` (surface, ways, lanes), `vehicles`, `markings`
and `rest`. A bake gives the same bytes each time (on Cloudflare's builder as here); `node tools/test_world_names.mjs` bakes twice and
compares. A value of `baked()` that comes out differently each time would rename its file at every build: that test and
`tools/test_world.mjs` find it.

A new `baked()` value has to be entered nowhere: it lies in `rest`, or in `first` when `startFirst()` asks for it. Only
two kinds need a word in `PIECES` of `src/world-files.js`: one that `src/life-worker.js` reads goes into `life` (the worker opens no
other file; the test fails until it is there), and one of a megabyte or more deserves a piece of its own.
