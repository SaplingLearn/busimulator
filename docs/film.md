# Film mode: clips of ten seconds, upright

`/play?film=lights` makes a clip for a phone's screen: 1080 x 1920, ten seconds, 30 pictures a second, no interface, the credits in the
picture. It is found by its address only (it is not in the menu): it is a tool for whoever shows the campus to others.

| In the address | What it does |
|---|---|
| `film=lights`, `plaza`, `bend`, `books`, `landing`, `shower` | the shot; a word nobody knows begins with the first one |
| `season=summer`, `autumn`, `winter`, `spring` | the same shot in another season: the lens goes exactly the same way, so two clips can be cut into each other |
| `when=16:30`, `to=20` | other hours; only `when`: the clock stands still |
| `day=5`, `rain=0` to `1` | which day (0 a Sunday), how much falls (in winter: snow) |
| `film=spot&spot=...` | from the place a link of the menu leads to ("Copy link to this spot"): put `film=spot&` behind its `?` |
| `rate=60`, `seconds=5`, `width=540` | more pictures a second, a shorter clip (30 at most), a smaller one for a trial |
| `quality=high` | where the graphics card has too little memory for the usual `ultra` (phones begin with `medium`) |

One chooses the shot, sees it in a small picture (its clouds come later than in the clip), and presses "Draw the clip". How long that takes
depends on the graphics card; the page says how much is left, and a slow computer's clip is just as smooth. The page may not be closed
meanwhile. Then the clip plays there, with "Save" and (where the browser can share files) "Share" beside it. Sound is added in the app.

## How it works

- `src/film.js` stands where the bench does (`bench` in `src/main.js`), so the frame loop is the usual one. While it draws, `hold()` keeps the page's
  two clocks, `requestAnimationFrame` and `performance.now`, and calls the loop itself: a thirtieth of a second passes with every picture, however long that took.
  Afterwards they go on from where the film came to, never back.
- Before the first picture the finest walls and streets come in, and 45 pictures pass so that rain, wet ground and people are where they belong.
  The clock's seconds are the same in every clip of a shot (`SECONDS`), so its trams, signals and wind are too.
- The hours of a day pass in ten seconds, faster than the game makes clouds: a whole new sky comes every 12 pictures, and the one before goes over into it (`lapse()`).
- Each picture is copied in the task that drew it, gets the credits (`CREDITS` of `src/photo-card.js`, on every picture, no switch), and goes to the browser's own
  encoder (WebCodecs). `src/film-mp4.js` writes the file. H.264 first; VP9 only where there is no H.264, and the page says so: some apps do not take it.
  Nothing leaves the computer.
- The credits stand under the upper 14 % and the name at the end above the lower 35 %, because the apps lay their own words there.
- The player is not to be seen, but they walk along under the lens: people make room for them.

## A new shot

A row in `SHOTS` of `src/film-path.js`: the points the lens passes (x, metres over the ground, z), what it looks at, the hours. `tools/test_film.mjs <shot>` flies it
through the true world: no nearer than 0.6 m to anything, over no road and no rails, at most 2 m/s and 20 degrees a second, the clock never back. Two things are in no clip, and the
test looks for them: the sign over Kenmore (the owner has not decided; in film mode its letters are not there at all) and the seal in the plaza's paving (the lens looks over it).

`node tools/shoot_film.cjs <port> <out.mp4> <shot> ['&season=winter']` makes the same clip from the command line through ffmpeg.
