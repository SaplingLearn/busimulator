# What lies over the game

One look (chosen on 30 December 2026): words on the picture, the light turned down behind them. No boxes, no sharp edges, no frames, no lines, no blur. All measures
and colours are in `src/ui.css`, which `play.html` links before anything else; the menu's own rules are in `play.html`, the map's in `src/overview.css`, the lift's in
`src/lift-panel.css`. the progress and its notice (`#found`) in `src/passport-book.css`. Only the page about the game (`about.html`) and `public/404.html` still use Overpass.

## Names in `src/ui.css`

| Name | What |
|---|---|
| `--ui-font` | Gabarito (`public/fonts/gabarito.woff2`, OFL). Another one: the `@font-face` there, this name, the preload in `play.html` |
| `--ui-em` | the one measure, from the smaller of width and height: 15 to 28 px, 14 under 700 px of height, 13 under 520 |
| `--ui-left`, `--ui-top`, `--ui-width` | where every page begins, and how wide its words may be |
| `--ui-line`, `--ui-gap`, `--ui-group` | gaps: between lines of a list, between things side by side, between groups. Closer in low windows |
| `--ui-dark` | the evening blue the light is turned down with, as `r, g, b`: `rgba(var(--ui-dark), .84)` |
| `--ui-sheet` | a soft plate for what lies on the picture alone (hint, speech, errand line, notice, map signs) |
| `--ui-ink`, `--ui-quiet` | words; second words and what is not chosen |
| `--ui-soft` | a key, the line of a slider, the plate of what is chosen or under the mouse |
| `--ui-play`, `--ui-play-ink` | the one button that goes on (Play, Go there, Reload), and the chosen floor in the lift |
| `--ui-warm`, `--ui-leaf` | lamplight: something is on or new; green: yours already, or the way there |
| `--ui-round`, `--ui-round-in` | corners of a plate; of a key in it, always smaller. A button is round to half its height |
| `--ui-time`, `--ui-ease` | motion, only as an answer to what one does; 0 for who wants none |

## A page

- `font: 500 var(--ui-em)/1.3 var(--ui-font)` on the outermost element, everything inside in `em`. No `vw` or `vh` of its own.
- It begins at `left: var(--ui-left); top: var(--ui-top)`; its title is 2.6em, 700, line height 1.05, letters -.02em; then `--ui-group`, then the groups. Nothing jumps from page to page.
- A group has a small bold heading (1em, 700) and quiet lines. Sizes: 3.7em the name of the game, 2.6em a title, 1.75em what one is most likely to want, 1em the rest, .92em a note.
- Chosen in a list: white and bold, with a dot of .5em in the margin. Chosen among words side by side: white and bold on `--ui-soft`.
- "Back" with the key Esc stands below the page, never above.
- The side behind the words is darkened by `.shade`: measured in em, so that it reaches as far as they do. Quiet words need .7 of `--ui-dark` or more behind them to hold 4.5:1 over
  a white wall, a white key or chosen word on `--ui-soft` as well. A page wider than 29em (the progress) has its own, `.dark`: `--reach` is how far its words go, .7 there, then out over 30em.
- The bottom: Play, or how far the loading is, at the right; the credits at the left (`--credits` is how high they are, `--lines` how many lines they may take).
- Words: sentence case, never all capitals.
- Keys: what opens over the game takes Tab and Esc itself, keeps the focus inside and gives it back.
- Something with `display` of its own and `hidden` in the page needs a rule for `[hidden]`, or an empty plate stays on the picture.

## Adding

- Settings: one more `<fieldset class="group"><legend>Name</legend>` in `#menu-set .body` of `play.html`; a slider is `<label class="slide">Name<input type="range"></label>`, a switch
  `<div class="slide"><span id="x">Name</span><button class="switch" role="switch" aria-checked="true" aria-labelledby="x"><i></i><span data-state>on</span></button></div>`.
- What needs the campus loaded again (the season, `src/season-choice.js`): the choice is kept at once, a button `.go` beside it loads. Not at the change itself, for with the arrow keys one goes through
  every choice on the way to the last. `comeBack()` of `src/let-go.js` keeps the place, and the hour if it is told.
- Sound off, on: every button with `data-sound` turns it and shows it (start screen, menu in the game, settings), like X; `src/sound-settings.js` keeps them the same.
- A short word over the game: `#notice` (`.on` while it shows), as for X. The menu hides it; `sayOver()` of `src/here.js` shows one over the menu as well ("Link copied").
- Something to give away (a link): `passOn()` of `src/here.js`: a phone's own share sheet, else a copy, else the page's address becomes the link. Only while a click is being answered.
- A page of the progress: its words and their order in `src/passport-pages.js`, a function of the same name under `draw` in `src/passport-book.js`; everything one can stand on has a `data-key`, then the arrows find it. The lens moves over by `ASIDE`, so that the player stands beside the words.
- Progress: `openProgress()` in `src/main.js` is the one place that opens it; it returns `{ isOpen, through }` (through: left with Tab, past the menu into the game).
- Check: `node tools/menu_keys.mjs [folder for pictures]`: keys, focus, nothing cut off or over something else in 17 windows, contrast of every word over white.

## Fingers

`src/touch.js`, `src/touch.css`. There from the start where fingers are all there is, elsewhere from the first touch on; a key or a mouse that moves sends it away.
While it is there `body` has the class `touch`.

- The left 45 % of the picture is for the thumb that walks; any other finger on the picture looks, two of them zoom. While nobody looks, the view turns after a stick held to the side.
- A new thing one can do with E, R or F needs nothing of its own: give its hint the usual form, `E · open the door`, parts apart by ` · `, and it becomes a button that presses the key.
  `hold E: ...` becomes a button to hold. Words without a key stay words. `tools/test_touch.mjs` reads every such line in the source and fails if a key's name is left in what a finger sees.
- Something that lies over the game and takes its own clicks stands above `#touch` (z-index 2). While the menu, the view from above or the progress is open the layer is away and lets go of everything held.
- Right below is for buttons, left below for the stick: nothing else goes there under `body.touch`. Nothing one taps is smaller than 44 px.
- Keys drawn in a `kbd` are left out there. A text with two versions: `data-mouse` and `data-fingers` in `play.html`.

## The first steps

`src/first-steps.js`, `src/first-steps.css`. Whoever is new is told one thing at a time, in `#steps`, where the hint for E stands and above it while there is one: walk, look around, run, the bike
close by, something to do near. A line goes by being done, else after 40 s; what was done before its turn is never said. The time of a line stands still while it cannot be seen (the menu,
the view from above, the progress, somebody who speaks) and while nobody has moved yet. After five minutes, or with the first errand, it is over.

- Who comes back sees "Three new things today" for 7 s, once a day, while all three are open, and else nothing. Known are the last lines (`busimulator.first-steps` in localStorage) and the
  passport: whoever has a mark in it was here before.
- A line: one more in `LINES` (words; a key in `{ }`; a second one for fingers, without keys) and one in `PLAN` (when it can be said, when it is done). At most 60 letters.
- The switch "First steps" in the settings ends them for good; turned on again, they begin anew.
- Something to do near is looked up, not listed: somebody with an errand, a goal of today with a place, else a place without a stamp, each only while it is open (`nearThing`).
- A new start in `PLACES` (`src/menu.js`) needs a line in `SPOT` of `src/start-bikes.js`: where its bike stands. The test walks there, gets on and rides away.
