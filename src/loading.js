// The screen before the game (#loading in index.html): what is still missing, and nobody moves until all of it is there.
// The page itself draws the screen, before any script; the few lines of script beside it say so when this one never comes.
//
//   const loading = createLoading({ canvas, auto, ahead })   before anything is fetched and before anybody listens for keys
//   loading.done(name)      one of STAGES is over
//   loading.breath()        for setBreath() in src/baked.js: lets the page be drawn; not bound to the screen's rate
//   loading.ready()         everything is there: resolves when the player comes in (auto: at once)
//   loading.failed          names of the files that did not arrive
//
// The bar is the share of what is done: every stage and every big file counts with its weight, a file by its bytes. No
// clock moves it. Until the player is in, no key (but Shift), button or wheel reaches the game: the listener here is the window's
// first. Whoever still holds a key from before must press it again.
//
// Downloads: while the screen is up, fetch() on the main thread counts bytes and tries again, up to TRIES times, when a
// server fails or nothing comes for STALL s. What a worker fetches (src/world-worker.js, src/life-worker.js) is not seen
// here: a stage counts it when it is through, the game has its own way round a failure there, and silence is noticed below.

const TRIES = 3, AGAIN = 1;    // s between two tries
const STALL = 30;              // s without a sign of life before the player is told, and before a download is begun anew
const PAINT = 100;             // ms of work between two pictures of the bar

/** [mark, weight, what is being done until then]. In this order; the names are the marks of src/main.js. */
export const STAGES = [
  ['world-files', 14, 'Fetching the buildings and the ground'],
  ['culling', 2, 'Putting up the walls'],
  ['later-files', 7, 'Fetching the rest of the campus'],
  ['riverBridges', 15, 'Laying the river and the bridges'],
  ['farLand', 2, 'Drawing the city around it'],
  ['building-tiers', 3, 'Fitting windows and doors'],
  ['markings', 1, 'Painting the streets'],
  ['look-fields', 6, 'Hanging the street lamps'],
  ['people', 3, 'Inviting traffic and people'],
  ['forest', 9, 'Planting the trees'],
  ['planting', 4, 'Setting out benches and gardens'],
  ['streets', 3, 'Paving the sidewalks'],
  ['street-solids', 2, 'Finishing the streets'],
  ['shaders', 3, 'Preparing the light'],
  ['settled', 7, 'Filling the streets'],
];
/** Big files that the main thread fetches: [end of the address, weight]. */
const FILES = [['models/streets-close.bin', 12], ['models/buildings-charles-river-close.bin', 3]];
const ENTER = new Set(['Enter', 'NumpadEnter', 'KeyW', 'KeyA', 'KeyS', 'KeyD']); // (the arrows and Space choose in the menu)
const CLICKS = /Enter$/; // what presses the button or the link that has the focus

const wait = (s) => new Promise((ok) => { setTimeout(ok, s * 1000); });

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
        return new Response(whole, { status: 200, headers: { 'content-type': res.headers.get('content-type') ?? '', 'content-length': String(got) } });
      } catch (err) {
        if (theirs?.aborted) throw err;
        if (n >= tries) { on.failed?.(name, String(stop.signal.reason?.message ?? err?.message ?? err)); throw err; }
      } finally { clearInterval(timer); theirs?.removeEventListener('abort', quit); }
      await wait(again * n);
    }
  };
}

/** The share that is done, 0..1. Pure. */
export function createProgress(stages = STAGES, files = FILES) {
  const total = [...stages, ...files].reduce((s, [, w]) => s + w, 0), share = new Map();
  let k = 0, most = 0;
  return {
    /** A stage is over, and all before it. */
    done(name) { const i = stages.findIndex(([n]) => n === name); if (i >= k) k = i + 1; },
    file(name, part) { share.set(name, part); },
    get text() { return stages[k]?.[2] ?? ''; },
    get value() {
      let s = 0;
      for (let i = 0; i < k; i++) s += stages[i][1];
      for (const [path, w] of files) s += w * (k === stages.length ? 1 : share.get(path.split('/').pop()) ?? 0);
      return (most = Math.max(most, Math.min(1, s / total)));
    },
  };
}

/**
 * auto: nobody needs to click (?view, ?t, ?bench, ?debug): the screen goes by itself.
 * onProgress(0..1): the same number as the bar's, for who draws it another way (src/menu.js).
 * ahead: files (below the base address) to fetch at once, although they are asked for late.
 */
export function createLoading({ canvas, auto = false, ahead = [], onProgress = null }) {
  const $ = (id) => document.getElementById(id);
  const screen = $('loading'), bar = $('loading-bar'), fill = bar.firstElementChild, percent = $('loading-percent'), text = $('loading-text');
  const say = $('loading-say'), enter = $('loading-enter');
  const progress = createProgress(), failed = new Map();
  let state = 'loading', alive = performance.now(), quiet = false, come = null;
  const trouble = window.__trouble; // of index.html: { show(text), hide(), lost: names of missing files, dead: it has stopped, over: no longer needed }
  trouble.mine = true;              // from here on this file watches
  if (!trouble.dead) trouble.hide(); // the script was late, but here it is

  function draw() {
    const p = Math.floor(progress.value * 100);
    fill.style.width = `${p}%`; percent.textContent = `${p}%`; text.textContent = progress.text;
    bar.setAttribute('aria-valuenow', p);
    onProgress?.(progress.value);
  }
  function sign() { alive = performance.now(); if (quiet) { quiet = false; if (failed.size) missing(); else trouble.hide(); } }
  function missing() { trouble.lost = list(); if (!auto && !trouble.dead) trouble.show(`${list()} did not arrive.`); }

  // ---- downloads ------------------------------------------------------------------------------
  const real = globalThis.fetch, kept = new Map();
  const get = patientFetch(real.bind(globalThis), {
    bytes(name, got, all) { sign(); if (all) progress.file(name, got / all); if (!all || got === all || performance.now() - drawn > PAINT) { drawn = performance.now(); draw(); } },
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
  function list() { const n = [...failed.keys()]; return n.length > 3 ? `${n.length} files` : n.join(', '); }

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
        const fresh = !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey;
        if (state === 'ready' && fresh && ENTER.has(e.code) && !(CLICKS.test(e.code) && e.target?.closest?.('a, button')) && !e.target?.closest?.('select')) { come(); e.preventDefault(); pressed.add(e.code); return; }
        if (e.repeat && (e.code === 'Enter' || e.code === 'Space')) e.preventDefault(); // held since before: no click on the button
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
    sign,
    done(name) { sign(); progress.done(name); draw(); },
    breath() {
      sign();
      if (document.hidden || performance.now() - painted < PAINT) return new Promise((ok) => { turns.push(ok); channel.port2.postMessage(0); });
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
      return new Promise((ok) => {
        come = (e) => {
          if (state === 'in') return;
          state = 'in';
          screen.hidden = true;
          enter.blur();
          if (e !== 'auto') try { canvas.requestPointerLock?.()?.catch?.(() => {}); } catch { /* refused: dragging still works */ }
          ok();
        };
        if (auto) { come('auto'); return; }
        state = 'ready';
        screen.classList.add('ready');
        text.textContent = failed.size ? 'Ready, but not complete' : 'Choose where to start';
        enter.hidden = false;
        if (failed.size) { trouble.show(`${list()} did not arrive, so something will be missing.`); enter.textContent = 'Start without it'; }
        say.textContent = failed.size ? '' : 'The campus is ready. Choose a stop to start from, or press Enter to start walking.';
        enter.focus({ preventScroll: true });
        enter.addEventListener('click', come);
      });
    },
  };
}
