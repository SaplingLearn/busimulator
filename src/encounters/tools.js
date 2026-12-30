// What several encounters use: people who walk, a trail to walk in, things in the hand, a look for traffic.
import { DRIVEN, KIND, STOREY } from '../obstacles.js';
import { goTo, newBody } from './animals.js';
export { goTo, newBody };

/** Somebody with a place of his own: S = newBody() at x, z. */
export const bodyAt = (x, y, z, h = 0) => Object.assign(newBody(), { x, y, z, h });
const before = Array.from({ length: 4 }, () => ({ x: 0.5, z: 0.5 })); let turnOf = 0;
/** The point d m before S (four of them are given out in turn: to use at once, not to keep). */
export function ahead(S, d, right = 0) { const q = before[(turnOf = (turnOf + 1) & 3)], s = Math.sin(S.h), c = Math.cos(S.h); q.x = S.x - s * d + c * right; q.z = S.z - c * d - s * right; return q; }
/** Who has nothing to hold and no hat to hide under. */
export const bare = (over = {}) => ({ bag: null, hand: null, height: 1, ...over });
/** Person k where S is: he walks when it moves. */
export function show(m, out, k, S, pose = 'stand') { out.person(k, S.x, S.z, S.h, S.v > 0.1 ? 'walk' : pose, S.v > 0.1 ? S.v : 0, S.y); }

/** The way the player has gone, as points 0.35 m apart, for those who walk in his steps. */
export function createTrail(n = 400) {
  const X = new Float64Array(n), Y = new Float64Array(n), Z = new Float64Array(n); let head = 0;
  return {
    reset(x, y, z) { head = 1; X[0] = x; Y[0] = y; Z[0] = z; },
    push(x, y, z) { const k = (head - 1) % n, d = Math.hypot(X[k] - x, Z[k] - z); if (d > 6) { this.reset(x, y, z); return; } if (d > 0.35) { const i = head++ % n; X[i] = x; Y[i] = y; Z[i] = z; } },
    /** The point `back` points behind him, into q. */
    at(back, q) { const i = Math.max(0, head - 1 - back) % n; q.x = X[i]; q.y = Y[i]; q.z = Z[i]; return q; }, get length() { return head; },
  };
}
/** Will something that drives be where S is, or in the next `s` seconds of its way (vx, vz)? */
export function carComes(ob, S, vx = 0, vz = 0, s = 2.2) {
  if (!ob) return false;
  for (let i = 0; i < ob.count; i++) {
    const k = ob.kind[i]; if (k !== KIND.car && k !== KIND.bus && k !== KIND.train) continue; const ox = ob.vx[i], oz = ob.vz[i]; if (ox * ox + oz * oz < 0.1 && ob.open?.[i] !== DRIVEN) continue; if (Math.abs(ob.y[i] - S.y) > STOREY) continue;
    const dx = S.x - ob.x[i], dz = S.z - ob.z[i]; if (dx * dx + dz * dz > 2500) continue; const sn = Math.sin(ob.heading[i]), cs = Math.cos(ob.heading[i]), hl = ob.hl[i] + 0.8, hw = ob.hw[i] + 0.7;
    for (let t = 0; t <= s; t += 0.2) { const bx = dx + (vx - ox) * t, bz = dz + (vz - oz) * t; if (Math.abs(bx * sn + bz * cs) < hl && Math.abs(bx * cs - bz * sn) < hw) return true; }
  } return false;
}
export const bagel = (p) => { const n = 10; for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832; p.pole([Math.cos(a) * 0.038, 0, Math.sin(a) * 0.038], [Math.cos(b) * 0.038, 0, Math.sin(b) * 0.038], 0.02, i % 3 ? 0xc98f4e : 0xd6a366); } };
export const paper = (p) => p.box(0.21, 0.29, 0.004, 0, 1.12, -0.33, 0xf4f1e8, { rx: -0.5, under: true });
