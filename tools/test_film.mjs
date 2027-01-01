// Film mode (src/film.js, film-path.js, film-mp4.js): node tools/test_film.mjs [shot]        40 s, needs no build. docs/film.md
// Every shot is flown picture by picture in the true world: even, slow, free of walls, off the roads, and neither the sign over Kenmore nor the plaza's seal in it.
// The file is taken apart box by box, and where ffmpeg is there its pictures come out as they went in. The credits are on every picture. Nobody loads any of it without ?film.
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { registerHooks } from 'node:module';
registerHooks({ load: (url, more, next) => (url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, more)) });
import { FILM, CLEAR, SHOTS, STEPS, eased, layShot, roomy, spotShot } from '../src/film-path.js';
import { mp4, toYuv } from '../src/film-mp4.js';
import { loadWorld } from './robot/world.mjs';
import { footing } from '../src/land.js';
import { edge } from '../src/world-edge.js';
import { SEAL } from '../src/marsh-plaza.js';
const ROOT = path.resolve(import.meta.dirname, '..'), only = process.argv[2], RAD = Math.PI / 180; let bad = 0;
const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? `  (${more})` : ''}`); };

// ---- the file --------------------------------------------------------------------------------------------------------------------------
const join = (parts) => Buffer.concat(parts.map((p) => Buffer.from(p.buffer, p.byteOffset, p.byteLength)));
/** Every box with what is in it; throws where the lengths do not add up. */
function boxes(b, from = 0, to = b.length, out = []) {
  const inner = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl', 'dinf', 'edts']);
  for (let at = from; at < to;) { const n = b.readUInt32BE(at), name = b.toString('latin1', at + 4, at + 8); if (n < 8 || at + n > to) throw new Error(`${name}: ${n} at ${at}`); out.push({ name, at, n }); if (inner.has(name)) boxes(b, at + 8, at + n, out); at += n; }
  return out;
}
{
  const N = 300, samples = Array.from({ length: N }, (_, i) => ({ data: new Uint8Array(50 + ((i * 37) % 400)).fill(i & 255), key: i % 60 === 0, at: i })), one = { width: 1080, height: 1920, fps: 30, codec: 'avc1.640028', description: new Uint8Array([1, 100, 0, 40, 255, 224, 0]), samples };
  const b = join(mp4(one)), all = boxes(b), get = (n) => all.find((x) => x.name === n), u32 = (n, at) => b.readUInt32BE(get(n).at + 8 + at);
  check(['ftyp', 'moov', 'mdat'].every((n, i) => all.filter((x) => ['ftyp', 'moov', 'mdat'].includes(x.name))[i].name === n) && get('mdat').at + get('mdat').n === b.length, 'the boxes add up, and the list stands before the pictures');
  check(u32('mvhd', 12) === 30000 && u32('mvhd', 16) === 300000 && u32('stts', 8) === N && u32('stts', 12) === 1000, '300 pictures of a thirtieth of a second each: ten seconds');
  let at = u32('stco', 8), right = true; for (let i = 0; i < N; i++) { const n = u32('stsz', 12 + i * 4); right &&= n === samples[i].data.length && b[at] === (i & 255) && b[at + n - 1] === (i & 255); at += n; }
  check(right && at === b.length, 'every picture lies where the list says'); check(u32('stss', 4) === 5 && u32('stss', 12) === 61, 'the whole pictures are listed'); check(!get('ctts') && !get('edts'), 'no order of its own where there is none');
  let no = 0; for (const f of [{ samples: [] }, { samples: samples.slice(1) }, { description: null }, { codec: 'av01.0.08M.08' }]) try { mp4({ ...one, ...f }); } catch { no++; } check(no === 4, 'what would not play is not written');
}
{
  const of = (r, g, b) => { const rgba = new Uint8ClampedArray(16); for (let i = 0; i < 4; i++) rgba.set([r, g, b, 255], i * 4); const o = toYuv(rgba, 2, 2, new Uint8Array(6)); return [o[0], o[4], o[5]]; };
  const want = [[[255, 255, 255], [235, 128, 128]], [[0, 0, 0], [16, 128, 128]], [[255, 0, 0], [63, 102, 240]], [[0, 255, 0], [173, 42, 26]], [[0, 0, 255], [32, 240, 118]], [[128, 128, 128], [126, 128, 128]]]; // ITU-R BT.709, 8 bits
  check(want.every(([c, w]) => of(...c).every((v, i) => Math.abs(v - w[i]) <= 1)), 'the colours are those of BT.709 in the limited range');
}
let ff = true; try { for (const f of ['ffmpeg', 'ffprobe']) execFileSync(f, ['-version'], { stdio: 'ignore' }); } catch { ff = false; console.log('  --   no ffmpeg here: nobody has read the file back'); }
if (ff) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'film-')), run = (f, a) => execFileSync(f, ['-v', 'error', ...a], { maxBuffer: 1e8, stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim();
  for (const [name, codec, args] of [['H.264 with pictures out of order', 'avc1.4d001e', ['-c:v', 'libx264', '-preset', 'ultrafast', '-bf', '2', '-profile:v', 'main']], ['VP9', 'vp09.00.30.08', ['-c:v', 'libvpx-vp9', '-deadline', 'realtime', '-cpu-used', '8', '-lag-in-frames', '0']]]) try {
    const a = path.join(dir, 'a.mp4'), b = path.join(dir, 'b.mp4'); run('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'testsrc2=s=270x480:r=30:d=10', ...args, '-g', '60', '-pix_fmt', 'yuv420p', a]);
    const file = fs.readFileSync(a), packets = JSON.parse(run('ffprobe', ['-show_entries', 'packet=pts_time,pos,size,flags', '-of', 'json', a])).packets, first = Math.min(...packets.map((p) => +p.pts_time)), c = file.indexOf('avcC');
    const samples = packets.map((p) => ({ data: new Uint8Array(file.subarray(+p.pos, +p.pos + +p.size)), key: p.flags[0] === 'K', at: Math.round((p.pts_time - first) * 30) }));
    fs.writeFileSync(b, join(mp4({ width: 270, height: 480, fps: 30, codec, description: c > 0 ? file.subarray(c + 4, c - 4 + file.readUInt32BE(c - 4)) : null, color: { primaries: 'bt709', transfer: 'bt709', matrix: 'bt709', fullRange: false }, samples })));
    const said = run('ffprobe', ['-count_frames', '-show_entries', 'stream=width,height,r_frame_rate,nb_read_frames,duration', '-of', 'csv=p=0', b]), md5 = (f) => run('ffmpeg', ['-i', f, '-f', 'md5', '-']);
    check(said === '270,480,30/1,10.000000,300' && md5(a) === md5(b), `${name}: read back picture for picture`, said);
  } catch (e) { if (/Unknown encoder/.test(String(e.stderr))) console.log(`  --   ${name}: this ffmpeg cannot make a sample`); else check(false, name, String(e.stderr || e.message).slice(0, 200)); }
  fs.rmSync(dir, { recursive: true, force: true });
}

// ---- the page's clocks, and the words of the credits ------------------------------------------------------------------------------------
const { createWriter, hold, lapse, sheets } = await import('../src/film.js'), { CREDITS, TITLE } = await import('../src/photo-card.js');
{
  let native = [], now = 1000; const win = { requestAnimationFrame: (f) => native.push(f) }, clock = { now: () => now }, seen = [], tick = (t) => { win.requestAnimationFrame(tick); seen.push(t, clock.now()); }; win.requestAnimationFrame(tick);
  const h = hold(win, clock), there = h.caught(); now = 1016; native.shift()(1016); await there; seen.length = 0; now = 5000; const from = clock.now(); for (let i = 0; i < 300; i++) h.step(1000 / 30);
  check(native.length === 0 && seen.length === 600 && seen.every((t, i) => Math.abs(t - from - ((i >> 1) + 1) * (1000 / 30)) < 1e-6), 'a thirtieth of a second for the loop with every picture, however long it takes');
  h.let(); const last = seen.at(-1); now = 5016; native.shift()(5016); check(seen.at(-1) >= last && seen.at(-2) >= last && native.length === 1 && clock.now() >= last, 'afterwards the clocks go again, and never back'); check((await createWriter({ width: 1080, height: 1920, fps: 30 })) === null, 'no encoder: said, not thrown');
}
{ // a sky like src/clouds.js: a new one on the other side as soon as the hour is another one
  let side = 0, last = -1, whole = 0, sharp = false; const mix = { x: 0, y: 1 }, clouds = { busy: false, update(r, sun, hours, seconds, level, still) { if (still && hours !== last) { last = hours; side = 1 - side; whole++; } mix.x = side; } }, sun = { clone: () => sun }, seen = [];
  lapse(clouds, mix, () => sharp); clouds.update(null, sun, 15, 0, 1); check(whole === 0, 'the small picture has the sky of the game'); sharp = true; for (let i = 0; i < 3; i++) clouds.update(null, sun, 15, 0, 1);
  const first = mix.x === side; let worst = 0, was = mix.x; for (let i = 0; i < 300; i++) { clouds.update(null, sun, 15.5 + i / 60, 0, 1); worst = Math.max(worst, Math.abs(mix.x - was)); was = mix.x; seen.push(mix.x); }
  check(first && whole >= 24 && whole <= 30 && worst < 0.1 && Math.max(...seen) === 1 && Math.min(...seen) < 1e-9, 'in a clip one sky goes over into the next evenly', `${whole} skies for 300 pictures`);
}
{
  const drawn = [], make = () => { const own = []; drawn.push(own); let size = 16; return { getContext: () => ({ scale() {}, save() {}, restore() {}, fillRect() {}, set font(f) { size = Number(/ (\d+)px/.exec(f)[1]); }, measureText: (t) => ({ width: t.length * size * 0.55 }), fillText(t, x, y) { own.push({ t, x, y, size, right: x + t.length * size * 0.55 }); } }) }; };
  const plain = (s) => s.split(/[\s·]+/).filter(Boolean).join(' '), s = sheets(1080, 1920, make), [every, end] = drawn;
  check(plain(every.map((l) => l.t).join(' ')) === plain(CREDITS) && every.every((l) => l.x >= 40 && l.right <= 1040 && l.size >= 22), 'every word of the credits, inside the picture', `${s.lines.length} lines`);
  check(every.every((l) => l.y - l.size > 0.14 * 1920 && l.y < 0.65 * 1920) && end.every((l) => l.y < 0.65 * 1920 && l.y > 0.3 * 1920), 'not where the apps lay their own words'); check(end.some((l) => l.t === TITLE) && end.some((l) => /^campus\./.test(l.t)), 'the name and the address at the end');
  const code = fs.readFileSync(path.join(ROOT, 'src/film.js'), 'utf8'), a = code.indexOf('time.step(1000 / fps)'), b = code.indexOf('drawImage(words.every', a), c = code.indexOf('writer.add(paper', a);
  check(a > 0 && b > a && c > b && !/\bif\b[^\n;]*words\.every/.test(code), 'they are drawn on every picture before it goes into the file, without a condition');
}

// ---- nobody else pays for it -----------------------------------------------------------------------------------------------------------
{
  const src = path.join(ROOT, 'src'), users = fs.readdirSync(src, { recursive: true }).filter((f) => f.endsWith('.js') && !/^film/.test(f)).filter((f) => /from '[^']*film(-path|-mp4)?\.js'|import '[^']*film/.test(fs.readFileSync(path.join(src, f), 'utf8')));
  const main = fs.readFileSync(path.join(src, 'main.js'), 'utf8'); check(!users.length && /if \(params\.has\('film'\)\) import\('\.\/film\.js'\)/.test(main), 'it is fetched only with ?film in the address', users.join());
  const loop = main.slice(main.indexOf('function tick(now)'), main.indexOf('\n}\n', main.indexOf('function tick(now)'))); check(loop.length > 1000 && !/createFilm|'film'/.test(loop), 'and the frame loop does not know of it');
}

// ---- the shots -------------------------------------------------------------------------------------------------------------------------
const W = await loadWorld(), P = W.places, solid = W.collision.forPlayer ?? W.collision;
const roomAt = (x, y, z, ground) => { const f = footing(x, ground, z) + y - ground; let r = 0; while (r < 3 && solid.isFree(x, z, r + 0.1, f - 0.25, f + 0.25)) r += 0.1; return r; }; // m to whatever stands there at the height of the lens, up to 3
const inHouse = (x, y, z) => !!W.collision.pointInSolid(x, y, z);
/** Which of these points are in the picture (edge: 1 its very edge); open: with no house before them. */
function sees(q, points, fov, rim) {
  const f = [q.lx - q.x, q.ly - q.y, q.lz - q.z], m = Math.hypot(...f); for (let i = 0; i < 3; i++) f[i] /= m;
  const c = Math.hypot(f[0], f[2]), r = [-f[2] / c, 0, f[0] / c], u = [-f[0] * f[1] / c, c, -f[2] * f[1] / c], t = Math.tan((fov * RAD) / 2), w = (t * FILM.width) / FILM.height; let framed = 0, open = 0;
  for (const p of points) {
    const d = [p[0] - q.x, p[1] - q.y, p[2] - q.z], z = d[0] * f[0] + d[1] * f[1] + d[2] * f[2]; if (z <= 0) continue;
    if (Math.abs((d[0] * r[0] + d[1] * r[1] + d[2] * r[2]) / z) > w * rim || Math.abs((d[0] * u[0] + d[1] * u[1] + d[2] * u[2]) / z) > t * rim) continue;
    framed++; const long = Math.hypot(...d); let hidden = false; for (let s = 2; s < long - 40 && !hidden; s++) hidden = inHouse(q.x + (d[0] * s) / long, q.y + (d[1] * s) / long, q.z + (d[2] * s) / long); if (!hidden) open++;
  }
  return { framed, open };
}
const SIGN = { x: 949.8, z: 70.3, y: [44.6, 53, 62.9], r: 11 }, signAt = [], sealAt = []; // (src/roof-sign.js)
for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) for (const y of SIGN.y) signAt.push([SIGN.x + a * SIGN.r, y, SIGN.z + b * SIGN.r]);
for (let i = 0; i < 24; i++) { const a = i * 15 * RAD; sealAt.push([SEAL.x + Math.cos(a) * SEAL.r, 0, SEAL.z + Math.sin(a) * SEAL.r]); }
function fly(id, shot, ground = (x, z) => P.groundY(x, z)) {
  const way = layShot(shot, ground), n = FILM.seconds * FILM.fps, l = Array.from({ length: n }, (_, i) => ({ ...way.pose(i / (n - 1)), h: way.hoursAt(i / (n - 1)) })), fov = shot.fov ?? FILM.fov, m = { room: 9, road: 9, rail: 9, low: 9, high: 0, out: 9, step: 0, jerk: 0, turn: 0, sign: 0, seal: 0, back: 0 }; let was = 0;
  l.forEach((q, i) => {
    const over = q.y - ground(q.x, q.z, shot.from); m.room = Math.min(m.room, roomAt(q.x, q.y, q.z, q.y - over)); m.road = Math.min(m.road, P.roadClear(q.x, q.z)); m.rail = Math.min(m.rail, P.railSlack(q.x, q.z)); m.low = Math.min(m.low, over); m.high = Math.max(m.high, over); m.out = Math.min(m.out, edge.distance(q.x, q.z));
    if (i % 10 === 0) { m.sign += sees(q, signAt, fov, 1.03).open; m.seal += sees(q, sealAt, fov, 1).framed; } if (!i) return;
    const p = l[i - 1], a = [p.lx - p.x, p.ly - p.y, p.lz - p.z], b = [q.lx - q.x, q.ly - q.y, q.lz - q.z], s = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) * FILM.fps; m.step = Math.max(m.step, s); m.jerk = Math.max(m.jerk, Math.abs(s - was)); was = s; if (q.h < p.h) m.back++;
    m.turn = Math.max(m.turn, (Math.acos(Math.min(1, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / Math.hypot(...a) / Math.hypot(...b))) / RAD) * FILM.fps);
  });
  const mean = way.long / FILM.seconds, fine = l.every((q) => Object.values(q).every(Number.isFinite)), faults = [!fine && 'not a number', m.step > 1.5 * mean + 1e-6 && 'uneven', m.step > 2 && 'too fast', m.jerk > 0.12 * Math.max(1, mean) && 'a jerk', m.turn > 20 && 'turns too fast', m.room < CLEAR && 'a wall', m.road <= 0 && 'on a road', m.rail <= 0 && 'on the rails',
    (m.low < 1.4 || m.high > 5) && 'height', m.out < 2 && 'beyond the edge', m.back && 'the clock goes back', m.sign && 'the sign over Kenmore', m.seal && 'the seal', shot.hours[1] > 24.5 && 'hours'].filter(Boolean);
  check(!faults.length, id, faults.join(', ') || `${way.long.toFixed(1)} m, at most ${m.step.toFixed(1)} m/s and ${m.turn.toFixed(0)} degrees a second, ${m.room >= 3 ? '3 m and more' : `${m.room.toFixed(1)} m`} to the nearest thing`);
  return way;
}
check([0, 0.02, 0.5, 1].map((u) => eased(u, 0.08)).every((v, i) => Math.abs(v - [0, 0.0027, 0.5, 1][i]) < 1e-3), 'the speed grows and dies away');
for (const [id, shot] of Object.entries(SHOTS)) if (!only || only === id) fly(id, shot);

// ?film=spot: from any place, as src/film.js asks for it
if (!only || only === 'spot') {
  let n = 0, near = 9, on = 0, steps = 0; const ground = (x, z) => P.groundY(x, z), free = (x, y, z) => roomy(solid, P, x, y, z);
  let r = 7; const random = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 6000 && n < 300; i++) {
    const x = -1500 + random() * 2500, z = -260 + random() * 420, y = ground(x, z); if (edge.distance(x, z) < 2 || !Number.isFinite(y) || !free(x, y, z)) continue; n++;
    const shot = spotShot({ x, y, z, yaw: random() * 7 }, { ground, free, hours: [12, 12] }), way = layShot(shot, ground), q = {}; if (way.long) { steps++; if (way.long < STEPS.least - 1e-6 || way.long > STEPS.most + 0.5) on++; }
    for (let k = 0; k <= 60; k++) { way.pose(k / 60, q); near = Math.min(near, roomAt(q.x, q.y, q.z, ground(q.x, q.z))); if (P.roadClear(q.x, q.z) <= 0) on++; }
  }
  check(n === 300 && steps > 60 && near >= CLEAR - 0.15 && !on, `a clip from any spot: ${n} places`, `${steps} go ahead, the others look round; nearest ${near.toFixed(2)} m`);
}
console.log(bad ? `${bad} CHECK(S) FAILED` : 'all good'); process.exit(bad ? 1 : 0);
