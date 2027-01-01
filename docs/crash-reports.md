# Crash reports, bug reports, counting

When the game breaks, freezes or is ended, it says so to our own server by itself. Nobody has to press anything. (Owner, 1 January 2027: on our own Cloudflare, automatic, for everybody who plays.)

## What is noticed

| Kind | What happened | How it is noticed | When it is sent |
|---|---|---|---|
| `error` | a fault nobody caught | `error`, `unhandledrejection` | at once, the same one once a visit, and once more when it came a hundred times |
| `start` | the game never began | the lines of script in `play.html` | at once |
| `graphics` | the browser took the graphics away | `webglcontextlost` | at once |
| `freeze` | the game's thread stands: 3 s, 6 s while loading | a worker that hears nothing from it any more | while it still stands (a worker's `fetch` gets out of Firefox and Chromium then, measured; Safari is not known), and again when it is over |
| `pictures` | the thread lives, no picture comes | the time since the last one | the same |
| `stall` | the worker stood too: the whole browser, or the computer | its own clock | when it goes on |
| `crash` | the page before this one never ended | a note in `localStorage` is still open, and no page holds its lock | at the next start |

A `crash` is a guess: who kills a page that hangs looks the same as a browser that died. What the graphics driver does cannot be seen from a page; the steps say what the game did just before. A computer put to sleep for less than 90 seconds can look like a `stall`. What follows within 5 seconds of a freeze belongs to it (`over`: it went on at least once).

## What is in a report

Version, browser and system in two words each, graphics chip as the browser names it, quality, pictures a second, size of the window, cores and memory as the browser says; on foot, in a car ..., the building or "outdoors",
x and z in metres, hour of the game's day; how far the loading was; the last 20 steps with their seconds; for a fault its lines of code.

Never in it: a name, an address of a computer, anything typed (but for a bug report: that is what somebody wrote), what stands behind `?` or `#` in the page's address (an invitation stands there), the browser's whole line about itself, or a number that
lasts longer than one visit. The server counts how often an address asks, in memory, and writes it down nowhere. After 90 days a report is thrown away.

Settings, "Reports" switches it off, the counting too: then nothing is sent and nothing noted.

## Counting

`src/count-me.js` says `here` at the start and every two minutes while the page is in sight. Nobody gets a number that outlives a visit: the browser itself keeps the last day it was counted, and only says "the first time today", "this month", "ever".
So the players of a day are its visits with "first today". Somebody with two browsers counts twice; who clears his browser is new again; a browser that keeps nothing counts as a visit, never as a player.
Ten minutes out of sight end a visit, and so does midnight in Boston. After 90 days the visits are thrown away; the sums of each day stay (`daily`). Browsers run by a program carry `bot` and are left out.

## Bug reports

Menu, "Report a bug" (in the settings too): `src/bug-form.js`. Sent because somebody presses Send, so the switch does not matter. With the words go the same things as with a crash, and how to reach the person only if they write it. Kept for a year.

## The dashboard

`server/admin/`, the Worker `busimulator-admin` at `campus-admin.saplinglearn.com`: who plays, crashes, bugs. It stands behind Cloudflare Access, and answers nothing at all to a request that did not come through it. The public Worker can only take in, never read out.

## Where it is

| | |
|---|---|
| `src/crash-watch.js` | the page's side: `crash.step('...')` for something worth knowing, `crash.ask(fn)` where he is, `crash.know({...})` what stays |
| `src/crash-rules.js` | when a freeze is one; what is cleaned out of a text. Pure |
| `src/crash-watch-worker.js` | looks while the game stands |
| `server/reports/` | the Worker behind `campus.proto.boston/report` and its database (D1 `busimulator-reports`); a `wrangler.jsonc` of its own: no push publishes it |
| `server/admin/` | the dashboard, a Worker of its own |
| `tools/reports.mjs` | reads the crashes from the command line |
| `tools/vite-stamp.mjs` | writes the version into every page |

Tests: `node tools/test_crash_watch.mjs`, `test_count_me.mjs`, `test_reports_server.mjs`, `test_admin_server.mjs`. After a change of `server/`: `npm run reports:schema`, `reports:deploy`, `admin:deploy`, in this order.

Only the real site sends. A copy on a computer does with `?reports=1`, to `/report` of its own server.
