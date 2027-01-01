// Film mode: clips of ten seconds, upright (1080 x 1920), without interface and with the credits in the picture. Loaded only with ?film=<shot> in the
// address (the last line of src/main.js), and nobody finds it who does not know it. docs/film.md says how one uses it and how a shot is added.
//
//   const film = createFilm({ ctx, systems, buildings, size })      stands in main.js where ?bench has its own: { begin, camera(now), beforeDraw, afterDraw }
//     size({ width, height })     the world is drawn in exactly that size from now on (resize() there, as for the photo mode)
//   film.draw(sink?) -> Promise   draws the whole shot; sink { add(picture, i), close() }: where the pictures go instead of into a file (tools/shoot_film.cjs)
//   film.choose(id), film.stop(), film.phase, film.file, film.paper                       for the panel, the tool and the console
//
// HOW IT COMES OUT SMOOTH ON ANY COMPUTER. While a clip is drawn the page's two clocks, requestAnimationFrame() and performance.now(), are held here
// (hold()): the game's own frame loop is called picture by picture, and each time exactly a thirtieth of a second has passed for it, however long the drawing
// took. So the loop itself knows nothing of films, and whoever does not film pays nothing. Each picture is copied in the task that drew it (afterwards the
// drawing buffer may be empty), gets the credits, and goes to the browser's own encoder; src/film-mp4.js makes the file. Nothing leaves the computer.
//
// THE CREDITS STAND ON EVERY PICTURE, the same words as on every photo: CREDITS of src/photo-card.js. There is no switch for them.
import './film.css';
import { FILM, SHOTS, layShot, roomy, spotShot } from './film-path.js';
import { cloudUniforms } from './clouds.js';
import { YUV, mp4, toYuv } from './film-mp4.js';
import { clockText, createHere, readSpot, sayOver } from './here.js';
import { lensWay } from './lens-way.js';
import { CREDITS, TITLE, broken, fontReady, measureOn } from './photo-card.js';
import { SEASONS, seasonNow } from './season-choice.js';
import { SITE } from './share-pages.js';
import { whenAt } from './transit-schedule.js';

const LOOK = { width: 540, height: 960 };       // while one chooses
const WARM = { most: 25, pictures: 45, ms: 100, large: 3 }; // s that the finest parts of walls and streets may take to come; pictures before the first one, so far apart, the last ones in the clip's size: rain, wet ground and people are where they belong
const SECONDS = 1_700_000_000;                  // what the clock counts from: the same wind, signals and trams in every clip of a shot
const RATE = 14e6, KEY_EVERY = 2;               // bits a second; s between whole pictures
const SKIES = 12;                               // pictures from one whole sky to the next
const BEHIND = 4;                               // pictures the encoder may be behind
const END = 1.7;                                // s at the end with the name and the address
const TREES = 2e6;                              // triangles a picture may have: nobody waits for it, so nothing is drawn less far to save time
/** On the picture of 1080 x 1920. Apps lay their own words over its upper 14 % and its lower 35 %. */
const INK = { left: 60, top: 298, size: 23, line: 31, font: 'Gabarito, system-ui, sans-serif', dark: '17, 25, 37', name: 1100 };
/** The first that this browser can write. H.264 is what every app takes; VP9 is there where the browser has no H.264 to write with (some on Linux). */
const CODECS = (fps) => (fps > 30 ? ['avc1.64002a', 'avc1.42e02a', 'vp09.00.41.08'] : ['avc1.640028', 'avc1.42e028', 'vp09.00.40.08']);

const el = (tag, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
/** A turn for the page itself, also while it is in the background (a timer would come once a second there). */
const channel = new MessageChannel(), turns = []; channel.port1.onmessage = () => turns.shift()?.();
const turn = () => new Promise((ok) => { turns.push(ok); channel.port2.postMessage(0); });
const rest = (ms) => new Promise((ok) => { setTimeout(ok, ms); });

/** The page's clocks stand still but for step(). let(): they go again, from where the film has come to if that is later than now: for the game time never goes back. */
export function hold(win = window, clock = performance) {
  const raf = win.requestAnimationFrame.bind(win), real = clock.now.bind(clock); let queue = [], t = real();
  win.requestAnimationFrame = (f) => queue.push(f); clock.now = () => t;
  return {
    real,
    /** The loop has come here: its last picture that was asked for before is through. */
    async caught() { while (!queue.length) await rest(5); t = real(); },
    step(ms) { t += ms; const now = queue; queue = []; for (const f of now) f(t); },
    let() { const ahead = Math.max(0, t - real()); win.requestAnimationFrame = (f) => raf((now) => f(now + ahead)); clock.now = () => real() + ahead; for (const f of queue) win.requestAnimationFrame(f); queue = []; },
  };
}

/**
 * A day in ten seconds: the game takes seven seconds for one sky (src/clouds.js), and here the hour is another one in every picture. So a whole new sky comes every
 * SKIES pictures and the one before it changes over to it evenly until the next one. mix: x says how much of the second of the two is seen.
 */
export function lapse(clouds, mix, on) {
  const usual = clouds.update; let n = 0, k = 1, side = -1, sun = null, at = 0;
  clouds.update = (renderer, now, hours, seconds, level) => {
    if (!on()) { n = 0; k = 1; side = -1; usual(renderer, now, hours, seconds, level); return; }
    if (n++ % SKIES) usual(renderer, sun, at, seconds, level); // (nothing new: they only drift)
    else {
      sun = now.clone(); at = hours; if (n === 1 && clouds.busy) usual(renderer, sun, at, seconds, level, true); // (one that was begun before)
      usual(renderer, sun, at, seconds, level, true); if (side !== mix.x) { k = side < 0 ? 1 : 0; side = mix.x; }
    }
    k = Math.min(1, k + 1 / SKIES); mix.x = side ? k : 1 - k;
  };
}

/** The words of every picture, and those of the last ones, each on a sheet of its own that is only laid over it. */
export function sheets(width, height, make = () => document.createElement('canvas')) {
  const k = width / 1080, sheet = () => { const c = make(); c.width = width; c.height = height; const g = c.getContext('2d'); g.scale(k, k); return [c, g]; };
  /** Soft and dark behind the words, enough for them before a white sky (5 to 1 and more); its edge is nowhere to be seen. */
  const shade = (g, x, y, w, h, much) => { g.save(); g.shadowColor = `rgba(${INK.dark}, ${much})`; g.shadowBlur = 70 * k; g.shadowOffsetX = 4000 * k; g.fillStyle = '#000'; g.fillRect(x - 4000, y, w, h); g.restore(); g.shadowColor = `rgba(${INK.dark}, .8)`; g.shadowBlur = 6 * k; };
  const [every, a] = sheet(), lines = broken(CREDITS, 1080 - 2 * INK.left, (t) => measureOn(a)(t, INK.size, 500)), wide = Math.max(...lines.map((t) => measureOn(a)(t, INK.size, 500)));
  shade(a, INK.left - 14, INK.top - INK.size - 12, wide + 28, lines.length * INK.line + 22, 0.7);
  a.font = `500 ${INK.size}px ${INK.font}`; a.fillStyle = 'rgba(255, 255, 255, .95)'; lines.forEach((t, i) => a.fillText(t, INK.left, INK.top + i * INK.line));
  const [end, b] = sheet(), site = SITE.replace(/^https?:\/\//, ''); shade(b, INK.left, INK.name - 60, Math.max(measureOn(b)(TITLE, 84, 700), measureOn(b)(site, 40, 500)), 130, 0.62);
  b.fillStyle = '#fff'; b.font = `700 84px ${INK.font}`; b.fillText(TITLE, INK.left - 4, INK.name); b.font = `500 40px ${INK.font}`; b.fillText(site, INK.left, INK.name + 58);
  return { every, end, lines };
}

/** A file out of pictures, with the browser's own encoder. Null: it has none that fits. from: which of CODECS to begin with. */
export async function createWriter({ width, height, fps, from = 0 }) {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return null;
  const names = CODECS(fps), bitrate = Math.round(RATE * Math.max(0.12, (width * height) / (1080 * 1920)) * (fps > 30 ? 1.4 : 1));
  for (let i = from; i < names.length; i++) {
    const codec = names[i], config = { codec, width, height, bitrate, framerate: fps, latencyMode: 'quality', ...(codec.startsWith('avc1') ? { avc: { format: 'avc' } } : {}) };
    try { if (!(await VideoEncoder.isConfigSupported(config)).supported) continue; } catch { continue; }
    const samples = [], flat = new Uint8Array(width * height * 1.5); let description = null, wrong = null;
    const encoder = new VideoEncoder({
      output(chunk, more) {
        const data = new Uint8Array(chunk.byteLength); chunk.copyTo(data); samples.push({ data, key: chunk.type === 'key', at: Math.round((chunk.timestamp * fps) / 1e6) });
        description ??= more?.decoderConfig?.description ?? null;
      },
      error(e) { wrong = e; },
    });
    try { encoder.configure(config); } catch { continue; }
    return {
      codec, next: i + 1,
      async add(paper, n) {
        if (wrong) throw wrong;
        toYuv(paper.getContext('2d').getImageData(0, 0, width, height).data, width, height, flat);
        const f = new VideoFrame(flat, { format: 'I420', codedWidth: width, codedHeight: height, timestamp: Math.round((n * 1e6) / fps), duration: Math.round(1e6 / fps), colorSpace: YUV }); encoder.encode(f, { keyFrame: n % (KEY_EVERY * fps) === 0 }); f.close();
        while (encoder.encodeQueueSize > BEHIND && !wrong) await rest(4);
        if (wrong) throw wrong;
      },
      async close() { await encoder.flush(); if (wrong) throw wrong; encoder.close(); return new Blob(mp4({ width, height, fps, codec, description, color: YUV, samples }), { type: 'video/mp4' }); },
      drop() { try { encoder.close(); } catch { /* it has closed itself */ } },
    };
  }
  return null;
}

export function createFilm({ ctx, systems, buildings, size }) {
  const { params, clock, camera, player, renderer, canvas, weather } = ctx, q = {}, fps = Number(params.get('rate')) === 60 ? 60 : FILM.fps, number = (k) => (params.has(k) ? Number(params.get(k)) : NaN);
  const width = Math.max(180, Math.min(FILM.width, (number('width') || FILM.width) & ~1)), height = Math.round((width * FILM.height) / FILM.width) & ~1, groundAt = (x, z, from) => player.groundAt?.(x, z, from) ?? 0;
  const shots = { ...SHOTS }, season = seasonNow(params);
  let id = '', shot = null, way = null, phase = 'look', u = 0, began = 0, want = false, taken = false, stopped = false, file = null, url = '', note = '', before = 0, time = null, sharp = false; // sharp: in the clip's size, its skies in time
  const paper = el('canvas'); paper.width = width; paper.height = height; const ink = paper.getContext('2d', { alpha: false, willReadFrequently: true }); let words = null;

  // ---- what is in the picture, and what is not ---------------------------------------------------------------------------------------
  document.body.classList.add('film'); document.getElementById('hint')?.remove();
  player.object.visible = false; // the player walks along under the lens all the same: people make room for them, and the rooms behind the windows near by are the true ones
  ctx.scene.getObjectByName('roof-sign')?.removeFromParent(); // the sign over Kenmore: in no clip until the owner has said that it may (none of SHOTS has it in view; this is for ?film=spot)
  systems.forest?.setQuality(ctx.preset, TREES); ctx.dayNight.setShadowEvery(1); ctx.dayNight.setShadowStill(false);
  lapse(ctx.dayNight.clouds, cloudUniforms.cloudMix.value, () => sharp);

  function choose(name) {
    if (phase === 'draw' || phase === 'warm') return; again(); id = shots[name] ? name : Object.keys(shots)[0]; shot = shots[id];
    const [from, to] = shot.hours, when = readHours(params.get('when')), until = readHours(params.get('to')), hours = when === null && until === null ? shot.hours : [when ?? from, until ?? when ?? to];
    shot = { ...shot, hours: hours[1] < hours[0] ? [hours[0], hours[1] + 24] : hours }; // (over midnight)
    way = layShot(shot, (x, z) => groundAt(x, z, shot.from)); clock.rate = 0; clock.day = Number.isFinite(number('day')) ? number('day') : shot.day ?? 3; clock.seconds = zero();
    weather.holdRain(params.has('rain') ? number('rain') : weather.snows ? null : shot.rain ?? null);
    size(LOOK); tell();
  }
  const readHours = (t) => { const m = /^(\d{1,2})(?::([0-5]\d)|(\.\d+))?$/.exec(t ?? ''); return m && Number(m[1]) < 25 ? Number(m[1]) + (m[2] ? Number(m[2]) / 60 : Number(m[3] ?? 0)) : null; };
  /** What the clock says at the first picture: with a tram, so that it is there when it should be. */
  const zero = () => (shot.train ? whenAt(shot.train.dir, shot.train.s, SECONDS).t - shot.train.at : SECONDS);
  function place() {
    way.pose(u, q); camera.position.set(q.x, q.y, q.z); camera.up.set(0, 1, 0); camera.lookAt(q.lx, q.ly, q.lz); lensWay.value.x = 0; // (nothing melts before the lens)
    const fov = shot.fov ?? FILM.fov; camera.userData.lens = fov; if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
    clock.setHours(way.hoursAt(u)); player.position.set(q.x, groundAt(q.x, q.z, shot.from), q.z);
  }

  /** Back to the small picture, from wherever. */
  function again() { drop(); time?.let(); time = null; began = 0; sharp = false; phase = 'look'; }

  // ---- drawing -------------------------------------------------------------------------------------------------------------------------
  const count = Math.round((number('seconds') > 0 ? Math.min(30, number('seconds')) : FILM.seconds) * fps);
  /** Everything stands, falls and flows as if one had been here for a while. */
  async function warm() {
    const tiers = [buildings.close, systems.streets?.tier].filter((t) => t?.tune); for (const t of tiers) t.tune.rushMs = Infinity;
    u = 0; sharp = false; size(LOOK); clock.seconds = zero() - 60; const end = time.real() + WARM.most * 1000, coming = () => tiers.some((t) => t.numbers.waiting > 0);
    for (let i = 0; i < 3 || (coming() && time.real() < end); i++) { if (stopped) return; time.step(WARM.ms); await turn(); await rest(0); }
    clock.seconds = zero() - (WARM.pictures * WARM.ms) / 1000; for (let i = 0; i < WARM.pictures && !stopped; i++) { if (i === WARM.pictures - WARM.large) { sharp = true; size({ width, height }); } time.step(WARM.ms); progress(i / WARM.pictures, 'Setting the scene'); await turn(); }
    clock.seconds = zero() - 1 / fps;
  }
  async function draw(sink = null) {
    if (phase !== 'look' && phase !== 'done') return null;
    again(); stopped = false; phase = 'warm'; note = ''; tell(); let writer = sink, out = null;
    try {
      writer ??= await createWriter({ width, height, fps });
      if (!writer) { note = 'This browser cannot write films. Chrome, Edge and Safari can.'; return null; }
      await fontReady(); words ??= sheets(width, height);
      time = hold(); await time.caught(); await warm();
      phase = 'draw'; let from = time.real();
      for (let i = 0; i < count && !stopped; i++) {
        u = count > 1 ? i / (count - 1) : 0; want = true; taken = false; time.step(1000 / fps);
        if (!taken) throw new Error('the picture did not come out in its size');
        ink.drawImage(words.every, 0, 0); const last = (i - (count - 1 - Math.min(END * fps, count / 3))) / (0.5 * fps); if (last > 0) { ink.globalAlpha = Math.min(1, last); ink.drawImage(words.end, 0, 0); ink.globalAlpha = 1; }
        try { await writer.add(paper, i); } catch (e) { // it said it could: the next one, from the beginning
          const more = writer.next ? await createWriter({ width, height, fps, from: writer.next }) : null; writer.drop?.(); if (!more) throw e;
          console.warn('[film]', writer.codec, e); writer = more; await warm(); from = time.real(); i = -1; continue;
        }
        const left = ((time.real() - from) / (i + 1)) * (count - 1 - i) / 60000; progress((i + 1) / count, `Picture ${i + 1} of ${count}${i < 5 ? '' : left < 1 ? ', less than a minute' : `, about ${Math.ceil(left)} minutes`}`); await turn();
      }
      if (stopped) { writer.drop?.(); return null; }
      progress(1, 'Writing the file'); out = await writer.close();
      if (!sink) { file = new File([out], `${TITLE.toLowerCase().replace(/ /g, '-')}-${id}${season === 'summer' ? '' : `-${season}`}.mp4`, { type: 'video/mp4' }); url = URL.createObjectURL(file); if (writer.codec.startsWith('vp')) note = 'This browser has no H.264 to write with, so the clip is VP9: it plays in browsers, but some apps do not take it. Chrome, Edge and Safari on a Mac or Windows write H.264.'; }
      return out;
    } catch (e) { console.error('[film]', e); writer?.drop?.(); note = 'The clip could not be drawn. Try it with &quality=high behind the address.'; return null; } finally {
      want = sharp = false; size(LOOK); if (file) phase = 'done'; else again(); tell(); // (while the clip plays the game stands still behind it)
    }
  }

  const film = {
    /** In place of the player's camera, every picture. */
    camera(now) {
      if (phase === 'look' || phase === 'done') { began ||= now; u = Math.min(1, ((now - began) / 1000 / FILM.seconds) % 1.05); if (u < before) clock.seconds = zero(); before = u; }
      place(); return true;
    },
    begin() {}, beforeDraw() {},
    /** Right after the last pass, in the same task. */
    afterDraw() { if (!want) return; want = false; const g = renderer.getContext(); taken = canvas.width === width && g.drawingBufferWidth === width && g.drawingBufferHeight === height && !g.isContextLost(); if (taken) ink.drawImage(canvas, 0, 0); },
    draw, choose, stop() { stopped = true; }, paper, count, fps,
    get phase() { return phase; }, get file() { return file; }, get shot() { return id; }, get way() { return way; }, get u() { return u; }, get note() { return note; },
  };

  // ---- the panel -------------------------------------------------------------------------------------------------------------------------
  const root = el('section'); root.id = 'film'; root.setAttribute('aria-label', 'Make a clip'); const P = {};
  const button = (cls, text, act) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = act; return b; };
  function build() {
    P.title = el('h2', '', 'Make a clip'); P.list = el('fieldset', 'shots'); P.list.append(el('legend', '', 'Shot'));
    for (const [k, s] of Object.entries(shots)) { const l = el('label'), i = el('input'); Object.assign(i, { type: 'radio', name: 'film-shot', value: k }); i.onchange = () => { if (i.checked) choose(k); }; l.append(i, el('span', '', s.name)); P.list.append(l); }
    P.say = el('p', 'note'); P.seasons = el('div', 'seasons'); P.seasons.append(el('b', '', 'Season'));
    for (const s of SEASONS) { const b = button('', s[0].toUpperCase() + s.slice(1), () => { if (s !== season) { const to = new URL(location.href); to.searchParams.set('season', s); to.searchParams.set('film', id); location.assign(to); } }); b.setAttribute('aria-pressed', String(s === season)); P.seasons.append(b); } // (the trees are grown for it while the game loads)
    P.trouble = el('p', 'note trouble'); P.trouble.setAttribute('role', 'status'); P.bar = el('div', 'bar'); P.fill = el('i'); P.where = el('p', 'where'); P.line = el('div', 'line'); P.line.append(P.fill); P.bar.append(P.where, P.line);
    P.go = button('go', 'Draw the clip', () => draw()); P.stop = button('', 'Stop', () => film.stop());
    P.save = button('go', 'Save', save); P.share = button('', 'Share', share); P.again = button('', 'Another one', () => { again(); tell(); }); P.do = el('div', 'do'); P.do.append(P.go, P.save, P.share, P.again, P.stop);
    P.video = el('video'); Object.assign(P.video, { controls: true, loop: true, muted: true, playsInline: true });
    const words = el('div', 'words'); words.append(P.title, P.list, P.say, P.seasons, P.trouble, P.bar, P.do); root.append(words, P.video); document.body.append(root);
  }
  /** Everything on the panel says what is so now. */
  function tell() {
    if (!P.go) return; const busy = phase === 'warm' || phase === 'draw', done = phase === 'done', on = document.activeElement; root.dataset.phase = phase;
    P.title.textContent = done ? 'Your clip' : 'Make a clip'; P.list.disabled = busy; for (const i of P.list.querySelectorAll('input')) i.checked = i.value === id;
    const [a, b] = shot.hours, time = Math.abs(b - a) < 0.5 ? `at ${clockText(a)}` : `${clockText(a)} to ${clockText(b % 24)}`; P.say.textContent = `${shot.say}, ${time}. ${count / fps} seconds.`;
    P.list.hidden = P.seasons.hidden = busy || done; P.say.hidden = busy; P.bar.hidden = P.stop.hidden = !busy; P.go.hidden = busy || done; P.save.hidden = P.again.hidden = P.video.hidden = !done; P.trouble.textContent = note; P.trouble.hidden = !note;
    let can = false; try { can = done && !!navigator.canShare?.({ files: [file] }); } catch { /* no */ } P.share.hidden = !can;
    if (done && P.video.src !== url) { P.video.src = url; P.video.play().catch(() => {}); } if (!done) { P.video.removeAttribute('src'); P.video.load?.(); }
    if (on === document.body || on === P.go || on === P.stop || on === P.again) (done ? P.save : busy ? P.stop : P.go).focus({ preventScroll: true });
  }
  function progress(part, text) { if (!P.where) return; P.where.textContent = text; P.fill.style.width = `${(part * 100).toFixed(1)}%`; }
  function drop() { const old = url; file = null; url = ''; if (old) setTimeout(() => URL.revokeObjectURL(old), 20000); } // (a file that is still being saved)
  function save() { if (!file) return; const a = el('a'); a.href = url; a.download = file.name; document.body.append(a); a.click(); a.remove(); sayOver('Saved with your downloads.'); }
  async function share() { try { await navigator.share({ files: [file], text: TITLE }); } catch (e) { if (e?.name !== 'AbortError') sayOver('Sharing did not work here. Save it instead.'); } }
  addEventListener('keydown', (e) => { if (e.code === 'Escape' && !e.repeat) { if (phase === 'done') { again(); tell(); } else film.stop(); } if (e.code !== 'F3') e.stopImmediatePropagation(); }, true); // none of the game's keys: nothing walks, no hour jumps
  addEventListener('beforeunload', (e) => { if (phase === 'draw') e.preventDefault(); });

  { // ?film=spot&spot=...: from the place a link of the menu leads to
    const said = readSpot(params), at = said && createHere({ ctx, systems, screen: null }).find(said), P_ = systems.people?.places, solid = ctx.collision.forPlayer ?? ctx.collision;
    if (at) shots.spot = spotShot({ x: at.x, y: at.y, z: at.z, yaw: said.yaw }, { ground: groundAt, free: (x, y, z) => roomy(solid, P_, x, y, z), hours: [clock.hours, clock.hours] });
  }
  build(); choose(params.get('film'));
  return film;
}
