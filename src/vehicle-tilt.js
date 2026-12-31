// How a car is turned in the air (src/flying-car.js), for its body (src/vehicles.js) and for who sits in it.
export const PIVOT = 0.55; // m over the wheels' feet: about there it turns
/** Into M: nose up by pitch and leaning to the left by bank, rad, about a point PIVOT over the wheels' feet; the car looks to -z. */
export function tilted(M, pitch, bank) {
  const cb = Math.cos(bank), sb = Math.sin(bank), cp = Math.cos(pitch), sp = Math.sin(pitch), p = PIVOT;
  return M.set(cb, -sb, 0, sb * p, cp * sb, cp * cb, -sp, p - cp * cb * p, sp * sb, sp * cb, cp, -sp * cb * p, 0, 0, 0, 1);
}
