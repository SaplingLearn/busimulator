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

**Talk.** Within `r` of the spot the hint reads `E · <hint>`, while somebody of the event is within 4 m of it. Each press says the next line on a small card. A `gift` is taken
once and kept in the browser (`src/happenings/pocket.js`; no menu yet). Short, dry, kind lines. Invented names only, no real club, band, firm or cause.

## What the engine does

- Within 190 m of the circle an open event is set up, beyond 220 m taken away. Out of sight that happens at once. In sight
  its people walk in, the things are put up one after the other; at the end the same backwards.
- Walkers go round what stands (`people.setStanding`: posts, as for trees) and round who moves (`people.setMovers`, sent to the
  worker with every question). They never stop to look: visitors are people of the event.
- The player is stopped through `ctx.obstacles`.
- E: `player.setInteract()` takes any number of offers; the nearest with a hint gets the key, then the insides, then the bikes.
