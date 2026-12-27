// The clubs that have a table on Marsh Plaza (src/happenings/club-tables.js): their names, colours, words, drawings and
// what lies on the table. All invented. `things(kit, T)` puts them there: T.on(right, ahead) is a place on the table top seen from
// its front, T.by(right, ahead) one on the ground beside it. `icon(g)` draws in a square of 100 x 100.
import { darker } from './kit.js';

const INK = '#26252b', PAPER = '#f4f1ea';
const fill = (g, c, pts) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
const disc = (g, c, x, y, r, ry = r, a = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, ry, a, 0, 7); g.fill(); };
const line = (g, c, w, ...pts) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
const arc = (g, c, w, x, y, r, a, b) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.arc(x, y, r, a, b); g.stroke(); };

export const CLUBS = {
  pigeons: {
    who: 'Pigeon Appreciation Society', big: 'PIGEON', small: 'APPRECIATION SOCIETY', board: ['LOOK', 'UP'], cloth: 0x5b7f95, ink: '#f6d532', ask: 'ask about pigeons',
    gift: { kind: 'flyer', id: 'pigeons' },
    lines: ['They were here before the trolley. They will be here after it.', 'We do not say "rats with wings". We say "Kevin".', 'Meetings are on the ledge. We stand near the ledge.', 'That one there walks to class. It could fly. It walks.'],
    icon(g) { disc(g, '#8593a0', 50, 58, 27, 19, -0.25); fill(g, '#6d7b88', [[26, 60], [2, 74], [8, 82], [34, 72]]); disc(g, '#5d8f86', 72, 40, 10, 14, 0.2); disc(g, '#75838f', 75, 27, 11); fill(g, '#e2a13a', [[85, 25], [97, 30], [85, 32]]); disc(g, '#e2762f', 78, 25, 3); disc(g, INK, 78, 25, 1.4); line(g, INK, 3, [30, 56], [54, 64]); line(g, INK, 3, [28, 64], [50, 70]); for (const x of [46, 58]) line(g, '#d94c5c', 3.5, [x, 75], [x, 91], [x + 8, 92]); },
    things(kit, T) {
      for (const [r, a, h, k] of [[-0.62, 0.05, 0.5, 1], [0.2, -0.16, -0.7, 0.8]]) kit.put({ ...T.on(r, a, h), small: true }, (p) => bird(p, k));
      kit.put({ ...T.on(0.62, -0.05), small: true }, (p) => { p.tube(0.09, 0.07, 0.2, 7, 0, 0, 0, 0xcdb48a, { open: true }); p.tube(0.06, 0.02, 0.05, 7, 0, 0.17, 0, 0xd8b45a); }); // seed
    },
  },
  naps: {
    who: 'Competitive Napping Team', big: 'NAP TEAM', small: 'TRYOUTS NOW. LIE DOWN.', board: ['QUIET', 'PLEASE'], cloth: 0x7a6fae, ink: '#f4f1ea', roof: 0xd9d3ee, ask: 'ask about tryouts, softly',
    gift: { kind: 'button', id: 'naps', say: 'You are given a button that says ZZZ.' },
    lines: ['Practice is at two. And at three. Also at four.', 'Our captain is in a match right now. Please do not cheer.', 'We came second last year. Nobody woke up for the final.', 'You look tired. That is a compliment here.'],
    icon(g) { disc(g, '#f6d532', 46, 48, 32); disc(g, '#4d4486', 60, 40, 27); g.strokeStyle = PAPER; for (const [x, y, s] of [[58, 60, 14], [74, 42, 11], [86, 26, 8]]) line(g, PAPER, 3.6, [x, y], [x + s, y], [x, y + s], [x + s, y + s]); },
    things(kit, T) {
      kit.put({ ...T.on(-0.55, 0), small: true }, (p) => { for (let i = 0; i < 3; i++) { p.ball(0.2, 0, 0.05 + i * 0.085, 0, [0xf4f1ea, 0xd89aa6, 0x86a8cc][i], { sy: 0.26, sz: 0.68, n: 8 }); } }); // pillows
      kit.put({ ...T.on(0.6, 0.02), small: true }, (p) => { p.tube(0.055, 0.055, 0.1, 9, 0, 0.02, 0, 0xd94c5c, { rx: 0 }); p.ball(0.035, -0.04, 0.14, 0, 0xc9a94a); p.ball(0.035, 0.04, 0.14, 0, 0xc9a94a); p.box(0.07, 0.07, 0.004, 0, 0.035, -0.055, 0xf4f1ea); }); // alarm clock
    },
  },
  baking: {
    who: 'Midnight Baking Club', big: 'MIDNIGHT', small: 'BAKING CLUB', board: ['FREE', 'COOKIE'], cloth: 0xc98a2e, ink: '#4a2c1a', roof: 0xf2efe6, ask: 'ask for a cookie',
    gift: { kind: 'cookie', id: 'baking', say: 'You get a cookie. It is still warm.' },
    lines: ['We meet at midnight. The smoke alarm joins at ten past.', 'The brown ones are ginger. The black ones are also ginger.', 'It is not burnt. It is late.', 'The secret ingredient is somebody else\'s kitchen.'],
    icon(g) { disc(g, '#c98a4a', 50, 52, 36, 34); disc(g, '#d89c5c', 48, 49, 31, 29); for (const [x, y, r] of [[36, 40, 6], [58, 36, 5], [64, 56, 6.5], [44, 62, 6], [30, 56, 4], [52, 50, 4]]) disc(g, '#4a2c1a', x, y, r); disc(g, PAPER, 82, 28, 13); },
    things(kit, T) {
      kit.put({ ...T.on(-0.5, 0.05), small: true }, (p) => { p.box(0.5, 0.015, 0.34, 0, 0, 0, 0xaeb3b6); for (let i = 0; i < 12; i++) p.tube(0.045, 0.036, 0.022, 7, -0.18 + (i % 4) * 0.12, 0.015, -0.1 + Math.floor(i / 4) * 0.1, i === 6 ? 0x2c2019 : i % 3 ? 0xb8793c : 0x9a6230); });
      kit.put({ ...T.on(0.12, -0.12), small: true }, (p) => { p.tube(0.09, 0.05, 0.02, 9, 0, 0, 0, 0xf4f1ea); p.tube(0.02, 0.02, 0.1, 6, 0, 0.02, 0, 0xf4f1ea); p.tube(0.15, 0.15, 0.015, 12, 0, 0.12, 0, 0xf4f1ea); p.tube(0.12, 0.12, 0.1, 12, 0, 0.135, 0, 0xd89aa6); p.tube(0.122, 0.122, 0.02, 12, 0, 0.18, 0, 0xf4f1ea); for (let i = 0; i < 6; i++) p.ball(0.016, Math.cos(i * 1.05) * 0.09, 0.24, Math.sin(i * 1.05) * 0.09, 0xb3202c, { n: 5 }); });
      kit.put({ ...T.on(0.62, 0), small: true }, (p) => { for (let i = 0; i < 3; i++) p.ball(0.05, 0, 0.045 + (i === 2 ? 0.07 : 0), i === 2 ? 0 : -0.06 + i * 0.12, 0xb8793c, { sx: 3, n: 7 }); }); // loaves
    },
  },
  planes: {
    who: 'Paper Plane Squad', big: 'PAPER PLANE', small: 'SQUAD', board: ['MIND', 'YOUR', 'HEAD'], cloth: 0x3f8fc4, ink: '#f4f1ea', ask: 'ask about flying',
    gift: { kind: 'paper plane', id: 'planes', say: 'You are given a paper plane. It leans to the left.' },
    lines: ['Wind is our only rival. Wind, and ceilings.', 'Every plane here was once a parking ticket.', 'The record is forty metres. It was on fire, so it does not count.', 'We lost a pilot last week. She changed her major.'],
    icon(g) { fill(g, PAPER, [[6, 44], [96, 12], [58, 88]]); fill(g, '#c9d6de', [[96, 12], [42, 56], [58, 88]]); fill(g, '#a9bac5', [[42, 56], [40, 84], [52, 74]]); for (const [x, y] of [[8, 70], [16, 82], [26, 92]]) line(g, PAPER, 3, [x, y], [x + 10, y - 5]); },
    things(kit, T) {
      for (const [r, a, h, c] of [[-0.6, 0.05, 0.4, 0xf4f1ea], [-0.3, -0.12, -0.5, 0xf0b81c], [0.1, 0.08, 0.2, 0xf4f1ea], [0.62, -0.08, 0.8, 0xe2762f]]) kit.put({ ...T.on(r, a, h), small: true, y: 0.79, key: `plane/${c}` }, (p) => plane(p, c));
      kit.put({ ...T.on(0.4, 0.1), small: true }, (p) => p.box(0.22, 0.05, 0.29, 0, 0, 0, 0xf4f1ea)); // paper
    },
  },
  slow: {
    who: 'Society for Walking Slowly', big: 'WALK SLOWLY', small: 'A SOCIETY. NO HURRY.', board: ['BACK', 'SOON', '-ISH'], cloth: 0x7f9a78, ink: '#24362a', ask: 'ask, there is no rush',
    gift: { kind: 'flyer', id: 'slow', say: 'You are handed a flyer. It takes a while.' },
    lines: ['We left for this table on Monday.', 'Our record over a hundred metres is Thursday.', 'You came over very fast. Are you all right?', 'Last year we walked to the river. This year we walk back.'],
    icon(g) { fill(g, '#c2ad8a', [[14, 78], [92, 78], [96, 62], [90, 42], [82, 44], [80, 66], [30, 70]]); disc(g, '#9c6b3f', 46, 50, 28); arc(g, '#5e4334', 4.5, 46, 50, 19, 0, 5.4); arc(g, '#5e4334', 4.5, 46, 50, 9, 0.6, 5); for (const x of [84, 93]) { line(g, '#c2ad8a', 3, [90, 44], [x, 28]); disc(g, INK, x, 27, 3); } },
    things(kit, T) {
      kit.put({ ...T.on(0.6, 0), small: true }, (p) => { p.ball(0.09, 0, 0.1, 0, 0x9c6b3f, { sz: 0.6, n: 8 }); p.ball(0.1, -0.05, 0.03, 0, 0xc2ad8a, { sx: 1.6, sy: 0.35, sz: 0.5, n: 7 }); p.ball(0.03, -0.2, 0.09, 0, 0xc2ad8a); p.pole([-0.18, 0.04, 0], [-0.2, 0.1, 0], 0.014, 0xc2ad8a); }); // a wooden snail
      kit.put({ ...T.on(-0.55, -0.05), small: true }, (p) => { for (const s of [0, 0.19]) { p.tube(0.07, 0.07, 0.015, 8, 0, s, 0, 0x8a5838); } p.tube(0.05, 0.006, 0.085, 8, 0, 0.018, 0, 0xe3dcc8, { open: true }); p.tube(0.006, 0.05, 0.085, 8, 0, 0.103, 0, 0xcfe0e6, { open: true }); }); // an hourglass
    },
  },
  umbrellas: {
    who: 'Lost Umbrella Reunion Office', big: 'LOST UMBRELLA', small: 'REUNION OFFICE', board: ['IS IT', 'YOURS', '?'], cloth: 0x7a2a38, ink: '#f4f1ea', ask: 'ask after your umbrella',
    gift: { kind: 'flyer', id: 'umbrellas' },
    lines: ['Black, with a bent rib? We have forty.', 'Every umbrella is somebody\'s. So far none is ours.', 'We reunited one in March. Everybody cried. It rained.', 'Please describe it without using the word "black".'],
    icon(g) { g.fillStyle = '#d94c5c'; g.beginPath(); g.arc(50, 48, 40, Math.PI, 0); for (let i = 0; i < 4; i++) g.arc(80 - i * 20, 48, 10, 0, Math.PI, true); g.fill(); g.fillStyle = '#a8323f'; g.beginPath(); g.ellipse(50, 48, 11, 40, 0, Math.PI, 0); g.fill(); line(g, INK, 4, [50, 8], [50, 82]); arc(g, INK, 4, 42, 82, 8, 0, Math.PI); },
    things(kit, T) {
      kit.put({ ...T.by(1.32, 0.05), solid: { r: 0.2 } }, (p) => { p.tube(0.17, 0.2, 0.55, 9, 0, 0, 0, 0x4a4f55, { open: true }); [0x222327, 0x222327, 0x24509a, 0x222327, 0xb3302a].forEach((c, i) => { const a = i * 1.26, x = Math.cos(a) * 0.09, z = Math.sin(a) * 0.09; p.tube(0.02, 0.042, 0.6, 6, x, 0.22, z, c, { rx: z * 1.2, rz: -x * 1.2 }); p.pole([x * 1.9, 0.8, z * 1.9], [x * 2.3, 0.98, z * 2.3], 0.014, 0x8a5838); }); });
      kit.put({ ...T.on(-0.42, -0.02, 0.3) }, (p) => open(p, 0xf0b81c, 0xd99a12));
    },
  },
  plants: {
    who: 'Houseplant Rescue', big: 'PLANT RESCUE', small: 'NO FERN LEFT BEHIND', board: ['ADOPT', 'A', 'FERN'], cloth: 0x2f7d5a, ink: '#f4f1ea', roof: 0xf2efe6, ask: 'ask about the fern',
    gift: { kind: 'cutting', id: 'plants', say: 'You are given a cutting in a paper cup.' },
    lines: ['This one was overwatered. With love, but still.', 'He is called Gerald. He does not like the radiator.', 'We are open to all plants. The plastic ones, too. They also have feelings.', 'Do you live alone? Would you like not to?'],
    icon(g) { fill(g, '#b5633c', [[30, 62], [70, 62], [64, 94], [36, 94]]); fill(g, '#8f4a2b', [[27, 58], [73, 58], [73, 66], [27, 66]]); for (const [x, y, a] of [[50, 30, 0], [32, 36, -0.7], [68, 36, 0.7], [22, 50, -1.2], [78, 50, 1.2]]) { line(g, '#1f5a3c', 3, [50, 60], [x, y]); disc(g, '#58b27c', x, y, 9, 17, a); } },
    things(kit, T) {
      [[-0.66, 0.02, 0], [-0.4, -0.14, 1], [-0.12, 0.08, 2], [0.66, -0.04, 1]].forEach(([r, a, v]) => kit.put({ ...T.on(r, a, r * 5), small: true, key: `plant/${v}` }, (p) => pot(p, v)));
      kit.put({ ...T.by(1.35, 0.1), solid: { r: 0.22 }, key: 'plant/tall' }, (p) => { p.tube(0.15, 0.2, 0.34, 9, 0, 0, 0, 0xb5633c); for (let i = 0; i < 9; i++) leaf(p, [0, 0.3, 0], i * 0.7, 0.55 + (i % 3) * 0.17, 0.32 - (i % 3) * 0.07, i % 2 ? 0x3f9a6a : 0x2f7d4a, 0.09); });
    },
  },
  socks: {
    who: 'Left Sock Exchange', big: 'LEFT SOCKS', small: 'BROUGHT TOGETHER', board: ['NO', 'RIGHT', 'SOCKS'], cloth: 0xd8728f, ink: '#f4f1ea', ask: 'ask about socks',
    gift: { kind: 'sock', id: 'socks', say: 'You are given one sock. It is a left one.' },
    lines: ['Only left ones. How do we know? We know.', 'The dryer is not to blame. The dryer is a founding member.', 'You are wearing two that do not match. Welcome.', 'There is a right sock club. We do not talk about it.'],
    icon(g) { for (const [dx, c, s] of [[0, '#f0b81c', '#d94c5c'], [36, '#35b0bd', '#f4f1ea']]) { g.save(); g.translate(dx, dx / 6); fill(g, c, [[20, 10], [42, 10], [42, 52], [56, 66], [48, 82], [36, 80], [20, 62]]); for (const y of [20, 32, 44]) fill(g, s, [[20, y], [42, y], [42, y + 5], [20, y + 5]]); fill(g, s, [[50, 60], [56, 66], [48, 82], [40, 80]]); g.restore(); } },
    things(kit, T) {
      const back = T.by(0, -1.75);
      kit.put({ ...back, solid: [{ x: -1.25, z: 0, r: 0.06 }, { x: 1.25, z: 0, r: 0.06 }] }, (p) => { // a washing line
        for (const s of [-1.25, 1.25]) { p.pole([s, 0, 0], [s, 2.35, 0], 0.02, 0x8a6f52); p.box(0.4, 0.05, 0.4, s, 0, 0, 0x5d4836); }
        const y = (x) => 2.18 + 0.07 * x * x;
        for (let i = 0; i < 8; i++) p.pole([-1.25 + i * 0.3125, y(-1.25 + i * 0.3125), 0], [-0.9375 + i * 0.3125, y(-0.9375 + i * 0.3125), 0], 0.005, 0xf4f1ea);
        const C = [0xf0b81c, 0x35b0bd, 0xd94c5c, 0x6a5aa8, 0x3f9a6a, 0xe2762f, 0x4bb3df, 0xf4f1ea, 0x26252b];
        for (let i = 0; i < 9; i++) { const x = -1.04 + i * 0.26; sock(p, x, y(x) - 0.005, C[i], C[(i + 4) % 9]); }
      });
      kit.put({ ...T.on(-0.5, 0), small: true }, (p) => { p.box(0.42, 0.12, 0.3, 0, 0, 0, 0xb08a5c); for (let i = 0; i < 9; i++) p.ball(0.055, -0.14 + (i % 3) * 0.14, 0.13, -0.09 + Math.floor(i / 3) * 0.09, [0xf0b81c, 0x35b0bd, 0xd94c5c, 0x6a5aa8, 0x3f9a6a][i % 5], { n: 5, sx: 1.2 }); });
    },
  },
  novels: {
    who: 'Unfinished Novel Club', big: 'UNFINISHED', small: 'NOVEL CLU', board: ['CHAPTER', 'ONE'], cloth: 0x4a3a5e, ink: '#f6d532', ask: 'ask how it ends',
    gift: { kind: 'bookmark', id: 'novels', say: 'You are given a bookmark. It is still at page one.' },
    lines: ['Chapter one is going very well. It has been since 2019.', 'We have nine hundred beginnings and one middle.', 'The ending? Nobody has ever asked that.', 'It is about a person who writes. It is not about me.'],
    icon(g) { fill(g, PAPER, [[8, 26], [48, 34], [48, 86], [8, 78]]); fill(g, '#e3dcc8', [[92, 26], [52, 34], [52, 86], [92, 78]]); for (let i = 0; i < 4; i++) line(g, '#8a8578', 2.4, [15, 40 + i * 9], [i === 3 ? 26 : 41, 45 + i * 9]); line(g, '#24509a', 4, [88, 10], [64, 58]); fill(g, INK, [[64, 58], [61, 66], [68, 60]]); },
    things(kit, T) {
      kit.put({ ...T.on(-0.5, 0), small: true }, (p) => { p.box(0.34, 0.07, 0.3, 0, 0, 0, 0x2d6b70); p.box(0.3, 0.07, 0.12, 0, 0.07, 0.07, 0x25575b); p.tube(0.025, 0.025, 0.4, 7, 0.2, 0.15, 0.09, 0x222327, { rz: Math.PI / 2 }); p.sheet([[0.11, 0.16, 0.09], [-0.11, 0.16, 0.09], [-0.11, 0.36, 0.13], [0.11, 0.36, 0.13]], 0xf4f1ea); for (let i = 0; i < 3; i++) p.box(0.26, 0.012, 0.025, 0, 0.07, -0.12 + i * 0.045, 0xe3dcc8); });
      for (const [r, a, n] of [[0.35, -0.1, 9], [0.66, 0.02, 15]]) kit.put({ ...T.on(r, a, r), small: true }, (p) => { for (let i = 0; i < n; i++) p.box(0.21, 0.018, 0.28, Math.sin(i * 2) * 0.008, i * 0.018, Math.cos(i * 3) * 0.008, i % 3 ? 0xf4f1ea : 0xe0d9c8, { ry: Math.sin(i * 5) * 0.05 }); });
    },
  },
  boats: {
    who: 'Very Small Boat Club', big: 'VERY SMALL', small: 'BOAT CLUB', board: ['SAIL', 'WITH', 'US'], cloth: 0x27446f, ink: '#9fd3ea', ask: 'ask to come aboard',
    gift: { kind: 'sticker', id: 'boats', say: 'You are given a sticker of an anchor.' },
    lines: ['The river turned us down. The fountain said yes.', 'Crew wanted. Must weigh under forty grams.', 'We had a race on Sunday. A duck won.', 'She is not a toy. She is the flagship.'],
    icon(g) { fill(g, '#d94c5c', [[10, 66], [92, 66], [78, 86], [24, 86]]); line(g, INK, 4, [50, 66], [50, 8]); fill(g, PAPER, [[54, 10], [54, 60], [88, 60]]); fill(g, '#9fd3ea', [[46, 18], [46, 60], [18, 60]]); arc(g, '#9fd3ea', 3.5, 20, 92, 8, 3.4, 6); arc(g, '#9fd3ea', 3.5, 50, 92, 8, 3.4, 6); arc(g, '#9fd3ea', 3.5, 80, 92, 8, 3.4, 6); },
    things(kit, T) {
      for (const [r, a, h, s, c] of [[-0.5, 0, 0.35, 1.25, 0xd94c5c], [0.25, -0.14, -0.4, 0.7, 0xf0b81c], [0.62, 0.02, 0.2, 0.9, 0x3f9a6a]]) kit.put({ ...T.on(r, a, h), small: s < 1 }, (p) => boat(p, s, c));
    },
  },
};

// ---- shapes ----------------------------------------------------------------------------------------------------------
function bird(p, k) { // a cardboard pigeon, or a stuffed one: nobody asks
  p.ball(0.1 * k, 0, 0.14 * k, 0, 0x8593a0, { sx: 0.75, sy: 0.8, sz: 1.35, n: 8 }); p.box(0.07 * k, 0.018 * k, 0.12 * k, 0, 0.12 * k, 0.16 * k, 0x5f6c78, { rx: -0.2 });
  p.ball(0.05 * k, 0, 0.2 * k, -0.1 * k, 0x5d8f86, { sy: 1.4, n: 7 }); p.ball(0.045 * k, 0, 0.27 * k, -0.12 * k, 0x75838f, { n: 7 });
  p.pole([0, 0.265 * k, -0.155 * k], [0, 0.255 * k, -0.195 * k], 0.01 * k, 0xe2a13a);
  for (const s of [-1, 1]) { p.ball(0.011 * k, s * 0.036 * k, 0.28 * k, -0.14 * k, 0xe2762f, { n: 4 }); p.pole([s * 0.03 * k, 0, 0], [s * 0.03 * k, 0.08 * k, 0], 0.007 * k, 0xc4485a); }
}
/** A folded paper plane, its nose at -z, 0.26 m long; also the one that flies (src/happenings/club-tables.js). */
export function plane(p, c) {
  const nose = [0, 0, -0.15], tail = [0, 0, 0.12], keel = [0, -0.045, 0.12];
  for (const s of [1, -1]) { p.sheet([nose, [s * 0.1, 0.018, 0.12], tail, nose], c); p.sheet([nose, keel, tail, nose], darker(c, 0.85)); }
}
function leaf(p, [x, y, z], a, up, out, color, wide) {
  const c = Math.cos(a), s = Math.sin(a), at = (o, h, w) => [x + c * o - s * w, y + h, z + s * o + c * w];
  p.sheet([at(0.01, 0, 0), at(out * 0.55, up * 0.7, -wide / 2), at(out * 0.7, up * 0.82, 0), at(out * 0.55, up * 0.7, wide / 2)], color); p.sheet([at(out * 0.55, up * 0.7, -wide / 2), at(out, up * 0.86, 0), at(out * 0.55, up * 0.7, wide / 2), at(out * 0.7, up * 0.82, 0)], darker(color, 1.12));
}
function pot(p, v) {
  const c = [0xb5633c, 0xe3dcc8, 0x4c86a8][v]; p.tube(0.055, 0.075, 0.11, 8, 0, 0, 0, c); p.tube(0.06, 0.06, 0.004, 8, 0, 0.11, 0, 0x5b4a3a);
  if (v === 1) { p.ball(0.07, 0, 0.18, 0, 0x4d8f5a, { sy: 1.5, n: 8 }); p.ball(0.022, 0, 0.29, 0, 0xd8728f, { n: 5 }); return; } // a cactus in flower
  for (let i = 0; i < 8; i++) leaf(p, [0, 0.1, 0], i * 0.79, v ? 0.3 - (i % 2) * 0.12 : 0.2 - (i % 3) * 0.05, v ? 0.07 : 0.2, i % 2 ? 0x58a06a : 0x3f8a55, v ? 0.05 : 0.06);
}
function sock(p, x, y, c, trim) {
  const z = 0.008, q = (pts, col) => { p.sheet(pts.map(([a, b]) => [x - a, y + b, -z]), col); }; // (seen from the front its toe points right)
  q([[-0.045, -0.06], [0.045, -0.06], [0.045, 0], [-0.045, 0]], trim); q([[-0.045, -0.2], [0.045, -0.17], [0.045, -0.06], [-0.045, -0.06]], c); q([[-0.03, -0.26], [0.1, -0.25], [0.045, -0.17], [-0.045, -0.2]], c); q([[0.055, -0.255], [0.115, -0.235], [0.1, -0.19], [0.05, -0.178]], trim);
}
function open(p, a, b) { // an umbrella lying open on its side
  const n = 8, R = 0.42, top = [0, 0.4, 0.2], rim = (i) => { const t = (i / n) * Math.PI * 2; return [Math.cos(t) * R, 0.4 + Math.sin(t) * R * 0.9, -0.05 + Math.sin(t) * 0.12]; };
  for (let i = 0; i < n; i++) p.sheet([rim(i), rim(i + 1), top, rim(i)], i % 2 ? a : b);
  p.pole([0, 0.4, 0.2], [0, 0.32, -0.42], 0.008, 0x9ea3a6); p.pole([0, 0.32, -0.42], [0, 0.26, -0.46], 0.014, 0x8a5838);
}
function boat(p, k, c) {
  const L = 0.17 * k, W = 0.055 * k, H = 0.06 * k, bow = [-L, H * 1.25, 0], st = [[L, H, -W], [L, H, W]], keel = [[-L * 0.7, 0.01, 0], [L * 0.8, 0.01, 0]], mid = [[0, H, -W * 1.2], [0, H, W * 1.2]];
  p.box(0.12 * k, 0.012, 0.09 * k, 0, 0, 0, 0x8a6f52);
  for (const s of [0, 1]) { p.sheet([bow, mid[s], keel[0], bow], c); p.sheet([mid[s], keel[0], keel[1], st[s]], darker(c, 0.92)); }
  p.sheet([st[0], st[1], keel[1], st[0]], c); p.sheet([bow, mid[0], mid[1], bow], 0xc2ad8a); p.sheet([mid[0], st[0], st[1], mid[1]], 0xc2ad8a);
  p.pole([0, H, 0], [0, 0.42 * k, 0], 0.005, 0x8a5838); p.sheet([[0.012, H * 1.6, 0], [0.14 * k, H * 1.6, 0.02], [0.012, 0.4 * k, 0], [0.012, H * 1.6, 0]], 0xf4f1ea); p.sheet([[-0.012, H * 1.6, 0], [-0.12 * k, H * 1.6, 0.015], [-0.012, 0.35 * k, 0], [-0.012, H * 1.6, 0]], 0xdbe8ee);
}
