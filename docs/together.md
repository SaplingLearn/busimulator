# Walking with a friend

One sends a link, the other opens it and stands beside them: the same campus, the same hour, a name over each head. Up to eight. They wave, sit, ride, say one of eight phrases and find each
other again. Nobody meets a stranger: whoever has the link is in, nobody else.

**It is switched off.** `WHERE` in `src/together/where.js` is `null`: the menu does not speak of it, nothing of it is fetched, the crowd has no places for friends. It needs a little server, and
whether that goes online is for the owners to decide ("Going live", below).

## Trying it on this computer

| | |
|---|---|
| Two windows through the real code of the server | `npm run together:serve`, beside it `npm run dev`, then `/play?together=ws://localhost:8787`, menu, "Walk with a friend", "Copy the link"; open that link in another window |
| Two tabs without a server | `?together=tabs`: the first tab runs the room (`src/together/tabs.js`) |
| Alone | `?together=echo#with=bcdfg23456`: oneself, three seconds ago (`echo.js`) |

`?together=` works in the development server only and takes no address but localhost. `tools/together_serve.mjs` listens on 127.0.0.1 only. Behind a hand-made WebSocket it runs `server/together/worker.js`
and `campus.js`, the very files that would be published, with stand-ins for what Cloudflare gives them (`tools/together_cloud.mjs`). **It does not prove Cloudflare's own runtime**: falling asleep
and waking by itself, its limits, its bill, real lines between far places, many addresses at once. `npm run together:dev` runs them in Cloudflare's own simulator, once wrangler is installed.

## What one sees of the others

- Where they walk, run, sit, ride, what they wear, their bike, their gestures, and the phrases they choose. About half a second late: who walks side by side sees the friend about a metre behind.
- In a building, a car, a trolley, a rowing boat or the air nothing of them is drawn. A line at the right edge says so: name, arrow, metres, "in a building".
- **What is not shared:** cars, walkers, trolleys, events, the season and the weather are each one's own. So a friend may stand where a car passes on this screen: he is not drawn for that moment. He is
  no body: one walks through him, nobody falls over him; only where he sits nobody else can sit down, and whoever of this screen's own people sits on that seat is not drawn meanwhile. Who falls on his own
  screen stands on the others'.
- **The hour and the weekday are the same for all.** Whoever turns them (`[`, `]`, `\`, the menu) turns them for all. Skipping the wait for the trolley at Kenmore does not.
- The arrow points as the crow flies. Where a road or the tracks lie between it says "on the other side", and never that one should go.
- Names come from the server's list, phrases are numbers (`src/together/names.js`). Nobody can type anything; what is unknown is dropped. "Hide" takes away body, name and words of one person.
- No name and no phrase gets into a picture: they are elements of the page, and hidden in photo mode.

## What is kept

Nothing. The server holds who is in which group in its memory (and, for its sleeps, on the open lines), until the line is shut; it writes no log. The code of a group stands behind the `#` of the link,
which no browser sends to any server, and goes over the line in the first message, never in an address. In the browser: the code in the page's own address and, with the name, in the tab's history, so that a page
loaded again comes back to the same group under the same name. Cloudflare sees the addresses of the computers, as it does for the page itself; the players do not see each other's.

## How it works

| File | What |
|---|---|
| `src/together/wire.js` | the messages, a few bytes each (a place: 20); `LONGEST`. `PROTOCOL` goes up when they change; `VERSION` in `looks.js` changes by itself with the lists of clothes: two versions of the game do not walk together, both are told to load the page again |
| `names.js`, `looks.js` | names, phrases; clothes and bike as numbers into the game's lists |
| `room.js` | who is told what: the same in the server, in two tabs and in the tests. Limits: `ROOM` |
| `smooth.js` | when a place is sent (`createKnots`: about four a second while moving, one in five seconds while standing), and how the walk is put together again (`createSmooth`) |
| `others.js` | friends as people of the crowd and bikes of the cyclists (`people.others`): no draw call of their own, as for anybody who stands there; each of them about 15,000 triangles while he is near |
| `index.js` | the running thing: sends, hears, the hour, the hidden window |
| `line.js`, `tabs.js`, `echo.js` | the line: a WebSocket (again after 2, 5, 15, 60 s, then it says so once), two tabs, an echo |
| `start.js`, `page.js`, `tags.js`, `arrive.js`, `together.css` | what has to do with the page: the menu, names and arrows, where a guest arrives, what is said |
| `where.js` | the address of the server; the only one of these files that everybody has |
| `server/together/` | the server: `worker.js` (the door), `campus.js` (one Durable Object for all groups), its own `wrangler.jsonc` |

- **A pose, a gesture:** its name at the end of `POSES` in `wire.js`, once `src/poses.js` has it. A game that does not know it shows somebody who stands.
- **A phrase:** at the end of `PHRASES`. **A name:** at the end of its list, and `PROTOCOL` one up: the number of a name depends on how many there are.
- A window that is hidden says "here I am" every five seconds, for five minutes; then the line is given up, and taken up again when somebody looks. Somebody is gone when the server says so, or after 20 s without a word.
- A line that breaks and is back within six seconds is not noticed: the friends stand still and go on.
- Tests: `node --expose-gc tools/test_together.mjs` (messages, room, smoothness with bad lines), `tools/test_together_world.mjs` (the game's own player seen by another), `tools/test_together_server.mjs`,
  `tools/test_together_page.mjs`; by hand `node tools/together_load.mjs 100 5` (100 walkers in 25 groups).

## Going live, for the owners

To decide first: whether, in which Cloudflare account (on the free plan its requests count together with those of the other Workers there), under which address, and what is said to players under 18.
Friends only, as it is, needs nobody who watches.

1. Install wrangler (`npm install`) and try it in Cloudflare's own runtime: `npm run together:dev`, then the two windows from above. This has not been done yet.
2. In `server/together/wrangler.jsonc`: `ORIGINS` are the pages that may ask, as `https://campus.proto.boston`. Add `"routes": [{ "pattern": "together.saplinglearn.com", "custom_domain": true }]` for an address of its own.
   Without one it has `busimulator-together.<account>.workers.dev`.
3. `npx wrangler deploy -c server/together/wrangler.jsonc`, by hand. A push to `main` never publishes it: that only does what the `wrangler.jsonc` in the root says.
4. On a paid plan a flood of connections costs money. In the zone of the address: Security, a rate limiting rule for `/v1/join`, for instance 20 a minute from one address; and a notice by mail when the bill passes a sum.
   On the free plan there is no bill: when the day's requests are used up groups stop until midnight UTC, and the game goes on without them.
5. `WHERE` in `src/together/where.js`: `'wss://together.saplinglearn.com'`, without a path. Set a line about it in the README, and in "About the game" ("What we keep"): what others see, and that nothing is kept.
6. Build, push, then two real computers, one of them a phone on mobile data.

**Switching it off.** At once, for everybody: `OPEN` to `"0"` in Cloudflare's own page (Workers, busimulator-together, Settings, Variables), or `--var OPEN:0` at the deploy. New connections are refused and the groups that are
open end with it, because a deploy shuts every line; the game says "The connection is gone. You walk alone." For good: `WHERE` back to `null`, and the entry leaves the menu with the next push.

## What it costs

Cloudflare's prices of 30 December 2026. Free: 100,000 requests and 13,000 GB-s a day. Paid: 5 dollars a month with a million requests and 400,000 GB-s in it, then 0.15 and 12.50 dollars a million. Twenty
messages that come in count as one request, those that go out are free. All groups are in one object, because one that is awake all day takes 11,059 GB-s, which is always within the free part; one
object for each group would cost far more. It is awake as long as anybody walks with anybody (somebody says something every five seconds).

| | At four messages a second |
|---|---|
| 100 players a day, 20 minutes each | free |
| about 690 players a day | the end of the free plan |
| 1000 players a day | 5.50 dollars a month |
| 100 at the same time, day and night | 10 dollars |
| 1000 at the same time, day and night (ten objects: `campus-1` in `worker.js` would have to become ten) | 88 dollars |

Measured here: 3.9 messages a second from each of 100 walkers who never rest. One object takes 120 lines (`CAMPUS.lines`); before anybody is told that it is full, whoever has gone silent in any group makes room. Somebody who keeps 120 lines talking could still fill it: that is what the
rate limiting rule above is for.
