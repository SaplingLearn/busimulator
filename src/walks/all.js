// The walks with a name (src/walks/index.js): plain data. title and line stand in the list of the view from above; a walk is a row of places.
//
//   at: [x, z]   where one stands there: off the road, free, a way from the place before (tools/test_walks.mjs walks all of them with the game's keys)
//   y            the height there, if it is not the street's
//   r            m: so near is there, if not 9
//   of           its sign in the view from above (src/overview-places.js); name: what it is called there
//   says         what one hears there: one or two short sentences, dry, and true at any hour and in any season for what stands there in the game.
//                No real names, nothing about what is behind shut doors, nothing that hurries anybody.
const S = (name, of, x, z, says, more = {}) => ({ name, of, at: [x, z], says, ...more });

export const WALKS = [
  { id: 'first-look', title: 'A first look round', line: 'Once round the chapel, and nearly back to where it began.', stations: [
    S('The steel doves', 'place/doves', 78.5, -36.5, 'These doves are steel. They have been taking off for years and have not left yet.', { look: [77, -42] }),
    S('The chapel', 'way/1007090937', 82, -46.5, 'You can use the chapel to find your way back. That is not the main idea of it, but it works.'),
    S('The lawn that is not a beach', 'place/lawn', 70, -128, 'There is no sea here, no sand and no lifeguard. People bring towels all the same.'),
    S('The stairs over the parkway', 'place/stairs', 80.5, -163, 'Down there everybody is going somewhere. Up here there is a railing to lean on.', { y: 1.5, r: 6 }),
    S('The law tower', 'place/lawtower', 32.3, -98.8, 'Lean back to see the top of it. When your neck hurts, you have seen all the floors.'),
    S('The knot', 'place/knot', -58.9, -65.4, 'Nobody is quite sure what it is. So it is easy to meet here: say "at the thing", and they know.', { r: 7 }),
  ] },
  { id: 'bridge', title: 'The bridge at dusk', line: 'Over it first, and then under it. Best when the lamps come on.', stations: [
    S('The theatre', 'place/theatre', -390, -43.4, 'The theatre has a glass front. Nobody has ever made a secret entrance here.', { look: [-393, -30] }),
    S('The middle of the bridge', 'place/bridge', -265.8, -270, 'Here a car can go over a train, and the train over a boat. The boat is never stuck in traffic.', { y: 6.42 }),
    S('The stairs over the parkway', 'place/stairs', 80.5, -163, 'To get down to the river you go up some stairs and over a road. The river has never said sorry.', { y: 1.5, r: 6 }),
    S('The boathouse', 'place/boathouse', -206, -228, 'People row backwards and look at where they have been. It seems to help.', { y: -2.2 }),
    S('The boardwalk under it', 'place/boardwalk', -262, -222.6, 'You stood up there a while ago. From down here it is easier to believe that it holds.', { y: -2.39, r: 7 }),
  ] },
  { id: 'to-the-sign', title: 'East, to the sign', line: 'Down the avenue to the square, past everything that is tall.', stations: [
    S('The chapel', 'way/1007090937', 82, -46.5, 'From here it is one avenue, all the way. You only have to keep the river out of it.', { look: [83, -70] }),
    S('The three towers', 'place/towers', 253, 10.5, 'Three towers that used to look the same. They are being mended in turn, so for now you can tell them apart.'),
    S('The stack of books', 'place/books', 352.6, 25.2, 'It does not stand straight from this side. You can walk round and check the others. People do.'),
    S('The rings of brass', 'place/globe', 430, 103.2, 'This is the sky, in brass. The weather was left out.', { r: 7 }),
    S('The hall with the dome', 'place/dome', 540, 95, 'The ivy holds on to the building. After all these years it may be the other way round.'),
    S('The glass canopy', 'place/canopy', 969.6, 123.1, 'The roof is made of glass, so that you can see the weather that it keeps off.'),
    S('The sign', 'place/sign', 1041.4, 101.2, 'There it is, up on its roof. It tells you where you are, as long as you know where it is.'),
  ] },
  { id: 'west-end', title: 'The west end', line: 'Sports, mostly, and then the trams.', stations: [
    S('The passer', 'place/passer', -888.5, -185.5, 'He has the ball, and everybody is free. Nobody has told him.', { r: 6, look: [-890.2, -188.5] }),
    S('The big hall', 'place/arena', -831, -178, 'On game nights the pavement is nearly as full as the hall. On the others you may have it to yourself.'),
    S('The old ticket house', 'place/tickets', -919.4, -279.7, 'The baseball left long ago. The front stayed, in case something comes back.'),
    S('The two tall dormitories', 'place/highrise', -868, -340, 'From up there you can see the river. From down here you can see them. Everybody has a view.'),
    S('The stop in the avenue', 'stop/babcock', -1018, -200.5, 'The tracks have the middle of the avenue, and everybody else has the rest. It was agreed long ago.'),
    S('The bend', 'place/bend', -1440, -250.5, 'The avenue turns here, and the trams have to turn with it. Nobody asked them.'),
  ] },
];
