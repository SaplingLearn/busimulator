# Happenings: things going on around the campus

Club tables, a small concert, whatever `src/happenings/all.js` lists. `src/happenings/index.js` runs them, one module per
event says what they are. They follow the clock (`clock.hours`, `clock.day`, `clock.seconds`): the same time gives the same picture.

## Adding an event

1. Write `src/happenings/<id>.js` with a default export as below.
2. Add one import and one entry, each on its own line, to `src/happenings/all.js`.
3. `node --expose-gc tools/test_happenings.mjs` (about 40 s): is everything on free ground, off the roads and walks, not in each other?
4. Look at it: `?day=3&hour=13`; with `&t=40` it stands still. `__sim.systems.happenings.list()` says what is open.

```js
export default {
  id: 'pie-stand', title: 'Pie stand',
  at: { x: 80, z: -32, r: 8 },                 // a circle round all of it, metres of the world (+x east, north -z)
  open: (hours, day) => day % 7 === 3 && hours >= 11 && hours < 14,   // day % 7: 0 Sunday .. 6 Saturday
  seasons: ['spring', 'summer', 'autumn'],     // optional: in the others it never opens, and its page in the passport says so. Left out: all year
  way: [[72, -44], [100, -58]],                // optional: how its people come (backwards) and go; a last point out of sight
  keep: [{ x: 80, z: -32, r: 5 }],             // optional: ordinary people never stand, sit or lie about in these discs
                                               // (always, also when it is closed). Default: round each thing and person
  pictures: { sign: { w: 300, h: 100, paint(g, w, h) { /* 2D canvas */ } } },
  props(kit, day) { kit.table({ x: 80, z: -32, h: Math.PI }, { cloth: 0xc79a37, pic: 'sign' }); },
  people: [{ x: 80, z: -33, h: Math.PI, pose: 'stand', role: 'host' }],
  talk: [{ x: 80, z: -31, r: 1.6, hint: 'ask for pie', who: 'Pie stand', lines: ['Still warm.'], gift: { kind: 'sticker', id: 'pie' } }],
  step(seconds, out, now) {},                  // optional, every picture while it is set up
};
```

`remark: { r, away, who, lines }` instead of things and people: whoever steps within `r` of `at` gets the next line on the card, once, and again
only after having been `away` m off (`src/happenings/seal.js`).

`props`, `people` and `talk` may depend on the day: `props(kit, day)`, `people: (day) => [...]`, `talk: (day) => [...]`.
A night event that runs past midnight is open on two days: `hours >= 21 || hours < 1`; what is set up stays as it is past midnight, but who comes after midnight sees the new day's choice, so keep such an event the same on both.

**Headings.** `h` as everywhere: who has heading h looks along `(-sin h, -cos h)`; 0 north, `Math.PI` south. A thing's front
is its local -z, its right +x. `kit.from(at, right, ahead)` gives a point of a thing's own frame.

**Things** (`src/happenings/kit.js`, its head lists all): `kit.table, canopy, aboard, poster, card, flyers, sweets, chair, carton`, or
`kit.put(at, (p) => { p.box(...); p.tube(...); p.ball(...); p.sheet(...); p.pole(...); })`. Each returns its number.
Flat colours; `glow: 0..1` shines by itself after dark (string lights, a screen), but lights nothing round it. `solid` says what is
in the way, `small: true` is drawn within 45 m only, `key` shares one shape between equal things. All
events together are one batch: two draw calls, shadow included. A whole event should stay under 6,000 triangles.

**Pictures** go into one sheet (`src/happenings/sheet.js`), painted at the start. Words with `letter(g, 'TEXT', x, y, height, color, { align })`:
capitals, digits and `. , ! ? ' : - + /` only. Painting past the edge is wanted: it keeps the neighbour's colour out.

**People** are drawn by the crowd (`src/crowd.js`) like everybody else. `pose`: a name of `POSE` in `src/poses.js` (`stand, wait, talk, arms,
phone, sit, cross, wave, give, cheer, clap` ...). `role: 'host'` waves at a player who comes near, turns to him, talks and hands things over.
`look: { top: { kind: 'tshirt', color: 0xc79a37 } }` overrides parts of a random look (`src/character.js`), `y` lifts somebody up (his height in the world, not above
the ground: 1.74 on a band 0.52 above a lawn that is 1.22 high there), `way` is a way of his own. `moves: true`: `step()` moves him; walkers then go round him as round each other (at most 32 at once).
`strum`, `hold`, `point` and `horn` go with things held in the hands: guitar, clipboard, boom, trumpet, sousaphone ... in
`src/happenings/props-more.js`, which also has dogs, leads, blankets, boards, string lights. They are made for somebody 1.76 m tall: `plain(seed, look)`.
Who `moves` comes and goes from where `step()` has him at that moment. A negative speed walks backwards. A new pose: a number at the end of `POSE`, a function and a line in `CLIPS` in `src/character.js`.

**step(seconds, out, now)**: a pure function of `seconds`, no allocation. `out.person(i, x, z, h, pose, speed)` (i: the place in `people`; speed in
m/s drives the legs in pose `walk`), `out.prop(k, x, y, z, h, pitch, roll)` (k from the kit, which must say `moves: true`; y above the ground).
`now = { day, hours, player, asked }`: the player's position or null, and when E was last pressed at each talk spot.

**Talk.** Within `r` of the spot the hint reads `E · <hint>`, while somebody of the event is within 4 m of it (a spot with an `on` of its own decides that itself). Each press says the next line on a small card. A `gift` is taken
once and kept in the browser (`src/happenings/pocket.js`) and shown in the campus passport (B). Short, dry, kind lines. Invented names only, no real club, band, firm or cause.

## The club tables

`src/happenings/club-tables.js`: `DAYS` says for each weekday where every table stands and how it is turned, in u, v of `src/marsh-plaza.js`: two loose
groups left and right of the chapel's axis, 7 m and more between them open. Boards, helpers, canopies and places for visitors go with their table.
After a change `node tools/club_tables.mjs --write` (3 s, offline): is anything too near to anything, is the middle open; it finds the ways round
the tables and when each visitor goes, and writes them into `src/happenings/club-walks.js`. `--look f.svg` draws the five days from above.

## The big days of the year, and the club fair

`src/year.js`: `feast('fair', day)`, `'race'`, `'exams'` say whether it is that day. Each has a weekday on which it comes round all year; who chose
"By the calendar" in Settings has it besides on every day of its own weeks. `?date=09-05` says another date. Nothing with `?t=`, `?view=`, `?seed=` or
`?bench`, so to look at one take `?day=2&hour=13`. A night belongs to the day it begins on: after midnight ask for `day - 1`. An event that is on
over midnight must not change at midnight.

`src/happenings/clubfair.js`: the field of the stadium (its only way in is the gate at the east end), Tuesdays 11:30 to 16:00, not in winter. Its tables are
`clubTable()` of `club-tables.js`, the same as on the plaza, which is empty that day: no club is in two places. `STARTS` (when each visitor moves on) was found by trial.

The nights before the exams, Wednesday 20:00 to Thursday 5:00: `src/happenings/longnight.js` is the board and the tea before the library's doors. Who sits inside
is in `src/inside-places.js` (the curve `exams`): every library and reading room, and in the library itself the halls round them and somebody at the desk. The
people there are those of the evening before until 7:30, so that nobody gets up because it is midnight.

## Errands: what else the engine can do, and how to write one

An errand (`src/errands/`) is a small job for somebody on the campus. Every place of it (who asks, who waits, a board) is an event as
above, made by `src/errands/index.js` and given to `createHappenings(ctx, { events })` behind the ordinary ones. For them the engine
learned a few things that any event may use; what was there before works as it did.

| New | What it does |
|---|---|
| `on: () => bool` of a thing, a person, a talk spot | is it there now? asked every picture. Not for what is `solid`; a person with `on` needs `moves: true` |
| `far` of a thing | drawn up to so many metres (else 210, small ones 45) |
| `faces: true` of a thing | turns its front to the camera: the sign over a head |
| `out.lift(k, x, y, z, h, pitch, roll, long)` | as `out.prop`, but y is a height of the world, not above the ground: for what is carried, on bridges too. `long` stretches it from front to back (a piece of a lead) |
| `out.person(..., speed, y)` | y: the height of his feet |
| `out.mover(x, z, vx, vz)` | somebody without a body of the crowd (a dog): walkers go round him |
| `lies: true` of a thing | tilts with the ground under it: a cloth on a sloping lawn (people who sit or lie there do so by themselves) |
| `hangs: true` of a thing | stretched or hung over ground that need not be level (the slack line) |
| `soft: true` of a person | does not stop the player (who walks beside him) |
| `as: 'ana'` of a person | the same look wherever `as` is the same |
| `hint` as a getter, `say() -> { who, line, note? }` of a talk spot | words that depend on how things stand; `say` takes the place of `lines` |
| `everyDay: true`, `atOnce: true` of an event | the same people after midnight; no putting up and no walking in |
| `happenings.say({ who, line, note? }, x, z, r)` | the card, without having been asked |

Cars now stop for whoever an event moves (`begin()` in `src/life-core.js`), as they do for the player. What the player holds:
`player.character.setHold(name)`, one of `HOLDS` in `src/character.js`; `handAt` is where the hand is. An event's `at` may be moved while the
game runs: the one called `errand/along` stays with the player and draws what he carries and who comes along.

To add one: write `src/errands/<id>.js`, add an import and an entry to `src/errands/all.js`, run `node --expose-gc tools/test_errands.mjs <id>`.

```js
export default {
  id: 'coffee', title: 'Coffee, still warm', blurb: 'One line for the passport.', hours: [7, 19],
  carry: 'cup',                         // a name in CARRIED (src/errands/things.js); or one for each step: [null, 'keys']
  along: { who: 'dog', name: 'Biscuit', from: 3, at: 'dog', home: 'giver', wait: '...' },  // instead: who comes along, from which step, from where to where
  ask: { line: 'What is needed.', yes: 'Take it' }, go: 'Said after the yes.', back: 'When it is given back.', after: 'When it is done.',
  places: [                             // the first is always 'giver'
    { id: 'giver', who: 'Theo', x, z, r, talk: { x, z, r }, sign: { x, y, z }, people: [...], props(kit, s) {}, pictures: {},
      actor: { x, z, h },               // the dog or the person of `along`, where it waits or ends up
      idle: { when: 'done', hint, who, line } },  // what one hears there when nothing is to be done
  ],
  steps: [{ at: 'bench', todo: 'The line on the screen', hint: 'What E does', say: { who, line } }],   // skip: true: only a help, may be left out
};
```

`any: true` lets the steps be done in any order (`says` are the answers). `slow` is said when who carries it runs. In `props(kit, s)`: `s.mine()` the errand is
under way, `s.isDone()`, `s.step()`, `s.put(k)` step k is done. The rules: no clock, no failing; one at a time; E at the giver gives it back;
the state is one entry in localStorage (`busimulator.errand`) and starting over in the passport clears it. Fixed cameras show no sign and no line.

**Who comes along** (`src/errands/follower.js`): goes where the player went (a trail of points that had room for him), cuts a corner only over free,
level ground and never over a road, walks beside him where there is room, waits for cars, and asks the walking map when the player came out of
another door. Nobody is ever put anywhere while the camera sees it.

## The same card inside the buildings

Some of the people in the rooms answer to E through this card (`happenings.say`): who they are and what they say is in `src/inside-lines.js`, one
entry of `TALK` a sort of place (barista, shop, library ...), the name drawn from `NAMES`; all invented. The card measures the way to the player
himself, so it stays while he is in a room.

## What the engine does

- Within 190 m of the circle an open event is set up, beyond 220 m taken away. Out of sight that happens at once. In sight
  its people walk in, the things are put up one after the other; at the end the same backwards.
- Walkers go round what stands (`people.setStanding`: posts, as for trees) and round who moves (`people.setMovers`, sent to the
  worker with every question). They never stop to look: visitors are people of the event.
- The player is stopped through `ctx.obstacles`.
- E: `player.setInteract()` takes any number of offers; the nearest with a hint gets the key, then the insides, then the bikes.
