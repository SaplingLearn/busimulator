# area-overview: a view from above with clickable places

Plan (work in progress, this file becomes the report):

1. `src/overview.js` + `src/overview.css`: button and key M, flight up, map camera (drag, wheel, pinch), labels, card, "Go there", "Show the way".
2. `src/overview-places.js`: what can be clicked, from data the game already has. Pure, tested under node.
3. Small hooks in `src/main.js` (loop, detail from above) and `index.html` (the hint for the key).
4. Budget from above: under 450,000 triangles and about 62 draw calls, measured in five places.
5. `tools/test_overview.mjs`, in `npm test` and `tools/build/run.mjs`.
