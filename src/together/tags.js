// The names over the friends' heads, what they say under them, and for who is farther away or out of the picture a line at the right edge: name, arrow, metres. Elements of the page, no draw
// call, and never in a picture that the game saves. The arrow points through the air, as the crow flies: it says "on the other side" where a road or the tracks lie between, and nothing about going.
//
//   createTags(ctx, { together, places, hidden, map }) -> { update(dt), remove() }        update(): after the camera is set and after together.update()
//     hidden(): is nothing of this wanted now (photo mode)?   map(): is the view from above open? Then every friend has his name there
//   whereIs(friend, across) -> 'in a building', '24 m, on the other side', '1.2 km'
import { MODES } from './wire.js';
import { across } from './arrive.js';

export const TAGS = {
  far: 35, back: 32,           // m: up to there a name stands over the head; and it comes back there
  waits: 0.5,                  // s out of sight before the line at the edge takes over
  asks: 0.25, sides: 1,        // s between two looks at the metres, and at what lies between
  lines: 3,                    // so many lines at the edge; the rest is counted
  top: 3.4, edge: 5,           // em: a name stays so far from the top and the sides of the picture
};
const AWAY = { inside: 'in a building', car: 'in a car', tram: 'on the trolley', air: 'in the air', boat: 'in a rowing boat' };
export const metres = (d) => (d < 20 ? `${Math.round(d)} m` : d < 1000 ? `${Math.round(d / 10) * 10} m` : `${(d / 1000).toFixed(1)} km`);
export const whereIs = (f, other = false) => (!(f.far >= 0) ? 'not to be seen just now' : `${metres(f.far)}${AWAY[MODES[f.mode]] ? `, ${AWAY[MODES[f.mode]]}` : f.away ? ', not at the screen' : other ? ', on the other side' : ''}`);
const wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;

export function createTags(ctx, { together, places = null, hidden = () => false, map = () => false, doc = document, win = globalThis }) {
  const T = TAGS, el = (tag, cls, up) => { const e = doc.createElement(tag); if (cls) e.className = cls; up?.append(e); return e; };
  const root = el('div'), names = el('div', 'names', root), ways = el('div', 'ways', root), more = el('p', 'more', ways), of = new Map(), head = { x: 0, y: 0, z: 0 }, order = [], camera = ctx.camera;
  root.id = 'friends'; more.hidden = true; doc.body.append(root); let ask = 0, turnSides = 0, shown = true, em = 16, W = 0, H = 0;
  const off = places ? (x, z) => Math.min(places.roadClear(x, z), places.railSlack?.(x, z) ?? 9) : () => 9;
  const text = (e, t) => { if (e.was !== t) e.textContent = e.was = t; }, show = (e, on) => { if (e.hidden === on) e.hidden = !on; };
  function make(f) {
    const tag = el('div', 'tag'), name = el('b', '', tag), says = el('p', '', tag), way = el('div', 'way'), i = el('i', '', way), box = el('div', '', way), who = el('b', '', box), far = el('span', '', box), said = el('p', '', box);
    tag.hidden = way.hidden = says.hidden = said.hidden = true; names.append(tag); text(name, f.name); text(who, f.name); const t = { f, tag, says, way, i, far, said, x: NaN, y: NaN, turn: NaN, out: 9, other: false, on: false }; of.set(f, t); return t;
  }
  function drop(t) { t.tag.remove(); t.way.remove(); of.delete(t.f); }
  const v = { x: 0, y: 0, z: 0 };
  /** World -> v.x, v.y in px, v.z: how far before the lens; by the camera's own matrices, so the shifted lens of the menu is right too. */
  function project(x, y, z) {
    const m = camera.matrixWorldInverse.elements, p = camera.projectionMatrix.elements, a = m[0] * x + m[4] * y + m[8] * z + m[12], b = m[1] * x + m[5] * y + m[9] * z + m[13], c = m[2] * x + m[6] * y + m[10] * z + m[14], w = p[3] * a + p[7] * b + p[11] * c + p[15];
    v.z = -c; v.x = ((p[0] * a + p[4] * b + p[8] * c + p[12]) / w + 1) * 0.5 * W; v.y = (1 - (p[1] * a + p[5] * b + p[9] * c + p[13]) / w) * 0.5 * H; return c < -0.2;
  }

  return {
    root,
    update(dt) {
      for (const t of of.values()) if (t.f.hidden || !together.friends.includes(t.f)) drop(t);
      const on = !hidden() && together.friends.length > 0; if (on !== shown) { shown = on; root.hidden = !on; } if (!on) return;
      const above = map(), P = ctx.player.position, looks = (ask -= dt) <= 0; if (looks) { ask = T.asks; W = win.innerWidth; H = win.innerHeight; em = parseFloat(win.getComputedStyle?.(root)?.fontSize) || 16; order.length = 0; }
      const sides = looks && (turnSides -= T.asks) <= 0; if (sides) turnSides = T.sides; const view = camera.matrixWorld.elements, yaw = Math.atan2(view[8], view[10]); // (where the lens looks)
      for (const f of together.friends) {
        if (f.hidden) continue; const t = of.get(f) ?? make(f); if (!f.here) { show(t.tag, false); show(t.way, false); t.out = 9; continue; }
        together.others?.head(f.i, head); if (!f.drawn) { head.x = f.x; head.y = f.y + 2; head.z = f.z; }
        const before = project(head.x, head.y, head.z) && v.x > 0 && v.x < W && v.y < H && (!above || v.y > 0), near = f.drawn && f.far < (t.on ? T.far : T.back), sees = before && (above || near);
        t.out = sees ? 0 : t.out + dt; t.on = sees || (t.out < T.waits && t.on && before);
        if (t.on) { // in whole tenths of a pixel; nobody can see less, and then nothing is written while all stand still
          const x = Math.round((above ? v.x : Math.min(W - T.edge * em, Math.max(T.edge * em, v.x))) * 10) / 10, y = Math.round(Math.max(T.top * em, v.y) * 10) / 10;
          if (x !== t.x || y !== t.y) { t.x = x; t.y = y; t.tag.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -100%)`; }
        }
        show(t.tag, t.on); show(t.says, !!f.phrase); text(t.says, f.phrase); show(t.said, !!f.phrase); text(t.said, f.phrase);
        if (sides) t.other = f.far < 400 && !t.on && across(P, f, off);
        if (looks) { text(t.far, whereIs(f, t.other)); if (!t.on && !above) order.push(t); else show(t.way, false); }
        if (!t.way.hidden) { const turn = Math.round((-wrap(Math.atan2(P.x - f.x, P.z - f.z) - yaw) * 180) / Math.PI / 3) * 3; if (turn !== t.turn) { t.turn = turn; t.i.style.transform = `rotate(${turn}deg)`; } }
      }
      if (looks) { // the nearest first
        order.sort((a, b) => a.f.far - b.f.far); for (let k = 0; k < order.length; k++) { const t = order[k], e = t.way; show(e, k < T.lines); if (k < T.lines && ways.children[k] !== e) ways.insertBefore(e, ways.children[k] ?? null); }
        const rest = order.length - T.lines; show(more, rest > 0); if (rest > 0) text(more, `and ${rest} more`);
      }
    },
    remove() { root.remove(); of.clear(); },
  };
}
