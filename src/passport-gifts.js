// What people give away at the events of src/happenings/, as things to stick into the passport.
//
//   giftsOf(events) -> [{ key: 'flyer/pigeons', kind, id, who ('' when the gift has a name of its own), name }]   every gift of the week, once. Pure
//   paintGift(gift, size) -> a canvas with the thing on it
//
// A club's flyer, button or sticker carries the club's own drawing (src/happenings/clubs.js); a gift of another event may bring
// one: gift.icon(g), in a square of 100 x 100, and gift.color. Without a drawing it is a plain paper tag with its name.
import { CLUBS } from './happenings/clubs.js';
import { fit, letter } from './happenings/sheet.js';

const PAPER = '#fbfaf5', INK = '#26343d';
const css = (hex) => (typeof hex === 'number' ? `#${hex.toString(16).padStart(6, '0')}` : hex);

export function giftsOf(events) {
  const all = new Map();
  for (const ev of events) for (let day = 0; day < 7; day++) for (const t of (typeof ev.talk === 'function' ? ev.talk(day) : ev.talk) ?? []) {
    const g = t.gift; if (!g || all.has(`${g.kind}/${g.id}`)) continue;
    const who = t.who ?? ev.title, club = Object.hasOwn(CLUBS, g.id) && CLUBS[g.id].gift?.kind === g.kind ? CLUBS[g.id] : null;
    all.set(`${g.kind}/${g.id}`, { key: `${g.kind}/${g.id}`, kind: g.kind, id: g.id, who: g.name ? '' : who, name: g.name ?? `${g.kind[0].toUpperCase()}${g.kind.slice(1)}, ${who}`, icon: g.icon ?? club?.icon ?? null, big: (g.big ?? club?.big ?? g.kind).toUpperCase(), small: club?.small ?? '', color: css(g.color ?? club?.cloth ?? 0x5b7f95), ink: club?.ink ?? PAPER });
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
