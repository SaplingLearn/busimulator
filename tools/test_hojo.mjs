#!/usr/bin/env node
// The former hotel at 575 Commonwealth Avenue: every level (forecourt, raised deck, lower garage, alley) can be reached from the
// avenue and left again, by each drive, ramp and step, walking, running and on a bicycle; nobody falls, floats, is thrown,
// passes a wall or steps over an edge. With the game's own player, collision and ground.    node tools/test_hojo.mjs
import { HOJO } from '../src/hojo-data.js';
import { hojoFeet, hojoTop, hojoY } from '../src/hojo-grounds.js';
import { landY } from '../src/land.js';
import { loadWorld } from './robot/world.mjs';

let bad = 0; const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`${ok ? '  ok  ' : '  FAIL'} ${what}${more ? ` (${more})` : ''}`); };
const w = await loadWorld(), p = w.player, pos = p.position, hyp = Math.hypot;
p.teleport(w.collision.spawn.x, w.collision.spawn.z, 0); w.mouse(-100); for (let i = 0; i < 60; i++) p.update(1 / 30);
const PX = p.cameraYaw / 100; let look = 0;
const face = (yaw) => { let d = yaw - look; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; look = yaw; while (Math.abs(d) > 1e-6) { const c = Math.max(-0.3, Math.min(0.3, d)); w.mouse(-c / PX); d -= c; } };
const start = (x, z, y = null) => { w.releaseAll(); p.teleport(x, z, 0); look = 0; if (y !== null) { pos.y = y; } p.update(1 / 60); };

/** From here along the points; the worst jump of the feet, the steepest slope (over half a metre), or why it ended. */
function go(points, gait) {
  let jump = 0, steep = 0, thrown = 0, off = 0; const dt = 1 / 30, trail = [];
  for (const [x, z] of points) {
    let left = Math.ceil((hyp(x - pos.x, z - pos.z) / (gait === 'run' ? 6 : 3) + 3) / dt);
    while (hyp(x - pos.x, z - pos.z) > (gait === 'run' ? 0.35 : 0.2)) {
      if (!left--) return { ok: false, why: `stopped at ${pos.x.toFixed(1)}, ${pos.y.toFixed(2)}, ${pos.z.toFixed(1)} on the way to ${x}, ${z}` };
      face(Math.atan2(-(x - pos.x), -(z - pos.z)));
      w.press('KeyW'); if (gait === 'run' && hyp(x - pos.x, z - pos.z) > 1.2) w.press('ShiftLeft'); else w.release('ShiftLeft');
      const x0 = pos.x, y0 = pos.y, z0 = pos.z, g0 = w.groundY(x0, z0, y0); p.update(dt);
      const d = hyp(pos.x - x0, pos.z - z0), g = w.groundY(pos.x, pos.z, y0);
      jump = Math.max(jump, Math.abs(g - g0)); thrown = Math.max(thrown, d); off = Math.max(off, Math.abs(pos.y - g));
      trail.push([pos.x, g, pos.z]); if (trail.length > 1) for (let i = trail.length - 2, s = 0; i >= 0 && s < 0.6; i--) { s = hyp(pos.x - trail[i][0], pos.z - trail[i][2]); if (s >= 0.5 && s < 0.8) steep = Math.max(steep, Math.abs(g - trail[i][1]) / s); }
    }
  }
  w.releaseAll(); for (let i = 0; i < 20; i++) p.update(1 / 30);
  return { ok: true, jump, steep, thrown, off };
}

// ---- the ways: [name, points, height at the end, steepest] --------------------------------------------------------------
const at = (s, t) => [690.9 + 0.9879 * s - 0.1551 * t, 41.9 + 0.1551 * s + 0.9879 * t];     // along and across the building
const D = HOJO.deck, WAYS = [
  ['the west drive to the deck behind', [[698, 78.5], [699.5, 75.5], [699.7, 67], at(12.5, 14), at(12.5, 3), at(14, -4)], D, 0.16],
  ['the east drive to the deck behind', [[737.5, 81], [737.6, 76], [737.9, 66], at(43.5, 14), at(43.5, 3), at(40, -4)], D, 0.16],
  ['the steps to the lobby doors', [[704.6, 76.3], [705, 72.2], [706.5, 70.5], [717.2, 69.5], [717.6, 64.6]], D, 0.7],
  ['the west ramp to the garage', [[694.8, 77], [694.7, 73.4], [693.2, 70.6], [689.6, 67.3], [688.4, 64], [688.1, 59], at(5, 12), at(7.5, 5), at(21, 3)], landY(...at(21, 3)), 0.2],
  ['the east ramp to the garage', [[738.5, 79.5], [742, 78.9], [747, 78.4], [750, 76.4], [751.3, 73.2], [751.4, 69], at(62, 12), at(58, 3), at(45, 3)], landY(...at(45, 3)), 0.2],
  ['the alley to the garage', [[660, 22], [690, 28.3], at(20.8, -13.5), at(20.8, -8), at(20.8, 3)], landY(...at(20.8, 3)), 0.1],
  ['through the garage from ramp to ramp', null, -1.4, 0.2],
  ['the covered drive under the box', [[737.6, 80], [737.6, 75], [736.8, 67.8], [730, 67.4], [727, 69.4], [711, 66.9], [700.5, 68.5], [699.5, 76], [698, 79]], 0, 0.16],
];
WAYS[6][1] = [...WAYS[3][1].slice(0, -1), at(21, 3), at(36, 3), at(45, 3)];
for (const [name, pts, y, most] of WAYS) for (const gait of ['walk', 'run']) {
  start(...pts[0]); const there = go(pts.slice(1), gait), h = pos.y, back = there.ok ? go([...pts].reverse().slice(1), gait) : null, r = [there, back].filter(Boolean);
  const stop = r.find((q) => !q.ok);
  check(!stop && Math.abs(h - y) < 0.12 && r.every((q) => q.jump < 0.26 && q.steep < most && q.thrown < 0.3 && q.off < 0.35), `${gait}: ${name} and back`,
    stop ? stop.why : `at ${h.toFixed(2)} m, steepest ${(100 * Math.max(...r.map((q) => q.steep))).toFixed(0)} %, greatest step ${Math.max(...r.map((q) => q.jump)).toFixed(2)}, feet off the ground ${Math.max(...r.map((q) => q.off)).toFixed(2)}`);
}
// ---- the two levels do not mix ------------------------------------------------------------------------------------------
{
  const [x, z] = at(20, 3);
  check(Math.abs(hojoY(x, z, 0.9, landY(x, z)) - D) < 1e-9 && hojoY(x, z, -1.4, landY(x, z)) < -1.3, 'on the deck one stands on it, below it on the garage floor');
  check(HOJO.soffit - landY(x, z) > 1.95, 'there is room to walk below', `${(HOJO.soffit - landY(x, z)).toFixed(2)} m`);
  check(hojoFeet(x, D, z) > 2 && hojoFeet(x, -1.4, z) < 0, 'the walls of one level are not asked about on the other');
}
// ---- nobody gets over an edge: from many places on every level, straight on in 16 directions at a run ----------------------------
{
  let starts = 0, fell = [], through = [], stuck = [];
  const free = (x, z, y) => { const f = hojoFeet(x, y, z), h = f >= 0 ? f : 0; return w.collision.isFree(x, z, w.RADIUS + 0.02, h, h + w.HEIGHT); };
  for (const level of ['deck', 'garage']) for (let s = -3; s < 69; s += 4.5) for (let t = -10; t < 34; t += 4.4) {
    const [x, z] = at(s, t), top = hojoTop(x, z), low = landY(x, z), y = level === 'deck' ? top : low;
    if (y !== y || (level === 'garage' && !(low < -0.3 && t > -10)) || !free(x, z, y)) continue;
    let best = 0; starts++;
    for (let k = 0; k < 16; k++) {
      start(x, z, y); if (Math.abs(pos.y - y) > 0.3) continue;
      face((k * Math.PI) / 8 + 0.1); w.press('KeyW'); w.press('ShiftLeft');
      for (let i = 0; i < 36; i++) {
        const x0 = pos.x, y0 = pos.y, z0 = pos.z, g0 = w.groundY(x0, z0, y0); p.update(1 / 30); const g = w.groundY(pos.x, pos.z, y0);
        if (Math.abs(g - g0) > 0.3) fell.push(`${x0.toFixed(1)},${z0.toFixed(1)} ${g0.toFixed(2)}>${g.toFixed(2)}`);
        if (hyp(pos.x - x0, pos.z - z0) > 0.35) through.push(`${x0.toFixed(1)},${z0.toFixed(1)}`);
      }
      best = Math.max(best, hyp(pos.x - x, pos.z - z)); w.releaseAll();
    }
    if (best < 1.5) stuck.push(`${x.toFixed(1)},${z.toFixed(1)} ${level}`);
  }
  check(starts > 90 && !fell.length, `nobody runs over an edge from ${starts} places in 16 directions`, [...new Set(fell)].slice(0, 6).join('; '));
  check(!through.length, 'nobody is thrown', through.slice(0, 5).join('; ')); check(!stuck.length, 'nobody is trapped', stuck.slice(0, 8).join('; '));
}
console.log(bad ? `${bad} failed` : 'the hotel: all checks passed'); process.exit(bad ? 1 : 0);
