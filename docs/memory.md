# How much memory the game takes, and what a phone does about it

A phone's browser ends a page that takes too much memory and starts it anew, once. After the second time it gives up (Safari: "A problem
repeatedly occurred"). An iPhone ends a page at some 1.5 GB, what the graphics chip holds counted in. The whole campus, with everything near in its
finest shape, takes more than 2. So until 1 January 2027 the game did not open on an iPhone.

## Four sizes

`memory.room` in `src/memory.js`, set once at the start of `src/main.js`; whoever can do with less asks it.

| Room | Who | What is different |
| --- | --- | --- |
| `full` | computers | nothing |
| `short` | phones and tablets with Android and more than 4 GB, computers with 4 GB or less | what is only seen close by is on the graphics card only close by (`src/stow.js`) |
| `least` | iPhones, iPads, phones with little memory or that do not say how much | the same; the finest parts of walls and street are not fetched (`src/close-later.js`), painted sheets and the trees' far pictures are half as wide |
| `bare` | whoever starts again after the browser has ended the page in `least` | also no window frames and doors, no town round the map, no insides of buildings and no pictures of them behind the glass, the `low` preset, no film behind the menu. Safari starts an ended page anew once and then gives up: this start has to succeed |

Try one anywhere: `?memory=full`, `?memory=short`, `?memory=least`, `?memory=bare`.

Nothing tells a page that it was ended. So on phones a note is kept while the page is in sight (`busimulator.open` in the browser's storage: how often, when last, how far the start had come, and which
pages are in sight, each by a name drawn by lot; nothing else, and it never leaves the device). Each page also keeps a lock of its name (`navigator.locks`) as long as it lives. A start that finds a page
"in sight" whose lock is gone knows that it was ended; a second window beside a living one is none such.
(The browser loads an ended page anew at once, perhaps before its lock is given back: so a tab also remembers the name of its last page, and a page loaded anew counts that one as gone.) Each time, the game starts lighter: one room down, and it says so,
and where the page before was ended. A month later that is forgotten. (`play.html` reads the note too, before any script: then no film behind the menu.)

## What is near

`src/stow.js` takes the fixed batches that `src/culling.js` knows. What is seen from more than 400 m, and every small part, stays on the graphics card. The rest (window frames, lamps, benches,
railings, plants: 360 MB) goes to two of `src/stow-worker.js`, which keep it packed (40 MB). 30 m before a part comes into sight it is asked for; it gets a place in the 20 to 25 MB that the card has
for such things (`src/stow-room.js`), and gives it up 18 m after it is out of sight again. Nothing looks different: what is not there yet is left out until it is.
Nothing is given away before both workers have answered (`stow.ready`). When their script does not come, because the site was updated just then, the page is fetched anew; else everything stays on the card, as also when they say nothing for 15 s
or the browser lets none begin: the loading waits for them no longer.

All other fixed meshes give their arrays up as soon as the card has them, not only at the end of the loading (`src/let-go.js` does that for everybody).

## Safari is not Chromium

Everything above was first measured in Chromium, whose collector keeps up. Safari's does not: while the world is put up it only looks through what is new, and what it has once passed over
stays. In WebKitGTK 2.52 (the engine of Safari 26; software drawing, an iPhone's user agent) the page alone, without the graphics card's share, stood at 1.7 to 1.8 GB at its highest while
loading, of which some 0.8 were used by nobody. So:

- `sweep()` in `src/sweep.js` makes Safari look through everything, every 1.2 s while the world is put up, then every 2.5 s behind the menu and every 10 s in the game. At the same point of the
  loading: 1.2 GB with it, 1.7 without; at most 1.5. It leans on how the engine counts its WebAssembly memories; whether an iPhone's Safari counts as WebKitGTK does has not been seen on a phone.
- On a phone the files of the world are unpacked one after the other, window frames and doors only when it is their turn.
- What the card has is given back with `free()` at once, in the workers too.

Measure memory there, not only in Chromium: `apt-get install webkit2gtk-driver`, `WebKitWebDriver` with `/usr/lib/*/webkit2gtk-4.1/MiniBrowser --automation --user-agent=...`, and the size of
`WebKitWebProcess` (the `[heap]` in its `smaps` is mostly what stands in for the graphics card).

The pictures of the real rooms behind the glass and the built ones near by (2 January 2027; Chromium, an iPhone's user agent, `least`): 30 to 50 MB more on the graphics card (400 to 450 in all),
5 to 20 MB more in the page; the highest while loading is the same.

## Rules

- Who reads the corners of a fixed mesh does so before the mesh joins the scene. On a phone there are no arrays afterwards (`attribute.array` is `undefined` in a stowed batch, empty elsewhere).
- A batch that `culling.manage()` only learns of in the first picture is not stowed: call it where the batch is made.
- What is made for a batch must not outlive it. A builder that a `stats()` function holds on to held 45 MB (trolley line), 27 (planting). `ChunkedBatch.make()` takes functions as `geometry` and
  lets each part go as it is put in.
- What nobody uses any more still takes its place until the browser looks for it, and while the world is put together that is late. Who has made a large array and is through with it gives it back
  with `free()` or `freeAll()` (`src/memory.js`).
- A canvas that is painted once becomes a texture with `sparing()`, a shadow map's colour is one byte (`emptyMap()` in `src/daynight.js`).

Tests: `node tools/test_stow.mjs`, `node tools/test_memory.mjs`.
