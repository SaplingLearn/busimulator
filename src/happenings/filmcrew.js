// Film students before the College of Communication's front: a camera on a tripod, a lamp by broad daylight, a microphone on
// a pole and a scene that will be right the next time. One take is 44 s: the actor walks in, turns, and is not believed.
import { boom, camera, clipboard, dressed, filmLight, plain, sign, smooth, toward } from './props-more.js';

const IN = [341.7, 14.6], MARK = [345.4, 12.6], TAKE = 44, LENS = { x: 348.3, z: 15.4 };
const seen = toward(LENS.x, LENS.z, MARK[0], MARK[1]);
const OTHER = [344.4, 11.4];

/** Where the actor is in the take: [x, z, h, pose, speed]. */
const RAIN_H = toward(343.6, 10.75, ...OTHER);
const DX = MARK[0] - IN[0], DZ = MARK[1] - IN[1], LEN = Math.hypot(DX, DZ), WALKS = 0.75, HEAD = Math.atan2(-DX, -DZ), TO = toward(...MARK, ...OTHER), _a = [0, 0, 0, '', 0];
const put = (u, h, pose, v) => { _a[0] = IN[0] + DX * u; _a[1] = IN[1] + DZ * u; _a[2] = h; _a[3] = pose; _a[4] = v; return _a; };
export function actor(s) { // -> [x, z, heading, pose, speed], the same list every time
  const t = ((s % TAKE) + TAKE) % TAKE, go = LEN / WALKS;
  if (t < 9) return put(0, HEAD, t < 4 ? 'phone' : 'stand', 0);
  if (t < 9 + go) return put((t - 9) / go, HEAD, 'walk', WALKS);
  if (t < 32) return put(1, HEAD + (TO - HEAD) * smooth(9 + go, 10 + go, t), t >= 20 && t < 26 ? 'point' : 'talk', 0);
  if (t < 34) return put(1, HEAD + Math.PI, 'arms', 0);
  if (t < 34 + go) return put(1 - (t - 34) / go, HEAD + Math.PI, 'walk', WALKS);
  return put(0, HEAD, 'wait', 0);
}

export default {
  id: 'filmcrew', title: 'Take 47', at: { x: 346.5, z: 13.6, r: 6.5 },
  open: (hours, day) => day % 3 !== 0 ? hours >= 9.5 && hours < 18.5 : hours >= 17 && hours < 22.5,
  way: [[340.5, 16.2], [330.5, 14.5]],
  pictures: { slate: sign(220, 170, '#1c1d20', [['RAIN AT NOON', 0.36, 0.16, '#f4f1e8'], ['TAKE 47', 0.68, 0.26, '#f4f1e8'], ['OR 48', 0.9, 0.11, '#f0c24a']], { shaky: 0.9 }), quiet: sign(170, 220, '#f4f1e8', [['QUIET', 0.3, 0.2, '#a8322d'], ['PLEASE', 0.48, 0.13], ['THIS IS', 0.68, 0.1], ['A SILENT', 0.8, 0.1], ['FILM', 0.92, 0.1]], { border: '#a8322d' }) },
  props(kit) {
    camera(kit, { ...LENS, h: seen });
    filmLight(kit, { x: 347.9, z: 11.7, h: toward(347.9, 11.7, 345, 12.2) });
    boom(kit, { x: 347.0, z: 13.55, h: toward(347, 13.55, 345.2, 12.3) });
    kit.chair({ x: 350.3, z: 15.6, h: 1.05 }, { color: 0x1c1d20 });
    kit.put({ x: 350.75, z: 14.65, h: 0.2, solid: { w: 0.7, d: 0.45 } }, (p) => { // cases of equipment, a sandwich
      p.box(0.7, 0.32, 0.45, 0, 0, 0, 0x26272b); p.box(0.7, 0.02, 0.46, 0, 0.15, 0, 0x9ea3a6); p.box(0.5, 0.22, 0.38, 0.05, 0.32, 0, 0x3c3f45, { ry: 0.12 }); p.box(0.15, 0.06, 0.12, 0, 0.55, 0, 0xe0c08a, { ry: 0.5 });
      p.tube(0.12, 0.12, 0.05, 10, -0.25, 0.32, 0.02, 0xf0c24a, { open: false });
    });
    kit.put({ x: 346.55, z: 14.75, h: toward(346.55, 14.75, LENS.x, LENS.z), small: false }, (p) => { p.box(0.3, 0.22, 0.02, 0, 1.02, -0.34, 0xffffff, { pic: 'slate' }); p.box(0.3, 0.035, 0.02, 0, 1.25, -0.34, 0xf4f1e8, { rz: 0.16 }); });
    kit.aboard({ x: 343.2, z: 16.9, h: Math.PI - 0.2 }, { pic: 'quiet', w: 0.6, h: 0.85 });
    // the rain department: a watering can over the other one's head
    this.can = kit.put({ x: 343.6, z: 10.9, h: 0, moves: true }, (p) => { p.tube(0.1, 0.09, 0.2, 9, 0, 0, 0, 0x3f7f86); p.pole([0, 0.05, -0.09], [0, 0.22, -0.3], 0.018, 0x3f7f86); p.tube(0.02, 0.05, 0.05, 7, 0, 0.21, -0.3, 0x3f7f86, { rx: -0.9 }); p.pole([0, 0.18, 0.09], [0, 0.26, 0], 0.012, 0x2d5f65); });
    this.drops = [0, 1, 2].map(() => kit.put({ x: OTHER[0], z: OTHER[1], moves: true, small: true, key: 'drops' }, (p) => { for (let i = 0; i < 7; i++) p.box(0.008, 0.05, 0.008, ((i * 37) % 11 - 5) * 0.016, ((i * 53) % 17) * 0.035, ((i * 29) % 13 - 6) * 0.014, 0xbfdcec); }));
    clipboard(kit, { x: 349.5, z: 13.2, h: 1.2 });
  },
  people: [
    { x: IN[0], z: IN[1], h: 0, pose: 'stand', role: 'actor', moves: true, look: plain(501, { top: { kind: 'coat', color: 0xa47c52, accent: 0x8a6642 }, scarf: 0xa8322d, hair: { style: 'short', color: 0x2c2019 }, bottom: { kind: 'trousers', color: 0x222327 } }) },
    { x: OTHER[0], z: OTHER[1], h: toward(...OTHER, ...MARK), pose: 'arms', role: 'the other one', look: plain(502, { hair: { style: 'long', color: 0x7b3a24 }, top: { kind: 'dress', color: 0x2d6b70 }, bottom: { kind: 'dress', color: 0x2d6b70 }, height: 0.97 }) },
    { x: LENS.x - Math.sin(seen) * -0.62, z: LENS.z - Math.cos(seen) * -0.62, h: seen, pose: 'hold', role: 'camera', look: plain(503, { top: { kind: 'tshirt', color: 0x222327 }, headwear: { kind: 'cap', color: 0x3c3f45 } }) },
    { x: 347.0, z: 13.55, h: toward(347, 13.55, 345.2, 12.3), pose: 'hold', role: 'sound', look: plain(504, { headphones: 0x222327, top: { kind: 'hoodie', color: 0x5b6240 } }) },
    { x: 350.3 - Math.sin(1.05) * 0.24, z: 15.6 - Math.cos(1.05) * 0.24, h: 1.05, pose: 'sitForward', role: 'director', look: plain(505, { headwear: { kind: 'beanie', color: 0xa8322d }, glasses: 'shades', scarf: 0x27344f, top: { kind: 'jacket', color: 0x222327, accent: 0x222327 } }) },
    { x: 346.55, z: 14.75, h: toward(346.55, 14.75, LENS.x, LENS.z), pose: 'hold', role: 'slate', look: plain(506, { height: 0.98 }) },
    { x: 343.6, z: 10.75, h: toward(343.6, 10.75, ...OTHER), pose: 'give', role: 'rain', look: plain(507, { headwear: { kind: 'bucket', color: 0xf0c24a }, top: { kind: 'puffer', color: 0xf0c24a }, height: 1.04 }) },
    { x: 349.5, z: 13.2, h: 1.2, pose: 'hold', role: 'script', look: plain(508) },
  ],
  step(s, out) {
    const a = actor(s), t = ((s % TAKE) + TAKE) % TAKE, rain = t > 14 && t < 31, h = RAIN_H;
    out.person(0, a[0], a[1], a[2], a[3], a[4]);
    const cx = 343.6 - Math.sin(h) * 0.42, cz = 10.75 - Math.cos(h) * 0.42;
    out.prop(this.can, cx, rain ? 1.86 : 1.2, cz, h, rain ? -0.7 : 0, 0);
    for (let i = 0; i < 3; i++) { const u = (s * 1.6 + i / 3) % 1; out.prop(this.drops[i], OTHER[0], rain ? 1.78 - 1.75 * u * u * 0.6 - 0.35 * u : -9, OTHER[1], i * 2); }
  },
  talk: [
    { x: 351.0, z: 16.7, r: 1.7, hint: 'ask the director', who: 'The director', lines: [
      'It is a silent film. So please be quiet.',
      'Take 47 was perfect. The lens cap was on.',
      'You walked through the shot. You were good. Could you do it again, but sadder?',
      'The lamp is for the mood. The sun is only for the light.'] },
    { x: 342.6, z: 11.9, r: 1.4, hint: 'ask the rain department', who: 'The rain department', lines: [
      'I am the rain. It is a speaking part, but they cut the lines.',
      'We waited three weeks for real rain. This is Boston. It sensed the camera.'] },
  ],
};
