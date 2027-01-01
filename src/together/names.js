// What people are called who walk together, and what they can say: two words out of these lists, and one of the phrases. The room picks the name (./room.js); nobody types one.
//
//   nameOf(number) -> 'Quiet Lantern'      NAMES: how many there are      freeName(taken, random, wish) -> a number; neither of its words is in use. wish: the one he would like, if it is free
//   PHRASES                                keys 1 to 8 (./tags.js, ./index.js); only ever add at the end

const HOW = ['Quiet', 'Gentle', 'Bright', 'Early', 'Late', 'Little', 'Golden', 'Silver', 'Copper', 'Amber', 'Blue', 'Green', 'Violet', 'Misty', 'Snowy', 'Sunny', 'Windy', 'Starry', 'Mellow', 'Merry', 'Patient', 'Curious', 'Steady', 'Swift',
  'Calm', 'Clever', 'Kind', 'Brave', 'Humble', 'Honest', 'Lucky', 'Nimble', 'Tidy', 'Cosy', 'Woolly', 'Paper', 'Velvet', 'Maple', 'Cedar', 'Winter', 'Summer', 'Autumn', 'Morning', 'Evening', 'Distant', 'Hidden', 'Folded', 'Painted'];
const WHAT = ['Lantern', 'Kettle', 'Teapot', 'Button', 'Compass', 'Pebble', 'Feather', 'Ribbon', 'Candle', 'Window', 'Garden', 'Umbrella', 'Notebook', 'Pencil', 'Postcard', 'Envelope', 'Ladder', 'Island', 'Meadow', 'Orchard', 'Acorn',
  'Clover', 'Fern', 'Willow', 'Thistle', 'Marigold', 'Tulip', 'Snowflake', 'Raindrop', 'Puddle', 'Breeze', 'Comet', 'Planet', 'Cloud', 'Rainbow', 'Kite', 'Sailboat', 'Anchor', 'Lighthouse', 'Whistle', 'Drum', 'Fiddle', 'Piano',
  'Melody', 'Waltz', 'Teacup', 'Spoon', 'Biscuit', 'Pancake', 'Pear', 'Plum', 'Chestnut', 'Walnut', 'Pumpkin', 'Marble', 'Mitten', 'Sweater', 'Pocket', 'Blanket', 'Pillow', 'Bookmark', 'Atlas', 'Riddle', 'Balloon'];
export const NAMES = HOW.length * WHAT.length;
export const PHRASES = ['Hello!', 'This way.', 'Follow me.', 'Wait for me.', 'Look at that.', 'Once more?', 'Thank you!', 'See you.'];

export const nameOf = (n) => (Number.isInteger(n) && n >= 0 && n < NAMES ? `${HOW[Math.floor(n / WHAT.length)]} ${WHAT[n % WHAT.length]}` : 'A friend');
export function freeName(taken, random = Math.random, wish = -1) {
  const like = (a, b) => Math.floor(a / WHAT.length) === Math.floor(b / WHAT.length) || a % WHAT.length === b % WHAT.length;
  let n = wish >= 0 && wish < NAMES ? wish : Math.floor(random() * NAMES) % NAMES;
  if (n === wish && taken.some((t) => like(t, n))) n = Math.floor(random() * NAMES) % NAMES;
  while (taken.some((t) => like(t, n))) n = (n + WHAT.length + 1) % NAMES;
  return n;
}
