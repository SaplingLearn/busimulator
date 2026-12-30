// What one meets on the way, for the page "Found": for each encounter of src/encounters/ a hint (all that is said of it while it is
// missing: where and when, never what happens) and a small picture drawn here. Name and note are the encounter's own title and blurb.
//
//   foundList(ENCOUNTERS) -> [{ id, name, hint, note, svg }]      markSvg(id) -> the picture, 64 x 64, as text
//
// Pictures: white shapes (`currentColor`), one thing in lamplight (class a), holes in the colour of the evening (class h). Colours in
// src/passport-book.css. No page and no three.js. A new encounter needs a line in HINTS and one in MARKS: tools/test_found.mjs.

export const HINTS = {
  again: 'A suitcase on the sidewalk, by day. Look twice.', bagel: 'Breakfast, on a sidewalk with a tree.', balloon: 'Somebody on the sidewalk has just let go of something.', cat: 'It lives on the sidewalks. It keeps no hours.',
  circles: 'A tour is easy to lead. Walk round something three times.', commuter: 'Take the trolley. You are not the only regular.', companion: 'Some people walk exactly as fast as you.', ducks: 'Large open squares, from early on.', gazers: 'Fly low over people, and take your time.',
  geese: 'The river path, by day. Mind your manners.', glasses: 'A professor on the sidewalk is looking for something.', hawk: 'A wide square with pigeons. Something looks down on it.', laptop: 'Sit where people work. Somebody has to go for a minute.', lecture: 'Pigeons on a square, and one that has the floor.',
  onlookers: 'Stand quite still in the street for half a minute.', phonecall: 'Shoelaces come undone in the best places.', photo: 'Two people and one phone, by day.', proposal: 'An evening at the river, or on the bridge over it.', queue: 'There is a line on the square. Ask.',
  rabbit: 'A lawn, before anybody is up.', raccoon: 'The bins, after dark.', racer: 'Ride a bike, not too fast. Somebody takes it personally.', sidestep: 'Somebody comes straight at you on the walk.', sleeper: 'Someone at a trolley stop is very tired.', snail: 'Wet ground. Watch where you step.',
  sorry: 'Lamp posts stand where people look at phones.', speech: 'Somebody on the sidewalk has cards in hand and no audience.', turkey: 'A crossing, and nobody drives on.', vending: 'An argument on the square. One side hums.', wave: 'Somebody over there means you. Or does not.', witness: 'Land where somebody can see it.',
};

// ---- the pen ----------------------------------------------------------------------------------------------------------------
const P = (d, c = '') => `<path d="${d}"${c && ` class="${c}"`}/>`, D = (x, y, r, c = '') => `<circle cx="${x}" cy="${y}" r="${r}"${c && ` class="${c}"`}/>`, E = (x, y, a, b, c = '', t = 0) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}"${c && ` class="${c}"`}${t ? ` transform="rotate(${t} ${x} ${y})"` : ''}/>`;
const B = (x, y, w, h, r = 2, c = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"${c && ` class="${c}"`}/>`, L = (d, w = 3, c = '') => `<path d="${d}" class="l${c && ` ${c}`}" stroke-width="${w}"/>`;
const G = (x, y, what, k = 1, t = 0) => `<g transform="translate(${x} ${y})${t ? ` rotate(${t})` : ''}${k === 1 ? '' : ` scale(${k})`}">${what}</g>`;
/** Somebody, from the front: head and shoulders, the feet of it at 0,0; 30 wide, 34 high. */
const one = (c = '') => D(0, -25, 7.5, c) + P('M-14 0V-4C-14 -12 -8 -15 0 -15S14 -12 14 -4V0Z', c), duck = (c = '') => P('M-9 -3C-9 -8 -3 -9 1 -8C1 -14 9 -15 10 -10L14 -8.500L10 -7C10 -1 5 1 -1 1C-7 1 -9 0 -12 -6Z', c);
const pigeon = (c = '') => P('M-14 3L-4 -7C-3 -14 7 -16 9 -9L14 -7L9 -5C9 4 3 8 -3 7L-4 6Z', c) + L('M-1 7V12M3 7V12', 1.8, c), post = (x) => B(x - 1.5, 14, 3, 42) + B(x - 4, 53, 8, 4, 1.5) + P(`M${x - 6} 14L${x - 4} 5H${x + 4}L${x + 6} 14Z`, 'a'), phone = (x, y, c = 'a') => B(x, y, 8, 14, 2, c);

const MARKS = {
  again: B(14, 24, 28, 26, 5) + L('M22 24V17H34V24', 3) + B(20, 24, 3, 26, 0, 'h') + B(33, 24, 3, 26, 0, 'h') + D(20, 53, 3) + D(36, 53, 3) + L('M50 20A13 13 0 0 1 50 44M50 44L46 39M50 44L55 40', 3, 'a'),
  bagel: E(32, 37, 22, 17, 'a') + E(32, 35, 7, 5, 'h') + ['21 28', '30 24', '41 27', '46 35', '20 40', '40 45', '29 48'].map((q) => D(...q.split(' '), 1.5, 'h')).join('') + L('M26 14C24 11 28 9 26 5M37 14C35 11 39 9 37 5', 2.6),
  balloon: E(34, 23, 14, 17, 'a') + P('M31 39H37L39 43H29Z', 'a') + L('M34 43C30 49 38 51 33 59', 2.2) + L('M27 17C28 13 31 11 34 11', 2.4, 'hl'),
  cat: P('M18 54C16 40 20 32 27 30L25 14L32 20H38L45 14L44 28C44 32 42 34 40 35C44 42 44 48 43 54Z') + D(31.500, 25, 1.7, 'h') + D(39, 25, 1.7, 'h') + L('M18 52C8 52 8 40 13 36', 4) + B(28, 33.500, 12, 3, 1.5, 'a'),
  circles: L('M32 12A20 20 0 1 1 13 26M13 26L11 17M13 26L22 24', 3, 'a') + G(32, 42, one(), 0.62) + L('M44 40V22', 2) + P('M44 21L53 24.500L44 28Z'),
  commuter: B(10, 10, 44, 44, 9) + B(16, 17, 32, 30, 4, 'h') + G(31, 35, pigeon('a')) + L('M41 17V27', 2) + L('M38 30A3 3 0 1 0 44 30A3 3 0 1 0 38 30', 2),
  companion: G(22, 54, one(), 0.95) + G(43, 54, one('a'), 0.95),
  ducks: G(15, 46, duck('a'), 1.15) + G(33, 46, duck(), 0.75) + G(46, 46, duck(), 0.62) + G(57.500, 46, duck(), 0.5) + L('M6 52H60', 2.4),
  gazers: G(17, 56, one(), 0.8) + G(47, 56, one(), 0.8) + G(32, 58, one(), 0.8) + P('M14 14C22 12 27 13 32 17C37 13 42 12 50 14C43 15 38 18 36 22H28C26 18 21 15 14 14Z', 'a'),
  geese: P('M10 42C14 34 24 32 32 34C34 28 30 20 32 14C34 7 44 7 45 14L54 17L45 19C44 26 46 32 44 40C42 48 32 50 24 49C17 48 12 46 6 38Z') + D(40, 13.500, 1.5, 'h') + L('M27 49V56M35 49V56M27 56H32M35 56H40', 2.4, 'a'),
  glasses: G(32, 62, one(), 1.55) + L('M21 13A5 5 0 1 0 31 13A5 5 0 1 0 21 13M33 13A5 5 0 1 0 43 13A5 5 0 1 0 33 13', 2.6, 'a'),
  hawk: P('M4 20C14 14 25 17 32 25C39 17 50 14 60 20C52 22 46 27 43 33L36 35L38 45L32 42L26 45L28 35L21 33C18 27 12 22 4 20Z') + G(20, 56, pigeon('a'), 0.5) + G(44, 57, pigeon('a'), 0.5),
  laptop: P('M14 16H50V44H14Z') + B(18, 20, 28, 20, 1, 'h') + P('M7 46H57L54 52H10Z') + E(32, 30, 8, 5.500, 'a') + D(32, 30, 2.5, 'h'),
  lecture: B(8, 8, 32, 22, 3) + L('M14 15H31M14 22H26', 2.6, 'hl') + G(40, 44, pigeon('a'), 1.1) + G(12, 53, pigeon(), 0.55) + G(26, 53, pigeon(), 0.55) + B(35, 56, 14, 3, 1),
  onlookers: G(32, 52, one('a'), 0.85) + G(12, 44, one(), 0.6) + G(52, 44, one(), 0.6) + G(16, 60, one(), 0.6) + G(48, 60, one(), 0.6),
  phonecall: G(25, 56, one(), 1.25) + phone(37, 20) + L('M50 18C53 22 53 28 50 32M55 14C60 21 60 29 55 36', 2.6, 'a'),
  photo: B(8, 18, 48, 34, 6) + P('M22 18L26 12H38L42 18Z') + D(32, 35, 11, 'h') + D(32, 35, 7, 'a') + D(49, 25, 2, 'h'),
  proposal: L('M6 48C16 28 48 28 58 48M6 48H58M18 48V37M32 48V33M46 48V37', 3) + L('M25 19A7 7 0 1 0 39 19A7 7 0 1 0 25 19', 3, 'a') + P('M28 10L32 5L36 10L32 14Z', 'a'),
  queue: G(11, 50, one(), 0.62) + G(25, 50, one(), 0.62) + G(39, 50, one(), 0.62) + G(53, 50, one('a'), 0.62) + L('M4 56H60', 2.6),
  rabbit: P('M12 48C10 36 20 28 32 30C35 26 38 25 41 25C36 18 36 10 39 7C44 10 46 17 46 24C53 27 56 33 52 37C49 39 46 39 44 40L46 52H18C15 52 13 51 12 48Z') + D(47, 30, 1.6, 'h') + D(12, 43, 5, 'a'),
  raccoon: P('M12 14L22 17C28 14 36 14 42 17L52 14L50 28C52 42 42 52 32 52S12 42 14 28Z') + P('M15 29C20 24 28 27 30 33C27 39 19 39 15 34ZM49 29C44 24 36 27 34 33C37 39 45 39 49 34Z', 'h') + D(24, 32, 2.2, 'a') + D(40, 32, 2.2, 'a') + E(32, 44, 3.500, 2.500, 'h'),
  racer: L('M7 44A9 9 0 1 0 25 44A9 9 0 1 0 7 44M39 44A9 9 0 1 0 57 44A9 9 0 1 0 39 44', 3) + L('M16 44L25 28H42L48 44M25 28L32 44H16M32 44L42 28M42 28L40 21H47M22 24H29', 3) + L('M4 18H16M2 26H12', 2.8, 'a'),
  sidestep: G(20, 48, one(), 0.8) + G(44, 48, one(), 0.8) + L('M12 56H28M12 56L16 52.500M12 56L16 59.500M52 56H36M52 56L48 52.500M52 56L48 59.500', 2.6, 'a'),
  sleeper: B(8, 42, 48, 5, 2) + L('M14 47V56M50 47V56', 3.4) + D(18, 32, 7) + P('M26 40V33C32 28 44 30 54 36V40Z') + L('M32 20H38L32 27H38M43 9H52L43 19H52', 2.8, 'a'),
  snail: P('M6 50C14 50 22 48 26 42H46C50 42 50 34 50 30L56 30C58 40 56 52 46 52H10C6 52 5 51 6 50Z') + D(31, 32, 14, 'a') + L('M31 32A4 4 0 0 1 38 30A8 8 0 0 1 24 35A10 10 0 0 1 30 22', 2.6, 'hl') + L('M52 30L49 21M56 30L59 22', 2.2),
  sorry: post(44) + G(20, 57, one(), 1.05) + L('M31 24L36 21M31 31L37 31M30 17L33 13', 2.6, 'a'),
  speech: G(22, 57, one(), 1.1) + B(36, 38, 13, 9, 1.5, 'a') + P('M34 8H56C58 8 59 9 59 11V22C59 24 58 25 56 25H44L37 31L38 25H34C32 25 31 24 31 22V11C31 9 32 8 34 8Z') + L('M37 14H53M37 19.500H48', 2.4, 'hl'),
  turkey: P('M32 34L8 34C6 22 14 10 26 9C36 6 50 16 48 32Z') + L('M31 32L14 27M31 32L20 16M31 32L32 12M31 32L42 17', 2.2, 'hl') + P('M20 40C20 32 30 28 38 32C42 28 42 22 45 20C49 18 53 21 52 25L57 27L52 28C52 38 48 50 34 50C26 50 20 46 20 40Z') + P('M50 28C54 30 54 35 52 37C50 35 49 31 50 28Z', 'a') + D(48.500, 24, 1.4, 'h') + L('M31 50V57M38 50V57', 2.4),
  vending: B(14, 7, 36, 50, 4) + B(19, 12, 19, 28, 1.5, 'h') + [0, 1, 2].map((r) => [0, 1, 2].map((c) => B(21.500 + c * 5, 15 + r * 8.500, 3.500, 5.500, 1, r === 1 && c === 1 ? 'a' : '')).join('')).join('') + B(19, 45, 26, 6, 1.5, 'h') + D(44, 18, 2, 'h') + D(44, 25, 2, 'h'),
  wave: G(24, 58, one(), 1.3) + L('M41 50C48 44 48 34 46 26', 6) + L('M54 28C57 23 57 18 54 13M39 24C36 20 36 16 38 12', 2.6, 'a'),
  witness: G(18, 58, one(), 1) + L('M27 42L36 33', 4) + P('M36 22C42 15 52 11 60 12L52 17L56 22L47 21C43 25 39 26 35 26Z', 'a') + L('M30 14H38M27 20H33', 2.4, 'a'),
};

export const markSvg = (id) => (Object.hasOwn(MARKS, id) ? `<svg class="mark" viewBox="0 0 64 64" aria-hidden="true">${MARKS[id]}</svg>` : '');
export const foundList = (encounters) => encounters.map((e) => ({ id: e.id, name: e.title, hint: HINTS[e.id] ?? '', note: e.blurb ?? '', svg: markSvg(e.id) }));
