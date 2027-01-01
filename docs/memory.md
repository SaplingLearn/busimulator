# How much memory the game takes, and what a phone does about it

A phone's browser ends a page that takes too much memory and starts it anew, once. After the second time it gives up (Safari: "A problem
repeatedly occurred"). An iPhone ends a page at some 1.5 GB, what the graphics chip holds counted in. The whole campus, with everything near in its
finest shape, takes more than 2. So until 1 January 2027 the game did not open on an iPhone.

## Three sizes

`memory.room` in `src/memory.js`, set once at the start of `src/main.js`; whoever can do with less asks it.

| Room | Who | What is different |
| --- | --- | --- |
| `full` | computers | nothing |
| `short` | phones and tablets with Android and more than 4 GB, computers with 4 GB or less | what is only seen close by is on the graphics card only close by (`src/stow.js`) |
| `least` | iPhones, iPads, phones with little memory or that do not say how much | the same; the finest parts of walls and street are not fetched (`src/close-later.js`), painted sheets and the trees' far pictures are half as wide |

Try one anywhere: `?memory=full`, `?memory=short`, `?memory=least`.

Nothing tells a page that it was ended. So on phones a note is kept while the page is in sight (`busimulator.open` in the browser's storage: how often, when last, and which pages are in sight, each by a
name drawn by lot; nothing else, and it never leaves the device). Each page also keeps a lock of its name (`navigator.locks`) as long as it lives. A start that finds a page "in sight" whose
lock is gone knows that it was ended; a second window beside a living one is none such. Each time, the game starts lighter: one room down, then on the
`low` preset, and it says so. A month later that is forgotten.

## What is near

`src/stow.js` takes the fixed batches that `src/culling.js` knows. What is seen from more than 400 m, and every small part, stays on the graphics card. The rest (window frames, lamps, benches,
railings, plants: 360 MB) goes to two of `src/stow-worker.js`, which keep it packed (40 MB). 30 m before a part comes into sight it is asked for; it gets a place in the 20 to 25 MB that the card has
for such things (`src/stow-room.js`), and gives it up 18 m after it is out of sight again. Nothing looks different: what is not there yet is left out until it is.
Nothing is given away before both workers have answered (`stow.ready`). When their script does not come, because the site was updated just then, the page is fetched anew; else everything stays on the card, as also when they say nothing for 20 s
or the browser lets none begin: the loading waits for them no longer.

All other fixed meshes give their arrays up as soon as the card has them, not only at the end of the loading (`src/let-go.js` does that for everybody).

## Rules

- Who reads the corners of a fixed mesh does so before the mesh joins the scene. On a phone there are no arrays afterwards (`attribute.array` is `undefined` in a stowed batch, empty elsewhere).
- A batch that `culling.manage()` only learns of in the first picture is not stowed: call it where the batch is made.
- What is made for a batch must not outlive it. A builder that a `stats()` function holds on to held 45 MB (trolley line), 27 (planting). `ChunkedBatch.make()` takes functions as `geometry` and
  lets each part go as it is put in.
- What nobody uses any more still takes its place until the browser looks for it, and while the world is put together that is late. Who has made a large array and is through with it gives it back
  with `free()` or `freeAll()` (`src/memory.js`).
- A canvas that is painted once becomes a texture with `sparing()`, a shadow map's colour is one byte (`emptyMap()` in `src/daynight.js`).

Tests: `node tools/test_stow.mjs`, `node tools/test_memory.mjs`.
