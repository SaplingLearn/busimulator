// A film on the lawn after dark: a screen between two masts, a projector on a table, popcorn, lights on strings, and
// people on blankets. The film is ours: 'The Last Trolley', silent, five pictures, it begins again every half minute.
import { blanket, dressed, sign, stringLights, toward } from './props-more.js';

// The lawn falls to the river road here: the screen stands on the level strip at its foot, the seats are the slope.
const SCREEN = { x: 95, z: -150.6, h: Math.PI }, W = 5.4, H = 3.04, FOOT = 1.0, BOOTH = { x: 95, z: -136.8, h: 0 }, CART = { x: 87.9, z: -139.4, h: Math.PI };
const ROWS = [[92.2, -144.3], [97.4, -144.1], [90.7, -141.7], [94.6, -141.5], [98.5, -141.6], [92.0, -139.1], [97.8, -138.9]];
const COLORS = [[0xa8322d, 0xe7dcc6], [0x27344f, 0x86a8cc], [0x2e4a38, 0xdcd2bd], [0x6a2430, 0xc79a37], [0x34508f, 0xe7e5e0], [0x8fa18a, 0xe7dcc6], [0x5b3150, 0xd89aa6]];
const ON = [['cross', 'cross'], ['stretched', 'knees'], ['lie', 'cross'], ['knees', 'stretched'], ['cross', 'lie'], ['stretched', 'cross'], ['knees', 'cross']];

const INK = '#17181a', GREY = '#8f9088', PALE = '#ece7d8';
/** One picture of the film: old paper, dark corners. */
const frame = (paint) => ({ w: 356, h: 200, paint(g, w, h) {
  g.fillStyle = PALE; g.fillRect(-8, -8, w + 16, h + 16); paint(g, w, h);
  g.fillStyle = INK; for (const [x, y, a, b] of [[-8, -8, w + 16, 14], [-8, h - 6, w + 16, 14], [-8, -8, 14, h + 16], [w - 6, -8, 14, h + 16]]) g.fillRect(x, y, a, b);
  g.fillStyle = GREY; for (let i = 0; i < 9; i++) g.fillRect((i * 97) % w, (i * 53) % h, 2, 5 + (i % 3) * 4);
} });
const card = (...lines) => frame((g, w, h) => { g.fillStyle = INK; g.fillRect(0, 0, w, h); g.strokeStyle = PALE; g.lineWidth = 3; g.strokeRect(22, 20, w - 44, h - 40); sign(w, h, 'rgba(0,0,0,0)', lines).paint(g); });
const chase = (gap, stride) => frame((g, w) => { // the trolley, and he behind it with his hat flying
  g.fillStyle = GREY; g.fillRect(0, 150, w, 60); for (let i = 0; i < 6; i++) g.fillRect(i * 66 + stride * 20, 60 + (i % 3) * 14, 44, 90);
  g.fillStyle = INK; g.fillRect(0, 152, w, 4); const x = 206 + gap * 0.4; g.fillRect(x, 78, 116, 62); g.fillRect(x + 8, 70, 100, 8); g.fillStyle = PALE; for (let i = 0; i < 4; i++) g.fillRect(x + 8 + i * 27, 88, 19, 22);
  g.fillStyle = INK; for (const k of [24, 88]) { g.beginPath(); g.arc(x + k, 144, 9, 0, 7); g.fill(); } g.lineWidth = 3; g.strokeStyle = INK; g.beginPath(); g.moveTo(x + 56, 70); g.lineTo(x + 40, 40); g.moveTo(0, 38); g.lineTo(w, 38); g.stroke();
  const m = 150 - gap, k = stride ? 1 : -1; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.arc(m, 92, 8, 0, 7); g.fill();
  g.beginPath(); g.moveTo(m - 3, 102); g.lineTo(m - 9, 126); g.lineTo(m + 9 * k, 138); g.lineTo(m + 2 * k, 150); g.moveTo(m - 9, 126); g.lineTo(m - 22 * k, 136); g.lineTo(m - 30, 146 - 6 * k); g.moveTo(m - 4, 108); g.lineTo(m + 20, 104 - 6 * k); g.moveTo(m - 4, 108); g.lineTo(m - 20, 116 + 4 * k); g.stroke();
  g.fillRect(m - 42 - gap * 0.3, 74 - stride * 6, 20, 5); g.fillRect(m - 38 - gap * 0.3, 65 - stride * 6, 12, 10);
});
/** Which picture shows: the title, the chase (two pictures in turn), a word, the chase, the end. */
export function shown(s) { const t = ((s % 32) + 32) % 32; return t < 5 ? 0 : t < 13 ? 1 + (Math.floor(t * 4) % 2) : t < 17 ? 3 : t < 25 ? 1 + (Math.floor(t * 4) % 2) : 4; }

export default {
  id: 'movie', title: 'A film on the lawn', at: { x: 94.5, z: -142.5, r: 13 },
  open: (hours, day) => day % 7 !== 1 && hours >= 19 && hours < 23.5, seasons: ['spring', 'summer', 'autumn'],
  way: [[85, -133.5], [76.5, -128]],
  keep: [{ x: 95, z: -143, r: 10 }, { x: 88, z: -138.6, r: 2.5 }],
  pictures: {
    f0: card(['THE LAST', 0.42, 0.17, PALE], ['TROLLEY', 0.66, 0.2, PALE], ['A TRAGEDY IN NINE PARTS', 0.82, 0.07, PALE]), f1: chase(0, 0), f2: chase(6, 1),
    f3: card(['WAIT!', 0.5, 0.26, PALE], ['HE CRIED. IT DID NOT.', 0.74, 0.1, PALE]), f4: card(['HE WALKED', 0.44, 0.17, PALE], ['IT WAS FASTER', 0.66, 0.14, PALE], ['END OF PART 1', 0.84, 0.07, PALE]),
    corn: sign(240, 90, '#a8322d', [['POPCORN', 0.66, 0.42, '#fff8ea'], ['THE LOUD KIND', 0.9, 0.15, '#f0c24a']]),
  },
  props(kit) {
    kit.put({ ...SCREEN, hangs: true, solid: [{ w: W + 0.4, d: 0.12 }, { x: -W / 2 - 0.1, z: 0.55, r: 0.1 }, { x: W / 2 + 0.1, z: 0.55, r: 0.1 }] }, (p) => { // two masts with stays, the cloth between
      for (const k of [-1, 1]) { const x = k * (W / 2 + 0.12); p.pole([x, -0.15, 0], [x, FOOT + H + 0.2, 0], 0.04, 0x3c3f45); p.pole([x, 2.6, 0], [x, 0, 1.3], 0.02, 0x3c3f45); p.pole([x, 0.05, -0.5], [x, 0.05, 1.3], 0.03, 0x3c3f45); }
      p.pole([-W / 2 - 0.12, FOOT + H + 0.12, 0], [W / 2 + 0.12, FOOT + H + 0.12, 0], 0.035, 0x3c3f45); p.pole([-W / 2 - 0.12, FOOT - 0.1, 0], [W / 2 + 0.12, FOOT - 0.1, 0], 0.03, 0x3c3f45);
      p.quad([-W / 2, FOOT, 0.03], [W / 2, FOOT, 0.03], [W / 2, FOOT + H, 0.03], [-W / 2, FOOT + H, 0.03], 0x26272b);
    });
    this.frames = [0, 1, 2, 3, 4].map((k) => kit.put({ ...SCREEN, moves: true }, (p) => p.quad([W / 2, FOOT, 0], [-W / 2, FOOT, 0], [-W / 2, FOOT + H, 0], [W / 2, FOOT + H, 0], 0xffffff, { pic: `f${k}`, glow: 0.92 })));
    kit.table(BOOTH, { w: 1.2, d: 0.6, cloth: 0x26272b });
    kit.put({ ...BOOTH, y: 0.746 }, (p) => { p.box(0.3, 0.2, 0.42, 0, 0.03, 0, 0x7f8389); p.tube(0.045, 0.05, 0.07, 8, 0, 0.13, -0.21, 0x26272b, { rx: -Math.PI / 2 }); p.tube(0.035, 0.035, 0.004, 8, 0, 0.13, -0.284, 0xfff6dc, { rx: -Math.PI / 2, glow: 1 }); for (const z of [-0.12, 0.17]) p.tube(0.15, 0.15, 0.03, 12, 0.015, 0.4, z, 0x26272b, { rz: Math.PI / 2 }); p.box(0.18, 0.12, 0.12, -0.4, 0, 0.05, 0xc79a37); });
    ROWS.forEach(([x, z], i) => blanket(kit, { x, z, h: (i % 3 - 1) * 0.12 }, { w: 1.9, d: 1.6, color: COLORS[i][0], other: COLORS[i][1] }));
    kit.put({ ...CART, solid: { w: 1.1, d: 0.7 } }, (p) => { // the popcorn cart
      p.box(1.05, 0.55, 0.6, 0, 0.35, 0, 0xa8322d); for (const k of [-1, 1]) { p.tube(0.3, 0.3, 0.04, 12, k * 0.56 + 0.02, 0.3, 0.05, 0xc79a37, { rz: Math.PI / 2 }); p.pole([k * 0.48, 0.9, -0.26], [k * 0.48, 1.75, -0.26], 0.018, 0xc79a37); p.pole([k * 0.48, 0.9, 0.26], [k * 0.48, 1.75, 0.26], 0.018, 0xc79a37); }
      p.box(0.94, 0.3, 0.5, 0, 0.9, 0, 0xfff0c4, { glow: 0.7 }); for (let i = 0; i < 10; i++) p.ball(0.07, -0.4 + ((i * 41) % 80) / 100, 1.2, -0.18 + ((i * 29) % 37) / 100, 0xfff6dc, { n: 5, glow: 0.6 });
      p.tube(0.12, 0.09, 0.1, 9, 0, 1.45, 0, 0x9ea3a6); p.pole([0, 1.5, 0], [0, 1.75, 0], 0.01, 0x9ea3a6); p.box(1.2, 0.05, 0.75, 0, 1.75, 0, 0xa8322d); p.box(0.9, 0.1, 0.55, 0, 1.8, 0, 0xe7e5e0); p.quad([0.5, 0.46, -0.305], [-0.5, 0.46, -0.305], [-0.5, 0.84, -0.305], [0.5, 0.84, -0.305], 0xffffff, { pic: 'corn', glow: 0.35 });
    });
    stringLights(kit, [[88.4, -136.6, 0], [88.9, -142.6, -0.49], [89.4, -148, -1.96]]);
    stringLights(kit, [[100.6, -136.6, 0], [100.9, -142.4, -1.24], [100.8, -148, -2.54]]);
  },
  people: [
    ...ROWS.flatMap(([x, z], i) => ON[i].map((pose, k) => { const d = k ? 0.48 : -0.48, lie = pose === 'lie'; return { x: x + d, z: z + (lie ? -0.05 : 0.15), h: lie ? Math.PI : toward(x + d, z, SCREEN.x, SCREEN.z), pose, role: 'audience', look: dressed(1001 + i * 2 + k, { bag: null, hand: k && !lie ? 'cup' : null }) }; })),
    { x: 95.1, z: -135.95, h: 0, pose: 'arms', role: 'host', look: dressed(1020, { headwear: { kind: 'beanie', color: 0x2d6b70 } }) },
    { x: 87.9, z: -140.2, h: Math.PI, pose: 'give', role: 'host', look: plainHat(0xa8322d) },
    { x: 88.2, z: -138.0, h: 0.1, pose: 'wait', role: 'queue', look: dressed(1022) }, { x: 88.0, z: -137.0, h: -0.2, pose: 'phone', role: 'queue', look: dressed(1023) },
  ],
  step(s, out) { const n = shown(s); for (let k = 0; k < 5; k++) out.prop(this.frames[k], SCREEN.x, k === n ? 0.002 * Math.sin(s * 70) : -9, SCREEN.z + 0.02, SCREEN.h); },
  talk: [
    { x: 87.2, z: -138.3, r: 1.6, hint: 'ask for popcorn', who: 'Popcorn', gift: { kind: 'sticker', id: 'last-trolley', say: 'You get a sticker: THE LAST TROLLEY.' }, lines: [
      'The film is silent. The popcorn is not.',
      'We make it out here because we are no longer allowed to make it in the towers.',
      'Sweet or salty? We only have one kind. I just like to know people.'] },
    { x: 96.6, z: -136.6, r: 1.6, hint: 'ask about the film', who: 'Projection', lines: [
      'Nine parts. He does not catch it in any of them. It is very true to life.',
      'Every year somebody shouts RUN at the screen. Every year.',
      'I have seen it sixty times. I still think he makes it.'] },
  ],
};
function plainHat(color) { return dressed(1021, { bag: null, hand: null, headwear: { kind: 'cap', color }, top: { kind: 'tshirt', color: 0xe7e5e0 } }); }
