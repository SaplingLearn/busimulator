// The finished picture of the photo mode (src/photo-card.js):   node tools/test_photo_card.mjs
// Every word of the credits stands on every card, inside it and under nothing else; the names come from the game's own lists and give nothing away.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ load: (url, more, next) => (url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, more)) });
const { CREDITS, cardFacts, drawCard, fileName, layout, toFile } = await import('../src/photo-card.js');
const { SHAPES, SIZES, shotSize } = await import('../src/photo-lens.js');
const { PLACES, STRETCHES } = await import('../src/passport-places.js');
const { NAMES } = await import('../src/overview-places.js');
const { STOPS, KENMORE_LNGLAT } = await import('../src/transit-data.js');
const { toWorld } = await import('../src/frame.js');
const ROOM_USES = /\b(bed|bath|dorm room|suite|apartment|kitchen|locker|restroom|toilet)/i;

const measure = (text, size, weight) => text.length * size * (weight > 600 ? 0.56 : 0.5); // a wide font
const words = (s) => s.split(/[\s·]+/).filter(Boolean);
let n = 0; const ok = (what) => { n++; console.log('ok  ', what); };

// ---- the credits ------------------------------------------------------------------------------------------------------------------
for (const who of ['OpenStreetMap', 'City of Boston', 'City of Cambridge', 'MassGIS', 'NOAA', 'Independent fan project, not affiliated with Boston University']) assert.ok(CREDITS.includes(who), who);
let cards = 0, most = 0;
const sizes = Object.keys(SIZES).flatMap((p) => SHAPES.map((s) => shotSize(p, s.id, 16384)));
for (let w = 900; w <= 3840; w += 245) for (const s of SHAPES) sizes.push({ width: w, height: Math.round(w / s.ratio) });
sizes.push({ width: 600, height: 1067 }, { width: 320, height: 568 }); // smaller than any preset's
for (const { width, height } of sizes) for (const frame of [true, false]) for (const place of ['The lawn that is not a beach', width < 900 ? 'The general studies building' : 'The general studies building with a very long name indeed', "Packard's Corner"]) {
  const side = Math.min(width, height), l = layout({ width, height, frame, place, time: '10:24', measure }), credit = l.lines.filter((q) => q.text !== place && !q.text.startsWith('10:24')).reverse();
  assert.deepEqual(words(credit.map((q) => q.text).join(' ')), words(CREDITS), `every word, in its order, at ${width} x ${height}`);
  for (const q of l.lines) {
    assert.ok(q.size >= 14, `${q.text}: ${q.size} px`); assert.ok(q.x >= side * 0.02 && q.x + measure(q.text, q.size, q.weight) <= width - side * 0.02 + 1, `${q.text} is inside at ${width} x ${height}`);
    assert.ok(q.top >= 0 && q.bottom <= height, `${q.text} is inside`);
    const b = l.boxes[0], t = (q.top - b.y) / b.height; let a = 0; for (let i = 1; i < b.stops.length; i++) { const [t0, a0] = b.stops[i - 1], [t1, a1] = b.stops[i]; assert.ok(t1 >= t0, 'the stops in order'); if (t >= t0 && t <= t1) a = a0 + ((a1 - a0) * (t - t0)) / (t1 - t0 || 1); }
    assert.ok(a >= (q.text === place ? 0.49 : 0.69), `dark enough behind "${q.text.slice(0, 20)}": ${a.toFixed(2)}`);
  }
  const byHeight = [...l.lines].sort((a, b) => a.y - b.y); for (let i = 1; i < byHeight.length; i++) assert.ok(byHeight[i].top >= byHeight[i - 1].bottom - 1, `"${byHeight[i].text.slice(0, 20)}" clear of the line over it at ${width} x ${height}`);
  assert.equal(l.lines.some((q) => q.text === place), frame, 'the name only with the frame'); assert.ok(credit[0].size >= side * 0.015);
  most = Math.max(most, credit.length); cards++;
}
ok(`${cards} cards: every word of the credits inside, on dark, under nothing else; ${most} lines at most`);

{ // what is really drawn
  const told = [], g = { drawImage: () => told.push('picture'), createLinearGradient: () => ({ addColorStop() {} }), fillRect: () => told.push('dark'), fillText: (t) => told.push(t) };
  drawCard(g, {}, layout({ width: 1600, height: 900, frame: false, place: 'x', time: '1:00', measure }));
  assert.equal(told[0], 'picture'); assert.equal(told[1], 'dark'); assert.deepEqual(words(told.slice(2).reverse().join(' ')), words(CREDITS)); ok('picture, dark, words: in that order, and the credits also without the frame');
}

// ---- the names --------------------------------------------------------------------------------------------------------------------
const stops = [...STOPS.map((s) => [s.sign, s.lnglat]), ['Kenmore', KENMORE_LNGLAT]].map(([name, at]) => { const [x, z] = toWorld(...at); return { name, x, z }; });
const base = { places: PLACES, names: NAMES, stops, stretches: STRETCHES }, all = () => true, none = () => false;
const allowed = new Set([...PLACES.map((p) => p.name), ...stops.map((s) => s.name), ...STRETCHES.map((s) => s.name), ...Object.values(NAMES).map((a) => a[0])]);
const FORBIDDEN = /\bBU\b|university|terrier|rhett|agganis|warren|marsh|mugar|questrom|citgo|google|apple/i;
const check = (f, what) => { assert.ok(f.place && allowed.has(f.place), `${what}: "${f.place}" is one of the game's own names`); assert.ok(!FORBIDDEN.test(f.place) && !ROOM_USES.test(f.place), `${what}: "${f.place}"`); const file = fileName(f); assert.match(file, /^proto-campus-[a-z0-9]+(-[a-z0-9]+)*-\d\d-\d\d\.png$/, file); assert.ok(!FORBIDDEN.test(file), file); return f.place; };
const partOf = (p) => STRETCHES.find((s) => s.id === p.stretch).name;
for (const p of PLACES) {
  const here = { ...base, x: p.x, z: p.z, y: p.y ? (p.y[0] + p.y[1]) / 2 : 0, hours: p.hours ? (p.hours[0] + 0.25) % 24 : 13 };
  if (p.inside) {
    assert.equal(check(cardFacts({ ...here, inside: p.inside, found: all }), p.id), NAMES[p.inside][0]);
    assert.equal(cardFacts({ ...here, inside: p.inside, found: none }).place, STRETCHES.find((s) => p.x < s.to).name, `${p.id} is not given away`);
    assert.notEqual(check(cardFacts({ ...here, found: all }), p.id), p.name, `${p.id}: not from the street`);
  } else {
    assert.equal(check(cardFacts({ ...here, found: all }), p.id), p.name);
    const shy = check(cardFacts({ ...here, found: none }), p.id); assert.ok(STRETCHES.some((s) => s.name === shy), `${p.id} not found yet: "${shy}"`); assert.equal(shy, partOf(p));
    if (p.hours) assert.notEqual(cardFacts({ ...here, hours: (p.hours[0] + 12) % 24, found: all }).place, p.name, `${p.id} has its name only at its hours`);
  }
}
ok(`${PLACES.length} places of the passport: by their names once found, else by their part of the campus`);
for (const s of stops) { const f = check(cardFacts({ ...base, places: [], x: s.x, z: s.z, hours: 8 }), s.name); if (!/\bBU\b/.test(s.name)) assert.equal(f, s.name); }
let seed = 5; const rnd = (a, b) => { seed = (seed * 16807) % 2147483647; return a + ((b - a) * seed) / 2147483647; }, seen = new Set();
for (let i = 0; i < 500; i++) seen.add(check(cardFacts({ ...base, x: rnd(-1600, 1400), z: rnd(-600, 460), y: rnd(-3, 8), hours: rnd(0, 24), found: () => rnd(0, 1) > 0.5, inside: i % 5 ? '' : i % 2 ? 'way/0' : Object.keys(NAMES)[i % 20] }), `point ${i}`));
ok(`500 points: ${seen.size} names, none empty, none that is not the game's`);
{ const f = cardFacts({ ...base, x: 300, z: 0, inside: 'way/0', hours: 12 }); assert.equal(f.place, 'Around the chapel'); ok('a house without a name in the game stays without one'); }
assert.equal(cardFacts({ ...base, x: 0, z: 0, hours: 23.999 }).time, '23:59'); assert.equal(cardFacts({ ...base, x: 0, z: 0, hours: 7.0834 }).time, '7:05');
assert.equal(fileName({ place: "The bend at Packard's Corner", time: '7:05' }), 'proto-campus-the-bend-at-packards-corner-07-05.png');
{ const f = await toFile({ toBlob: (fn, type) => fn(new Blob(['x'], { type })) }, 'a.png'); assert.equal(f.type, 'image/png'); assert.equal(f.name, 'a.png'); await assert.rejects(toFile({ toBlob: (fn) => fn(null) }, 'a.png')); ok('a file, or a plain no'); }
console.log(`photo card: ${n} checks passed`);
