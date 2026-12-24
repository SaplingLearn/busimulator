// ?bench=1: the game measures itself, for real computers and phones. Once everything is loaded the
// camera looks round the busiest places at every quality preset; then a table and a button that copies it.
//
// For each view: milliseconds from picture to picture (average, the worst one, and how many were longer
// than 1/30 s), the processor's own work for a frame, and the graphics card's where the browser tells it
// (EXT_disjoint_timer_query_webgl2: Chrome on a computer, not on most phones). The screen's own rate
// limits the first number: 16.7 ms at 60 Hz means "as fast as the screen", then the other two tell more.
// ?bench=high,low takes only these presets. Loaded only when asked for (src/main.js).

const SETTLE_S = 1.2, LOOK_S = 2.5, TURN = 50; // seconds before and while measuring; degrees turned meanwhile
export const BENCH_VIEWS = [ // name, lng, lat, yaw, eye m, pitch, hour: those of tools/measure_load.cjs
  ['Kenmore 18:00', -71.0955, 42.34885, 90, 1.7, 2, 18],
  ['BU Bridge 17:30', -71.1105, 42.35077, -90, 1.7, 2, 17.5],
  ['Packard\'s Corner 17:30', -71.1262, 42.35185, -90, 1.7, 2, 17.5],
  ['Marsh Plaza 13:00', -71.1062, 42.34992, -95, 1.7, 2, 13],
  ['Marsh Plaza 21:00', -71.1062, 42.34992, -95, 1.65, -12, 21],
  ['from 90 m up', -71.1125, 42.3492, -70, 90, -18, 13],
];

/** @param game { renderer, frame, clock, presets, quality, setQuality(name), place(lng, lat, yaw, eye, pitch), target(), chosen } */
export function createBench(game, only = '') {
  const { renderer, frame, clock } = game, gl = renderer.getContext();
  const wanted = only.split(',').filter((n) => game.presets.includes(n)), presets = wanted.length ? wanted : game.presets, before = game.quality();
  const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2'), waiting = [], rows = [];
  const panel = document.createElement('div'), text = document.createElement('pre'), copy = document.createElement('button');
  panel.style.cssText = 'position:fixed;left:8px;right:8px;top:8px;max-width:760px;max-height:80vh;overflow:auto;z-index:50;padding:10px 12px;border-radius:8px;background:rgba(20,22,26,.86);color:#f2f0ea;font:12px/1.45 ui-monospace,Menlo,Consolas,monospace';
  text.style.cssText = 'margin:0;white-space:pre;overflow:auto;font:inherit';
  copy.style.cssText = 'margin-top:8px;padding:8px 14px;font:inherit;border:0;border-radius:6px;background:#f2f0ea;color:#17191d;cursor:pointer';
  copy.textContent = 'Copy result';
  panel.append(text); document.body.append(panel);
  copy.onclick = async () => {
    try { await navigator.clipboard.writeText(text.textContent); } catch { // no permission, or no https
      getSelection().selectAllChildren(text); document.execCommand('copy');
    }
    copy.textContent = 'Copied'; setTimeout(() => { copy.textContent = 'Copy result'; }, 1500);
  };

  let p = 0, v = -1, t = 0, last = 0, began = 0, cur = null, open = null, hidden = false;
  document.addEventListener('visibilitychange', () => { if (document.hidden) hidden = true; });
  function next() {
    if (++v >= BENCH_VIEWS.length) { v = 0; p++; }
    if (p >= presets.length) { finish(); return; }
    if (v === 0) game.setQuality(presets[p]);
    const target = game.target();
    cur = { preset: presets[p], view: BENCH_VIEWS[v][0], n: 0, sum: 0, worst: 0, slow: 0, cpu: 0, gpu: 0, gpuN: 0, calls: 0, tris: 0, size: `${target.width}x${target.height}` };
    rows.push(cur);
    clock.setHours(BENCH_VIEWS[v][6]);
    t = 0;
    text.textContent = `Measuring ${cur.preset}, ${cur.view} (${rows.length} of ${presets.length * BENCH_VIEWS.length}). Leave this page in front.`;
  }
  const num = (x, w, d = 1) => (Number.isFinite(x) ? x.toFixed(d) : '-').padStart(w);
  function finish() {
    cur = null;
    bench.done = true;
    const info = gl.getExtension('WEBGL_debug_renderer_info'), gpu = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    const lines = [`BU campus simulator, frame times in ms, ${new Date().toISOString().slice(0, 16)}`, `graphics: ${gpu}`, `browser: ${navigator.userAgent}`,
      `window ${innerWidth}x${innerHeight}, ${devicePixelRatio} device pixels to one, ${navigator.hardwareConcurrency ?? '?'} cores, many draws in one call: ${gl.getExtension('WEBGL_multi_draw') ? 'yes' : 'NO'}`];
    lines.push(`quality when it was loaded: ${game.chosen}`);
    if (hidden) lines.push('NOT VALID: the page was hidden while it measured');
    lines.push('', `${'preset'.padEnd(8)}${'view'.padEnd(25)}average  worst  >33 ms    fps   work  graphics  calls  triangles  size`);
    for (const r of rows) lines.push(`${r.preset.padEnd(8)}${r.view.padEnd(25)}${num(r.sum / r.n, 7)}${num(r.worst, 7)}${num(r.slow, 8, 0)}${num((1000 * r.n) / r.sum, 7, 0)}${num(r.cpu / r.n, 7)}${num(r.gpuN ? r.gpu / r.gpuN : NaN, 10)}${num(r.calls / r.n, 7, 0)}${num(r.tris / r.n, 11, 0)}  ${r.size}`);
    text.textContent = lines.join('\n');
    panel.append(copy);
    game.setQuality(before);
    bench.rows = rows;
  }

  const bench = {
    done: false,
    /** In place of the player's camera, every frame. */
    camera(now) {
      if (!cur) { if (bench.done) return false; next(); last = now; }
      const ms = now - last, b = BENCH_VIEWS[v]; last = now; t += Math.min(ms, 250) / 1000;
      const on = t >= SETTLE_S;
      if (on && bench.counts) {
        cur.n++; cur.sum += ms; cur.worst = Math.max(cur.worst, ms); if (ms > 34) cur.slow++;
        cur.cpu += bench.work; cur.calls += frame.calls; cur.tris += frame.triangles;
      }
      bench.counts = on; // the frame that begins now is the first one that counts
      if (t > SETTLE_S + LOOK_S && cur.n > 5) { bench.counts = false; next(); if (!cur) return false; }
      game.place(b[1], b[2], b[3] + TURN * (Math.min(1, Math.max(0, (t - SETTLE_S) / LOOK_S)) - 0.5), b[4], b[5]);
      return true;
    },
    counts: false, work: 0,
    begin(now) { began = now; },
    beforeDraw() {
      for (let i = waiting.length - 1; i >= 0; i--) {
        const [q, row] = waiting[i];
        if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) continue;
        if (!gl.getParameter(timer.GPU_DISJOINT_EXT)) { row.gpu += gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; row.gpuN++; }
        gl.deleteQuery(q); waiting.splice(i, 1);
      }
      if (timer && cur && bench.counts && waiting.length < 8) { open = gl.createQuery(); gl.beginQuery(timer.TIME_ELAPSED_EXT, open); }
    },
    afterDraw() {
      if (open) { gl.endQuery(timer.TIME_ELAPSED_EXT); waiting.push([open, cur]); open = null; }
      bench.work = performance.now() - began;
    },
  };
  return bench;
}
