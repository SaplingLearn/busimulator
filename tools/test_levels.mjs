// The turnpike's levels: does the road pass under and over everything with room to spare, without a step, and is there no
// gap between cutting, bank and viaduct?   node tools/test_levels.mjs
import fs from 'node:fs';
import { DECK, DEEP } from '../src/streets/cutting.js';
import { createDecks, markDecks } from '../src/streets/decks.js';
import { PIKE } from '../src/streets/viaduct.js';

let bad = 0;
const check = (ok, name, note = '') => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}${note ? `  (${note})` : ''}`); if (!ok) bad++; };
const g = JSON.parse(fs.readFileSync(new URL('../public/data/ground.json', import.meta.url)));
check(markDecks(g), 'the map ways the decks rest on are where they were');
const D = createDecks(g), leg = D.legs.find((l) => l.pike), west = D.cut.sections.find((c) => c.id === 'west'), pit = D.cut.sections.find((c) => c.pit);
check(leg && west && pit, 'viaduct, cutting and the tracks\' pit are there');

// ---- one road: out of the cutting, up on to the viaduct
{
  const at = []; for (const q of west.st) if (q.x < -300) at.unshift([q.x, q.z, q.down.u]); for (const p of leg.st) at.push([p.x, p.z, 8]);
  let last = NaN, steep = 0, step = 0;
  for (let i = 0; i + 1 < at.length; i++) { const L = Math.hypot(at[i + 1][0] - at[i][0], at[i + 1][1] - at[i][1]); for (let s = 0; s < L; s += 1) { const x = at[i][0] + ((at[i + 1][0] - at[i][0]) * s) / L, z = at[i][1] + ((at[i + 1][1] - at[i][1]) * s) / L, y = D.laneY(x, z, DEEP); if (y === y && last === last) { step = Math.max(step, Math.abs(y - last)); } last = y; } }
  for (let i = 0; i + 1 < leg.st.length; i++) steep = Math.max(steep, Math.abs(leg.st[i + 1].y - leg.st[i].y) / (leg.st[i + 1].s - leg.st[i].s));
  check(step < 0.12, 'no step from the cutting to the far end of the viaduct', `${step.toFixed(2)} m in a metre`); check(steep < 0.0505, 'no steeper than 5 %', `${(steep * 100).toFixed(1)}`);
  const top = Math.max(...leg.st.map((p) => p.y)); check(Math.abs(top - PIKE.top) < 0.05, 'it stands as high as it should', `${top.toFixed(2)}`);
}
// ---- tracks: under the road with room, no steeper than a railway, joined to the ground at both ends
{
  const q = {}, low = [], jump = []; let under = 0, least = 99;
  for (const r of g.rails) {
    // (east of there the tram line crosses on the avenue's deck)
    if (r.deck || (r.l ?? 0) < 0) continue; let last = NaN;
    for (let i = 0; i + 3 < r.pts.length; i += 2) { const ex = r.pts[i + 2] - r.pts[i], ez = r.pts[i + 3] - r.pts[i + 1], L = Math.hypot(ex, ez); for (let s = 0; s < L; s += 1) {
      const x = r.pts[i] + (ex * s) / L, z = r.pts[i + 1] + (ez * s) / L, b = D.cut.bedY(x, z), y = b === b ? b : 0;
      if (x < -396 && x > -960 && Math.abs(y - last) > 0.08) jump.push(`${x.toFixed(0)},${z.toFixed(0)}: ${last.toFixed(2)} to ${y.toFixed(2)}`); last = y;
      D.on(leg, x, z, 0, q); if (q.hit) { under++; const h = q.top - leg.thick - y; least = Math.min(least, h); if (h < 5) low.push(`${x.toFixed(0)},${z.toFixed(0)}: ${h.toFixed(1)}`); }
    } }
  }
  check(under > 500 && !low.length, 'every track under the viaduct has 5 m of clear height', `${under} m of track, least ${least.toFixed(1)}; ${low.slice(0, 5).join('; ')}`);
  check(!jump.length, 'no track jumps', jump.slice(0, 5).join('; '));
}
// ---- the ramps at Charlesgate: what passes under one has room, and none is steeper than a car manages
{
  const q = {}, low = []; let steep = 0, under = 0;
  for (const l of D.legs) {
    if (!/^cg-|^storrow/.test(l.id)) continue;
    for (let i = 0; i + 1 < l.st.length; i++) steep = Math.max(steep, Math.abs(l.st[i + 1].y - l.st[i].y) / (l.st[i + 1].s - l.st[i].s));
    for (const [list, need] of [[g.roads, 3], [g.paths, 2.4]]) for (const f of list) for (let i = 0; i + 3 < f.pts.length; i += 2) {
      const ex = f.pts[i + 2] - f.pts[i], ez = f.pts[i + 3] - f.pts[i + 1], L = Math.hypot(ex, ez), w = Math.max(0, f.w / 2 - 0.5);
      for (let s = 0; s < L; s++) for (const u of [-w, 0, w]) {
        const x = f.pts[i] + (ex * s - ez * u) / L, z = f.pts[i + 1] + (ez * s + ex * u) / L; D.on(l, x, z, 0, q);
        if (!q.hit || !D.isOpen(l, q.s) || (list === g.paths && f.deck)) continue; // (its own way, or one that joins it, is as high as it is)
        const h = q.top - (list === g.roads ? D.laneY(x, z, f.l ?? 0) : 0); if (h < 1.6) continue; under++;
        if (h - l.thick < need) low.push(`${l.id} ${x.toFixed(0)},${z.toFixed(0)}: ${(h - l.thick).toFixed(1)}`);
      }
    }
  }
  check(under > 200 && !low.length, 'cars have 3 m and walkers 2.4 m under the ramps at Charlesgate', `${under} places; ${low.slice(0, 5).join('; ')}`);
  check(steep < 0.1, 'no ramp there is steeper than 10 %', (steep * 100).toFixed(1));
}
// ---- the parkway and the paths are not in the bank, no column stands on a way
{
  const q = {}, hit = [];
  for (const w of [...g.roads.filter((r) => r.k !== 'service'), ...g.paths, ...g.rails]) if (!w.deck && (w.l ?? 0) >= 0) for (let i = 0; i + 3 < w.pts.length; i += 2) for (let t = 0; t < 1; t += 0.05) {
    const x = w.pts[i] + (w.pts[i + 2] - w.pts[i]) * t, z = w.pts[i + 1] + (w.pts[i + 3] - w.pts[i + 1]) * t; if (x > -430 || D.cut.within(x, z, 0.5)) continue;
    D.on(leg, x, z, 0, q); if (q.hit && !D.isOpen(leg, q.s) && q.s < 400) hit.push(`${w.k ?? 'track'} ${x.toFixed(0)},${z.toFixed(0)}`);
  }
  check(!hit.length, 'nothing runs into the bank', [...new Set(hit)].slice(0, 5).join('; '));
  const piers = D.piers().filter((p) => p.leg === leg), rows = new Set(piers.map((p) => p.s)); check(rows.size > 18 && [...rows].every((s) => piers.filter((p) => p.s === s).length > 1), 'every row has two columns or more', `${piers.length} columns in ${rows.size} rows`);
}
// ---- where cutting and viaduct meet nobody squeezes through on to the road
{
  const [a, b] = D.pikeSeam(), L = Math.hypot(b[0] - a[0], b[1] - a[1]), W = [...D.walls(), ...D.cut.walls()];
  const off = (x, z) => Math.min(...W.filter((w) => w.base <= 0 && w.top > 1).map((w) => { const ex = w.bx - w.ax, ez = w.bz - w.az, t = Math.max(0, Math.min(1, ((x - w.ax) * ex + (z - w.az) * ez) / (ex * ex + ez * ez || 1))); return Math.hypot(w.ax + ex * t - x, w.az + ez * t - z); }));
  let gap = 0; for (let t = 0; t <= 1; t += 0.05) gap = Math.max(gap, off(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t));
  check(L < 1.6 && gap < 0.1, 'the parapet and the barrier are joined', `${L.toFixed(1)} m between them`);
}
// ---- openings: watertight where they meet, no building over them, the decks high enough over the road
{
  const a = pit.st[pit.st.length - 1], b = west.st[0]; check(Math.hypot(a.x - b.x, a.z - b.z) < 0.01 && Math.abs(a.r - b.r) < 0.01 && a.y === b.bed, 'the tracks\' pit goes on where the cutting ends');
  check(pit.st.every((q, i) => q.r > q.l + 4 && (i === 0 || Math.abs(q.y - pit.st[i - 1].y) < 0.32)), 'the pit is wide enough and no steeper than 4 %');
  const low = []; for (const c of [west, ...D.cut.sections.filter((s) => s.id === 'east')]) for (const cover of c.covers) for (const [x, z] of cover.ring) { const y = D.cut.floorY(x, z), f = D.cut.find(x, z, 1); if (y === y && f.u < f.st.down.u + f.st.down.h && -DECK - y < 4.4) low.push(`${x.toFixed(0)},${z.toFixed(0)}: ${(-DECK - y).toFixed(1)}`); }
  check(!low.length, 'the street decks leave 4.4 m over the road', low.slice(0, 6).join('; '));
}
console.log(bad ? `${bad} check(s) FAILED` : 'all level checks passed'); process.exit(bad ? 1 : 0);
