// What people give away at the events of src/happenings/, as things to stick into the passport.
//
//   giftsOf(events) -> [{ key: 'flyer/pigeons', kind, id, who ('' when the gift has a name of its own), name }]   every gift of the week, once. Pure
//   paintGift(gift, size) -> a canvas with the thing on it
//
// A club's flyer, button or sticker carries the club's own drawing (src/happenings/clubs.js); a gift of another event may bring
// one (gift.icon(g), in a square of 100 x 100, and gift.color) or has one here, in DRAWN. Without a drawing it is a plain paper tag with its name.
import { CLUBS } from './happenings/clubs.js';
import { fit, letter } from './happenings/sheet.js';

const PAPER = '#fbfaf5', INK = '#26343d';
const css = (hex) => (typeof hex === 'number' ? `#${hex.toString(16).padStart(6, '0')}` : hex);

const fill = (g, c, d) => { g.fillStyle = c; g.fill(new Path2D(d)); };
const line = (g, c, w, d) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(d)); };
const dot = (g, c, x, y, r) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const say = (g, t, x, y, h, c, w = 92) => letter(g, t, x, y, fit(t, w, h), c, { align: 0.5, shaky: 0.4, weight: 0.19 });
/** The drawings of what is given away outside the plaza. who: when the one who gives it is not who it is from. */
const DRAWN = {
  'button/delayed-signals': { color: '#2b3a55', icon(g) { fill(g, '#0f1a2c', 'M36 8H64V74H36Z'); for (const [i, c] of [[0, '#5a2a2c'], [1, '#f3c33c'], [2, '#1f4a38']]) dot(g, c, 50, 20 + i * 21, 8); line(g, '#f3c33c', 3.5, 'M26 32Q18 41 26 50M16 26Q4 41 16 56M74 32Q82 41 74 50M84 26Q96 41 84 56'); say(g, 'DELAYED', 50, 92, 14, PAPER, 70); } },
  'sticker/egg-drop': { who: 'The Great Egg Drop', icon(g) { fill(g, '#d94c5c', 'M10 42C12 4 88 4 90 42Q80 34 70 42Q60 34 50 42Q40 34 30 42Q20 34 10 42Z'); fill(g, '#f4e2b8', 'M30 42C32 22 42 13 50 13C58 13 68 22 70 42Q60 34 50 42Q40 34 30 42Z'); line(g, INK, 1.8, 'M11 43L44 70M31 43L47 68M69 43L53 68M89 43L56 70'); fill(g, '#efd3b0', 'M50 62C60 62 66 76 66 84C66 93 59 98 50 98C41 98 34 93 34 84C34 76 40 62 50 62Z'); dot(g, INK, 44, 82, 2.2); dot(g, INK, 56, 82, 2.2); dot(g, INK, 50, 90, 2.6); } },
  'sticker/squirrel-census': { icon(g) { fill(g, '#8a5a3a', 'M60 88C98 88 98 50 82 40C96 28 84 4 66 10C50 16 52 34 62 40C70 46 66 58 58 62Z'); fill(g, '#a8714a', 'M22 90C22 62 34 50 46 50C60 52 66 70 64 90Z'); fill(g, '#a8714a', 'M16 40C16 28 28 22 38 26L42 16L47 29C54 36 52 50 42 54C30 58 18 52 16 40Z'); fill(g, '#f0e0c8', 'M26 88C26 72 32 62 40 62C46 66 46 80 42 88Z'); dot(g, INK, 31, 37, 3); dot(g, INK, 16, 43, 2.6); fill(g, '#c98a2f', 'M8 62H26V66Q26 78 17 80Q8 78 8 66Z'); fill(g, '#6f4a26', 'M6 56H28V64H6Z'); line(g, '#a8714a', 6, 'M40 66L26 68'); } },
  'sticker/last-trolley': { who: 'A film on the lawn', icon(g) { fill(g, '#26343d', 'M8 6H92V94H8Z'); dot(g, '#f6e7b0', 72, 26, 11); fill(g, '#1d6b45', 'M20 74V44Q20 36 28 36H62Q70 36 70 44V74Z'); fill(g, '#f3c33c', 'M27 43H37V56H27ZM41 43H51V56H41ZM55 43H64V56H55Z'); fill(g, PAPER, 'M20 61H70V64H20Z'); dot(g, PAPER, 32, 76, 5); dot(g, PAPER, 58, 76, 5); line(g, PAPER, 2, 'M45 36L54 27M10 81H90'); say(g, 'THE END', 50, 91, 7, '#f3c33c', 60); } },
  'sticker/thursday-apple': { icon(g) { fill(g, '#c23b35', 'M50 30C38 18 10 24 12 54C14 80 32 96 42 94Q50 90 58 94C68 96 86 80 88 54C90 24 62 18 50 30Z'); line(g, '#5a3d24', 5, 'M50 32Q50 18 56 8'); fill(g, '#4f8a4a', 'M54 20C62 6 78 6 84 10C80 22 66 26 54 20Z'); g.save(); g.translate(56, 60); g.rotate(-0.16); fill(g, '#f3c33c', 'M-25 -13H25V13H-25Z'); say(g, 'THURSDAY', 0, 5, 10, INK, 42); g.restore(); } },
  'button/dog-hour': { who: 'Dog Appreciation Hour', color: '#e0a13c', icon(g) { fill(g, '#7a4a2c', 'M24 26C8 26 6 58 18 66C28 64 30 44 32 34ZM76 26C92 26 94 58 82 66C72 64 70 44 68 34Z'); fill(g, '#a8683c', 'M50 16C74 16 78 36 74 54C72 74 62 84 50 84C38 84 28 74 26 54C22 36 26 16 50 16Z'); fill(g, PAPER, 'M50 18C56 30 54 44 62 56C66 72 58 82 50 82C42 82 34 72 38 56C46 44 44 30 50 18Z'); dot(g, INK, 37, 42, 4); dot(g, INK, 63, 42, 4); fill(g, INK, 'M42 55H58Q58 64 50 66Q42 64 42 55Z'); line(g, INK, 2.4, 'M50 66V71Q44 76 40 72M50 71Q56 76 60 72'); fill(g, '#d9606c', 'M46 74H56V80Q56 88 51 88Q46 88 46 80Z'); } },
  'button/go-team': { who: 'A line for the game', color: '#b0432c', icon(g) { fill(g, PAPER, 'M8 30H92V58H8Z'); fill(g, '#26343d', 'M8 30H18V58H8ZM82 30H92V58H82Z'); line(g, PAPER, 3, 'M4 35H8M4 44H8M4 53H8M92 35H96M92 44H96M92 53H96'); say(g, 'TEAM', 50, 53, 19, '#b0432c', 56); say(g, 'ANY TEAM', 50, 78, 10, PAPER, 60); } },
};

/** What nobody gives him: he gets it for something he did. first-ride: src/tram-ride.js. */
const OWN = [{ kind: 'sticker', id: 'first-ride', name: 'The first ride', big: 'RIDE', small: '', color: '#1d6b45', ink: PAPER,
  icon(g) { fill(g, PAPER, 'M4 24H96V40A9 9 0 0 0 96 58V76H4V58A9 9 0 0 0 4 40Z'); fill(g, '#1d6b45', 'M22 62V38Q22 31 29 31H71Q78 31 78 38V62Z'); fill(g, '#cfe3ea', 'M27 36H38V47H27ZM42 36H58V47H42ZM62 36H73V47H62Z'); fill(g, PAPER, 'M22 51H78V54H22Z'); dot(g, INK, 34, 64, 5); dot(g, INK, 66, 64, 5); line(g, INK, 2, 'M50 31L57 25M43 25H70M14 70H86'); say(g, 'ONE RIDE', 50, 90, 12, INK, 60); } }];

export function giftsOf(events) {
  const all = new Map(OWN.map((g) => [`${g.kind}/${g.id}`, { key: `${g.kind}/${g.id}`, who: '', ...g }]));
  for (const ev of events) for (let day = 0; day < 7; day++) for (const t of (typeof ev.talk === 'function' ? ev.talk(day) : ev.talk) ?? []) {
    const g = t.gift; if (!g || all.has(`${g.kind}/${g.id}`)) continue;
    const own = DRAWN[`${g.kind}/${g.id}`], who = own?.who ?? t.who ?? ev.title, club = Object.hasOwn(CLUBS, g.id) && CLUBS[g.id].gift?.kind === g.kind ? CLUBS[g.id] : null;
    all.set(`${g.kind}/${g.id}`, { key: `${g.kind}/${g.id}`, kind: g.kind, id: g.id, who: g.name ? '' : who, name: g.name ?? `${g.kind[0].toUpperCase()}${g.kind.slice(1)}, ${who}`, icon: g.icon ?? club?.icon ?? own?.icon ?? null, big: (g.big ?? club?.big ?? g.kind).toUpperCase(), small: club?.small ?? '', color: css(g.color ?? club?.cloth ?? own?.color ?? 0x5b7f95), ink: club?.ink ?? PAPER });
  }
  return [...all.values()];
}

export function paintGift(q, size) {
  const c = document.createElement('canvas'), ratio = Math.min(2, globalThis.devicePixelRatio || 1); c.width = c.height = size * ratio; c.setAttribute('aria-hidden', 'true');
  const g = c.getContext('2d'); g.scale((size * ratio) / 200, (size * ratio) / 200); // drawn in a square of 200
  const icon = (x, y, s, to = g) => { if (!q.icon) return; to.save(); to.translate(x, y); to.scale(s / 100, s / 100); q.icon(to); to.restore(); };
  const words = (t, x, y, w, most, color, more) => { const s = t.replace(/[^A-Z0-9 .,!?':\-+/]/g, ''); if (s) letter(g, s, x, y, fit(s, w, most), color, { align: 0.5, shaky: 0.6, weight: 0.18, ...more }); };
  const shade = (blur, y, a = 0.3) => { g.shadowColor = `rgba(23,37,31,${a})`; g.shadowBlur = blur * ratio; g.shadowOffsetY = y * ratio; };
  const flat = () => { g.shadowColor = 'transparent'; };
  if (q.kind === 'flyer' || q.kind === 'bookmark' || !q.icon) {
    const [w, h] = q.kind === 'bookmark' ? [66, 178] : q.icon ? [126, 176] : [150, 92], x = 100 - w / 2, y = 100 - h / 2;
    shade(5, 2); g.fillStyle = PAPER; g.fillRect(x, y, w, h); flat(); g.fillStyle = q.color;
    if (q.kind === 'bookmark') { g.fillRect(x, y, w, h - 44); g.fillStyle = q.color; for (let i = 0; i < 5; i++) g.fillRect(x + 9, y + h - 34 + i * 6, i % 2 ? 48 : 38, 2); icon(x + 5, y + 14, 56); words(q.big.split(' ')[0], 100, y + 112, w - 12, 15, q.ink); g.beginPath(); g.fillStyle = '#eef1ea'; g.arc(100, y + 8, 4, 0, 7); g.fill(); }
    else if (q.icon) { g.fillRect(x, y, w, 40); words(q.big, 100, y + 27, w - 14, 17, q.ink); icon(x + 22, y + 48, 82); g.fillStyle = INK; words(q.small, 100, y + 147, w - 16, 10, INK, { shaky: 0.2 }); g.globalAlpha = 0.35; for (let i = 0; i < 2; i++) g.fillRect(x + 18, y + 155 + i * 7, w - 36 - i * 24, 2.5); g.globalAlpha = 1; }
    else { g.fillRect(x, y, 12, h); words(q.big, 106, 108, w - 34, 26, INK); }
    if (q.kind !== 'bookmark') { g.fillStyle = 'rgba(214,205,160,.72)'; g.save(); g.translate(100, y - 3); g.rotate(-0.05); g.fillRect(-24, -7, 48, 14); g.restore(); } // tape
  } else if (q.kind === 'button' || q.kind === 'badge') {
    shade(7, 4, 0.4); g.fillStyle = q.color; g.beginPath(); g.arc(100, 98, 70, 0, 7); g.fill(); flat();
    g.save(); g.beginPath(); g.arc(100, 98, 70, 0, 7); g.clip(); icon(48, 42, 104);
    g.strokeStyle = 'rgba(0,0,0,.2)'; g.lineWidth = 7; g.beginPath(); g.arc(100, 98, 68, 0, 7); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.65)'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.arc(100, 98, 58, 3.6, 4.5); g.stroke(); g.restore();
  } else { // cut out round its shape: the drawing eight times in white below itself
    const s = document.createElement('canvas'); s.width = s.height = 200 * ratio; const t = s.getContext('2d'); t.scale(ratio, ratio); icon(33, 33, 134, t);
    const w = document.createElement('canvas'); w.width = w.height = 200 * ratio; const u = w.getContext('2d'); u.drawImage(s, 0, 0); u.globalCompositeOperation = 'source-in'; u.fillStyle = PAPER; u.fillRect(0, 0, w.width, w.height);
    const m = document.createElement('canvas'); m.width = m.height = 200 * ratio; const v = m.getContext('2d'); for (let i = 0; i < 24; i++) v.drawImage(w, Math.cos(i * 0.2618) * 8 * ratio, Math.sin(i * 0.2618) * 8 * ratio);
    shade(5, 2); g.drawImage(m, 0, 0, 200, 200); flat(); g.drawImage(s, 0, 0, 200, 200);
  }
  return c;
}
