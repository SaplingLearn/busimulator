// The screen before the game (#loading in play.html): the start menu, and behind it all that is still missing is loaded. Whoever
// presses Play before all of it is there sees how far it is (the page "load") and comes in by itself then; nobody moves before.
// The page itself draws the screen and turns its pages, before any script; it says so too when this one never comes.
//
//   const loading = createLoading({ canvas, auto, ahead })   before anything is fetched and before anybody listens for keys
//   loading.done(name)      one of STAGES is over
//   loading.part(n, all)    so much of the stage under way is finished
//   loading.bytes(name, got, all)   of a file that a worker fetches
//   loading.breath()        for setBreath() in src/baked.js: lets the page be drawn; not bound to the screen's rate
//   loading.ready()         everything is there: resolves when the player comes in (auto, or Play was pressed before: at once)
//   loading.failed          names of the files that did not arrive
//
// The bar is the share of what is done: every stage and every big file counts with its weight, a file by its bytes.
// Within a stage it moves on while the work does, slower and slower, and reaches the stage's end only when that is done. Until the player is in, no key (but Shift), button or wheel reaches the game: the listener here is the window's
// first. Whoever still holds a key from before must press it again.
//
// Downloads: while the screen is up, fetch() on the main thread counts bytes and tries again, up to TRIES times, when a
// server fails or nothing comes for STALL s. Of what src/world-worker.js fetches only the bytes are told here (bytes()), and of
// src/life-worker.js nothing: the game has its own way round a failure there, and silence is noticed below.

const TRIES = 3, AGAIN = 1;    // s between two tries
const STALL = 30;              // s without a sign of life before the player is told, and before a download is begun anew
const PAINT = 100;             // ms of work between two pictures of the bar
const PAINT_ASKED = 250;       // the same once Play is pressed: a picture costs up to 16 ms of waiting for the screen

/** [mark, weight, what is being done until then]. In this order; the names are the marks of src/main.js. */
export const STAGES = [
  ['world-files', 14, 'Fetching the buildings and the ground'],
  ['culling', 2, 'Putting up the walls'],
  ['later-files', 7, 'Fetching the rest of the campus'],
  ['riverBridges', 15, 'Laying the river and the bridges'],
  ['building-tiers', 3, 'Fitting windows and doors'],
  ['markings', 1, 'Painting the streets'],
  ['look-fields', 6, 'Hanging the street lamps'],
  ['people', 3, 'Inviting traffic and people'],
  ['beyond', 2, 'Drawing the city around it'],
  ['forest', 9, 'Planting the trees'],
  ['planting', 4, 'Setting out benches and gardens'],
  ['streets', 3, 'Paving the sidewalks'],
  ['street-solids', 2, 'Finishing the streets'],
  ['shaders', 12, 'Preparing the graphics'],
  ['settled', 7, 'Filling the streets'],
];
/** Big files: [end of the address, weight]. (Nobody waits for the two close-up files: src/close-later.js.) */
export const FILES = [['first.bin', 3], ['near.bin', 3], ['detail.bin', 3], ['river.bin', 2], ['life.bin', 2], ['vehicles.bin', 1], ['models/planting-far.bin', 1]];

/** What somebody who plays loses with a file; the names are in the console. */
const MEANS = [[/^kit\.bin|^(way|relation)-|^index\.json/, 'the inside of the buildings'], [/^roadnet/, 'the traffic'], [/^buildings|^building-|^facade|^lit-|^fronts|^rooms/, 'a part of the buildings'], [/^planting/, 'a part of the trees'],
  [/^beyond/, 'the city around the campus'], [/^street|^cover/, 'a part of the streets']];
export function lostParts(names) {
  const o = [...new Set(names.map((n) => MEANS.find(([k]) => k.test(n))?.[1] ?? 'a part of the campus'))], s = o.length > 1 ? `${o.slice(0, -1).join(', ')} and ${o.at(-1)}` : o[0] ?? '';
  return s.charAt(0).toUpperCase() + s.slice(1);
}

const wait = (s) => new Promise((ok) => { setTimeout(ok, s * 1000); });

/** The answer with these bytes. Whoever wants just them gets them as they are: a Response of its own would copy 60 MB twice. */
function arrived(whole, headers) {
  const res = new Response(null, { status: 200, headers }), read = () => new TextDecoder().decode(whole);
  const give = { arrayBuffer: async () => whole.buffer, text: async () => read(), json: async () => JSON.parse(read()), blob: async () => new Blob([whole], { type: headers['content-type'] }) };
  for (const [name, value] of Object.entries(give)) Object.defineProperty(res, name, { value });
  Object.defineProperty(res, 'body', { get: () => new Response(whole).body }); // (three.js's own loader reads the stream)
  return res;
}

/**
 * fetch() with a count of the bytes, and with patience. Pure but for `real`: tools/test_loading.mjs.
 * on: { bytes(name, got, all or 0), failed(name, why) }, both optional.
 */
export function patientFetch(real, on = {}, { tries = TRIES, again = AGAIN, stall = STALL } = {}) {
  let lastByte = performance.now(); // of any download: one that waits in line behind the others is not stalled
  return async function get(input, init) {
    const address = String(input?.url ?? input), name = address.split('?')[0].split('/').pop();
    for (let n = 1; ; n++) {
      const stop = new AbortController(), theirs = init?.signal ?? input?.signal, began = performance.now();
      const quit = () => stop.abort(theirs.reason);
      if (theirs?.aborted) quit(); else theirs?.addEventListener('abort', quit);
      const timer = setInterval(() => { if (performance.now() - Math.max(began, lastByte) > stall * 1000) stop.abort(new Error(`nothing came for ${stall} s`)); }, Math.min(1000, stall * 250));
      try {
        const res = await real(input, { ...init, signal: stop.signal });
        lastByte = performance.now();
        if (res.status >= 500) throw new Error(`HTTP ${res.status}`);
        if (!res.ok || !res.body) { if (!res.ok) on.failed?.(name, `HTTP ${res.status}`); return res; }
        const all = res.headers.get('content-encoding') ? 0 : Number(res.headers.get('content-length')) || 0; // (packed on the way: another number)
        const reader = res.body.getReader(), parts = [];
        let got = 0;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          parts.push(value); got += value.length; lastByte = performance.now();
          on.bytes?.(name, got, all);
        }
        if (all && got < all) throw new Error(`${got} of ${all} bytes`);
        const whole = new Uint8Array(got);
        let at = 0;
        for (const p of parts) { whole.set(p, at); at += p.length; }
        return arrived(whole, { 'content-type': res.headers.get('content-type') ?? '', 'content-length': String(got) });
      } catch (err) {
        if (theirs?.aborted) throw err;
        if (n >= tries) { on.failed?.(name, String(stop.signal.reason?.message ?? err?.message ?? err)); throw err; }
      } finally { clearInterval(timer); theirs?.removeEventListener('abort', quit); }
      await wait(again * n);
    }
  };
}

const CREEP = 0.85, PACE = 80; // the most that is shown of a stage nobody counts, until it is over; ms for a weight of 1, until one stage has told
/** The share that is done, 0..1. Pure. */
export function createProgress(stages = STAGES, files = FILES) {
  const total = [...stages, ...files].reduce((s, [, w]) => s + w, 0), share = new Map();
  let k = 0, most = 0, part = 0, count = '', from = 0, since = 0, pace = PACE; // pace: as this computer has been so far
  return {
    /** A stage is over, and all before it. */
    done(name, now = 0) {
      const i = stages.findIndex(([n]) => n === name); if (i < k) return;
      k = i + 1; part = 0; count = ''; since = now;
      if (from) pace = (now - from) / stages.slice(0, k).reduce((s, [, w]) => s + w, 0);
    },
    /** Work on the stage goes on: it is as far as such a stage has come after this time, and never at its end before it is done. */
    goes(now) { if (!since) { since = from = now; } else if (k < stages.length) part = Math.max(part, CREEP * (1 - Math.exp((since - now) / (stages[k][1] * pace)))); },
    /** n of `all` pieces of the stage under way are finished. */
    part(n, all) { part = all ? Math.max(part, n / all) : part; count = all ? `, ${n} of ${all}` : ''; },
    file(name, part) { share.set(name, part); },
    get text() { return stages[k] ? stages[k][2] + count : ''; },
    get value() {
      let s = 0;
      for (let i = 0; i < k; i++) s += stages[i][1];
      if (k < stages.length) s += part * stages[k][1];
      for (const [path, w] of files) s += w * (k === stages.length ? 1 : share.get(path.split('/').pop()) ?? 0);
      return (most = Math.max(most, Math.min(1, s / total)));
    },
  };
}

/**
 * auto: nobody needs to click (?view, ?t, ?bench, ?debug): the screen goes by itself.
 * ahead: files (below the base address) to fetch at once, although they are asked for late.
 */
export function createLoading({ canvas, auto = false, ahead = [] }) {
  const $ = (id) => document.getElementById(id);
  const screen = $('loading'), bar = $('loading-bar'), fill = bar.firstElementChild, percent = $('loading-percent'), text = $('loading-text');
  const say = $('loading-say'), enter = $('loading-enter');
  const progress = createProgress(), failed = new Map();
  let state = 'loading', alive = performance.now(), quiet = false;
  const trouble = window.__trouble; // of play.html: { show(text, only: no button), hide(), lost: names of missing files, dead: it has stopped, over: no longer needed }
  trouble.mine = true;              // from here on this file watches
  if (!trouble.dead) trouble.hide(); // the script was late, but here it is
  if (auto) window.__page('load');
  fill.style.transitionDuration = '1s'; // it moves on evenly, always a little behind the truth

  function draw() {
    const p = Math.floor(progress.value * 100);
    fill.style.transform = `translateX(${p - 100}%)`; percent.textContent = `${p}%`;
    if (state === 'loading') { text.textContent = progress.text; } // (what comes later still draws, and must not take back "Press Enter")
    bar.setAttribute('aria-valuenow', p);
  }
  function asked() { return screen.dataset.at === 'load'; }
  function sign() { alive = performance.now(); if (quiet) { quiet = false; if (failed.size) missing(); else trouble.hide(); } }
  function missing() { trouble.lost = list(); if (!auto && !trouble.dead) trouble.show(`${list()} did not arrive.`); }

  // ---- downloads ------------------------------------------------------------------------------
  const real = globalThis.fetch, kept = new Map();
  function bytes(name, got, all) { sign(); if (all) progress.file(name, got / all); if (!all || got === all || performance.now() - drawn > PAINT) { drawn = performance.now(); draw(); } }
  const get = patientFetch(real.bind(globalThis), {
    bytes,
    failed(name, why) {
      failed.set(name, why);
      console.warn(`[loading] ${name}: ${why}`);
      if (state === 'loading') missing();
    },
  });
  let drawn = 0;
  const base = import.meta.env?.BASE_URL ?? '/', full = (u) => new URL(String(u?.url ?? u), location.href);
  globalThis.fetch = (input, init) => {
    const url = full(input);
    if (url.origin !== location.origin || (init?.method ?? input?.method ?? 'GET') !== 'GET') return real(input, init);
    const early = kept.get(url.href);
    if (early) { kept.delete(url.href); return early; }
    return get(input, init);
  };
  for (const path of ahead) { const p = get(base + path); p.catch(() => {}); kept.set(full(base + path).href, p); }
  function list() { return lostParts([...failed.keys()]); }

  // ---- silence --------------------------------------------------------------------------------
  const watch = setInterval(() => {
    if (document.hidden) { alive = performance.now(); return; } // a page in the background is not drawn: nothing is late
    if (quiet || trouble.dead || performance.now() - alive < STALL * 1000) return;
    quiet = true;
    trouble.show(`Nothing has come for ${STALL} seconds. Still waiting.`);
  }, 1000);

  // ---- keys and buttons -----------------------------------------------------------------------
  const pressed = new Set(), lost = $('lost'); // since the player is in; the message that the graphics stopped
  const gate = (e) => {
    if (!lost.hidden) { e.stopImmediatePropagation(); return; }
    if (state !== 'in') {
      if (e.type === 'keydown') {
        if (!e.repeat && /^Shift/.test(e.code)) return; // moves nobody by itself, and who holds it when he comes in runs
      }
      e.stopImmediatePropagation();
    } else if (e.type === 'keydown') {
      if (!e.repeat) pressed.add(e.code); else if (!pressed.has(e.code)) e.stopImmediatePropagation();
    }
  };
  for (const type of ['keydown', 'mousedown', 'mousemove', 'wheel']) window.addEventListener(type, gate, { capture: true, passive: false });

  draw();
  let painted = performance.now();
  const channel = new MessageChannel(), turns = [];
  channel.port1.onmessage = () => turns.shift()?.();
  return {
    failed,
    get state() { return state; },
    /** Play is pressed: the page with the bar shows, and he waits. */
    asked,
    sign,
    done(name) { sign(); progress.done(name, performance.now()); draw(); },
    bytes,
    /** So many pieces of what is being done are finished: the bar and its line say so. */
    part(n, all) { sign(); progress.part(n, all); draw(); },
    breath() {
      sign();
      progress.goes(performance.now()); if (performance.now() - drawn > PAINT * 4) { drawn = performance.now(); draw(); }
      if (document.hidden || performance.now() - painted < (asked() ? PAINT_ASKED : PAINT)) return new Promise((ok) => { turns.push(ok); channel.port2.postMessage(0); });
      return new Promise((ok) => { // a page that is hidden meanwhile is not drawn
        const on = () => { painted = performance.now(); ok(); }, late = setTimeout(on, 250);
        requestAnimationFrame(() => setTimeout(() => { clearTimeout(late); on(); }));
      });
    },
    ready() {
      clearInterval(watch);
      globalThis.fetch = real;
      channel.port1.close();
      trouble.hide(); trouble.over = true;
      { const u = new URL(location.href); if (u.searchParams.has('anew')) { u.searchParams.delete('anew'); history.replaceState(history.state, '', u); } } // (it did arrive)
      return new Promise((ok) => {
        const come = (e) => {
          if (state === 'in') return;
          state = 'in';
          screen.hidden = true;
          enter.blur();
          if (e !== 'auto' && !document.body.classList.contains('touch')) try { canvas.requestPointerLock?.()?.catch?.(() => {}); } catch { /* refused: dragging still works */ }
          ok();
        };
        if (auto) { come('auto'); return; }
        state = 'ready';
        screen.classList.add('ready');
        if (failed.size) trouble.show(`${list()} did not arrive, so something will be missing.`); else if (asked()) { come(); return; }
        text.textContent = failed.size ? 'Ready, but not complete' : 'Ready';
        say.textContent = failed.size ? '' : 'The campus is ready.';
        enter.hidden = false; // (seen by who has pressed Play already, and must know that something is missing)
        if (asked()) enter.focus({ preventScroll: true });
        enter.addEventListener('click', come);
        screen.addEventListener('page', () => { if (asked()) come(); });
      });
    },
  };
}
