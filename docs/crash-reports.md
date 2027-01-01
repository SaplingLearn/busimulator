# Crash reports

When the game breaks, freezes or is ended, it says so to our own server by itself. Nobody has to press anything. (Owner, 1 January 2027: on our own Cloudflare, automatic, for everybody who plays.)

## What is noticed

| Kind | What happened | How it is noticed | When it is sent |
|---|---|---|---|
| `error` | a fault nobody caught | `error`, `unhandledrejection` | at once, the same one once a visit |
| `start` | the game never began | the lines of script in `play.html` | at once |
| `graphics` | the browser took the graphics away | `webglcontextlost` | at once |
| `freeze` | the game's thread stands: 3 s, 6 s while loading | a worker that hears nothing from it any more | see "During a freeze" |
| `pictures` | the thread lives, no picture comes | the time since the last one | the same |
| `stall` | the worker stood too: the whole browser, or the computer | its own clock | when it goes on |
| `crash` | the page before this one never ended | a note in `localStorage` is still open, and no page holds its lock | at the next start |

A `crash` is a guess: who kills a page that hangs looks the same as a browser that died. What the graphics driver does cannot be seen from a page; the steps say what the game did just before.

## What is in a report

Version, browser and system in two words each, graphics chip as the browser names it, quality, pictures a second, size of the window, cores and memory as the browser says; on foot, in a car ..., the building or "outdoors",
x and z in metres, hour of the game's day; how far the loading was; the last 20 steps with their seconds; for a fault its lines of code.

Never in it: a name, an address of a computer, anything typed, what stands behind `?` or `#` in the page's address (an invitation stands there), the browser's whole line about itself, or a number that
lasts longer than one visit. The server counts how often an address asks, in memory, and writes it down nowhere. After 90 days a report is thrown away.

Settings, "Crash reports" switches it off: then nothing is sent and nothing noted.

## Where it is

| | |
|---|---|
| `src/crash-watch.js` | the page's side: `crash.step('...')` for something worth knowing, `crash.ask(fn)` where he is, `crash.know({...})` what stays |
| `src/crash-rules.js` | when a freeze is one; what is cleaned out of a text. Pure |
| `src/crash-watch-worker.js` | looks while the game stands |
| `server/reports/` | the Worker behind `campus.proto.boston/report` and its database (D1 `busimulator-reports`); a `wrangler.jsonc` of its own: no push publishes it |
| `tools/reports.mjs` | reads them |
| `tools/vite-stamp.mjs` | writes the version into every page |

Tests: `node tools/test_crash_watch.mjs`, `node tools/test_reports_server.mjs`.

Only the real site sends. A copy on a computer does with `?reports=1`, to `/report` of its own server.
