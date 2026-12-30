# Progress: what there is today, and what I would build

Nothing here is built yet. `mockup.html` shows how it would look: open it in a browser, `B` opens and closes the passport,
`1` to `5` and the arrow keys do the rest. The strip at its foot switches between a first visit, a passport under way, a finished
district, the notice in the game, and light panels instead of dark ones. It is built on the names of `src/ui.css` (branch
of the menu, 03bc7237), so the look the owner chooses changes it in one place. It adds one name: `--ui-mark`, what one has reached. Pictures: `pictures/`. The numbers in it are an example, the stamps, places, events and hours are the
game's own. Encounters, secrets and records in it are placeholders until they are built.

## What there is today

Counted on c5925a67 by running `src/passport.js` and the events' own `open()` over seven days in steps of 15 minutes. A game day
is 24 real minutes. A session begins at 10:00 on a weekday.

| Kind | How many | How one gets it | When | What one gets for it |
|---|---|---|---|---|
| Stamps | 32 in 4 stretches of 8 | stand there; 3 of them are inside | 29 at any hour; turf field 19:15 to 5:30, the sign 19:15 to midnight, the landing 17:45 to 19:30 | a picture, and a title at 1, 5, 10, 16, 22, 28 and 32 stamps |
| Events | 17 | be within the circle | 2 always, the rest 4 % to 56 % of the week | the word SEEN |
| Things | 18 | talk to the right person at an event (one: ride the trolley) | with the event; the ten club things come on 2 or 3 weekdays each | a picture |
| Errands | 8 | the sign over somebody's head | roughly 8:00 to 20:00, one is there at 22:00 | the word DONE; each only once |
| All | 75 | | | 74 can be got |

The nearest five stamps lie within 100 m of the start. A round of all 32, nearest first, is 5.1 km in straight lines.

### What is wrong with it

1. **100 % is impossible.** The mark for "Game night" can never be given. Its circle (34 m round the middle of the arena) has no
   square metre of open ground in it: the building fills it. Indoors `passport.update` returns before it looks at events. Checked
   by standing in the bowl on a Friday at 19:30.
2. **Nothing is ever really given.** No hat, no colour, no sound, nothing to use. Every reward is a picture or a line in a book
   one has to open.
3. **More than half of it leads nowhere.** Titles count stamps only. The other 43 of 75 (events, things, errands) move nothing.
4. **The best parts of the game do not count.** Driving, cycling, lifts, tall houses, the gym, a night in the arena, crossing the
   bridge: nothing notices. The trolley counts once. While one flies the passport is switched off.
5. **One cannot plan.** The map from above shows what is on now, never what comes later. The two arena evenings are Friday and
   Saturday; somebody who starts on a Monday waits over an hour and a half of real time for them, and nothing says so.

Smaller: the passport is mentioned in the list of keys and by the first stamp's notice, nowhere else. A finished stretch of
eight passes without a word. The film crew, the popcorn alarm, the tour, the lawn, the brass band and the couch give nothing to
take along. After eight errands there are none left.

**Why it is dull:** it is a list of things to tick, and ticking them changes nothing. The writing and the stamps are good. What is
missing is a reason to take the next one, and something to show for the last.

## The proposal

One rule holds it together: **everything in the passport counts one mark, and marks take you along a line of eight stops.** Each
stop is one of today's eight titles, and each gives something one can wear or use.

| Stop | Marks | Gives |
|---|---|---|
| Just got off the train | 0 | |
| Has left the platform | 3 | a scarf |
| Walks with a purpose | 10 | a bell for the bike |
| Gets asked for directions | 20 | headphones, sunglasses |
| Gives the right ones | 34 | twelve colours for the bike |
| Knows a shortcut | 50 | seven bags |
| Owns comfortable shoes | 72 | shoes in any colour |
| Could draw the map | 100 | a trail when flying or riding fast |

There are 131 marks (32 stamps, 18 things, 17 events, 8 errands, 31 encounters, 12 firsts, 6 secrets, 7 day tickets), so nobody
needs all of them for the last stop. (Worked out again when the encounters were there: 112 and 85 before.) All of the clothes exist in `src/character.js`, and the
colours and the bell in `src/bicycle.js`. The twelve characters stay open to everybody, as now.

The parts:

- **Districts.** The four stretches become sets. Eight stamps finish one and give a hat: helmet, bucket hat, beanie, cap. The map
  shows what is still open.
- **Today.** Three small things that fit the weekday, the hour and the weather, and a board of what is on and when. All three
  make a day ticket, one for each weekday, seven in all. A missed day comes round again. There is no streak.
- **Found.** Animals and people met, things given, six secrets with one line of hint each. What is missing shows as a shape.
- **Firsts and records.** Twelve things to have done once (drove a car, went up to a top floor). Six records against oneself.

How it plays:

- **First 5 minutes.** One line on the screen points at the doves, 7 m ahead. Doves, chapel, reading room and the club tables
  are all within 40 m: three marks and a scarf before one has left the plaza.
- **First 30 minutes.** About one game day. The first district, a ride, a few encounters, one evening thing from the board: some
  25 marks, the third or fourth stop.
- **Many visits.** The other districts, the arena evenings, seven day tickets, secrets, better records.

**Nobody loses anything.** The store goes from version 1 to 2, in an entry of its own: the old one is read at every start and never
written, so a tab that still runs the old game spoils nothing. A full passport of before (74 marks) starts at the last stop,
since all 32 stamps were the last title. Whoever holds a higher title from stamps alone keeps it.

### What I would leave out

Points with different values, coins and a shop, streaks, timers, a ranking of players, repeatable errands for marks, and
notices for anything smaller than a mark. Each adds chores, or needs a server.

## Building it

Each step can be pushed alone. Size is by how much code and testing it takes: S one or two files, M several, L a new system.

| Step | What | Where | Size |
|---|---|---|---|
| 1 | "Game night" can be got: events may name a building; test that every event has ground or a room to stand in | `src/passport.js`, `src/happenings/gamenight.js`, `tools/test_passport.mjs` | S |
| 2 | Version 2 of the store, marks, stops, firsts; hooks for cars, bikes, lifts, the arena, flying | `src/passport.js`, new `src/passport-firsts.js`, one line in each system | M |
| 3 | The new screens in place of the book, opened with B and from the menu; the notice | `src/passport-book.js`, `.css`, `play.html` | L |
| 4 | Things to wear and use: a layer over the chosen character, bike colour and bell | new `src/wardrobe.js`, `src/player.js`, `src/character.js`, `src/bicycle.js` | M |
| 5 | Today: board, three things, day tickets | new `src/passport-today.js`, reads `EVENTS` | M |
| 6 | Encounters into Found | `passport.add('encounter', id)`; each needs id, name, hint, note, picture | S |
| 7 | Records, the trail, secrets | new `src/passport-records.js`, `src/player.js` | M |

All seven are built (30 December 2026). Different from the plan: the screens follow the look chosen later (`docs/ui.md`), not the mock-up here; the secret on a quiet roof became the empty
arena at night (no lift goes to a roof); Found also holds things, events, errands, first times and secrets, a group each.

Steps 1 to 4 are the ones that change how it feels. If only one thing is built after step 1, it should be step 4 with the stops of
step 2: getting something real.

A new kind has to be in `KINDS` before anything calls `add` with it, so encounters built earlier have to wait for step 2 or add
their kind themselves. The bell and the trail should have a sound, from the sound work under way.

## To decide

1. **Flying.** Today only the typed word unlocks it on the live site. I would also give it to whoever finishes all four
   districts. The word stays.
2. **Clothes that must be earned.** Only additions are locked, never one of the twelve characters. Good, or everything open?
3. **The book.** The new screens replace the book with its turning pages. The stamps stay; the paper look goes.
