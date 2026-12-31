// How one learns that there is a game in the arena: a board on the pavement by its doors, all week, and on the evening itself a word from
// whoever hurries past. When: src/arena/schedule.js.
import { ARENA, CLOSE, DOORS, gameDay } from '../arena/schedule.js';
import { sign } from './props-more.js';

const BOARDS = [{ x: -845.2, z: -174.6, h: Math.PI - 0.1 }, { x: -814.6, z: -180.2, h: Math.PI + 0.3 }];

export const gameboard = {
  id: 'gameboard', title: 'The board outside the arena', at: { x: -830, z: -177, r: 18 }, open: () => true,
  pictures: { board: sign(180, 285, '#a3202c', [['HOCKEY', 0.2, 0.13, '#fff8ea'], ['FRIDAY', 0.4, 0.1, '#fff8ea'], ['SATURDAY', 0.53, 0.1, '#fff8ea'], ['7:00', 0.75, 0.15, '#f0c24a'], ['DOORS 5:30', 0.9, 0.07, '#fff8ea']]),
    open: sign(180, 285, '#28415f', [['THE ICE', 0.19, 0.14, '#fff8ea'], ['IS OPEN', 0.36, 0.14, '#fff8ea'], ['FIVE SHOTS', 0.57, 0.12, '#f0c24a'], ['COME IN', 0.72, 0.09, '#fff8ea'], ['HOCKEY FRIDAY 7:00', 0.9, 0.06, '#fff8ea']]) }, // (a day without a game)
  props(kit, day) { for (const b of BOARDS) kit.aboard(b, { w: 0.66, h: 1.05, pic: gameDay(day) ? 'board' : 'open' }); },
  people: [],
  talk: (day) => BOARDS.map((b) => ({ x: b.x, z: b.z + 1.1, r: 1.5, on: () => true, hint: 'read the board', who: 'The board', lines: gameDay(day)
    ? ['Hockey tonight. Doors 5:30, puck at 7:00. Come in, up the stairs, and down to your seat.', 'Under it, by hand: bring a scarf. It is an ice rink.']
    : ['The ice is open today. Five shots at the goalkeeper, sticks are inside, ask in the lobby.', 'Hockey, Friday and Saturday. Doors 5:30, puck at 7:00.', 'Under it, by hand: the goalkeeper gets better. Do you?'] })),
};
export const gamecall = {
  id: 'gamecall', title: 'Game night', at: { x: -840, z: -252, r: 34 }, inside: ARENA, keep: [], open: (hours, day) => gameDay(day) && hours >= DOORS && hours < CLOSE - 0.8,
  remark: { r: 86, away: 135, // (from the middle of the ice: the pavement along the whole front. The passport's mark is for who is in the building: `inside`)
    who: 'Somebody in a red scarf', lines: [
    'There is a game tonight! In the arena, doors are open. Puck at seven.',
    'Hear that? That is six thousand people. Go in, the doors in the glass are open.',
    'You are walking away from a hockey game. Just so you know.',
  ] },
};
