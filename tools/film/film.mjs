// The film behind the start menu (public/menu/film/, played by the script in play.html): scenes of the game itself, stepped picture by picture, 24 a second of the
// game's own time, so everything moves evenly however long one picture takes. Drawn on an NVIDIA card (./browser.mjs refuses any other), written with ffmpeg.
//   npx vite build --outDir <dist>, serve it on <port>, then:  node tools/film/film.mjs <port> still all <folder>   three pictures of each scene, to judge the path
//                                                               node tools/film/film.mjs <port> film chapel,bend <folder>   <folder>/chapel.mp4 ...
// The scenes: ./shots.mjs. A new one also needs a line in SCENES in play.html. Test: node tools/test_menu_film.mjs
import { open, sleep } from './browser.mjs'; import fs from 'node:fs'; import { spawnSync } from 'node:child_process'; import { SHOTS } from './shots.mjs'; import { toLngLat } from '../../src/frame.js';
const [port, mode, which, S = 'film-out'] = process.argv.slice(2), FPS = 24, W = 1600, H = 900;
const HOOK = `(()=>{const raf=requestAnimationFrame.bind(window),pn=performance.now.bind(performance);let on=false,t=0,q=[];
window.requestAnimationFrame=f=>on?(q.push(f),q.length):raf(n=>{on?q.push(f):f(n)});performance.now=()=>on?t:pn();
window.__film={on(){t=pn();on=true},step(ms,grab){t+=ms;const l=q;q=[];for(const f of l)f(t);return grab?document.getElementById('view').toDataURL('image/jpeg',0.95):l.length}}})()`;
fs.mkdirSync(`${S}/shots`, { recursive: true });
for (const n of which === 'all' ? Object.keys(SHOTS) : which.split(',')) {
  const s = SHOTS[n], o = await open('film' + n, 'about:blank', W, H), bad = (m) => { console.log(n, 'FAILED', m, o.errs.slice(0, 3)); };
  try {
    await o.c('Page.enable'); await o.c('Page.addScriptToEvaluateOnNewDocument', { source: HOOK });
    let q = `quality=ultra&pixels=${W * H}&steady=0&fps=0&worker=0&dayrate=0&hour=${s.hour}&day=${s.day}&seed=${s.seed ?? 7}`;
    if (s.game) q += `&from=${s.game}`; else { const m = s.cam[0].map((v, i) => (v + s.cam[1][i]) / 2); const [lng, lat] = toLngLat(m[0], -m[2]); q += `&view=street&lng=${lng}&lat=${lat}&eye=3`; }
    await o.c('Page.navigate', { url: `http://127.0.0.1:${port}/play?${q}` });
    let ok = false; for (let i = 0; i < 300 && !ok; i++) { await sleep(500); ok = await o.ev(s.game ? "window.__sim?.loading===false" : "window.__sim?.loading===false&&window.__sim?.playing===true"); }
    if (!ok) { bad('never loaded'); continue; }
    if (s.game) { await o.ev("document.getElementById('menu-play').click()"); for (let i = 0; i < 60 && !(await o.ev('__sim.playing')); i++) await sleep(300); await sleep(1500); await o.ev("document.getElementById('hint')?.remove()"); }
    await o.ev(`(()=>{const S=__sim,T=S.THREE,c=S.camera,up=c.updateMatrixWorld.bind(c);window.__u=0;const p=S.player;
      for(const t of [S.close,S.streets?.tier])if(t?.tune)t.tune.rushMs=Infinity;
      const lin=${s.game ? 'null' : JSON.stringify(s.cam)},fn=${s.game ? s.cam : 'null'};
      c.updateMatrixWorld=(f)=>{const u=window.__u,k=fn?fn(u,p.position,p.yaw):lin[0].map((v,i)=>v+(lin[1][i]-v)*u);c.position.set(k[0],k[1],k[2]);c.up.set(0,1,0);c.lookAt(k[3],k[4],k[5]);if(c.fov!==${s.fov}){c.fov=${s.fov};c.updateProjectionMatrix()}up(f)};
      ${s.setup ?? ''} __film.on();window.__key=(l)=>{for(const k of l)window.dispatchEvent(new KeyboardEvent(k[0]==='+'?'keydown':'keyup',{code:k.slice(1),key:k.slice(1),bubbles:true}))}})()`);
    const lead = Math.round((s.lead ?? 3) * FPS), N = s.s * FPS, keys = Object.entries(s.keys ?? {}).map(([t, l]) => [Math.round(t * FPS), l]);
    await o.ev(`(()=>{const K=${JSON.stringify(keys)};for(let i=0;i<${lead};i++){for(const [t,l] of K)if(t===i)__key(l);__film.step(${1000 / FPS})}})()`);
    if (s.tram) { // (nothing is drawn while one waits)
      const [x, z, r] = s.tram; let k = 0, there = false;
      while (!there && k < 9000) { const g = await o.ev(`(()=>{const S=__sim,b=S.ctx.obstacles,K=b.KIND,R=S.renderer,w=R.render;let n=0,ok=false;R.render=()=>{};for(;n<120&&!ok;n++){__film.step(${1000 / FPS});for(let i=0;i<b.count;i++)if(b.kind[i]===K.train&&Math.hypot(b.x[i]-(${x}),b.z[i]-(${z}))<${r})ok=true}R.render=w;return ok?-n:n})()`); k += Math.abs(g); there = g <= 0; }
      console.log(n, there ? 'tram after' : 'NO tram in', (k / FPS).toFixed(0), 's'); await o.ev(`for(let i=0;i<12;i++)__film.step(${1000 / FPS})`);
    }
    const dir = `${S}/frames-${n}`; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
    const at = mode === 'still' ? new Set([0, N >> 1, N - 1]) : null;
    for (let i = 0; i < N; i++) { const g = !at || at.has(i); await o.ev(`window.__u=${i / (N - 1)}`); const r = await o.ev(`__film.step(${1000 / FPS},${g})`); if (g) fs.writeFileSync(`${dir}/${String(i).padStart(4, '0')}.jpg`, Buffer.from(String(r).split(',')[1] ?? '', 'base64')); }
    console.log(n, 'ok', fs.readdirSync(dir).length, 'pictures', o.errs.length ? o.errs.slice(0, 2) : '');
    if (mode === 'still') spawnSync('montage', [...fs.readdirSync(dir).map((f) => `${dir}/${f}`), '-tile', '3x', '-geometry', '800x450+4+4', `${S}/shots/${n}.jpg`]);
    else spawnSync('ffmpeg', ['-y', '-v', 'error', '-framerate', String(FPS), '-i', `${dir}/%04d.jpg`, '-c:v', 'libx264', '-vf', 'hqdn3d=1.5:1.5:4:4,scale=1440:-2:flags=lanczos', '-preset', 'veryslow', '-tune', 'film', '-crf', '30', '-pix_fmt', 'yuv420p', '-an', '-movflags', '+faststart', `${S}/${n}.mp4`]);
  } catch (e) { bad(e.message); } finally { o.stop(); }
}
process.exit(0);
