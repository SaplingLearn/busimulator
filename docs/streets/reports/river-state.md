# State note of crew river

Second round done, see `river.md`. Nothing is half finished.

- `CLAUDE.md` on this branch is the old one of this branch: whoever joins must take the one of `realism/streets-next` and may add the row on
  the river side (`src/streets/`, `tools/test_river.mjs`) to it.
- `node tools/test_river.mjs` (10 to 20 s) for heights, reach, lanes, lamps. If a new map bake moves a way, its first check fails: put the new
  end points of the map's own line into `src/streets/ways.js`.
- Bake order as in the brief; `ground:patch` now writes the bridge's width too.
- For pictures `eye` is an absolute height: on the bridge 7 to 8.2, on the footbridges 5.85.
