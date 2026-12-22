# Crew surfaces: stopped at the start

Stopped on 22 Dec 2026 at the orchestrator's request. **Nothing of the new look is in the game yet.**

Done on this branch:
- `realism/streets` merged into crew core's tree. Both had a `src/streets.js`; the kerbs are now drawn by
  `src/street-kerbs.js`, the same name as on `realism/streets-next`.
- `placeCityLamps()` read a `ctx` it did not have, which stopped `npm run streets`. It takes the surface now.

Checked: `npm run build`, `npm run streets`, and 26 pictures of the game (day, dusk, 21:00) without a page error.
`npm test` was not run.

`surfaces-look-draft.patch` (apply with `git apply`) is a draft that was **never run**: shared light, lamp light and film
tone (`src/look.js`), grain and crack textures (`src/look-grain.js`), maps of kerb distance, walls and lamps
(`src/look-fields.js`), the shaders of ground, kerbs and close parts (`src/street-surface.js`). No photo files.
Still to write: the wiring in `main.js`, `ground.js` (the `ground` attribute, lanes, reversed triangle order),
`markings.js`, `ambient-occlusion.js`, `daynight.js` and `citylights.js`; the sky; the walls; all measuring.

Drawing order meant for it: the opening mask first, then the road's markings and the road, then the sidewalk's
markings and the sidewalk without a depth test, each pixel shaded once by the stencil. The mask itself must not be reversed.
