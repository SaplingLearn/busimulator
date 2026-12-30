// The pictures of the campus passport: one rubber stamp for each place of src/passport-places.js, drawn here as flat
// shapes in one or two inks, after what is built there. Strings of SVG and nothing else: no page, no three.js.
//
//   stampSvg(id, { when, turn })   the whole <svg>, 200 x 200; when: 'WED 14:20', printed where the stamp has room for it
//   INKS                           the colours
//
// White is paper: what is white here is the paper it was pressed on, and it lies on the picture like a sticker. Where two inks lie over each other they mix, as on a real one (class `over`). Letters are set one by one,
// with the widths of the game's own type, so that they run evenly round a curve.

export const INKS = { green: '#1d6b45', brick: '#b0432c', river: '#23628c', ink: '#26343d', plum: '#74355c', ochre: '#c98a16' };
const { green: G, brick: B, river: R, ink: K, plum: V, ochre: O } = INKS, W = '#fff';

// ---- the pen ------------------------------------------------------------------------------------------------------
const f1 = (v) => Math.round(v * 10) / 10;
const p = (d, fill, more = '') => `<path d="${d}" fill="${fill}"${more && ` ${more}`}/>`;
/** A line: d, colour, how wide. */
const s = (d, c, w = 3, more = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"${more && ` ${more}`}/>`;
const box = (x, y, w, h, c, r = 0, more = '') => `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}"${r ? ` rx="${r}"` : ''} fill="${c}"${more && ` ${more}`}/>`;
const frame = (x, y, w, h, c, t = 4, r = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="none" stroke="${c}" stroke-width="${t}"/>`;
const disc = (x, y, r, c, more = '') => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${c}"${more && ` ${more}`}/>`;
const ring = (x, y, r, c, t = 4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c}" stroke-width="${t}"/>`;
const at = (x, y, what, turn = 0, size = 1) => `<g transform="translate(${f1(x)} ${f1(y)})${turn ? ` rotate(${f1(turn)})` : ''}${size === 1 ? '' : ` scale(${size})`}">${what}</g>`;
const over = (what) => `<g class="over">${what}</g>`;
const many = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
const round = (n, r, fn, from = 0) => many(n, (i) => { const a = from + (i / n) * 2 * Math.PI; return fn(100 + Math.cos(a) * r, 100 + Math.sin(a) * r, (a * 180) / Math.PI, i); });
let cut = 0; // names of clipping shapes: one page holds many stamps
const clip = (shape, what) => { const id = `st${++cut}`; return `<clipPath id="${id}">${shape}</clipPath><g clip-path="url(#${id})">${what}</g>`; };

const WIDE = { A: 0.651, B: 0.586, C: 0.691, D: 0.655, E: 0.529, F: 0.511, G: 0.71, H: 0.671, I: 0.265, J: 0.557, K: 0.639, L: 0.493, M: 0.859, N: 0.698, O: 0.734, P: 0.577, Q: 0.734, R: 0.593, S: 0.574, T: 0.58, U: 0.66, V: 0.644, W: 0.997, X: 0.682, Y: 0.627, Z: 0.585, 0: 0.57, 1: 0.371, 2: 0.524, 3: 0.542, 4: 0.596, 5: 0.542, 6: 0.568, 7: 0.506, 8: 0.556, 9: 0.568, ' ': 0.26, ':': 0.286, "'": 0.215, '.': 0.286, ',': 0.293, '-': 0.37 };
const wide = (t, size, gap) => { let w = -gap; for (const c of t) w += (WIDE[c] ?? 0.65) * size + gap; return w; };
/** Words on a level line, x its middle, y its foot. */
const word = (t, x, y, size, c, gap = size * 0.06) => {
  let u = x - wide(t, size, gap) / 2, out = '';
  for (const ch of t) { const w = (WIDE[ch] ?? 0.65) * size; if (ch !== ' ') out += `<tspan x="${f1(u)}">${ch}</tspan>`; u += w + gap; }
  return `<text y="${f1(y)}" font-size="${size}" fill="${c}">${out}</text>`;
};
/** Words round a circle: r to the letters' feet, `mid` the middle of the word in degrees (0 right, 90 down, -90 up). */
const bow = (t, r, mid, size, c, { cx = 100, cy = 100, gap = size * 0.09 } = {}) => {
  const under = Math.sin((mid * Math.PI) / 180) > 0.2, rr = under ? r + size * 0.7 : r, L = wide(t, size, gap); // (below, the letters stand on the outer line and read from the left)
  let u = -L / 2, out = '';
  for (const ch of t) {
    const w = (WIDE[ch] ?? 0.65) * size, m = u + w / 2, a = (mid * Math.PI) / 180 + (under ? -m : m) / (rr - (under ? size * 0.35 : -size * 0.35)), x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
    if (ch !== ' ') out += `<text transform="translate(${f1(x)} ${f1(y)}) rotate(${f1((a * 180) / Math.PI + (under ? -90 : 90))})" text-anchor="middle" font-size="${size}" fill="${c}">${ch}</text>`;
    u += w + gap;
  }
  return out;
};
const day = (when, x, y, size, c) => (when ? word(when, x, y, size, c) : '');

// ---- small things that come more than once --------------------------------------------------------------------------
const waves = (x0, x1, y, c, t = 3, n = 6, h = 3) => { const w = (x1 - x0) / n; return s(`M${x0} ${y}${many(n, () => `q${f1(w / 4)} ${-h} ${f1(w / 2)} 0t${f1(w / 2)} 0`)}`, c, t); };
const car = (x, y, c, k = 1) => at(x, y, p('M-15 0V-6L-10 -7L-6 -13H6L11 -7L15 -6V0Z', c) + p('M-4.500 -11.300H-.5V-7.500H-7ZM1.500 -11.300H5L8.500 -7.500H1.500Z', W) + disc(-8, 0, 3.4, c) + disc(8, 0, 3.4, c) + disc(-8, 0, 1.3, W) + disc(8, 0, 1.3, W), 0, k);
const bird = (c) => p('M0 0C-4 -7 -12 -11 -20 -9C-14 -6 -11 -2 -9 3L-15 8L-6 7C-1 9 5 6 8 2L13 0L8 -2C10 -9 15 -14 21 -16C12 -17 4 -11 0 0Z', c);
const tree = (x, y, r, c, trunk = c) => box(x - r * 0.1, y - r * 0.8, r * 0.2, r * 0.8, trunk) + disc(x, y - r * 1.5, r * 0.75, c) + disc(x - r * 0.55, y - r * 1.15, r * 0.55, c) + disc(x + r * 0.55, y - r * 1.15, r * 0.55, c);

// ---- the stamps, from west to east ------------------------------------------------------------------------------------
const STAMPS = {
  // the tram leaning into the bend at Packard's Corner
  bend: (when) => disc(100, 100, 92, W) + ring(100, 100, 94, G, 4) + ring(100, 100, 66, G, 2.5) + bow("PACKARD'S CORNER", 74, -90, 14.5, G) + bow(when || 'MIND THE LEAN', 74, 90, 13, G)
    + clip('<circle cx="100" cy="100" r="64"/>', s('M30 158C62 150 84 140 92 118M58 176C92 162 116 146 124 118', B, 3.5) + many(7, (i) => s(`M${40 + i * 9} ${160 - i * 5.5 - i * i * 0.25}l${24 - i} ${9 - i * 0.6}`, B, 3.5))
      + s('M36 48C80 44 120 52 170 40', G, 2) + at(108, 122, s('M-10 -76L0 -66L10 -76', G, 2.5) + p('M-25 0V-52Q-25 -66 -12 -66H12Q25 -66 25 -52V0Q25 5 20 5H-20Q-25 5 -25 0Z', G) + p('M-19 -26V-49Q-19 -53 -15 -53H-2V-26ZM19 -26V-49Q19 -53 15 -53H2V-26Z', W) + box(-14, -62, 28, 5.5, W, 1) + disc(-16, -14, 4, W) + disc(16, -14, 4, W) + box(-9, -8, 18, 4, W), 8)),
  // the turf field after dark: two masts and what they light
  turf: (when) => box(6, 34, 188, 132, K, 5) + p('M14 158L52 104H148L186 158Z', W) + p('M22 154L56 107H144L178 154Z', G) + s('M100 107V154M44.500 124H155.500', W, 2.2) + `<ellipse cx="100" cy="126" rx="17" ry="7.5" fill="none" stroke="#fff" stroke-width="2.2"/>` + s('M60 107V98H78V107M122 107V98H140V107', W, 2)
    + [[32, 1], [168, -1]].map(([x, k]) => p(`M${x} 57L${x + k * 26} 104H${x + k * 104}Z`, O, 'opacity=".55"') + s(`M${x} 57V132`, W, 3) + box(x - 13, 47, 26, 11, W, 2) + many(3, (i) => disc(x - 8 + i * 8, 52.5, 2.6, O))).join('')
    + word('THE LATE GAME', 100, 53, 12, W) + many(6, (i) => disc(62 + i * 15, 75 + ((i * 7) % 11), 1.2, W)) + day(when, 100, 66, 8.5, W),
  // the old ballpark's ticket house: arches under a low tiled roof, on a ticket
  tickets: (when) => p('M12 44H188V60A9 9 0 0 0 188 78V122A9 9 0 0 0 188 140V156H12V140A9 9 0 0 0 12 122V78A9 9 0 0 0 12 60Z', B) + p('M17 49H183V56A13 13 0 0 0 183 82V118A13 13 0 0 0 183 144V151H17V144A13 13 0 0 0 17 118V82A13 13 0 0 0 17 56Z', W)
    + word('OLD TICKET HOUSE', 100, 64, 12.5, B) + p('M34 92L58 72H142L166 92Z', B) + many(9, (i) => s(`M${62 + i * 9.5} 74L${46 + i * 13.5} 91`, W, 1.4)) + p('M42 92H158V136H42Z', B) + many(5, (i) => p(`M${49 + i * 21.500} 132V113A8.500 8.500 0 0 1 ${66 + i * 21.500} 113V132Z`, W)) + p('M94 136V113A7 7 0 0 1 106 113V136Z', K) + many(10, (i) => box(48 + i * 10.6, 95.5, 6.5, 5, W)) + box(36, 136, 128, 3, B)
    + word(when || 'NO GAME TODAY', 100, 149, 9, B) + s('M30 50V150M170 50V150', B, 1.5, 'stroke-dasharray="3 3"'),
  // the running track, seen from above: the frame is the track
  track: (when) => many(5, (i) => `<rect x="${5 + i * 8}" y="${38 + i * 8}" width="${190 - i * 16}" height="${124 - i * 16}" rx="${62 - i * 8}" fill="${W}" stroke="${B}" stroke-width="${i === 0 || i === 4 ? 3.5 : 1.8}"/>`) + p('M73 35H77V73H73Z', B) + many(4, (i) => word(String(i + 1), 86, 51.6 + i * 8, 7, B))
    + word('ONE LAP', 100, 97, 21, B) + word('NOBODY IS COUNTING', 100, 111, 8.4, B) + day(when, 100, 125, 9.500, B),
  // the two tall dormitories, looking up
  highrise: (when) => box(46, 6, 108, 188, R, 4) + box(51, 11, 98, 178, W, 1) + clip('<rect x="51" y="11" width="98" height="150"/>', p('M40 170L72 30L96 24L98 170Z', R) + p('M108 170L112 52L134 58L164 170Z', R)
      + many(13, (i) => { const y = 38 + i * 10, l = 75 - i * 2.3; return many(4, (k) => box(l + k * (5 + i * 0.36), y, 3 + i * 0.22, 5.4, W)) + (i > 2 ? many(3, (k) => box(115 - i * 0.35 + k * (6 + i * 0.6), y, 3.6 + i * 0.35, 5.4, W)) : ''); })
      + s('M54 22C64 16 70 26 80 20M118 34C126 28 132 40 144 32', R, 2)) + box(51, 161, 98, 28, R) + word('LOOK UP', 100, 176, 13, W) + word(when || 'TWICE', 100, 186, 8, W),
  // the bronze football player on his block
  passer: (when) => p('M62 8H138L192 62V138L138 192H62L8 138V62Z', K) + p('M64 13H136L187 64V136L136 187H64L13 136V64Z', W) + clip('<path d="M64 13H136L187 64V136L136 187H64L13 136V64Z"/>', p('M13 128H187V140H13Z', O, 'opacity=".6"'))
    + box(74, 128, 52, 32, K) + box(80, 121, 40, 7, K) + word('GO LONG', 100, 149, 9.5, W) + s('M88 118L91 96L98 78M116 118L110 98L102 78', K, 8.5, 'stroke-linecap="round" stroke-linejoin="round"') + p('M88 82L84 50Q100 42 117 50L112 82Z', K) + disc(101, 35, 9.5, K) + s('M88 54L68 46L50 32M114 54L134 58L127 38', K, 7.5, 'stroke-linecap="round" stroke-linejoin="round"') + at(128, 27, `<ellipse rx="13" ry="7.5" fill="${B}"/>` + s('M-5 0H5M-2.500 -2V2M2.500 -2V2', W, 1.5), -28)
    + s('M150 20Q170 26 176 42', B, 2.5, 'stroke-dasharray="5 4"') + day(when, 100, 176, 11, K),
  // the round court below the first dormitories, as a plan
  court: (when) => p('M100 4L183 52V148L100 196L17 148V52Z', G) + p('M100 10L178 55V145L100 190L22 145V55Z', W) + disc(100, 100, 47, G) + disc(100, 100, 41, W) + ring(100, 100, 30, B, 2) + ring(100, 100, 18, B, 2) + round(12, 24, (x, y, a) => s(`M${f1(x)} ${f1(y)}l${f1(Math.cos((a * Math.PI) / 180) * 6)} ${f1(Math.sin((a * Math.PI) / 180) * 6)}`, B, 2)) + disc(100, 100, 7, B)
    + round(9, 53, (x, y) => disc(x, y, 7.5, G) + disc(x, y, 2, W), 0.5) + p('M92 141H108V170H92Z', W) + many(6, (i) => box(92, 145 + i * 4.6, 16, 2.2, G)) + bow('DOWN THE STEPS', 66, -90, 11, G) + word((when || 'AND ROUND').split(' ')[0], 74, 166, 7.600, G) + word((when || 'AND ROUND').split(' ')[1] ?? '', 127, 166, 7.600, G),
  // the big hall and its plaza
  arena: (when) => box(6, 46, 188, 108, B, 54) + box(11, 51, 178, 98, W, 49) + p('M38 118V92Q100 58 162 92V118Z', B) + p('M44 96Q100 66 156 96V101Q100 71 44 101Z', W) + many(9, (i) => box(48 + i * 12, 103, 7.5, 15, W)) + p('M30 118H170V123H30Z', B) + many(3, (i) => s(`M${70 + i * 30} ${i === 1 ? 76 : 80}V56`, B, 2) + p(`M${70 + i * 30} 56l13 4.500l-13 4.500Z`, B)) + word('DOORS AT SEVEN', 100, 136, 10, B) + day(when, 100, 146, 7.5, B),

  // the old showroom's row of columns
  columns: (when) => box(8, 30, 184, 140, V) + box(13, 35, 174, 130, W) + p('M22 58H178V68H22Z', V) + p('M28 50H172V56H28Z', V) + many(6, (i) => { const x = 31 + i * 26; return p(`M${x - 3} 70H${x + 11}V75H${x + 9}V131H${x + 11}V136H${x - 3}V131H${x - 1}V75H${x - 3}Z`, V) + s(`M${x + 2} 78V128M${x + 6} 78V128`, W, 1.4); }) + many(5, (i) => box(45 + i * 26, 82, 8, 24, O) + box(45 + i * 26, 110, 8, 20, O)) + p('M22 138H178V142H22Z', V) + word('SIX COLUMNS, NO CARS', 100, 156, 11, V) + word(when || 'PAINT, PLAYS, PIANOS', 100, 46.500, 8, V),
  // the theatre: its bent frame, with curtains
  theatre: (when) => p('M14 24H186V176H14Z', B) + p('M19 29H181V171H19Z', W) + p('M19 29H181V40Q168 52 154 42Q140 54 126 42Q113 54 100 42Q87 54 74 42Q60 54 46 42Q32 52 19 40Z', B) + p('M19 40Q44 76 36 146H19ZM181 40Q156 76 164 146H181Z', B) + s('M25 46Q36 84 29 146M175 46Q164 84 171 146', W, 1.8)
    + p('M50 136V84L142 66V136H132V80L60 94V136Z', K) + many(5, (i) => p(`M${64 + i * 13.500} ${97 - i * 2.600}L${74 + i * 13.500} ${95 - i * 2.600}V136H${64 + i * 13.500}Z`, O)) + s('M60 114H132', W, 1.5) + p('M19 146H181V150H19Z', B) + word('PLEASE BE SEATED', 100, 165, 12, B) + day(when, 100, 61, 9, B),
  // the middle of the river bridge: a car over a train over a boat
  bridge: (when) => `<ellipse cx="100" cy="100" rx="96" ry="72" fill="${R}"/><ellipse cx="100" cy="100" rx="91" ry="67" fill="#fff"/>` + clip('<ellipse cx="100" cy="100" rx="88" ry="64"/>', p('M0 78H200V86H0Z', R) + s('M0 72H200', R, 1.8) + many(24, (i) => s(`M${4 + i * 8.4} 72V78`, R, 1.8)) + s('M4 122Q100 48 196 122', R, 5) + many(9, (i) => { const x = 28 + i * 18, y = 122 - 37 * (1 - ((x - 100) / 96) ** 2); return y > 88 ? s(`M${x} 86V${f1(y)}`, R, 2) : ''; })
      + p('M0 114H200V119H0Z', B) + many(4, (i) => box(34 + i * 34, 103, 31, 10, B, 1) + disc(41 + i * 34, 114, 2.6, B) + disc(58 + i * 34, 114, 2.6, B)) + s('M70 119V150M130 119V150', B, 4) + p('M78 140H122L116 149H84Z', R) + p('M99 138V122L114 137Z', R) + p('M96 138V126L86 137Z', R) + waves(4, 196, 154, R, 3, 9))
    + car(104, 68, B, 1.15) + word(when || 'ALL AT ONCE', 100, 48.500, 9, R),
  // the boardwalk under it
  boardwalk: (when) => p('M22 190V100A78 78 0 0 1 178 100V190Z', K) + p('M27 185V100A73 73 0 0 1 173 100V185Z', W) + clip('<path d="M27 185V100A73 73 0 0 1 173 100V185Z"/>', many(5, (i) => s(`M${40 + i * 8} 190V${104 - i * 1}A${60 - i * 8} ${60 - i * 8} 0 0 1 ${160 - i * 8} ${104 - i}V190`, K, 6 - i)) + p('M76 128L124 128L166 190H34Z', O) + many(8, (i) => s(`M${74 - i * i * 0.75 - i} ${131 + i * i * 1.02}H${126 + i * i * 0.75 + i}`, W, 1 + i * 0.35)) + s('M76 128L34 190M124 128L166 190', K, 3)) + bow('UNDER THE BRIDGE', 65, -90, 9.5, W, { cy: 100 }).replaceAll(`fill="${W}"`, `fill="${K}"`) + box(58, 166, 84, 17, W, 2) + word(when || 'MIND YOUR HEAD', 100, 178, 9.5, K),
  // the boathouse's float with its dinghies
  boathouse: (when) => disc(100, 100, 92, W) + ring(100, 100, 93, R, 5) + ring(100, 100, 85, R, 1.8) + clip('<circle cx="100" cy="100" r="83"/>', p('M44 84V62H152V84Z', R) + p('M36 63L54 42H142L160 63Z', G) + many(6, (i) => box(50 + i * 17.200, 68, 9, i === 2 ? 16 : 10, W)) + p('M14 84H186V88H14Z', R) + s('M126 88L112 112', R, 4) + p('M30 112H172V118H30Z', B) + many(5, (i) => box(38 + i * 30, 118, 5, 8, B)) + many(3, (i) => at(52 + i * 44, 128, p('M-17 0H17Q14 9 6 10H-10Q-16 7 -17 0Z', R) + s('M0 0V-34', R, 2.2) + p('M2.500 -33L16 -5H2.500Z', i === 1 ? B : R) + p('M-2.500 -28L-12 -5H-2.500Z', R))) + waves(18, 182, 146, R, 3, 8) + waves(30, 170, 154, R, 2.5, 7)) + word('THREE SMALL BOATS', 100, 168, 8, R) + word(when || 'NONE FOR YOU', 100, 34, 8.500, R),
  // the twisted form on the union's plaza
  knot: (when) => p('M100 4L196 100L100 196L4 100Z', V) + p('M100 11L189 100L100 189L11 100Z', W) + p('M100 38L108 41L115 56L123 74L117 86L125 98L134 118L127 138H74L66 119L78 98L83 88L77 74L85 58L92 41Z', V)
    + s('M85 57H115M77 74H123M83 88H117M66 119H134M85 57L93 74L103 57L112 74L115 57M77 74L90 88L93 74M90 88L112 74L108 88L123 74M83 88L80 119L90 88L106 119L108 88L122 119M66 119L88 138L80 119M88 138L106 119L114 138L122 119', W, 1.900, 'stroke-linejoin="round"') + p('M66 138H134L140 147H60Z', V)
    + at(48, 90, word('NOBODY', 0, 0, 9.5, V), -45) + at(152, 90, word('KNOWS', 0, 0, 9.5, V), 45) + word(when || 'WHAT IT IS', 100, 161, 9, V),
  // the workshop with the robot arm: a cog
  workshop: (when) => round(12, 88, (x, y, a) => at(x, y, box(-9, -11, 18, 22, B, 2), a)) + disc(100, 100, 84, B) + disc(100, 100, 60, W) + bow('PLEASE TOUCH NOTHING', 66, -90, 11.5, W) + bow(when || 'WORKSHOP', 66, 90, 11.5, W)
    + p('M76 144H112V134Q108 128 94 128Q80 128 76 134Z', K) + s('M94 130L78 98L112 74', K, 10, 'stroke-linejoin="round" stroke-linecap="round"') + disc(94, 129, 6, W) + disc(78, 98, 6, W) + disc(112, 74, 5, W) + s('M112 74L126 86', K, 7) + s('M121 91L118 102L123 106M131 84L138 94L134 101', K, 4, 'stroke-linejoin="round"') + box(118, 112, 18, 18, O) + box(112, 130, 30, 4, K),
  // the law school's tower, a tall comb of concrete
  lawtower: (when) => box(52, 4, 96, 192, K) + box(56, 8, 88, 184, W) + p('M78 156V28H86V20H122V156Z', K) + many(15, (i) => many(4, (k) => ((i * 5 + k * 3) % 7 ? box(81.5 + k * 10, 33 + i * 8, 7, 4.6, W) : box(81.5 + k * 10, 33 + i * 8, 7, 4.6, (i + k) % 2 ? B : O)))) + box(66, 140, 68, 5, K) + p('M70 145H76V156H70ZM88 145H94V156H88ZM106 145H112V156H106ZM124 145H130V156H124Z', K) + box(62, 156, 76, 3, K) + word('EIGHTEEN', 100, 172, 11, K) + word(when ? when : 'FLOORS OF READING', 100, 184, when ? 9 : 6.6, K),

  // the reading room of theology: a pointed window and a lamp
  reading: (when) => p('M34 192V92C34 56 62 24 100 8C138 24 166 56 166 92V192Z', V) + p('M40 186V93C40 60 66 32 100 16C134 32 160 60 160 93V186Z', W) + p('M50 126V94C50 66 72 44 96 32V126ZM150 126V94C150 66 128 44 104 32V126Z', V) + many(4, (i) => s(`M48 ${62 + i * 18}H152`, W, 2)) + s('M66 40V128M81 32V128M119 32V128M134 40V128', W, 2) + over(p('M100 100L70 156H130Z', O, 'opacity=".75"')) + p('M88 104Q100 86 112 104Z', K) + s('M100 104V146', K, 3) + box(90, 144, 20, 4, K) + p('M58 148Q72 142 86 148V156H58Z', K) + box(48, 156, 104, 5, V) + word('SHHH', 100, 174, 13, V) + day(when, 100, 183, 7, V),
  // the doves over Marsh Plaza
  doves: (when) => { // a flock as a spire: wide below, narrow at the top
    const flock = [[131, 3, 17], [116, 4, 19], [101, 4, 17], [87, 3, 19], [73, 3, 14], [60, 2, 15], [48, 1, 0]].map(([y, n, gap], r) => many(n, (k) => at(100 + (k - (n - 1) / 2) * gap + (r % 2 ? 3 : -3), y - Math.abs(k - (n - 1) / 2) * 3, bird(B), -8 + (k - (n - 1) / 2) * 13 + (r % 2) * 9, 0.6 - r * 0.02))).join('');
    return disc(100, 100, 92, W) + ring(100, 100, 94, K, 3) + bow('FIFTY STEEL BIRDS', 77, -90, 13, K) + bow(when || 'NONE OF THEM MOVE', 77, 90, 12, K) + flock + p('M80 136H120L125 153H75Z', K) + box(69, 153, 62, 4, K); },
  // the chapel: its front, the tall window, the doors
  chapel: (when) => p('M30 194V76L100 6L170 76V194Z', B) + p('M36 189V78L100 14L164 78V189Z', W) + p('M52 164V84L100 36L148 84V164Z', B) + p('M44 164V72L48 62L52 72V164ZM148 164V72L152 62L156 72V164Z', B) + p('M80 122V84C80 72 90 62 100 56C110 62 120 72 120 84V122Z', W) + s('M100 58V122M90 66V122M110 66V122M80 88H120', B, 2.2) + `<circle cx="100" cy="76" r="8" fill="#fff" stroke="${B}" stroke-width="2.2"/>` + s('M100 68V84M92 76H108', B, 1.6) + over(p('M81 90H119V121H81Z', O, 'opacity=".65"')) + p('M88 164V144C88 138 94 134 100 131C106 134 112 138 112 144V164Z', W) + s('M100 134V164', B, 2) + p('M60 164V106L66 98L72 106V164ZM128 164V106L134 98L140 106V164Z', W, 'opacity=".9"') + s('M66 104V164M134 104V164', B, 2) + box(42, 164, 116, 4, B) + word('COME IN, SIT DOWN', 100, 178, 8.5, B) + day(when, 100, 186, 6.500, B),
  // the lawn behind it, on a warm day
  lawn: (when) => { const edge = many(12, (i) => disc(20 + i * 14.6, 38, 3.6, W) + disc(20 + i * 14.6, 162, 3.6, W)) + many(9, (i) => disc(10, 45 + i * 13.7, 3.6, W) + disc(190, 45 + i * 13.7, 3.6, W)); return box(10, 38, 180, 124, G) + edge + box(20, 48, 160, 104, W) + disc(142, 76, 15, O) + round(10, 1, (x, y, a) => at(142, 76, box(18, -1.2, 7, 2.4, O), a)) + waves(22, 178, 96, R, 2.6, 9) + waves(30, 170, 102, R, 2, 8) + at(66, 93, p('M-9 0H9L6 4H-6Z', R) + p('M1 -2V-20L11 -2ZM-1 -2V-16L-8 -2Z', R)) + clip('<rect x="20" y="48" width="160" height="104"/>', p('M20 118Q90 100 180 114V152H20Z', G)) + [[62, 130, W], [116, 127, W]].map(([x, y, c]) => at(x, y, disc(-15, -5, 4.2, c) + s('M-9 -2L6 -1L16 -9L24 -1', c, 5, 'stroke-linejoin="round" stroke-linecap="round"'))).join('') + word('NOT A BEACH', 100, 146, 12.5, W) + word(when || 'SEE FOR YOURSELF', 75, 63, 8, G); },
  // the stairs over the parkway
  stairs: (when) => p('M38 34H196L162 166H4Z', G) + p('M42 39H190L158 161H10Z', W) + p('M22 116L70 74H132L166 108V115L130 81H72L30 118Z', G) + many(8, (i) => box(26 + i * 5.6, 111 - i * 4.9, 6.5, 2.6, G)) + s('M30 104L70 66H134L168 98', G, 2.4) + many(6, (i) => s(`M${76 + i * 10.5} 66V74`, G, 1.8)) + box(88, 81, 5, 41, G) + box(112, 81, 5, 41, G) + p('M22 122H165L163 129H20Z', G) + car(66, 118, B, 0.85) + car(142, 118, B, 0.85) + word('OVER THEIR HEADS', 88, 145, 11, G) + word(when || 'NO RAMP. SORRY.', 124, 56, 9.500, G),
  // the one tree of the little brick court
  tree: (when) => disc(100, 100, 92, W) + ring(100, 100, 92, B, 6) + bow('THE MALL HAS ONE COURT', 76, -90, 10.5, B) + bow(when || 'AND IT HAS ONE TREE', 76, 90, 10.500, B) + [[100, 74, 22], [74, 86, 18], [126, 86, 18], [86, 66, 16], [116, 66, 16], [60, 98, 10], [141, 98, 10]].map(([x, y, r]) => disc(x, y, r, G)).join('') + s('M100 132V96M100 112L80 92M100 106L122 90', K, 5, 'stroke-linecap="round"') + many(16, (i) => disc(62 + ((i * 37) % 78), 62 + ((i * 23) % 40), 2.3, W)) + many(6, (i) => disc(68 + i * 13, 114 + ((i * 11) % 14), 1.9, B)) + `<ellipse cx="100" cy="136" rx="34" ry="7" fill="${B}"/><ellipse cx="100" cy="134.500" rx="27" ry="4" fill="#fff"/>` + box(48, 132, 14, 3, K) + box(138, 132, 14, 3, K),
  // the big stone house on Bay State Road
  castle: (when) => many(9, (i) => disc(20 + i * 20, 30, 10, V) + disc(20 + i * 20, 170, 10, V)) + many(7, (i) => disc(10, 40 + i * 20, 10, V) + disc(190, 40 + i * 20, 10, V)) + box(10, 30, 180, 140, V) + box(19, 39, 162, 122, W) + p('M34 134V86H60V74L78 52L96 74V86H112V70L134 46L156 70V86H168V134Z', V) + p('M60 86L68 70H112L118 86Z', V) + box(64, 44, 7, 20, V) + box(106, 48, 8, 24, V) + box(161, 60, 6, 26, V)
    + [[42, 94], [54, 94], [42, 112], [54, 112], [72, 80], [80, 80], [72, 98], [80, 98], [124, 74], [132, 74], [140, 74], [124, 92], [132, 92], [140, 92], [156, 94], [156, 112], [102, 94], [112, 94]].map(([x, y]) => box(x, y, 5, 10, W)).join('') + p('M90 134V122A8 8 0 0 1 106 122V134Z', O) + p('M120 134V112H148V134Z', V) + many(4, (i) => box(122.5 + i * 6.4, 114, 4.200, 16, W)) + box(28, 134, 144, 3, V) + word('A MODEST HOUSE', 100, when ? 148 : 152, when ? 11 : 13, V) + day(when, 100, 157.500, 7.500, V),
  // the three towers as they stand today: the first done, the second behind its scaffold, the third as it was
  towers: (when) => box(6, 26, 188, 148, B, 3) + box(11, 31, 178, 138, W) + [[24, 48], [78, 48], [132, 48]].map(([x, y], n) => box(x, y, 44, 84, B) + many(9, (i) => many(5, (k) => (n === 0 ? box(x + 4 + k * 7.600, y + 5 + i * 8.7, 5.6, 5.6, W) : n === 1 ? box(x + 4 + k * 7.6, y + 5 + i * 8.7, 4, 5, W) : box(x + 4 + k * 7.6, y + 6 + i * 8.7, 5.600, 3.2, W))))).join('')
    + many(7, (i) => s(`M73 ${50 + i * 13.500}H127`, K, 1.8)) + many(6, (i) => s(`M${74 + i * 10.4} 44V134`, K, 1.8)) + s('M74 131L95 117.500L74 104L95 90.500M126 131L105 117.500L126 104L105 90.500', K, 1.4) + box(16, 132, 168, 12, B) + many(12, (i) => box(20 + i * 13.700, 135, 9, 6, W)) + word('ONE DOWN, TWO TO GO', 100, 159, 11.500, B) + word('NEW', 46, 43, 8, B) + word('NEXT', 100, 41, 8, K) + word(when || 'OLD', 154, 43, when ? 6.800 : 8, B),

  // the stack of books
  books: (when) => p('M50 6H150V194H50Z', K) + p('M54 10H146V190H54Z', W) + [[72, 142, 60, 0], [62, 122, 56, 1], [72, 102, 56, 0], [82, 82, 52, 1], [74, 62, 56, 0], [66, 38, 54, 1]].map(([x, y, w, c], i) => { const h = i === 5 ? 22 : 18; return box(x, y, w, h, c ? K : B) + (c ? many(3, (k) => s(`M${x} ${y + 4.500 + k * 4.800}H${x + w}`, W, 1.3)) : many(Math.floor(w / 5), (k) => s(`M${x + 4 + k * 5} ${y + 2.500}V${y + h - 2.500}`, W, 1.5))); }).join('') + box(62, 160, 76, 3, K) + word('OVERDUE', 100, 176, 13, K) + day(when, 100, 185, 7.500, K) + (when ? '' : word('SINCE 2022', 100, 185, 7, K)),
  // the rings of the brass globe
  globe: (when) => at(100, 88, ring(0, 0, 58, O, 5) + `<ellipse rx="60" ry="17" fill="none" stroke="${G}" stroke-width="5"/>` + at(0, 0, `<ellipse rx="55" ry="20" fill="none" stroke="${O}" stroke-width="3.500"/>`, 48) + at(0, 0, `<ellipse rx="52" ry="13" fill="none" stroke="${G}" stroke-width="7"/>` + many(9, (i) => disc(-44 + i * 11, 13 * Math.sqrt(1 - ((-44 + i * 11) / 52) ** 2), 1.6, W)), 25) + s('M-46 41L46 -41', G, 2.6) + disc(0, 0, 9, G)) + box(97, 146, 6, 8, O) + p('M84 154H116V159H112V178H118V184H82V178H88V159H84Z', G) + bow('YOU ARE HERE', 76, -90, 13, G, { cy: 88 }) + word('ROUGHLY', 57, 167, 9, G) + word(when || 'GIVE OR TAKE', 144, 167, when ? 8 : 6.5, G),
  // the white hall with the copper dome
  dome: (when) => p('M8 168V108A92 92 0 0 1 192 108V168Z', K) + p('M13 163V108A87 87 0 0 1 187 108V163Z', W) + p('M54 88A46 40 0 0 1 146 88Z', G) + many(5, (i) => s(`M${70 + i * 15} 87Q${78 + i * 11} 62 100 50`, W, 1.6)) + box(97, 40, 6, 10, G) + box(50, 89, 100, 7, K) + p('M30 98H170V144H30Z', K) + many(5, (i) => p(`M${38 + i * 26.500} 144V116A9 9 0 0 1 ${56 + i * 26.500} 116V144Z`, W)) + p('M30 144V120Q40 112 46 126Q52 104 60 122Q66 116 66 132V144ZM170 144V108Q160 106 158 120Q148 112 144 130Q138 128 138 144Z', G) + box(24, 144, 152, 3, K) + word('GOOD ACOUSTICS', 100, 157, 9.500, K) + bow(when || 'SING QUIETLY', 73, -90, 8.500, K, { cy: 108 }),
  // the sheaf of steel bars
  burst: (when) => many(22, (k) => { const a = k * 2.39996, r = Math.sqrt((k + 0.5) / 22), q = 0.5 + 0.5 * Math.sin(k * 5.1), x = r * Math.cos(a), t = r * Math.sin(a); return s(`M${f1(100 - x * 27)} 138L${f1(100 - Math.sin(a) * 3)} 98L${f1(100 + x * 50 + t * 6)} ${f1(10 + 56 * r * r * (0.35 + 0.65 * q) - t * 6)}`, k % 3 ? K : B, k % 2 ? 4.4 : 3, 'stroke-linejoin="round"'); }) + p('M54 138H146V178H54Z', K) + word('STAND BACK', 100, 157, 11.500, W) + word(when || 'IT IS HOLDING STILL', 100, 170, when ? 9 : 6.800, W) + box(46, 178, 108, 4, K),
  // the small landing at sunset
  landing: (when) => box(6, 40, 188, 120, R, 8) + box(11, 45, 178, 110, W, 4) + clip('<rect x="11" y="45" width="178" height="110" rx="4"/>', disc(100, 96, 34, O) + many(4, (i) => box(60, 70 + i * 7.5, 80, 1.6 + i * 0.6, W)) + p('M11 96H189V155H11Z', W) + many(6, (i) => box(100 - 40 + i * 5.5, 101 + i * 7, 80 - i * 11, 3, O)) + p('M11 96H60L66 88H74V80H80V90H92V96ZM128 96V86H136V74H141V86H156V91H170V84H178V96Z', R) + s('M11 96H189', R, 2.5) + [[108, 24], [122, 40], [140, 30]].map(([y, w]) => waves(16, 16 + w * 1.4, y, R, 2.4, 3) + waves(184 - w * 1.4, 184, y, R, 2.4, 3)).join('') + p('M118 155L112 128H132L150 155Z', B) + many(4, (i) => s(`M${112.500 + i * 1.400} ${132 + i * 6}H${136 + i * 4}`, W, 1.6))) + word('THE SUN GOES HOME', 100, 60, 11.500, R) + word(when || 'EVERY EVENING', 56, 150, 7.500, R),
  // the motor hotel on its deck
  deck: (when) => p('M40 40H160L196 100L160 160H40L4 100Z', R) + p('M43 45H157L190 100L157 155H43L10 100Z', W) + box(52, 58, 104, 44, R) + many(4, (i) => many(8, (k) => box(55 + k * 12.600, 61 + i * 10.4, 9.600, 7.4, (i * 3 + k) % 7 === 0 ? O : W))) + many(6, (i) => box(58 + i * 18, 102, 3.5, 15, R)) + box(30, 117, 146, 5, B) + many(7, (i) => box(38 + i * 21, 122, 4, 14, B)) + s('M30 117V110H50M176 117V110H160', B, 1.8) + car(46, 114, B, 0.8) + car(142, 114, B, 0.8) + car(92, 134, R, 0.8) + box(24, 136, 152, 2.500, R) + word('PARK UPSTAIRS', 100, 148.500, 9.500, R) + word(when || 'VACANCY', 100, 55, 7, R),
  // the glass canopy over the station
  canopy: (when) => p('M6 160V120C6 62 50 40 110 40H194V160Z', G) + p('M12 154V121C12 68 54 46 110 46H188V154Z', W) + s('M22 130C24 88 60 66 112 62L182 58', G, 5) + many(8, (i) => { const x = 40 + i * 19; return s(`M${x} ${f1(100 - i * 5.4 + (i < 2 ? 4 - i * 3 : 0))}C${x + 2} ${84 - i * 2.6} ${x + 8} ${74 - i * 1.500} ${x + 14} ${68 - i}`, G, 2); }) + s('M36 106C60 88 110 80 182 76M29 118C56 102 116 96 182 94', G, 1.6) + many(4, (i) => s(`M${62 + i * 36} 132V${92 - i * 5}M${62 + i * 36} ${104 - i * 5}l10 -14M${62 + i * 36} ${104 - i * 5}l-10 -8`, G, 3)) + at(122, 133, p('M-42 0V-26Q-42 -30 -38 -30H36Q42 -30 42 -24V0Z', B) + many(5, (i) => box(-37 + i * 13, -26, 10, 10, W)) + box(29, -26, 10, 17, W) + disc(-25, 0, 5.500, B) + disc(23, 0, 5.500, B) + disc(-25, 0, 2, W) + disc(23, 0, 2, W)) + box(18, 138, 164, 2.500, G) + word('EVERYTHING STOPS HERE', 100, 150, 8.500, G) + day(when, 150, 55, 6.500, G),
  // the lit sign on its roof
  sign: (when) => box(28, 8, 144, 184, K, 3) + many(26, (i) => disc(36 + ((i * 53) % 128), 16 + ((i * 31) % 90), i % 4 ? 0.9 : 1.6, W)) + round(16, 1, (x, y, a) => (y > 100.6 ? '' : at(100, 72, box(50, -1.2, i16(a), 2.4, O), a))) + box(58, 30, 84, 84, W) + p('M100 42L134 98H66Z', B) + p('M100 42L134 98L100 84Z', B) + s('M100 42V84L66 98M100 84L134 98', W, 2) + many(4, (i) => s(`M${66 + i * 22.600} 114V138`, W, 2.4)) + s('M66 114L88.600 138L111 114L134 138M66 138L88.600 114L111 138L134 114', W, 1.3) + p('M40 138H160V150H40Z', W) + many(9, (i) => box(45 + i * 12.600, 141, 7, 6, i % 3 ? K : O)) + word('LEFT ON ALL NIGHT', 100, 167, 10.500, W) + word(when || 'UNTIL TWELVE', 100, 181, 8.500, W),
};
const i16 = (a) => (Math.round(a / 22.5) % 2 ? 8 : 13);

export const hasStamp = (id) => Object.hasOwn(STAMPS, id);
export const STAMP_IDS = Object.keys(STAMPS);

/** Two that are drawn with nothing round them get paper of their own: they lie on a dark picture. */
const PAPER = { globe: disc(100, 100, 99, W), burst: box(38, 3, 124, 192, W, 10) };

/** The stamp as one <svg>. when: words for its date line. turn: degrees that the hand was off. */
export function stampSvg(id, { when = '', turn = 0 } = {}) {
  const draw = STAMPS[id]; if (!draw) return '';
  return `<svg class="stamp" viewBox="0 0 200 200" aria-hidden="true" font-family="Gabarito, system-ui, sans-serif" font-weight="800"${turn ? ` style="rotate:${f1(turn)}deg"` : ''}>${PAPER[id] ?? ''}${draw(when)}</svg>`;
}
