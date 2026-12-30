// The photograph on the first page of the passport: head and shoulders of the character one plays (LOOKS of src/character.js),
// as flat shapes. No features: the players have none either.
import { LOOKS } from './character.js';

const css = (n) => `#${(n ?? 0x888888).toString(16).padStart(6, '0')}`;
const dark = (n, k = 0.8) => css((Math.round(((n >> 16) & 255) * k) << 16) | (Math.round(((n >> 8) & 255) * k) << 8) | Math.round((n & 255) * k));

/** who: the name of a character, or a look like those of LOOKS (src/wardrobe.js). */
export function portrait(who) {
  const l = typeof who === 'object' && who ? who : LOOKS.find((q) => q.name === who) ?? LOOKS[0], w = 50 * (l.shoulders ?? 1), skin = css(l.skin), hair = l.hair?.color, H = hair === undefined ? '' : css(hair), top = l.top.color, hat = l.headwear, out = [];
  const p = (d, c) => out.push(`<path d="${d}" fill="${c}"/>`), style = l.hair?.style;
  // hair behind the head
  if (style === 'long') p('M34 62C32 26 88 26 86 62L90 108H30Z', dark(hair, 0.85)); if (style === 'bob') p('M35 58C34 28 86 28 85 58L87 82H33Z', dark(hair, 0.85));
  if (style === 'ponytail') p('M78 48C100 46 98 80 90 94C86 82 86 66 76 60Z', dark(hair, 0.85)); if (style === 'afro') out.push(`<circle cx="60" cy="48" r="34" fill="${H}"/>`);
  if (style === 'bun') out.push(`<circle cx="60" cy="22" r="10" fill="${H}"/>`);
  // shoulders, neck
  p(`M${60 - w} 150V126Q${60 - w} 104 ${60 - w * 0.55} 100L48 94H72L${60 + w * 0.55} 100Q${60 + w} 104 ${60 + w} 126V150Z`, css(top)); p('M51 76H69V96Q60 106 51 96Z', dark(l.skin, 0.86));
  if (l.top.kind === 'hoodie') { p('M40 98Q60 88 80 98Q78 112 60 114Q42 112 40 98Z', dark(top, 0.78)); p('M52 97Q60 104 68 97L66 92H54Z', dark(l.skin, 0.86)); }
  if (['jacket', 'coat', 'vest'].includes(l.top.kind)) { const u = l.top.under ?? l.top.accent ?? 0xe7e5e0; p('M50 95L60 122L70 95Q60 102 50 95Z', css(u)); p('M50 93L42 99L56 128L60 120ZM70 93L78 99L64 128L60 120Z', dark(top, 0.8)); }
  if (l.top.kind === 'shirt') p('M50 93L60 103L52 109L46 97ZM70 93L60 103L68 109L74 97Z', dark(top, 0.85)); if (l.top.kind === 'puffer') for (const y of [112, 124, 136]) p(`M${61 - w} ${y}Q60 ${y + 5} ${59 + w} ${y}V${y + 2.5}Q60 ${y + 7.5} ${61 - w} ${y + 2.5}Z`, dark(top, 0.78));
  if (l.scarf) p('M42 90Q60 102 78 90L80 102Q60 114 40 102ZM66 104L78 102L80 130H69Z', css(l.scarf));
  if (/backpack|daypack|rolltop/.test(l.bag?.kind)) p(`M${60 - w * 0.68} 102H${60 - w * 0.5}L${60 - w * 0.46} 150H${60 - w * 0.68}ZM${60 + w * 0.68} 102H${60 + w * 0.5}L${60 + w * 0.46} 150H${60 + w * 0.68}Z`, css(l.bag.strap));
  // head
  out.push(`<ellipse cx="60" cy="58" rx="21" ry="26" fill="${skin}"/><ellipse cx="39" cy="60" rx="4" ry="6" fill="${dark(l.skin, 0.92)}"/><ellipse cx="81" cy="60" rx="4" ry="6" fill="${dark(l.skin, 0.92)}"/>`);
  if (l.beard) p('M39 62Q42 72 52 70Q60 66 68 70Q78 72 81 62Q82 86 60 87Q38 86 39 62Z', H);
  if (style && !hat) p(style === 'buzz' ? 'M39 54C38 28 82 28 81 54Q74 40 60 40Q46 40 39 54Z' : style === 'curly' ? 'M36 56C30 44 38 28 48 30C54 22 68 22 73 30C84 28 90 44 84 56Q80 46 72 46Q60 50 48 46Q40 46 36 56Z' : 'M37 58C33 24 87 24 83 58Q80 44 66 41Q50 47 42 45Q38 50 37 58Z', H);
  else if (style) p('M38 60C37 48 40 44 44 42H76C80 44 83 48 82 60L78 52H42Z', H);
  if (hat) {
    const c = css(hat.color), d = dark(hat.color);
    if (hat.kind === 'hijab') p('M60 26C26 26 30 70 34 88C28 96 34 112 60 116C86 112 92 96 86 88C90 70 94 26 60 26ZM60 38C78 38 78 58 76 68Q72 82 60 82Q48 82 44 68C42 58 42 38 60 38Z', c);
    if (hat.kind === 'beanie') { p('M37 46C36 18 84 18 83 46Z', c); p('M35 42H85V52H35Z', d); } if (hat.kind === 'cap') { p('M38 47C36 20 84 20 82 47Z', c); p('M36 45H84L92 53Q60 46 34 51Z', d); }
    if (hat.kind === 'bucket') { p('M42 44L46 26H74L78 44Z', c); p('M40 42H80L92 56Q60 48 28 56Z', d); } if (hat.kind === 'helmet') { p('M34 50C32 16 88 16 86 50Q60 42 34 50Z', c); for (const x of [46, 60, 74]) p(`M${x - 3} 28H${x + 3}L${x + 2} 42H${x - 2}Z`, d); }
  }
  if (l.glasses) { const shut = l.glasses === 'shades' ? '#1b1918' : 'none'; out.push(`<g fill="${shut}" stroke="#1b1918" stroke-width="2.2"><rect x="43" y="54" width="14" height="10" rx="4"/><rect x="63" y="54" width="14" height="10" rx="4"/><path d="M57 58H63"/></g>`); }
  if (l.headphones) out.push(`<path d="M37 60C34 18 86 18 83 60" fill="none" stroke="${css(l.headphones)}" stroke-width="4.5"/><rect x="33" y="52" width="8" height="18" rx="4" fill="${css(l.headphones)}"/><rect x="79" y="52" width="8" height="18" rx="4" fill="${css(l.headphones)}"/>`);
  return `<svg viewBox="0 0 120 150" aria-hidden="true"><rect width="120" height="150" fill="#d3e0e6"/>${out.join('')}</svg>`;
}
