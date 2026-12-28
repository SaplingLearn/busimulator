# area-bike-ride: how the player's bike rides (in work)

Plan
1. `src/bike-pace.js`, pure: rider's power, rolling and air resistance, mass, push at a crawl, slope, tiredness, gears; numbers per kind.
2. `src/player.js`, section THE BICYCLE only: `rideBike()` asks it; hint line says "e-bike"; view answers gently to speed.
3. `refs/survey/bike-pace.md`: sources (city speeds, accelerations, Massachusetts e-bike classes).
4. `tools/test_bike_pace.mjs`, in `npm test` and `tools/build/run.mjs`.
5. Look whether the cyclists of `src/people-sim.js` can ride e-bikes faster safely.
6. Tests: collision, errands, passport, robot rides at two places; report with the numbers.
