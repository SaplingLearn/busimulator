// Where somebody stands who comes to his friend: two steps beside him, never on a road or on tracks, never on another level, and nothing between the two. Pure.
//
//   besideHim(him, { stand, height, free, off, taken }) -> { x, y, z, yaw } or null: then he stays where the link has put him, and the arrow shows the way
//     him: { x, y, z, h }       stand(x, z, y) -> height or NaN: can one stand there (src/here.js: free, off road and rails, in no car, with a way out)?
//     height(x, z, y)           the ground    free(x, y, z): could one walk there?    taken(x, z): does somebody stand there?    off(x, z): m to the nearest road or track, under 0 on it
//   across(a, b, off) -> bool   is there a road or a track between the two? off(x, z): as above
export const ARRIVE = {
  near: [1.8, 2.3, 2.9],                       // m between the two
  sides: [0.75, -0.75, 1.4, -1.4, 2.1, -2.1, 2.8, -2.8], // rad from the way the friend looks: where he sees who comes, first
  level: 0.3, step: 0.3,                       // m: so much higher or lower is another level; so close the way between is looked at
  most: 60,                                    // ms: no longer than that is looked for
};

export function besideHim(him, { stand, height, free = () => true, off = () => 9, taken = () => false, now = () => performance.now() }) {
  const A = ARRIVE, began = now();
  for (const d of A.near) for (const a of A.sides) {
    if (now() - began > A.most) return null;
    const s = -Math.sin(him.h + a), c = -Math.cos(him.h + a), x = him.x + s * d, z = him.z + c * d; if (taken(x, z)) continue;
    let y = him.y, ok = true;
    for (let r = A.step; ok && r < d; r += A.step) { const px = him.x + s * r, pz = him.z + c * r, g = height(px, pz, y); ok = Math.abs(g - y) < A.level && off(px, pz) >= 0 && (r < 0.7 || free(px, g, pz)); y = g; } // (a friend on a bench has the bench round him)
    if (!ok) continue; const at = stand(x, z, y); if (!(Math.abs(at - him.y) < A.level)) continue;
    return { x, y: at, z, yaw: Math.atan2(s, c) }; // (he looks at his friend)
  }
  return null;
}

export function across(a, b, off, every = 2) {
  const L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.min(200, Math.ceil(L / every)); for (let i = 1; i < n; i++) if (off(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n) < 0) return true;
  return false;
}
