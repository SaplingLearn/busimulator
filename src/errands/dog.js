// A small brown dog out of eight pieces that src/happenings/ draws and moves (kit.put with `moves`), and its lead.
//   const dog = putDog(kit, x, z, on)         in props(); on: () -> is it there?
//   moveDog(out, dog, d, T, mood)             in step(); d: { x, y, z, h, v, gone } (y above sea level, gone: metres walked)
//                                             mood: { sit 0..1, wag 0..1, look: radians the head is turned, sniff 0..1 }
//   const lead = putLead(kit, x, z, on); moveLead(out, lead, ax, ay, az, bx, by, bz)     from the hand to the collar
// A thing's front is its -z. No allocation in the moving parts.
const FUR = 0x8a5a34, DARK = 0x5e3b22, LIGHT = 0xd8b489, NOSE = 0x2a2220, COLLAR = 0xb8402f;
const HIP = 0.27, BACK = 0.17, LONG = 0.35, LEG = 0.27; // m: the hips over the ground, behind the middle, from them to the shoulders, a leg

export function putDog(kit, x, z, on) {
  const at = { x, z, moves: true, on, far: 90 };
  const body = kit.put({ ...at, key: 'dog/body' }, (p) => { // from the hips forward
    p.box(0.17, 0.17, 0.2, 0, -0.07, 0.0, FUR); p.box(0.18, 0.19, 0.2, 0, -0.085, -0.19, FUR); p.box(0.185, 0.21, 0.17, 0, -0.095, -0.35, FUR);
    p.box(0.12, 0.1, 0.05, 0, -0.08, -0.45, LIGHT); p.box(0.1, 0.02, 0.34, 0, 0.1, -0.12, DARK); // the breast; a darker back
    p.box(0.11, 0.17, 0.12, 0, 0.03, -0.42, FUR, { rx: 0.5 }); p.box(0.125, 0.035, 0.135, 0, 0.1, -0.44, COLLAR, { rx: 0.5 }); // neck, collar
  });
  const head = kit.put({ ...at, key: 'dog/head' }, (p) => { // from the top of the neck
    p.box(0.145, 0.125, 0.14, 0, -0.03, -0.04, FUR); p.box(0.075, 0.065, 0.12, 0, -0.03, -0.155, LIGHT); p.box(0.045, 0.03, 0.02, 0, 0.015, -0.22, NOSE);
    for (const s of [-1, 1]) { p.box(0.03, 0.12, 0.075, s * 0.085, -0.035, -0.015, DARK, { rz: s * 0.18 }); p.box(0.022, 0.024, 0.012, s * 0.038, 0.045, -0.112, NOSE); }
  });
  const tail = kit.put({ ...at, key: 'dog/tail' }, (p) => { p.box(0.04, 0.04, 0.15, 0, -0.02, 0.07, FUR, { rx: 0.0 }); p.box(0.03, 0.03, 0.09, 0, -0.012, 0.18, LIGHT); });
  const legs = [0, 1, 2, 3].map(() => kit.put({ ...at, key: 'dog/leg' }, (p) => { p.box(0.062, 0.2, 0.075, 0, -0.17, 0, FUR); p.box(0.055, 0.1, 0.06, 0, -LEG, 0, FUR); p.box(0.062, 0.04, 0.085, 0, -LEG, -0.012, LIGHT); }));
  return { body, head, tail, legs, cx: x, cy: 0, cz: z };
}

const local = { x: 0, z: 0 };
const at = (d, right, ahead) => { const c = Math.cos(d.h), s = Math.sin(d.h); local.x = d.x + c * right - s * ahead; local.z = d.z - s * right - c * ahead; return local; };
export function moveDog(out, dog, d, T, mood) {
  const sit = mood.sit, run = Math.min(1, Math.max(0, (d.v - 2.2) / 2)), stride = 0.5 + 0.55 * run, ph = (d.gone / stride) * 2 * Math.PI, on = Math.min(1, d.v / 0.4) * (1 - sit);
  const swing = (0.35 + 0.35 * run) * on, bob = on * (0.012 + 0.03 * run) * Math.sin(ph * 2);
  const hip = HIP - 0.15 * sit + bob, tilt = 0.66 * sit + on * run * 0.07 * Math.sin(ph), sx = Math.cos(tilt) * LONG, shoulder = hip + Math.sin(tilt) * LONG;
  let q = at(d, 0, -BACK); out.lift(dog.body, q.x, d.y + hip, q.z, d.h, tilt);
  q = at(d, 0, -BACK - 0.08 * Math.cos(tilt)); out.lift(dog.tail, q.x, d.y + hip + 0.06 - 0.05 * sit, q.z, d.h + mood.wag * 0.7 * Math.sin(T * 13), -0.75 + 0.5 * sit);
  const nod = mood.sniff * (0.55 + 0.12 * Math.sin(T * 7)), neck = tilt * 0.55; // sniffing: the nose down
  q = at(d, 0, -BACK + Math.cos(tilt) * 0.46 - Math.sin(tilt) * 0.16); const hy = d.y + hip + Math.sin(tilt) * 0.42 + Math.cos(tilt) * 0.19 - nod * 0.14;
  out.lift(dog.head, q.x, hy, q.z, d.h + mood.look, 0.03 - nod - neck * 0.15);
  dog.cx = q.x; dog.cz = q.z; dog.cy = hy - 0.07; // where the lead is tied
  for (let k = 0; k < 4; k++) { // left behind, right behind, left in front, right in front; crosswise in step
    const right = k & 1 ? 0.06 : -0.06, front = k > 1, a = Math.sin(ph + ((k === 0 || k === 3) ? 0 : Math.PI) + (run && front ? -1.1 * run : 0)) * swing;
    q = at(d, right * (sit && !front ? 1.35 : 1), front ? -BACK + sx : -BACK + 0.03 * sit);
    const y = front ? shoulder - 0.02 * sit : hip; out.lift(dog.legs[k], q.x, d.y + Math.max(y, 0.045), q.z, d.h, front ? a - 0.12 * sit : a + 1.35 * sit);
  }
}

const PIECES = 7;
export function putLead(kit, x, z, on) {
  const l = []; for (let i = 0; i < PIECES; i++) l.push(kit.put({ x, z, moves: true, on, far: 60, key: 'dog/lead' }, (p) => p.box(0.013, 0.013, 1, 0, -0.0065, -0.5, COLLAR, { under: true })));
  return l;
}
export function moveLead(out, lead, ax, ay, az, bx, by, bz) {
  const dx = bx - ax, dz = bz - az, dy = by - ay, d = Math.sqrt(dx * dx + dy * dy + dz * dz), sag = Math.min(ay - 0.12, 0.06 + Math.max(0, 1.7 - d) * 0.34);
  let x = ax, y = ay, z = az;
  for (let i = 1; i <= PIECES; i++) { // it hangs through between the two
    const t = i / PIECES, X = ax + dx * t, Z = az + dz * t, Y = Math.max(Math.min(ay, by) - 0.45, ay + dy * t - sag * 4 * t * (1 - t) * 0.75), ex = X - x, ey = Y - y, ez = Z - z, flat = Math.sqrt(ex * ex + ez * ez);
    out.lift(lead[i - 1], x, y, z, Math.atan2(-ex, -ez), Math.atan2(ey, flat), 0, Math.sqrt(flat * flat + ey * ey)); x = X; y = Y; z = Z;
  }
}
