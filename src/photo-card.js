// The finished picture of the photo mode (src/photo-mode.js): the name of the place, the hour and the credits on it, and a file.
//
//   cardFacts({ x, y, z, inside, hours, places, found, names, stops, stretches }) -> { place, time }
//   layout({ width, height, frame, place, time, measure }) -> { boxes, lines }      where everything stands; pure
//   drawCard(ctx2d, picture, layout)                         the picture, the dark behind the words, the words
//   fileName({ place, time })                                'proto-campus-the-chapel-10-24.png'
//   toFile(canvas, name) -> Promise<File>                    a PNG, made here: nothing leaves the browser
//
// THE CREDITS STAND ON EVERY PICTURE. `frame` switches only the name and the hour; there is no way to a card without CREDITS, and a
// narrow card gives them more lines instead of fewer words. No logo, no crest, no colour that belongs to anybody.
//
// The name of the place comes from the game's own lists only. What the player has not found for the passport yet is called after its part
// of the campus, so that no picture gives it away. What a shut room is for is never said: indoors only a house with a name in the game has one.

export const CREDITS = '© OpenStreetMap contributors · Street records: City of Boston, City of Cambridge · Land cover: MassGIS and NOAA · Independent fan project, not affiliated with Boston University';
export const TITLE = 'Proto Campus';
const FONT = 'Gabarito, system-ui, sans-serif', DARK = '17, 25, 37'; // --ui-font and --ui-dark of src/ui.css
const STOP_NEAR = 60;                             // m
const reach = (p) => 1.5 * p.r + 15;              // m round a place of the passport that still carry its name
/** The names of two stops are the university's initials: right on a sign at the stop, but no headline for a picture that goes round. */
const NOT_OURS = /\bBU\b|university/i;
const during = (h, hours) => !hours || (hours[0] <= hours[1] ? h >= hours[0] && h < hours[1] : h >= hours[0] || h < hours[1]);

/** inside: the building the player is in (its id), or ''. places, stretches: src/passport-places.js; found(id): is it in the passport? names: { id: [name] }, src/overview-places.js; stops: [{ name, x, z }]. */
export function cardFacts({ x, y = 0, z, inside = '', hours = 0, places = [], found = () => true, names = {}, stops = [], stretches }) {
  const m = Math.floor(hours * 60 + 1e-6) % 1440, time = `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
  const part = (stretches.find((s) => x < s.to) ?? stretches[stretches.length - 1]).name; // from the west
  const say = (place) => ({ place: place && !NOT_OURS.test(place) ? place : part, time });
  if (inside) {
    const name = names[inside]?.[0];
    return say(places.some((p) => !found(p.id) && (p.inside === inside || p.name === name)) ? part : name);
  }
  let best = null, least = Infinity;
  for (const p of places) {
    const d = Math.hypot(p.x - x, p.z - z);
    if (d < least && d <= reach(p) && !p.inside && during(hours, p.hours) && (!p.y || (y >= p.y[0] && y <= p.y[1]))) { best = p; least = d; }
  }
  if (best) return say(found(best.id) ? best.name : part);
  least = STOP_NEAR;
  for (const s of stops) { const d = Math.hypot(s.x - x, s.z - z); if (d < least) { best = s; least = d; } }
  return say(best?.name);
}

/** The credits in lines no wider than that: between two sources where it can, else between two words. */
export function broken(text, width, wide) {
  const lines = []; let line = '';
  for (const part of text.split(' · ')) {
    const more = line ? `${line} · ${part}` : part;
    if (wide(more) <= width) { line = more; continue; }
    if (line) lines.push(line); line = '';
    for (const word of part.split(' ')) { const w = line ? `${line} ${word}` : word; if (line && wide(w) > width) { lines.push(line); line = word; } else line = w; }
  }
  return line ? [...lines, line] : lines;
}

/**
 * measure(text, size, weight) -> width in px. lines: { text, x, y (its baseline), size, weight, alpha, top, bottom }; boxes: { x, y, width, height, stops: [[0..1, alpha], ...] },
 * the dark that comes up from the lower edge: .7 and more behind the small words, which is enough for them over snow and white walls.
 */
export function layout({ width, height, frame = true, place = '', time = '', measure }) {
  const side = Math.min(width, height), edge = Math.round(side * 0.025), room = width - 2 * edge, lines = [];
  const put = (text, size, weight, alpha, y) => lines.push({ text, x: edge, y: Math.round(y), size, weight, alpha, top: y - size * 0.78, bottom: y + size * 0.24 });
  const small = Math.max(14, Math.ceil(side * 0.015)), credit = broken(CREDITS, room, (t) => measure(t, small, 500));
  let y = height - edge - small * 0.24;
  for (let i = credit.length - 1; i >= 0; i--) { put(credit[i], small, 500, 0.92, y); y -= small * 1.32; }
  const first = lines[lines.length - 1].top, stops = [];
  if (!frame) {
    const from = first - small * 3, box = height - from;
    return { lines, boxes: [{ x: 0, y: from, width, height: box, stops: [[0, 0], [(small * 2.4) / box, 0.7], [1, 0.8]] }] };
  }
  const second = Math.round(side * 0.022); let big = Math.round(side * 0.05); // (a long name gets smaller letters, never two lines)
  const w = measure(place, big, 700); if (w > room) big = Math.floor((big * room) / w);
  y = first - small * 0.7 - second * 0.24; put(`${time}, ${TITLE}`, Math.max(14, second), 500, 0.92, y);
  y = lines[lines.length - 1].top - big * 0.34; put(place, big, 700, 1, y);
  const top = lines[lines.length - 1].top, from = Math.max(0, top - big * 2.2), box = height - from, at = (v) => (v - from) / box;
  stops.push([0, 0], [at(top - big * 1.1), 0.16], [at(top), 0.5], [at(lines[lines.length - 2].top - big * 0.1), 0.72], [1, 0.84]);
  return { lines, boxes: [{ x: 0, y: from, width, height: box, stops }] };
}

export function drawCard(g, picture, { boxes, lines }) {
  g.drawImage(picture, 0, 0);
  for (const b of boxes) {
    const dark = g.createLinearGradient(0, b.y, 0, b.y + b.height); for (const [t, a] of b.stops) dark.addColorStop(Math.min(1, Math.max(0, t)), `rgba(${DARK}, ${a})`);
    g.fillStyle = dark; g.fillRect(b.x, b.y, b.width, b.height);
  }
  g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  for (const l of lines) { g.font = `${l.weight} ${l.size}px ${FONT}`; g.fillStyle = `rgba(255, 255, 255, ${l.alpha})`; g.fillText(l.text, l.x, l.y); }
}
/** measure() of a real canvas. */
export const measureOn = (g) => (text, size, weight) => { g.font = `${weight} ${size}px ${FONT}`; return g.measureText(text).width; };
/** The game's font is there before a word is drawn (a canvas does not wait for it). */
export async function fontReady(doc = globalThis.document) { try { await Promise.all(['700 40px Gabarito', '500 20px Gabarito'].map((f) => doc.fonts.load(f, CREDITS))); } catch { /* then the system's */ } }

const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
export const fileName = ({ place, time }) => `${plain(TITLE)}-${plain(place) || 'campus'}-${plain(time.padStart(5, '0'))}.png`;

export const toFile = (canvas, name) => new Promise((ok, no) => { canvas.toBlob((b) => { if (b) ok(new File([b], name, { type: 'image/png' })); else no(new Error('no picture')); }, 'image/png'); });
