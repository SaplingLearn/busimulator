// Measuring harness for the static-world culling (src/culling.js).
//
//   node tools/measure_culling.cjs <port> <outdir>                  draw calls, triangles, screenshot
//                                                                    of each fixed viewpoint -> <outdir>/
//   node tools/measure_culling.cjs <port> <outdir> --occlusion      also render every viewpoint, a
//                                                                    scripted walk and a slow 360 turn
//                                                                    with occlusion on and off and diff
//                                                                    the two images pixel by pixel
//   node tools/measure_culling.cjs <port> <outdir> --timing         culling update() ms over 300 frames
//   node tools/measure_culling.cjs <port> --compare <dirA> <dirB>   pixel diff of same-named PNGs
//
// Needs a running dev server (npx vite --port <port>) and playwright (global install is fine).
// Software GL (swiftshader): fps means nothing, draw calls, triangles and CPU ms do.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

// lng, lat, yaw (0 north, + left), eye m, pitch deg
const VIEWS = [
  ['comm-bridge-east', 'view=street&lng=-71.1105&lat=42.35077&yaw=-90&eye=1.7&pitch=2'],
  ['comm-bridge-west', 'view=street&lng=-71.1105&lat=42.35077&yaw=90&eye=1.7&pitch=2'],
  ['comm-central-east', 'view=street&lng=-71.1062&lat=42.34992&yaw=-95&eye=1.7&pitch=2'],
  ['comm-central-west', 'view=street&lng=-71.1062&lat=42.34992&yaw=85&eye=1.7&pitch=2'],
  ['comm-east-east', 'view=street&lng=-71.1005&lat=42.34937&yaw=-100&eye=1.7&pitch=2'],
  ['comm-east-west', 'view=street&lng=-71.1005&lat=42.34937&yaw=80&eye=1.7&pitch=2'],
  ['marsh-north', 'view=street&lng=-71.10644&lat=42.3500&yaw=0&eye=1.7&pitch=4'],
  ['side-street', 'view=street&lng=-71.10358&lat=42.35005&yaw=-2&eye=1.7&pitch=2'],
  ['river-path', 'view=street&lng=-71.1008&lat=42.35478&yaw=-70&eye=1.7&pitch=2'],
  ['overview', 'view=street&lng=-71.1125&lat=42.3492&yaw=-70&eye=90&pitch=-18'],
  ['top', 'view=top'],
  // looking down at the street: what the ground and the street's close tier cost, by day and at 21:00
  ...[['sidewalk', '-71.103703&lat=42.349498'], ['crossing', '-71.106441&lat=42.350108'], ['plaza', '-71.106430&lat=42.350320']].flatMap(([name, at]) =>
    [-20, -60].flatMap((pitch) => [13, 21].map((hour) => [`${name}-down${-pitch}-${hour}h`, `view=street&lng=${at}&yaw=-80&eye=1.65&pitch=${pitch}&hour=${hour}`]))),
];
const COMMON = '&t=0';

const LAUNCH = { args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] };

async function openView(page, port, q) {
  await page.goto(`http://localhost:${port}/play.html?${q}${COMMON}${q.includes('hour=') ? '' : '&hour=13'}`);
  await page.waitForFunction(() => window.__sim && window.__sim.frame.calls > 0, null, { timeout: 180000 });
  // let a few frames go by (fixed views settle in one frame; culling with hysteresis in a few)
  await page.evaluate(() => new Promise((res) => { let n = 0; const f = () => (++n >= 6 ? res() : requestAnimationFrame(f)); requestAnimationFrame(f); }));
}

/** Render the scene now (same as the frame loop) and return the low-res target's pixels. */
const GRAB = () => {
  const s = window.__sim, r = s.renderer, t = s.target;
  s.systems.culling?.update?.(0, s.ctx);
  s.close?.update(0, s.camera); // the buildings' close tier lists its cells after the culling
  s.streets?.update(0, s.camera); // the street's too
  r.info.reset();
  r.setRenderTarget(t);
  r.render(s.scene, s.camera);
  const calls = r.info.render.calls, tris = r.info.render.triangles;
  // the target is multisampled and half float; read through a plain RGBA8 copy
  if (!window.__grabRT || window.__grabRT.width !== t.width || window.__grabRT.height !== t.height) {
    window.__grabRT = new s.THREE.WebGLRenderTarget(t.width, t.height);
    window.__grabScene = new s.THREE.Scene();
    window.__grabMat = new s.THREE.MeshBasicMaterial({ toneMapped: false, depthTest: false, depthWrite: false, fog: false });
    window.__grabScene.add(new s.THREE.Mesh(new s.THREE.PlaneGeometry(2, 2), window.__grabMat));
    window.__grabCam = new s.THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    window.__grabBuf = new Uint8Array(t.width * t.height * 4);
  }
  window.__grabMat.map = t.texture;
  r.setRenderTarget(window.__grabRT);
  r.render(window.__grabScene, window.__grabCam);
  r.readRenderTargetPixels(window.__grabRT, 0, 0, t.width, t.height, window.__grabBuf);
  r.setRenderTarget(null);
  return { calls, tris, w: t.width, h: t.height };
};

async function diffInPage(page, setA, setB) {
  // render with setA, keep pixels, render with setB, compare
  return page.evaluate(([a, b, grab]) => {
    const fn = new Function(`return (${grab})`)();
    const c = window.__sim.systems.culling;
    c.setOcclusion?.(a);
    for (let i = 0; i < 4; i++) fn(); // occlusion runs every few frames: settle
    const A = fn();
    const hidden = c.hiddenCount?.() ?? 0;
    const pa = window.__grabBuf.slice();
    c.setOcclusion?.(b);
    for (let i = 0; i < 4; i++) fn();
    const B = fn();
    const pb = window.__grabBuf;
    let n = 0, max = 0;
    for (let i = 0; i < pa.length; i++) { const d = Math.abs(pa[i] - pb[i]); if (d > 2) n++; if (d > max) max = d; }
    c.setOcclusion?.(true);
    return { on: A, off: B, diffChannels: n, maxDelta: max, hidden };
  }, [setA, setB, GRAB.toString()]);
}

async function compareDirs(port, dirA, dirB) {
  const browser = await chromium.launch(LAUNCH);
  const page = await browser.newPage();
  await page.goto(`http://localhost:${port}/play.html?nothing`).catch(() => {});
  const names = fs.readdirSync(dirA).filter((f) => f.endsWith('.png') && fs.existsSync(path.join(dirB, f)));
  for (const name of names) {
    const a = 'data:image/png;base64,' + fs.readFileSync(path.join(dirA, name)).toString('base64');
    const b = 'data:image/png;base64,' + fs.readFileSync(path.join(dirB, name)).toString('base64');
    const r = await page.evaluate(async ([a, b]) => {
      const load = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.src = src; });
      const [ia, ib] = await Promise.all([load(a), load(b)]);
      const cv = document.createElement('canvas');
      cv.width = ia.width; cv.height = ia.height;
      const g = cv.getContext('2d', { willReadFrequently: true });
      g.drawImage(ia, 0, 0); const da = g.getImageData(0, 0, cv.width, cv.height).data;
      g.drawImage(ib, 0, 0); const db = g.getImageData(0, 0, cv.width, cv.height).data;
      let px = 0, px8 = 0, max = 0, sum = 0;
      const out = g.createImageData(cv.width, cv.height);
      for (let i = 0; i < da.length; i += 4) {
        const d = Math.max(Math.abs(da[i] - db[i]), Math.abs(da[i + 1] - db[i + 1]), Math.abs(da[i + 2] - db[i + 2]));
        if (d > 2) px++;
        if (d > 8) px8++;
        sum += d; if (d > max) max = d;
        const v = Math.min(255, d * 8);
        out.data[i] = v; out.data[i + 1] = 0; out.data[i + 2] = 0; out.data[i + 3] = 255;
      }
      g.putImageData(out, 0, 0);
      return { px, px8, max, mean: sum / (da.length / 4), total: da.length / 4, img: cv.toDataURL('image/png') };
    }, [a, b]);
    fs.writeFileSync(path.join(dirB, name.replace('.png', '.diff.png')), Buffer.from(r.img.split(',')[1], 'base64'));
    console.log(`${name.padEnd(24)} pixels>2: ${String(r.px).padStart(6)} (${(100 * r.px / r.total).toFixed(3)}%)  >8: ${String(r.px8).padStart(6)}  max ${r.max}  mean ${r.mean.toFixed(4)}`);
  }
  await browser.close();
}

(async () => {
  const [port, outdir, ...rest] = process.argv.slice(2);
  if (outdir === '--compare') return compareDirs(port, rest[0], rest[1]);
  fs.mkdirSync(outdir, { recursive: true });
  const occl = rest.includes('--occlusion'), timing = rest.includes('--timing');
  const only = rest.find((r) => r.startsWith('--only='))?.slice(7).split(',');
  const extra = rest.find((r) => r.startsWith('--q='))?.slice(4) ?? '';
  const browser = await chromium.launch(LAUNCH);
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('[console]', m.type(), m.text()); });
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  const rows = [];
  for (const [name, q] of VIEWS) {
    if (only && !only.includes(name)) continue;
    await openView(page, port, q + extra);
    const f = await page.evaluate(() => ({ calls: window.__sim.frame.calls, tris: window.__sim.frame.triangles, stats: window.__sim.systems.culling?.stats?.() ?? '' }));
    await page.screenshot({ path: path.join(outdir, `${name}.png`) });
    let line = `${name.padEnd(20)} calls ${String(f.calls).padStart(4)}  tris ${String(f.tris).padStart(8)}  ${f.stats}`;
    if (occl) {
      const d = await diffInPage(page, true, false);
      line += `\n${''.padEnd(20)} occlusion on: ${d.on.calls}/${d.on.tris}  off: ${d.off.calls}/${d.off.tris}  hidden ${d.hidden}  diff channels ${d.diffChannels} (max ${d.maxDelta})`;
    }
    console.log(line);
    rows.push({ name, ...f });
  }
  if (occl) {
    // scripted walk along Comm Ave and a slow turn, comparing occlusion on/off at every step
    await openView(page, port, 'view=none');
    const res = await page.evaluate(async (grab) => {
      const fn = new Function(`return (${grab})`)();
      const s = window.__sim, c = s.systems.culling, cam = s.camera, ctx = s.ctx;
      const out = { steps: 0, bad: 0, worst: 0, hiddenMax: 0, notes: [] };
      const vp = new s.THREE.Matrix4();
      const place = (x, z, yaw, y = 1.7) => {
        cam.position.set(x, y, z);
        cam.lookAt(x - Math.sin(yaw) * 10, y, z - Math.cos(yaw) * 10);
        cam.updateMatrixWorld();
        ctx.frustum.setFromProjectionMatrix(vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
        ctx.focus.copy(cam.position).setY(0);
      };
      // freeze the player-follow camera: stop the loop from moving the camera by disabling player update
      s.player.update = () => {};
      const run = (x, z, yaw) => {
        place(x, z, yaw);
        c.setOcclusion(true);
        for (let i = 0; i < 3; i++) fn();
        fn(); const pa = window.__grabBuf.slice();
        const hidden = c.hiddenCount?.() ?? 0;
        c.setOcclusion(false);
        fn(); const pb = window.__grabBuf;
        let n = 0;
        for (let i = 0; i < pa.length; i++) if (Math.abs(pa[i] - pb[i]) > 2) n++;
        out.steps++;
        if (n > 0) { out.bad++; out.notes.push(`${x.toFixed(0)},${z.toFixed(0)},${(yaw * 180 / Math.PI).toFixed(0)}: ${n}`); }
        out.worst = Math.max(out.worst, n);
        out.hiddenMax = Math.max(out.hiddenMax, hidden);
      };
      // walk: Comm Ave centre line (from the transit layout) every 40 m, looking along it both ways
      const L = s.transit.layout, q = {};
      for (let ch = 20; ch < L.length; ch += 40) {
        L.at(ch, q);
        const yawE = Math.atan2(-q.tx, -q.tz);
        const ox = (q.ox / (q.h || 1)) * (q.h + 9), oz = (q.oz / (q.h || 1)) * (q.h + 9); // on the roadway
        run(q.x + ox, q.z + oz, yawE);
        run(q.x + ox, q.z + oz, yawE + Math.PI);
      }
      // slow 360 turn at Marsh Plaza and at the BU Bridge, 10 degree steps
      for (const [x, z] of [[87, 0], [-246, -86], [575, 70]]) { // Marsh Plaza, BU Bridge, Comm Ave east
        for (let a = 0; a < 360; a += 10) run(x, z, a * Math.PI / 180);
      }
      c.setOcclusion(true);
      out.notes = out.notes.slice(0, 20);
      return out;
    }, GRAB.toString());
    console.log('walk + turn:', JSON.stringify(res));
  }
  if (timing) {
    await openView(page, port, VIEWS[2][1]);
    const t = await page.evaluate(() => window.__sim.systems.culling?.timing?.() ?? null);
    console.log('culling update timing:', JSON.stringify(t));
  }
  fs.writeFileSync(path.join(outdir, 'numbers.json'), JSON.stringify(rows, null, 1));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
