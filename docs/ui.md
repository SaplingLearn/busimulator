# What lies over the game

One set of measures and colours, in `src/ui.css`, for the start menu, the menu in the game, settings, controls, the loading page, hints, what people say, the
errand line, the lift list, the map and its button, the passport and notices. The final values wait for the owner's choice of a look (30 December 2026); the names stay.
Until then only new screens use them; the old ones move over with the chosen look.

- Size: `font-size: var(--ui-em)` on the outermost element, everything inside in `em`. No `vw` or `vh` of its own anywhere else.
- Panel: `--ui-sheet`, `--ui-ink`, `--ui-quiet`, `--ui-shade`, `--ui-round`, inner padding at least `--ui-gap`. No blur behind it: the browser would work it out anew for every picture.
- Inside a panel: `--ui-soft` for fields, keys and the row under the mouse, `--ui-round-in` for their corners, always smaller than the panel's. No frames and no lines where air does it.
- Chosen: `--ui-on` with `--ui-on-ink`. `--ui-play` belongs to the one button that goes on with the game.
- Motion: `transition: … var(--ui-time) var(--ui-ease)`, only as an answer to what one does. It is 0 for who wants no motion.
- Words: sentence case, never all capitals. 4.5:1 against the panel, with white and with black behind it.
- Keys: what opens over the game takes Tab and Esc itself, keeps the focus inside and gives it back.
- Settings: a new group is one more `<div class="group">` or `<fieldset class="group">` in `#menu-set .body` of `play.html`; a slider is `<label class="slide">Name <input type="range"></label>`.
- Progress: `openProgress()` in `src/main.js` is the one place that opens it; it returns `{ isOpen }`.
