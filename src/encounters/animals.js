// The animals of the encounters: a few flat-coloured pieces each, drawn by the batch of src/happenings/ (no material and no draw
// call of their own) and moved from step(). Under 500 triangles; drawn up to 70 m.
//   const a = put(kit, KINDS.cat, x, z, on)         in props(); on: () -> is it there?
//   move(out, a, S, mood)                           in step(). S: { x, y, z, h, gone, v, pitch } feet at y above the sea
//     mood: { look, nod, sit 0..1, wag, wing 0..1, beat }   head turned and lowered (radians), sitting, tail, wings open, their stroke
// The front is -z. No allocation in move().
const box = (p, c, w, h, d, x, y, z, o) => p.box(w, h, d, x, y, z, c, { under: true, ...o });
const eyes = (p, r, y, z, s = 0.018, c = 0x1b1918) => { for (const e of [-1, 1]) p.box(s * 0.6, s, s, e * r, y, z, c, { under: true }); };

/** hip: m from the ground to where the legs begin; back, front: of the legs, behind and before the middle; gait: hop, trot, step */
const four = (o) => ({ legs: 4, gait: 'trot', stride: 0.4, ...o }), two = (o) => ({ legs: 2, gait: 'step', stride: 0.22, ...o });
export const KINDS = {
  squirrel: four({ id: 'squirrel', gait: 'hop', stride: 0.42, hip: 0.07, back: -0.07, front: 0.07, side: 0.035, neck: [0.1, 0.12], tailAt: [0.1, -0.11],
    body(p) { p.ball(0.062, 0, 0.09, 0.05, 0x8b8379, { sz: 1.35 }); p.ball(0.048, 0, 0.09, -0.05, 0x968d80, { sz: 1.3 }); box(p, 0xe9e4d8, 0.05, 0.02, 0.15, 0, 0.035, 0); },
    head(p) { p.ball(0.037, 0, 0.015, -0.02, 0x8b8379, { sz: 1.25 }); eyes(p, 0.032, 0.015, -0.04, 0.012); for (const e of [-1, 1]) box(p, 0x7a7268, 0.014, 0.03, 0.01, e * 0.02, 0.04, 0); box(p, 0x2a2220, 0.01, 0.008, 0.008, 0, 0.005, -0.07); },
    tail(p) { p.ball(0.045, 0, 0.05, 0.05, 0xa39b8f, { sy: 1.5 }); p.ball(0.055, 0, 0.15, 0.06, 0xb5ada1, { sy: 1.4 }); p.ball(0.04, 0, 0.22, 0.09, 0xc9c2b6); },
    leg(p, front) { box(p, 0x7f776c, 0.02, 0.075, front ? 0.022 : 0.04, 0, -0.07, 0); box(p, 0xb5ada1, 0.02, 0.012, 0.04, 0, -0.07, -0.012); } }),
  rabbit: four({ id: 'rabbit', gait: 'hop', stride: 0.62, hip: 0.1, back: -0.09, front: 0.1, side: 0.05, neck: [0.17, 0.15], tailAt: [0.13, -0.17],
    body(p) { p.ball(0.1, 0, 0.12, 0.05, 0x8a6f52, { sz: 1.25 }); p.ball(0.075, 0, 0.12, -0.08, 0x957a5b, { sz: 1.2 }); box(p, 0xe2d6c2, 0.07, 0.02, 0.2, 0, 0.035, 0); },
    head(p) { p.ball(0.055, 0, 0.02, -0.03, 0x8a6f52, { sz: 1.3 }); eyes(p, 0.05, 0.03, -0.05, 0.016); for (const e of [-1, 1]) { box(p, 0x7b6147, 0.03, 0.13, 0.016, e * 0.024, 0.055, 0.015, { rx: 0.18, rz: e * -0.12 }); box(p, 0xd9a89a, 0.016, 0.1, 0.004, e * 0.024, 0.065, 0.003, { rx: 0.18, rz: e * -0.12 }); } box(p, 0xc98a80, 0.014, 0.01, 0.01, 0, 0.012, -0.1); },
    tail(p) { p.ball(0.036, 0, 0, 0.02, 0xf4efe6); },
    leg(p, front) { box(p, 0x7b6147, 0.03, 0.1, front ? 0.03 : 0.07, 0, -0.1, 0); box(p, 0x957a5b, 0.034, 0.02, front ? 0.05 : 0.12, 0, -0.1, -0.02); } }),
  cat: four({ id: 'cat', stride: 0.42, hip: 0.19, back: -0.13, front: 0.13, side: 0.05, neck: [0.31, 0.2], tailAt: [0.25, -0.19],
    body(p) { const C = 0x2f3036; box(p, C, 0.12, 0.12, 0.2, 0, 0.16, 0.09); box(p, C, 0.11, 0.12, 0.2, 0, 0.165, -0.1); box(p, 0xf1ede4, 0.07, 0.09, 0.02, 0, 0.165, -0.205); box(p, C, 0.08, 0.1, 0.07, 0, 0.23, -0.17, { rx: 0.4 }); box(p, 0xc8573a, 0.09, 0.02, 0.085, 0, 0.275, -0.185, { rx: 0.4 }); },
    head(p) { const C = 0x2f3036; box(p, C, 0.115, 0.095, 0.095, 0, -0.02, -0.02); box(p, 0xf1ede4, 0.06, 0.04, 0.03, 0, -0.015, -0.08); box(p, 0xd08a80, 0.016, 0.012, 0.01, 0, 0.022, -0.098); eyes(p, 0.032, 0.03, -0.068, 0.02, 0xd8c23c); for (const e of [-1, 1]) box(p, C, 0.038, 0.045, 0.015, e * 0.036, 0.07, 0, { rz: e * -0.25 }); },
    tail(p) { box(p, 0x2f3036, 0.03, 0.16, 0.03, 0, 0, 0.01, { rx: 0.25 }); box(p, 0x2f3036, 0.028, 0.12, 0.028, 0, 0.15, 0.04, { rx: -0.1 }); box(p, 0xf1ede4, 0.03, 0.04, 0.03, 0, 0.26, 0.035); },
    leg(p) { box(p, 0x2f3036, 0.036, 0.17, 0.042, 0, -0.17, 0); box(p, 0xf1ede4, 0.04, 0.035, 0.055, 0, -0.19, -0.008); } }),
  raccoon: four({ id: 'raccoon', stride: 0.36, hip: 0.15, back: -0.15, front: 0.14, side: 0.07, neck: [0.25, 0.24], tailAt: [0.2, -0.24],
    body(p) { p.ball(0.15, 0, 0.21, 0.08, 0x77736e, { sz: 1.3, sy: 0.9 }); p.ball(0.12, 0, 0.21, -0.12, 0x827e78, { sz: 1.2, sy: 0.9 }); },
    head(p) { p.ball(0.085, 0, 0.02, -0.02, 0x8b8680, { sx: 1.15, sy: 0.9 }); box(p, 0x232225, 0.172, 0.036, 0.05, 0, 0.012, -0.068); box(p, 0xe8e4dc, 0.175, 0.018, 0.045, 0, 0.05, -0.06); box(p, 0xe8e4dc, 0.06, 0.045, 0.07, 0, -0.035, -0.09); box(p, 0x1b1918, 0.024, 0.018, 0.012, 0, -0.005, -0.13); eyes(p, 0.045, 0.02, -0.095, 0.018, 0xf4f0e0); for (const e of [-1, 1]) box(p, 0x5e5a56, 0.045, 0.045, 0.02, e * 0.06, 0.075, 0, { rz: e * -0.3 }); },
    tail(p) { for (let i = 0; i < 5; i++) box(p, i % 2 ? 0x2b2a2c : 0x99948d, 0.075 - i * 0.005, 0.075 - i * 0.005, 0.062, 0, -0.03, 0.03 + i * 0.06); },
    leg(p) { box(p, 0x5e5a56, 0.055, 0.14, 0.06, 0, -0.14, 0); box(p, 0x2b2a2c, 0.055, 0.025, 0.085, 0, -0.15, -0.015); } }),
  goose: two({ id: 'goose', stride: 0.3, hip: 0.24, back: -0.02, side: 0.07, neck: [0.4, 0.2], tailAt: [0.36, -0.28], shoulder: [0.42, 0.06, 0.12],
    body(p) { p.ball(0.17, 0, 0.36, 0.02, 0x7d6a55, { sz: 1.75, sy: 0.85 }); p.ball(0.12, 0, 0.35, -0.2, 0xcabda8, { sz: 0.95 }); for (const e of [-1, 1]) box(p, 0x6a5946, 0.03, 0.15, 0.38, e * 0.15, 0.31, 0.06); box(p, 0xf1ede4, 0.16, 0.06, 0.1, 0, 0.27, 0.22); },
    head(p) { box(p, 0x1f1e20, 0.06, 0.36, 0.06, 0, -0.03, -0.02, { rx: -0.12 }); box(p, 0x1f1e20, 0.07, 0.075, 0.13, 0, 0.31, -0.07); box(p, 0xf1ede4, 0.075, 0.04, 0.05, 0, 0.305, -0.055); box(p, 0x2b2a2c, 0.035, 0.03, 0.07, 0, 0.315, -0.165); },
    tail(p) { box(p, 0x2b2a2c, 0.13, 0.025, 0.12, 0, 0, 0.04, { rx: 0.15 }); },
    wing(p, s) { box(p, 0x7d6a55, 0.5, 0.02, 0.26, s * 0.25, 0, 0.04); box(p, 0x54473a, 0.34, 0.015, 0.2, s * 0.64, 0.002, 0.07); },
    leg(p) { box(p, 0x2b2a2c, 0.022, 0.24, 0.022, 0, -0.235, 0); box(p, 0x2b2a2c, 0.085, 0.012, 0.1, 0, -0.24, -0.03); } }),
  turkey: two({ id: 'turkey', stride: 0.42, hip: 0.36, back: 0, side: 0.08, neck: [0.62, 0.22], tailAt: [0.6, -0.26], bob: 0.05,
    body(p) { p.ball(0.23, 0, 0.55, 0.02, 0x4a3628, { sz: 1.45, sy: 1.0 }); p.ball(0.17, 0, 0.56, -0.18, 0x5d3f2b, {}); for (const e of [-1, 1]) { box(p, 0x3a2b21, 0.035, 0.22, 0.4, e * 0.2, 0.46, 0.06); box(p, 0xcfc4b2, 0.037, 0.03, 0.3, e * 0.202, 0.47, 0.1); } box(p, 0x2a211b, 0.03, 0.16, 0.03, 0, 0.4, -0.35); },
    head(p) { box(p, 0x8b4a48, 0.055, 0.26, 0.055, 0, -0.04, -0.03, { rx: -0.2 }); box(p, 0x7f93a8, 0.07, 0.08, 0.1, 0, 0.2, -0.1); box(p, 0xb83a34, 0.03, 0.09, 0.03, 0.012, 0.13, -0.15); box(p, 0xd8b36a, 0.028, 0.025, 0.06, 0, 0.215, -0.17); eyes(p, 0.034, 0.235, -0.115, 0.018); },
    tail(p) { const n = 11; for (let i = 0; i < n; i++) { const a = (i / (n - 1) - 0.5) * 2.7, s = Math.sin(a), c = Math.cos(a), w = 0.066, L = 0.44, q = (r, k) => [s * r + c * k, c * r - s * k, 0.06 + r * 0.25]; for (const [r0, r1, col] of [[0.05, L * 0.8, i % 2 ? 0x5d3f2b : 0x4a3628], [L * 0.8, L * 0.9, 0x1f1a17], [L * 0.9, L, 0xd9b27a]]) p.sheet([q(r0, w), q(r0, -w), q(r1, -w), q(r1, w)], col); } },
    leg(p) { box(p, 0x4a3628, 0.09, 0.14, 0.1, 0, -0.12, 0); box(p, 0xb98a7a, 0.028, 0.26, 0.028, 0, -0.355, 0); box(p, 0xb98a7a, 0.1, 0.014, 0.12, 0, -0.36, -0.03); } }),
  pigeon: two({ id: 'pigeon', stride: 0.13, hip: 0.09, back: 0, side: 0.03, neck: [0.16, 0.08], tailAt: [0.14, -0.1], bob: 0.03, shoulder: [0.17, 0.03, 0.05],
    body(p) { p.ball(0.065, 0, 0.14, 0, 0x8d939b, { sz: 1.6 }); for (const e of [-1, 1]) { box(p, 0xa4a9b0, 0.014, 0.06, 0.15, e * 0.058, 0.115, 0.03); box(p, 0x4b4f57, 0.016, 0.06, 0.018, e * 0.059, 0.115, 0.06); } },
    head(p) { box(p, 0x4d7a72, 0.05, 0.07, 0.05, 0, -0.02, 0, { rx: -0.2 }); p.ball(0.03, 0, 0.065, -0.012, 0x656b76); box(p, 0x3a3a3c, 0.012, 0.012, 0.028, 0, 0.055, -0.048); eyes(p, 0.027, 0.066, -0.022, 0.01, 0xe2762f); },
    tail(p) { box(p, 0x656b76, 0.055, 0.012, 0.1, 0, 0, 0.04); },
    wing(p, s) { box(p, 0x8d939b, 0.15, 0.01, 0.1, s * 0.075, 0, 0.01); box(p, 0x656b76, 0.15, 0.008, 0.08, s * 0.22, 0.001, 0.025); },
    leg(p) { box(p, 0xc96a5c, 0.01, 0.09, 0.01, 0, -0.088, 0); box(p, 0xc96a5c, 0.032, 0.006, 0.035, 0, -0.09, -0.01); } }),
  hawk: two({ id: 'hawk', stride: 0.2, hip: 0.14, back: 0, side: 0.045, neck: [0.4, 0.05], tailAt: [0.18, -0.12], shoulder: [0.32, 0.06, 0.02],
    body(p) { box(p, 0x6b4a32, 0.16, 0.28, 0.15, 0, 0.13, 0.01, { rx: 0.35 }); box(p, 0xe6d8c0, 0.13, 0.2, 0.03, 0, 0.19, -0.075, { rx: 0.35 }); for (const [x, y] of [[-0.03, 0.24], [0.03, 0.22], [0, 0.28], [0.01, 0.2]]) box(p, 0x8a5a34, 0.016, 0.03, 0.006, x, y, -0.102, { rx: 0.35 }); },
    head(p) { p.ball(0.058, 0, 0.03, -0.01, 0x6b4a32, { sz: 1.1 }); box(p, 0xe2b13c, 0.022, 0.02, 0.022, 0, 0.012, -0.07); box(p, 0x2a2220, 0.018, 0.035, 0.018, 0, -0.01, -0.085); eyes(p, 0.045, 0.035, -0.045, 0.018, 0xe8c65a); },
    tail(p) { box(p, 0xb5623a, 0.12, 0.018, 0.22, 0, -0.02, 0.09, { rx: -0.25 }); },
    wing(p, s) { box(p, 0x6b4a32, 0.32, 0.02, 0.24, s * 0.16, 0, 0.03); box(p, 0x86603f, 0.34, 0.014, 0.2, s * 0.48, 0.002, 0.05); for (let i = 0; i < 4; i++) box(p, 0x3c2b20, 0.12, 0.01, 0.034, s * 0.69, 0.003, -0.02 + i * 0.045); },
    leg(p) { box(p, 0xd9c7a8, 0.045, 0.08, 0.05, 0, -0.06, 0); box(p, 0xe2b13c, 0.02, 0.08, 0.02, 0, -0.14, 0); box(p, 0xe2b13c, 0.06, 0.014, 0.075, 0, -0.14, -0.015); } }),
  duck: two({ id: 'duck', stride: 0.16, hip: 0.1, back: 0, side: 0.04, neck: [0.2, 0.11], tailAt: [0.17, -0.15], shoulder: [0.19, 0.04, 0.05],
    body(p) { p.ball(0.09, 0, 0.16, 0, 0x9c8264, { sz: 1.6, sy: 0.9 }); for (const e of [-1, 1]) { box(p, 0x7e674d, 0.02, 0.08, 0.2, e * 0.08, 0.125, 0.03); box(p, 0x3f6fae, 0.022, 0.025, 0.05, e * 0.081, 0.13, 0.07); } },
    head(p) { box(p, 0x8a7156, 0.045, 0.1, 0.045, 0, -0.03, 0); p.ball(0.042, 0, 0.085, -0.012, 0x8a7156); box(p, 0xd98a34, 0.035, 0.014, 0.055, 0, 0.068, -0.07); eyes(p, 0.038, 0.09, -0.026, 0.012); },
    tail(p) { box(p, 0xe2d6c2, 0.07, 0.02, 0.07, 0, 0, 0.02, { rx: 0.4 }); },
    leg(p) { box(p, 0xd98a34, 0.014, 0.1, 0.014, 0, -0.098, 0); box(p, 0xd98a34, 0.05, 0.008, 0.055, 0, -0.1, -0.015); } }),
  duckling: two({ id: 'duckling', stride: 0.08, hip: 0.045, back: 0, side: 0.02, neck: [0.095, 0.035], tailAt: [0.075, -0.05],
    body(p) { p.ball(0.042, 0, 0.07, 0, 0xe8c65a, { sz: 1.35 }); box(p, 0x8a6f42, 0.045, 0.012, 0.07, 0, 0.1, 0.01); },
    head(p) { p.ball(0.03, 0, 0.022, -0.008, 0xe8c65a); box(p, 0x8a6f42, 0.03, 0.01, 0.03, 0, 0.045, 0); box(p, 0xd98a34, 0.018, 0.009, 0.022, 0, 0.014, -0.042); eyes(p, 0.026, 0.026, -0.02, 0.009); },
    tail(p) { box(p, 0xd9b54c, 0.025, 0.012, 0.025, 0, 0, 0, { rx: 0.4 }); },
    leg(p) { box(p, 0xd98a34, 0.008, 0.045, 0.008, 0, -0.044, 0); box(p, 0xd98a34, 0.026, 0.005, 0.028, 0, -0.045, -0.008); } }),
};

export function put(kit, K, x, z, on, far = 70) {
  const at = { x, z, moves: true, on, far }, n = `animal/${K.id}`, A = { K, open: 0, body: kit.put({ ...at, key: `${n}/body` }, K.body), head: kit.put({ ...at, key: `${n}/head` }, K.head), tail: kit.put({ ...at, key: `${n}/tail` }, K.tail), legs: [], wings: null };
  for (let k = 0; k < K.legs; k++) A.legs.push(kit.put({ ...at, key: `${n}/leg${k > 1 ? 1 : 0}` }, (p) => K.leg(p, k > 1)));
  if (K.wing) A.wings = [-1, 1].map((s) => kit.put({ ...at, on: () => A.open > 0.04 && (!on || on()), key: `${n}/wing${s}` }, (p) => K.wing(p, s)));
  return A;
}
export const newMood = () => ({ look: 0, nod: 0, sit: 0, wag: 0, wing: 0, beat: 0 });
export const newBody = () => ({ x: 0, y: 0, z: 0, h: 0, v: 0, gone: 0, pitch: 0 });

const w = { x: 0, y: 0, z: 0 };
function at(S, tip, right, up, ahead) { const c = Math.cos(S.h), s = Math.sin(S.h), a = ahead * Math.cos(tip) - up * Math.sin(tip); w.x = S.x + c * right - s * a; w.z = S.z - s * right - c * a; w.y = S.y + up * Math.cos(tip) + ahead * Math.sin(tip); return w; }
export function move(out, A, S, M) {
  const K = A.K, on = Math.min(1, S.v / 0.25), ph = (S.gone / K.stride) * 2 * Math.PI, hop = K.gait === 'hop', air = M.wing > 0.04, sit = M.sit;
  const lift = hop ? on * K.hip * 0.9 * Math.max(0, Math.sin(ph)) : on * K.hip * 0.05 * Math.abs(Math.sin(ph)), y0 = S.y; A.open = M.wing;
  const tip = S.pitch + (hop ? on * 0.28 * Math.cos(ph) : 0) + (K.legs === 4 ? sit * 0.5 : 0), drop = K.legs === 4 ? -sit * K.hip * 0.62 : -sit * K.hip * 0.7;
  S.y = y0 + lift + drop;
  let q = at(S, tip, 0, 0, 0); out.lift(A.body, q.x, q.y, q.z, S.h, tip);
  const bob = K.bob && S.v > 0.05 && !air ? K.bob * Math.sin(ph) : 0;
  q = at(S, tip, 0, K.neck[0] - M.nod * 0.04, K.neck[1] + bob); out.lift(A.head, q.x, q.y, q.z, S.h + M.look, S.pitch * 0.5 - M.nod);
  q = at(S, tip, 0, K.tailAt[0], K.tailAt[1]); out.lift(A.tail, q.x, q.y, q.z, S.h + M.wag, tip);
  if (A.wings && air) for (let k = 0; k < 2; k++) { const s = k ? 1 : -1; q = at(S, tip, s * K.shoulder[1], K.shoulder[0], K.shoulder[2]); out.lift(A.wings[k], q.x, q.y, q.z, S.h, tip, s * (0.75 * Math.sin(M.beat) + 0.12)); }
  const swing = on * (hop ? 0.9 : 0.55);
  for (let k = 0; k < K.legs; k++) {
    const front = k > 1, right = (k & 1 ? 1 : -1) * K.side; let a = air ? -1.2 : hop ? Math.sin(ph + (front ? 2.4 : 0)) * swing : Math.sin(ph + (k === 0 || k === 3 ? 0 : Math.PI)) * swing;
    if (K.legs === 4 && !front) a += sit * 1.3; if (K.legs === 4 && front && K.id !== 'cat') a -= sit * 0.5;
    q = at(S, tip, right, K.hip, K.legs === 4 ? (front ? K.front : K.back) : K.back); const low = K.legs === 4 && front ? 0 : 0;
    out.lift(A.legs[k], q.x, Math.max(q.y, air ? -1e9 : y0 + (sit > 0.5 && !front ? 0.02 : 0)) + low, q.z, S.h, (K.legs === 2 && sit > 0.6 ? 1.3 : a) + (K.legs === 4 ? S.pitch : 0));
  }
  S.y = y0;
}
/** One step of an animal (or anybody) straight to x, z at v m/s, on the ground: true when it is there. */
export function goTo(S, x, z, v, dt, height = null, turn = 9) {
  const dx = x - S.x, dz = z - S.z, d = Math.sqrt(dx * dx + dz * dz), s = Math.min(d, v * dt); if (d < 0.03) { S.v = 0; return true; }
  S.x += (dx / d) * s; S.z += (dz / d) * s; S.gone += s; S.v = dt > 0 ? s / dt : 0; if (height && dt > 0) S.y = height(S.x, S.z, S.y);
  let a = Math.atan2(-dx, -dz) - S.h; a -= Math.round(a / 6.283185) * 6.283185; S.h += a * Math.min(1, dt * turn); return d - s < 0.03;
}
