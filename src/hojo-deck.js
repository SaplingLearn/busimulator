// Where the raised deck of the former hotel at 575 Commonwealth Avenue is, its drives and steps: the part of
// src/hojo-grounds.js that src/land.js needs too, so it asks nothing of the ground. Pure: no three.js, no DOM.
//
//   hojoTop(x, z)       height of the deck, its drives and its steps there; NaN beside them
//   hojoFeet(x, y, z)   the height src/collision.js is asked with for somebody on the deck; -1: not on it
//   UP                  everybody and everything on the deck is that much higher in the collision world than it is

import { HOJO } from './hojo-data.js';

const [X0, Z0, X1, Z1] = HOJO.box;
export const UP = 1.5, ON = 0.5;
const PIECES = HOJO.upper.map(([name, q, [a, b, c]]) => ({ name, q: q.flat(), a, b, c }));
export const within = (q, x, z) => { let c = false; for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) if ((q[i + 1] > z) !== (q[j + 1] > z) && x < ((q[j] - q[i]) * (z - q[i + 1])) / (q[j + 1] - q[i + 1]) + q[i]) c = !c; return c; };
export const boxed = (x, z) => x > X0 && x < X1 && z > Z0 && z < Z1;

export function hojoTop(x, z) {
  if (!boxed(x, z)) return NaN;
  for (let i = 0; i < PIECES.length; i++) { const p = PIECES[i]; if (within(p.q, x, z)) return p.a * x + p.b * z + p.c; }
  return NaN;
}
export function hojoFeet(x, y, z) { if (y < ON || y > 1.5 || !boxed(x, z)) return -1; const t = hojoTop(x, z); return t === t && Math.abs(y - t) < 0.4 ? y + UP : -1; }
