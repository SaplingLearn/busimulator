# Riding the trolley (in work)

Plan
1. `src/tram-ride.js`: the player boards, stands, walks, sits, is carried and gets off (pure part in `src/tram-car.js`: the car's inside as plan, the frame of a car at a time).
2. The ends: west the last stop inside the border, east a fade into the tunnel and the head of the Kenmore stairs.
3. `src/tram-inside.js`: the inside close up, only while the player is in it or beside it; fields for posters.
4. `src/people-sim.js` (`stepTransit`): people wait at the doors, let others out, walk in over the sill; riders behind the windows follow the count.
5. Errands, bike, passport, `&t=`, presets; `tools/test_tram_ride.mjs`; measured along the whole ride.
