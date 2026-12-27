// The places that give a stamp in the campus passport (src/passport.js), from Packard's Corner to Kenmore Square and down to
// the river. Plain data. The picture of each is in src/passport-stamps.js, under the same id.
//
//   id       kept in the browser: never change one that has been out
//   x, z, r  metres of the world, and how near he must come
//   y        [from, to]: only at this height (on the bridge, not under it)
//   hours    [from, to): only at this time of day; may run over midnight
//   look     [x, y, z]: only while the view is turned towards it, y metres up
//   inside   the building, and rooms: any of these rooms in it; x, z are its door then, for the map
//   name     what the book calls it; hint: while it is missing; note: once it is there
// tools/test_passport.mjs walks to every one of them. Names: what a place is or its plain everyday name, never a mark.

/** The four openings of the book, west to east: from, to are metres of the world (x). */
export const STRETCHES = [
  { id: 'west', name: 'The west end', from: -1470, to: -680 },
  { id: 'bridge', name: 'Around the bridge', from: -680, to: 40 },
  { id: 'chapel', name: 'Around the chapel', from: 40, to: 335 },
  { id: 'east', name: 'East to Kenmore', from: 335, to: 1210 },
];

const P = (stretch, id, x, z, r, name, hint, note, more = {}) => ({ id, stretch, x, z, r, name, hint, note, ...more });

export const PLACES = [
  P('west', 'bend', -1441, -240, 26, 'The bend at Packard\'s Corner', 'Where the trams lean over.', 'They have done it for a century.'),
  P('west', 'turf', -1165, -336, 30, 'The turf field at night', 'It looks its best after dark, with the masts on.', 'Nobody was playing. Good light, though.', { hours: [19.25, 5.5] }),
  P('west', 'tickets', -913, -278, 30, 'The old ticket house', 'A ballpark stood here. Its front door still does.', 'You are about a hundred years late.'),
  P('west', 'track', -1000, -324, 20, 'The running track', 'Go to the south end of the oval.', 'You may walk it. It counts.'),
  P('west', 'highrise', -868, -340, 32, 'The two tall dormitories', 'Follow the shadows. They are long.', 'Somebody up there can see the harbor.'),
  P('west', 'passer', -890.2, -188.5, 8, 'The passer', 'A bronze man is about to throw a ball.', 'Any day now.'),
  P('west', 'arena', -835, -188, 20, 'The big hall', 'You could fit six thousand friends in it.', 'Bring a jacket.'),
  P('west', 'court', -694, -300, 16, 'The round court', 'Below the first dormitories, down the steps.', 'Down is easy. There is a car park at the end.', { y: [-7, -3] }),

  P('bridge', 'columns', -524, -122, 20, 'The old car showroom', 'Paint and pianos, behind a row of columns.', 'It used to smell of leather seats.'),
  P('bridge', 'theatre', -393, -24, 20, 'The theatre', 'All glass at the front, all dark inside.', 'You are in row A, on the pavement.'),
  P('bridge', 'bridge', -262, -270, 22, 'The middle of the bridge', 'Stand over the water, with one bank on either side.', 'Not many places have four ways to be late.', { y: [4, 9] }),
  P('bridge', 'boardwalk', -262, -222, 14, 'The boardwalk under it', 'The same bridge, seen by a duck.', 'It hums when a bus goes over.', { y: [-4, 1.5] }),
  P('bridge', 'boathouse', -206, -228, 20, 'The boathouse', 'Downstream of the bridge, at the water.', 'All the boats were out. No, there they are.'),
  P('bridge', 'knot', -60, -65, 8, 'The knot', 'An odd shape stands before the student union.', 'You walked round it once, like everybody.'),
  P('bridge', 'workshop', -48, 3, 12, 'The robot workshop', 'South of the avenue, through a door, among the robots.', 'It waved. Or it was being calibrated.', { inside: 'way/29513001', rooms: ['robot workshop'] }),
  P('bridge', 'lawtower', 27, -98, 24, 'The law tower', 'The tallest thing around. Go and stand under it.', 'Two of the lifts work. It is a long case.'),

  P('chapel', 'doves', 77, -39, 5.5, 'The steel doves', 'They fly in one place, on the plaza.', 'Fifty of them. Go on, count.'),
  P('chapel', 'chapel', 83, -58, 12, 'The chapel, from inside', 'The door is open. Go in as far as the benches.', 'Quieter than the avenue by about everything.', { inside: 'way/1007090937', rooms: ['nave', 'chancel', 'sanctuary', 'gallery'] }),
  P('chapel', 'reading', 46, -40, 12, 'The reading room', 'Theology keeps its books one floor up.', 'You read half a page. It was a good half.', { inside: 'way/1007090933', rooms: ['library 1', 'reading room 1'] }),
  P('chapel', 'lawn', 70, -128, 22, 'The lawn that is not a beach', 'Behind the chapel. Bring a towel anyway.', 'You can hear the waves. They are cars.'),
  P('chapel', 'stairs', 80.5, -163, 11, 'The stairs over the parkway', 'Straight on behind the chapel, and up.', 'You waved at a truck. It waved back, loudly.', { y: [0.6, 3] }),
  P('chapel', 'tree', 186.7, 113, 11, 'The brick court', 'Where Cummington Mall bends there is one round bed.', 'One tree, two benches. It is enough.'),
  P('chapel', 'towers', 252, 36, 32, 'The three towers', 'One is new, one is wrapped up, one is waiting.', 'Come back in a year. Bring earplugs.'),
  P('chapel', 'castle', 317, -76, 16, 'The big house', 'Bay State Road has one house with too many chimneys.', 'Somebody asked for "something simple".'),

  P('east', 'books', 350, 40, 26, 'The stack of books', 'Somebody has piled up a library and walked off.', 'Do not pull out the bottom one.'),
  P('east', 'globe', 430, 102, 8, 'The rings of brass', 'On the lawn with the fountain, there is a model of the sky.', 'It is right twice a day.'),
  P('east', 'dome', 540, 92, 18, 'The hall with the dome', 'White stone, green dome, and a good deal of ivy.', 'Hum something. Go on.'),
  P('east', 'burst', 592, 129, 9, 'The sheaf of steel', 'It has been going off since before you were born.', 'Still going off.'),
  P('east', 'landing', 706, -147, 12, 'The landing at sunset', 'A small float on the river. Come when the sun goes down.', 'You did not say anything for a minute.', { hours: [17.75, 19.5] }),
  P('east', 'deck', 721, 40, 22, 'The parking deck', 'An old motor hotel, with its cars on the first floor.', 'Ice machine: broken since 1974.', { y: [0.4, 3] }),
  P('east', 'canopy', 970, 122, 16, 'The glass canopy', 'At Kenmore everybody waits under the same roof.', 'The next bus is behind the last one.'),
  P('east', 'sign', 1062, 118, 36, 'The sign, lit', 'Look up at it from the middle of the square, after dark.', 'Half the city finds its way home by it.', { hours: [19.25, 24], look: [949.8, 54, 70.3] }),
];
