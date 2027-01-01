#!/usr/bin/env node
// The cars' models, badges, plates and what marks single ones (src/car-models.js, car-badges.js, car-extras.js):  node tools/test_car_models.mjs
//   every body is a model with a name of its own, none of a real maker; the same car is the same for good; plates differ; the street keeps
//   the survey's bodies and colours; every badge has found its place; what it all costs in triangles stays small, and in draw calls nothing.
import * as THREE from 'three';
import { BADGE, CODE, LINES, badgeSheet, placesOf, words } from '../src/car-badges.js';
import { EXTRAS, extraOf } from '../src/car-extras.js';
import { DRIVABLE, LOOK, MAKERS, MARK, MARKS, MODELS, PLATE, STICKERS, STICKER_SHARE, lookOf, markOf, modelOf, plateOf, plateText, stickerOf } from '../src/car-models.js';
import { LOOKS as WHEEL_LOOKS, TINT, WALL, TREAD, WHEELS, wheelOf } from '../src/car-wheels.js';
import { SECONDS } from '../src/car-clips.js';
import { PAINT, TYPES } from '../src/traffic-sim.js';
import { MATS } from '../src/vehicle-bodies.js';
import { BODIES, BODY, VAR, createVehicles, paintOf, pickBody, sharesOf, vehicleBits, vehicleShapes } from '../src/vehicles.js';

let bad = 0; const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? ` (${more})` : ''}`); };

console.log('names');
// makers, brands and models one may meet on a road, and the campus's own names: ours are none of them, nor one letter off
const REAL = `abarth acura alfa romeo alpine amgeneral aston martin audi bentley bmw bugatti buick byd cadillac changan chery chevrolet chrysler citroen cupra dacia daewoo daihatsu datsun dodge ds ferrari fiat fisker ford freightliner gac geely genesis gillig gmc grumman haval hino holden honda hummer hyundai ineos infiniti international isuzu iveco jaguar jeep kenworth kia koenigsegg lada lamborghini lancia landrover lexus lincoln lotus lucid mack mahindra man maserati maybach mazda mclaren mercedes mercury mg mini mitsubishi morgan navistar newflyer nio nissan oldsmobile opel pagani peterbilt peugeot plymouth polestar pontiac porsche proterra proton ram renault rivian rover saab saturn scania scion seat skoda smart ssangyong subaru suzuki tata tesla toyota vauxhall vinfast volkswagen volvo xpeng zeekr
 accord altima ascent beetle blazer bolt bronco cherokee camry canyon cayenne civic clubman colorado compass corolla corvette cougar crosstrek dart durango elantra encore envision equinox escape escort expedition explorer express fiesta focus forester frontier fusion gladiator golf highlander impala impreza jetta kona leaf legacy macan malibu maverick maxima model mustang navigator nova odyssey optima outback outlander palisade passat pathfinder patriot pilot prius promaster quest ranger rav4 renegade rogue santafe savana sentra seltos sienna sierra silverado solara sonata sorento soul sportage sprinter suburban sunfire tacoma tahoe taurus telluride tiguan titan transit traverse trax tucson tundra venza versa wrangler yaris yukon amble canter scamper tootle twingo panda punto micra jazz swift ka up kangoo berlingo doblo
 terrier rhett boston university green line lyft uber doordash grubhub citgo`.split(/\s+/);
const near = (a, b) => { if (Math.abs(a.length - b.length) > 1) return false; let i = 0, j = 0, d = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++d > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } } return d + (a.length - i) + (b.length - j) <= 1; };
const L = Object.values(MODELS), ours = [...MAKERS, ...L.map((m) => m.name)];
check(BODIES.every((b, k) => { const m = modelOf(k, 5); return m && m === modelOf(b.name, 5) && MAKERS.includes(MAKERS[m.maker]) && m.name && m.full && SECONDS[`${m.body}-e`] && SECONDS[`${m.body}-t`] && m.pace > 0.5 && m.pace < 1.3; }), 'every body is a model with a maker, a name, a horn and a pace', `${BODIES.length} bodies, ${L.length} models`);
check(new Set(ours.map((n) => n.toLowerCase())).size === ours.length && L.every((m) => L.filter((o) => o.body === m.body).length === 1), 'no name twice');
const like = ours.flatMap((n) => n.toLowerCase().split(' ').flatMap((w) => REAL.filter((r) => (r.length > 3 ? near(w, r) : w === r)).map((r) => `${n} ~ ${r}`))); check(!like.length, `none is that of a real one, or a letter off (${REAL.length} on the list)`, like.join(', '));
check(L.every((m) => m.line.length < 60 && m.hint === `F · drive the ${MAKERS[m.maker]} ${m.name}` && m.hello.startsWith(m.full)), 'each says one short line'); check(new Set(L.map((m) => m.line)).size === L.length, 'and none that of another');
check(DRIVABLE.length === BODIES.filter((b) => !/^artic/.test(b.name)).length && DRIVABLE.every((n) => BODIES[BODY[n]]) && DRIVABLE.length < 31, 'the player can drive', `${DRIVABLE.length} models`);
{ const n = {}, N = 6000; for (let t = 0; t < 6; t++) for (let i = 0; i < N; i++) { const b = modelOf(pickBody(t, i), i).body; n[b] = (n[b] ?? 0) + 1 / N; } const all = Object.keys(MODELS).filter((b) => !/^(bus|artic)/.test(b)), few = all.filter((b) => !(n[b] > 0.05)); check(!few.length, 'every model is about: at least one in twenty of its kind', few.join(', ') || all.map((b) => `${MODELS[b].name} ${(100 * n[b]).toFixed(0)}`).join(', ')); }

console.log('one car');
const N = 40000, look = (id, t) => { const b = pickBody(t, id); return [b, vehicleBits(b, id, true), paintOf(b, id, 0), plateOf(id)]; };
{ let same = true, drives = true; for (let id = 0; id < 3000; id++) { const t = id % 5; same &&= `${look(id, t)}` === `${look(id, t)}`; const b = pickBody(t, id); drives &&= vehicleBits(b, id, false) >> 8 === vehicleBits(b, id, true) >> 8; } check(same && drives, 'the same whenever one asks, parked or driving'); }
check(`${[4096, 4097, 5000, 9000].map((id) => look(id, 2))}` === '2,129,1,79289,2,65,2,103940,23,1,4,52677,3,0,1,56255', 'and after the next start', `${[4096, 4097, 5000, 9000].map((id) => look(id, 2))}`);
{ const seen = new Set(); for (let id = 0; id < 65536; id++) { seen.add(plateOf(id)); seen.add(plateOf(id, true)); } const t = [4096, 4097, 4098].map((id) => plateText(plateOf(id))); check(seen.size === 131072 && [...seen].reduce((a, b) => Math.max(a, b)) < PLATE.count, 'no two plates alike, parked and driving', t.join(', ')); check(t.every((s) => /^\d{3} [A-Z]{2}$/.test(s)) && new Set(Array.from({ length: PLATE.count }, (_, n) => plateText(n))).size === PLATE.count, 'and each reads otherwise'); }
check(Math.fround(96 + 16 + 128 * (PLATE.count - 1)) === 96 + 16 + 128 * (PLATE.count - 1), 'plate, wheel and flakes fit into one number of the texture');

console.log('the street');
for (const t of [0, 1, 2, 3]) {
  const n = new Map(), c = new Float64Array(PAINT.length); for (let id = 0; id < N; id++) { const b = pickBody(t, id); n.set(BODIES[b].name, (n.get(BODIES[b].name) ?? 0) + 1); c[paintOf(b, id, 0)]++; }
  const want = sharesOf(t), all = want.reduce((a, [, s]) => a + s, 0), off = Math.max(...want.map(([k, s]) => Math.abs((n.get(k) ?? 0) / N - s / all))), sum = PAINT.reduce((a, [, w]) => a + w, 0), offC = Math.max(...PAINT.map(([, w], i) => Math.abs(c[i] / N - w / sum)));
  check(off < 0.01 && offC < 0.012, `${TYPES[t].name}: bodies and colours as the survey has them`, `off by ${(off * 100).toFixed(1)} and ${(offC * 100).toFixed(1)} %`);
}
{ const of = (name, colour) => { let k = 0, n = 0; for (let id = 0; id < N; id++) if (BODIES[pickBody(BODIES[BODY[name]].type, id)].name === name) { n++; if (paintOf(BODY[name], id, 0) === colour) k++; } return k / n; }; const a = of('hatchB2', 12), b = of('wagon', 12), d = of('sedanB', 1), e = of('sedanO', 1); check(a > 3 * b && d > 1.5 * e, 'and yet each model has its colours', `orange: Gumdrip ${(a * 100).toFixed(1)} %, Schlep ${(b * 100).toFixed(1)} %; black: Lollop ${(d * 100).toFixed(0)} %, Dodderel ${(e * 100).toFixed(0)} %`); }
{ let tall = 0, rails = 0, low = 0, black = 0, marks = new Float64Array(16), st = 0, cars = 0; for (let id = 0; id < N; id++) for (const t of [1, 2]) { const b = pickBody(t, id), v = vehicleBits(b, id, true); cars++; low++; if (v & VAR.blackRoof) black++; if (t === 2) { tall++; if (v & VAR.rails) rails++; } marks[markOf(v)]++; if (stickerOf(v)) st++; if (markOf(v) >= MARK.rack && v & VAR.cargo) marks[15]++; }
  check(rails / tall > 0.44 && rails / tall < 0.53 && black / low > 0.08 && black / low < 0.16, 'roof rails on about 45 %, a black roof on about 12 %', `${(100 * rails / tall).toFixed(0)}, ${(100 * black / low).toFixed(0)} %`);
  const odd = 1 - marks[0] / cars; check(odd > 0.06 && odd < 0.14 && MARKS.every(([k, s]) => Math.abs(marks[k] / cars - s / 100) < 0.004) && !marks[15] && Math.abs(st / cars - STICKER_SHARE) < 0.01, 'one car in nine is not like the others', `${(odd * 100).toFixed(1)} %, stickers ${(100 * st / cars).toFixed(0)} %`); }
check(LINES.length === STICKERS && STICKERS < 8 && Object.values(MARK).every((m) => m < 16) && LOOK.sticker + 3 <= 24 && Array.from({ length: 2000 }, (_, id) => lookOf('vanH', id)).every((b) => !b), 'all of it fits; work vans are all alike');

console.log('on the car');
const made = vehicleShapes(), NB = BODIES.length, WHEELS_N = WHEEL_LOOKS.length; check(words().every((w) => w.px <= 256), 'every word fits its place on the sheet', words().sort((a, b) => b.px - a.px).slice(0, 3).map((w) => `${w.text} ${w.px.toFixed(0)}`).join(', '));
{ const gone = [], cost = [0, 0]; let most = [0, 0], far = 0;
  BODIES.forEach((b, k) => { const P = placesOf(b.name); for (const what of ['name', 'rear', 'front']) if (!P?.[what] && !(b.name === 'articF' && what !== 'front') && !(b.name === 'articR' && what === 'front')) gone.push(`${b.name} ${what}`); if (P?.name && P.rear && Math.abs(P.rear[0]) < 1 && P.rear[1] + P.rear[2] > 2.6) gone.push(`${b.name} too high`);
    for (const l of [0, 1]) { const g = made.geos[l * NB + k], M = g.attributes.aMat.array, C = g.attributes.aCol.array; let n = 0; const codes = new Set(); for (let i = 0; i < g.index.length; i += 3) if (M[g.index[i] * 4] === BADGE) { n++; codes.add(C[g.index[i] * 4 + 2]); } most[l] = Math.max(most[l], n); cost[l] += n / NB; if (b.name !== 'articF' && !(codes.has(CODE.plate) && codes.has(CODE.word + MODELS[modelOf(k).body].no) && codes.has(CODE.emblem + modelOf(k).maker))) gone.push(`${b.name} level ${l}`); } });
  check(!gone.length, 'name, emblem and plate have found their place on every body', gone.join(', ')); check(most[0] <= 90 && most[1] <= 34, 'triangles of a badge set', `close ${cost[0].toFixed(0)}, at most ${most[0]}; middle ${cost[1].toFixed(0)}, at most ${most[1]}`);
  const noPlace = BODIES.filter((b) => b.type >= 0 && b.type < 4 && (!placesOf(b.name).sticker || !placesOf(b.name).maker)).map((b) => b.name); console.log(`       without a maker's word or a place for a sticker: ${noPlace.join(', ') || 'none'}`);
  // on the far model none of it: classes are four bits there
  for (let i = 3; i < made.shapes.length; i += 8) far = Math.max(far, made.shapes[i] & 15); check(far < 16 && made.farTris.every((n) => n <= 200), 'nothing of it far off', `at most ${Math.max(...made.farTris)} triangles, as before`); }
{ const n = EXTRAS.map((e, i) => made.geos[2 * NB + WHEELS_N + i].index.length / 3); check(made.geos.length === 2 * NB + WHEELS_N + EXTRAS.length && Math.max(...n) < 800 && EXTRAS.every((e, i) => extraOf(e.mark) === i), 'what some carry', EXTRAS.map((e, i) => `${Object.keys(MARK)[e.mark]} ${n[i]}`).join(', '));
  check(BODIES.every((b, k) => { const { roof, tail, glass } = made.bodies[k].at; return b.type >= 4 || b.type < 0 ? !roof : roof[0] > b.hei - 0.12 && roof[0] < b.hei + 0.12 && glass && (tail || /^pickup/.test(b.name)); }), 'roofs are where the roofs are'); }
{ // wheels: each model its own, to be told apart by what one sees of them, and all of them on the road and inside the body
  const names = Object.keys(WHEELS), sees = (w) => [w.form, w.n, w.split ? 1 : 0, w.twist ? 1 : 0, w.rim, w.hub, w.wall, w.tread, w.glow ? 1 : 0, w.ring ?? '', w.half > 0.15 ? 1 : 0, w.cap > 0.33 ? 1 : 0];
  check(L.every((m) => WHEELS[m.body]) && names.every((n) => MODELS[n]) && BODIES.every((b) => wheelOf(b.name) >= 0), 'every model has a row of its own for its wheels', `${names.length}`);
  check(WHEEL_LOOKS.every((w) => TINT[w.rim] && TINT[w.hub] && WALL[w.wall] !== undefined && TREAD[w.tread] !== undefined && w.rr > 0.5 && w.rr < 0.8), 'made of what there is');
  let least = 99, who = ''; names.forEach((a, i) => names.slice(i + 1).forEach((b) => { const p = sees(WHEELS[a]), q = sees(WHEELS[b]), d = p.filter((v, k) => v !== q[k]).length; if (d < least) { least = d; who = `${a}, ${b}`; } })); check(least >= 2, 'no two of them alike', `the nearest, ${who}, differ in ${least} things`);
  const tris = WHEEL_LOOKS.map((_, i) => made.geos[2 * NB + i].index.length / 3), mean = tris.reduce((a, b) => a + b, 0) / tris.length; check(mean < 900 && Math.max(...tris) < 1200, 'no heavier than wheels were (751 to 892 triangles, and 72 for the side one sees under the car)', `${Math.min(...tris)} to ${Math.max(...tris)}, ${mean.toFixed(0)} on average`);
  let out = 0, wide = 0; for (let i = 0; i < WHEELS_N; i++) { const P = made.geos[2 * NB + i].attributes.position.array; for (let k = 0; k < P.length; k += 3) { out = Math.max(out, Math.hypot(P[k + 1], P[k + 2])); wide = Math.max(wide, P[k]); } } { const bare = WHEEL_LOOKS.filter((_, i) => { const g = made.geos[2 * NB + i], P = g.attributes.position.array, I = g.index, rings = [0.1, 0.19, 0.28].map(() => 0); for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], nx = (P[b + 1] - P[a + 1]) * (P[c + 2] - P[a + 2]) - (P[b + 2] - P[a + 2]) * (P[c + 1] - P[a + 1]); if (nx > -1e-7) continue; [0.1, 0.19, 0.28].forEach((r, k) => { for (let q = 0; q < 12; q++) { const y = r * Math.sin(q * 0.5236 + 0.1), z = r * Math.cos(q * 0.5236 + 0.1), s = (i, j) => (P[j + 1] - P[i + 1]) * (z - P[i + 2]) - (P[j + 2] - P[i + 2]) * (y - P[i + 1]); if (s(a, b) <= 1e-9 && s(b, c) <= 1e-9 && s(c, a) <= 1e-9 && P[a] < 0) rings[k] |= 1 << q; } }); } return rings.some((r) => r !== 4095); }); check(!bare.length, 'seen from under the car every wheel has an inner side without a hole', bare.length ? `${bare.length} have none` : ''); }
  check(out < 0.335 * 1.022 && wide < 0.1125 * 1.12, 'no block stands far out of a tyre', `${(out / 0.335).toFixed(3)} of its radius`);
  const poke = BODIES.flatMap((b, k) => made.bodies[k].wheels.filter((w) => w.x + w.w * 0.5 * 1.1 > b.wid / 2).map(() => b.name)); check(!poke.length, 'none stands out of the wings', poke.join(', '));
}
{ // from below, its wheels taken away (one of them folds them up): nobody looks into a car
  const same = (m, n) => m.cls === MATS[n].cls && m.c.every((v, i) => v === MATS[n].c[i]), DARK = ['liner', 'under', 'well'], open = []; // (behind a back there may be another dark side of the chassis: that is no look into the car)
  for (const b of BODIES.filter((q) => /^(hatch|sedan|suv|wagon$|pickup|minivan)/.test(q.name))) {
    const T = []; for (const f of b.build(0).faces) for (let i = 1; i + 1 < f.v.length; i++) T.push([f.v[0], f.v[i], f.v[i + 1], f.m]); let holes = 0, n = 0;
    for (let u = -b.len / 2 + 0.25; u < b.len / 2 - 0.2; u += 0.21) for (let x = 0.07; x < b.wid / 2 - 0.12; x += 0.13) { // straight up
      let front = 1e9, back = 1e9, m = null; for (const [p, q, r, mat] of T) { const d = (q[0] - p[0]) * (r[2] - p[2]) - (q[2] - p[2]) * (r[0] - p[0]); if (Math.abs(d) < 1e-9) continue; const s = ((x - p[0]) * (r[2] - p[2]) - (u - p[2]) * (r[0] - p[0])) / d, t = ((q[0] - p[0]) * (u - p[2]) - (q[2] - p[2]) * (x - p[0])) / d; if (s < 0 || t < 0 || s + t > 1) continue; const y = p[1] + s * (q[1] - p[1]) + t * (r[1] - p[1]); if (d > 0) { if (y < front) { front = y; m = mat; } } else back = Math.min(back, y); }
      n++; if (back < front - 0.01 && (!m || !DARK.some((d) => same(m, d)))) holes++; }
    if (holes > n * 0.01) open.push(`${b.name} ${holes} of ${n}`); }
  check(!open.length, 'from below nobody looks into a car, wheels or no wheels', open.join(', ')); }
{ // drawn: the same four calls, and a car with a bicycle is one instance more
  const F = createVehicles(made), V = F.v, put = (name, bits, c, m) => { F.begin(); V.body = BODY[name]; V.bits = bits; V.plate = plateOf(7); F.put(c, m); F.end(); return [F.stats.calls, F.stats.triangles]; };
  const plain = put('suvA', 0, 1, 0), rack = put('suvA', MARK.rack << LOOK.mark, 1, 0), dice = put('suvA', MARK.dice << LOOK.mark, 0, 1), mid = put('suvA', 0, 0, 1), truck = put('pickupA', MARK.rack << LOOK.mark, 1, 0), truck0 = put('pickupA', 0, 1, 0);
  check(plain[0] === rack[0] && rack[1] > plain[1] && dice[1] === mid[1] && truck[1] === truck0[1], 'no draw call more; no dice from far, no bicycle on a pickup', `${plain[0]} calls, ${plain[1]} and ${rack[1]} triangles`);
  const t = F.meshes.batch.material, s = badgeSheet(); check(s instanceof THREE.Texture && !!t, 'the sheet is made without a page too'); }

console.log(bad ? `\n${bad} FAILED` : '\nall good'); process.exit(bad ? 1 : 0);
