// What is printed on the trolleys and at their stops: node tools/test_trolley_look.mjs (no browser, a second)
//   the sheet's fields lie apart; only letters that exist; no name, mark or word that may not be there (CLAUDE.md);
//   a train keeps its looks, about as many cars are wrapped as SHARE says; the minutes on the screens are the timetable's
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as ads from '../src/trolley-ads.js';
import { LETTERS, PAD } from '../src/print-letters.js';
import { SHARE, createLooks, createStopPrints, trainLook } from '../src/trolley-look.js';
import { stopTimes, trainsAt, SERVICE } from '../src/transit-schedule.js';

const { SHEET, cell, said, paintSheet } = ads, rows = [ads.DEST, ads.MINUTES, ads.NUMBERS, ads.WHO].flatMap((r) => Array.from({ length: r.n }, (_, i) => cell(r, i)));
const fields = [...ads.WRAPS, ...ads.KINGS, ...ads.QUEENS, ...ads.SHORTS, ...ads.POSTERS, ads.MAP, ...rows].map(([x, y, w, h]) => [x - PAD, y - PAD, w + 2 * PAD, h + 2 * PAD]);
fields.forEach((a, i) => {
  assert(a[0] >= 0 && a[1] >= 0 && a[0] + a[2] <= SHEET.w && a[1] + a[3] <= SHEET.h, `field ${i} (${a}) leaves the sheet`);
  for (const b of fields.slice(i + 1)) assert(!(a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3]), `field ${a} over ${b}`);
});
for (const [k, list] of [['WRAP', ads.WRAPS], ['KING', ads.KINGS], ['QUEEN', ads.QUEENS], ['SHORT', ads.SHORTS], ['POSTER', ads.POSTERS]]) assert.equal(ads.PICTURES[k].length, list.length, k);

let depth = 0; const g = new Proxy({}, { get: (_, k) => (k === 'save' ? () => depth++ : k === 'restore' ? () => depth-- : () => ({ addColorStop() {} })), set: () => true });
paintSheet(g); assert.equal(depth, 0);
const words = said(); assert(words.length > 50, 'nothing was painted');
for (const t of words) for (const c of t) assert(LETTERS[c], `no letter ${c} in "${t}"`);
for (const t of words) assert(!t.includes(','), `print-letters.js cuts the comma of "${t}"`);
// the agency, the university, and the firms, hospitals, banks, schools and museums that really advertise here
const NEVER = ('MBTA|MBCR|KEOLIS|TRANSIT AUTHORITY|MASSDOT|CHARLIE|GREEN LINE|RED LINE|BLUE LINE|ORANGE LINE|SILVER LINE|THE T|T|B|BOSTON|UNIVERSITY|TERRIER|TERRIERS|HARVARD|MIT|NORTHEASTERN|TUFTS|EMERSON|SUFFOLK|LESLEY|BERKLEE|SIMMONS|'
  + 'LYFT|UBER|VERIZON|AT&T|T-MOBILE|SPRINT|XFINITY|COMCAST|APPLE|GOOGLE|AMAZON|SAMSUNG|CITIZENS|SANTANDER|EASTERN BANK|TD|CHASE|CAPITAL ONE|BANK OF AMERICA|ROCKLAND|BROOKLINE BANK|CITGO|'
  + 'MASS GENERAL|BRIGHAM|BETH ISRAEL|LAHEY|DANA|FARBER|BLUE CROSS|HARVARD PILGRIM|SOKOLOVE|MORGAN|DUNKIN|DUNKIN\'|STARBUCKS|PEETS|TATTE|CAFFE NERO|DOORDASH|GRUBHUB|LEGAL SEA FOODS|'
  + 'NEW ENGLAND|MFA|ICA|GARDNER|BERLITZ|DUOLINGO|EF|KAPLAN|PLANET FITNESS|EQUINOX|GOLD\'S|HUNTINGTON|OUTFRONT|INTERSECTION|KINKI|SHARYO|BREDA|CAF|ALSTOM|SIEMENS|'
  + 'GOD|JESUS|CHURCH|VOTE|SENATE|PRESIDENT|ELECT|WAR|MARATHON').split('|');
for (const t of words) for (const no of NEVER) assert(!` ${t.replace(/[.?!:]/g, ' ')} `.replace(/\s+/g, ' ').includes(` ${no} `), `"${no}" in "${t}"`);
// 'BU' stands only in the names of the two stops, as on their boards
for (const t of words) if (/\bBU\b/.test(t)) assert(['BU CENTRAL', 'BU EAST'].includes(t), t);
assert(!/fillText|new Image|drawImage|\.(png|jpe?g|webp)/.test(readFileSync(new URL('../src/trolley-ads.js', import.meta.url), 'utf8')), 'the sheet is strokes and shapes only');

const T = [0, 0, 0, 1, 1].map((car) => ({ car })), look = createLooks(T), n = { wrap: 0, panels: 0, all: 0 }, seen = new Set();
assert.equal(look('out-12'), look('out-12')); assert.deepEqual(look('in--3'), trainLook(-3, -1, T));
for (let i = 0; i < 4000; i++) for (const d of [1, -1]) {
  const { carries: c, who } = trainLook(i, d, T);
  for (const car of [[0, 1, 2], [3, 4]]) {
    const v = car.map((k) => c[k]); n.all++;
    if (v[0] > 255) { n.wrap++; assert(v.every((x) => x === v[0]), 'half a wrap'); assert(v[0] - 256 < ads.WRAPS.length); seen.add(v[0]); continue; }
    if (v.some((x) => x)) n.panels++;
    for (const x of v) for (const p of [x % 16, Math.floor(x / 16)]) { if (p) seen.add(p); assert(!p || (car[0] === 3 ? p <= 4 : p >= 5 && p <= 7), `panel ${p} has the wrong size for its car`); }
  }
  assert.equal(new Set([who[0], who[1], who[2]]).size, 1); assert.equal(new Set([who[3], who[4]]).size, 1); assert(who[0] < 16 && who[3] >= 16 && who[3] < 32);
}
assert.equal(seen.size, ads.KINGS.length + ads.QUEENS.length + ads.WRAPS.length, 'an advertisement nobody carries');
assert(Math.abs(n.wrap / n.all - SHARE.wrap) < 0.02 && Math.abs(n.panels / n.all - SHARE.panels) < 0.03, JSON.stringify(n));

// the screens: from each second of an hour, no train sooner or later than they say
const P = createStopPrints(), box = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]];
for (const stop of ['amory', 'babcock']) for (const dir of [1, -1]) P.arrivals(box, box, [0, 1], stop, dir);
P.poster(box, [0, 1]); const mesh = P.mesh(), uv = mesh.geometry.attributes.uv, u0 = P.clocks.map((c) => uv.getX(c.at));
const times = stopTimes();
for (let t = 0; t < 3600; t += 7) {
  P.update(t, null);
  P.clocks.forEach((c, i) => {
    const e = (c.dir > 0 ? times.outbound : times.inbound).stops.find((s) => s.id === c.stop), standing = trainsAt(t).some((v) => v.dwelling && v.stop === c.stop && v.dir === c.dir);
    if (standing) assert.equal(c.shown, 0, `${c.stop} ${c.dir} at ${t}: a train stands there`);
    let next = Infinity; for (let k = -3; k < 12; k++) { const a = e.phase + e.arrive + k * SERVICE.headway; if (a >= t) next = Math.min(next, a - t); }
    if (c.shown) assert(next <= c.shown * 60 && next > (c.shown - 1) * 60, `${c.stop} ${c.dir} at ${t}: ${c.shown} min, the train in ${next} s`);
    assert(Math.abs(uv.getX(c.at) - u0[i] - (c.shown * ads.MINUTES.dx) / SHEET.w) < 1e-5);
  });
}
console.log(`trolley look ok: ${ads.WRAPS.length + ads.KINGS.length + ads.QUEENS.length + ads.SHORTS.length + ads.POSTERS.length} advertisements, ${words.length} texts, ${(100 * n.wrap / n.all).toFixed(1)} % of the cars wrapped, ${(100 * n.panels / n.all).toFixed(1)} % with panels`);
