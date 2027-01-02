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
  `hold E: ...` becomes a button to hold. `Space` works the same way, and the thumb that holds that one also turns the view (the shot in the arena). Words without a key stay words. `tools/test_touch.mjs` reads every such line in the source and fails if a key's name is left in what a finger sees.
- Something that lies over the game and takes its own clicks stands above `#touch` (z-index 2). While the menu, the view from above or the progress is open the layer is away and lets go of everything held.
- Right below is for buttons, left below for the stick: nothing else goes there under `body.touch`. Nothing one taps is smaller than 44 px.
- Keys drawn in a `kbd` are left out there. A text with two versions: `data-mouse` and `data-fingers` in `play.html`.

## A gamepad

`src/gamepad.js`, made beside the touch layer. Nothing is asked before the browser reports a pad (at the first press of a button), then once a picture. Only pads with the mapping "standard".

- It is not a second way to play: the sticks go the way a thumb goes (`player.steer`, `turn`, `zoomBy`, `hold`), a button is the key that does the same. **What offers itself with E works by itself.**

| | In the game | Over a page |
|---|---|---|
| Left stick; pushed in | walk, ride, steer; run | from thing to thing, as the arrow keys; on the map and in photo mode it moves the picture |
| Right stick; pushed in | look; through your own eyes | photo mode: turns the lens |
| Triggers | gas and brake (car, bike), up and down (air), run (on foot) | |
| Lowest, right, left, upper button (A B X Y) | E; F; R, at the wheel Space; M | Enter; Esc; photo mode: X hides the buttons |
| Cross | left, right: along the gestures, A takes one; up, down: floors in a lift | the arrow keys |
| Shoulders; the two in the middle | farther, closer; progress, menu | map, photo mode: farther, closer |

- What a browser does by itself for a real key and not for one made here (press the button in focus, move a slider, choose the next word) is done in `native()`. A page that takes its keys with `preventDefault` is left alone.
- On the map a ring marks the middle of the picture: A takes what lies there, or nearest to it (`overview.pick`), then goes along the card.
- `body.pad`: it is in hand just now; the line at the foot names its buttons then (`padHint`, `player.hintWords`), the first steps too. A key, a click, a finger: gone, until the pad is used again. `body.has-pad`: one is connected; its lines in Controls show. Element with `data-pad="a"`: gets the name of that button.
- Pulled out, another window, a page that opens: everything held is let go of. `node tools/test_gamepad.mjs`

## Gestures

`src/gestures.js` (what the player does), `src/wave-back.js` (who answers), `src/gesture-row.js` and `.css` (what is shown). Keys 1 to 6: wave, clap, cheer, point, look at the phone, sit down on the
ground. The menu tells the keys. G shows the six in a row at the foot for 4 s; with fingers a small button with a hand does the same, above the button of the hint. The row never comes by itself.

- On foot and standing only. A step ends a gesture before a foot moves; the phone and sitting last until then, or until the same key once more. The body turns to whoever is greeted, and pointing goes where one looks.
- A wave, clap or cheer is seen once, by those who stand within 10 m, before the player or in the middle of the picture: one to four turn round after 0.4 to 1.2 s and do the same, and nobody does so
  again within 20 s. Not those who walk, stand on a road, have a cup or a case in the hand, look the other way (a wave is not heard) or have a part in an encounter. Numbers: `BACK`.
- One of them says "hey"; once a minute it is a short line instead, from `LINES`, never while somebody else is speaking.
- Sitting: only where the ground rises by less than 8 degrees and has no kerb or step (`seatAt`), and off the road; the player leans as the ground lies. In a skirt or a long coat the legs are stretched out.
- One more gesture: a pose in `src/character.js`, a line at the end of `GESTURES`. The order stays: the numbers are the keys.
- Between two gestures nothing runs. `node --expose-gc tools/test_gestures.mjs`

## Walking with a friend

`src/together/` (`docs/together.md`). Only where `WHERE` in `src/together/where.js` has an address: else the button in the menu stays hidden and nothing is fetched.

- The page `#menu-together` is filled by `src/together/page.js`. It is drawn anew only when somebody comes, goes or is hidden, and the focus stays on the same thing; where they are is written twice a second while the page is open.
- `#friends` (`tags.js`): a name over each friend up to 35 m, what he says under it for 4 s; for who is farther away or out of the picture a line at the right edge below "Menu", the nearest three. Over the map every
  friend has his name. Gone while the menu, the progress or photo mode is open, so nothing of it gets into a picture.
- What one can say is the second page of the row of gestures: G, and G again, then 1 to 8; with fingers the hand, then "Say"; with a gamepad along the row to "Say". `row.second(words, say)`, only while there is a friend. It can be
  used while one walks, rides or drives.
- News are short words in `#notice`, one line every five seconds at most.

## Sitting down

`src/sit.js`, called by `src/gestures.js`: there is one way to be seated (the gesture "sit") and one way to get up (any step, E, 6, whatever else moves the player). E or 6 beside a bench, a low wall
or steps sits down on that; 6 elsewhere on the ground, E on the grass while the hint is there.

- The benches and low walls are those of the street's people (`people.spots`); steps are looked for where the player stands (`stepSeat`: the first height of 0.26 to 0.60 m that is level, wide and deep enough).
- **The player never stands in the bench.** The place stays before it, on free ground, and only the body goes back on to the seat (`sitOn` and `poseSeated` in `src/character.js`: hips on the seat, feet on
  the floor, before a lower step if there is one). So a step, a jump on the map, a fall or a car needs nothing of its own. On a bench with a back they lean, not with a pack on the back; on a wall or a step they sit forward.
- **The hint** ("E · sit down") comes 0.7 s after somebody who has walked up to a seat stands still, goes after 7 s and comes again once they have been 2.5 m away. On grass after 3 s, for 5 s, every four minutes at most. It is
  the `last` offer of `player.setInteract`: doors, people, bikes, cars and trolleys come first. E works without it. Numbers: `SIT`.
- Not where somebody sits or stands, not on a lawn in winter (the bench stays a bench), not beside the road or the rails. Nobody sits down on the player's lap: `his()` in `src/people-sim.js`.
- Through the player's own eyes the view turns away from the seat, then the body stays while one looks round. From behind, the view goes round slowly after 9 s without a hand on it; not with less motion asked for.
- Photo mode's "Sit" finds the same bench again (`gestures.chair`); who sits on one cannot be turned.
- `node --expose-gc tools/test_sit.mjs`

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

## The walks

`src/walks/`. In the view from above the button "Walks" opens a list; a walk there shows its whole line on the ground and its places with numbers, and begins with "Start" or, from further away, "Go there and start". Down in the street the yellow line of "Show the way" leads from one place to the next, top left stands which one is next and how far it is, and at each place one hears a sentence (`#say`, without a voice).

- No clock, nothing to win, nothing to miss. One may go another way, stop, sit down, come back tomorrow: the walk is kept in the browser (`busimulator.walk`: which one, how far). "End the walk" stands in the view from above.
- Before a red light and before a train the arrow goes and the words are "The light is red. No hurry." The ways cross roads at crossings only.
- An errand comes first, and so does "Show the way" to somewhere else that is asked for during a walk (who then presses "Start" or "Go on" in the list has the walk, and that way goes); in rooms, in a car, in a trolley and in the air the walk waits. While somebody is speaking the sentence waits too. During a walk the first steps do not show "something to do near".
- One more walk, or place: `src/walks/all.js`. Stand there in the game first. A sentence is at most 125 letters, true at any hour and in every season for what one sees there, and says nothing of real names, of shut doors or of being quick. `node tools/test_walks.mjs` says what is wrong with it and walks there.
- A way (`findWay`) ends where one can really step onto the map's walks, on the same storey: not through a railing, not down from a bridge. It takes no short cut over lanes on a bridge (`raisedRoad`), and where two walks of the map lie side by side it does not go to and fro (`unbend`).

## Pictures

`src/photo-mode.js`, `src/photo-mode.css`: T, or "Take a picture" in the menu. The page is a page like any other: title, groups and Back at the left on the darkened picture, the white
button that goes on at the bottom right. What does not get into the picture is darkened too (`.cut`); H leaves nothing but the picture.

- Low, narrow or upright windows, and phones: one group at a time (`.tabs`) under the picture, the round shutter below it, nearer and farther at its sides, Back, Selfie, Character and Hide
  at the top. An upright window begins with the shape 4:5, whose dark lower part has room for all of it.
- Tab, Esc and T go back to the game; over the finished card Esc goes back to the lens. The arrows look around until something has the focus, then they go from one to the next; Shift+Tab goes in.
- The card is a page as well: the picture large, Save white (on a phone Share, where the browser can share a file), Copy only where the browser can. What cannot work is not shown.
- On the picture itself: the name of the place 5 % of the shorter side, the hour 2.2 %, the credits 1.5 % and never under 14 px, over dark that is .7 or more behind the small words. The switch
  "Name of the place" leaves the name and the hour out. **There is no switch for the credits**: `CREDITS` in `src/photo-card.js` stands on every card, on a narrow one in more lines.
- The name comes from the passport's places, the stops, the parts of the campus and, indoors, the names in `src/overview-places.js`. A place without a stamp is called after its part of the
  campus. "BU Central" and "BU East" are no headline either: the initials belong to somebody.
