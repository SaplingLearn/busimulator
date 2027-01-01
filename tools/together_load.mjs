#!/usr/bin/env node
// Many who walk together at once, against the little server of this computer (tools/together_serve.mjs): how many messages, how late, how much memory and how much of a processor.
//   node tools/together_load.mjs [walkers 100] [minutes 5]      groups of four; each walks, runs and rides as a player does, says something now and then, and a few leave and come back
// It does not say what Cloudflare's own server does (docs/together.md), only what one asks of it: the messages in are what is paid for.
import { fork } from 'node:child_process';
import { createKnots } from '../src/together/smooth.js';
import { KIND, newCode, read, WRAP, write } from '../src/together/wire.js';
import { onBike, onFoot, rng } from './together_walks.mjs';

if (process.argv[2] === 'server') {
  const { serve } = await import('./together_serve.mjs'), s = await serve({ port: 0 }); let was = process.cpuUsage(), at = performance.now(); process.send({ port: s.port });
  setInterval(() => { const c = process.cpuUsage(was), t = performance.now(); process.send({ rss: process.memoryUsage().rss / 1e6, heap: process.memoryUsage().heapUsed / 1e6, cpu: (c.user + c.system) / 10 / (t - at), ...s.counted, lines: s.lines }); was = process.cpuUsage(); at = t; }, 5000); process.on('disconnect', () => process.exit(0));
} else {
  const N = Number(process.argv[2]) || 100, minutes = Number(process.argv[3]) || 5, server = fork(new URL(import.meta.url).pathname, ['server']), seen = []; const port = await new Promise((ok) => server.once('message', (m) => ok(m.port))); server.on('message', (m) => seen.push(m));
  const late = [], all = []; let sent = 0, got = 0, states = 0, wrong = 0, shut = 0; const r = rng(4), LOOK = { who: 3, on: Array.from({ length: 9 }, () => [0, 0]), bike: [4, 0] }, T = () => performance.now() / 1000;
  class Walker {
    constructor(i, code) { Object.assign(this, { i, code, knots: createKnots(), me: { x: 0, y: 0, z: 0, h: 0, mode: 0, pose: 0, cut: false, away: false }, self: i + 1, n: -1, speaks: 3 + r() * 30 }); this.walk = i % 3 === 2 ? onBike(i + 1) : onFoot(i + 1, i % 2 ? 1.6 : 4.5, { within: 60 }); this.open(); }
    open() { const ws = this.ws = new WebSocket(`ws://127.0.0.1:${port}/v1/join`, { headers: { origin: 'http://localhost:1' } }); ws.binaryType = 'arraybuffer'; ws.onopen = () => { ws.send(write.hello({ code: this.code, self: this.self, version: 1, look: LOOK, day: 3, hours: 13, rate: 0 })); sent++; }; ws.onclose = () => { if (this.ws === ws) shut++; }; ws.onerror = () => {};
      ws.onmessage = ({ data }) => { got++; const m = read(new Uint8Array(data)); if (!m) { wrong++; return; } if (m.kind === KIND.you) this.n = m.n; if (m.kind === KIND.moves) { states++; let d = (T() - m.t) % WRAP; if (d < 0) d += WRAP; if (d < 60) late.push(d * 1000); } }; }
    step(dt, now) { const s = this.walk(dt) ?? this.walk; Object.assign(this.me, { x: s.x, y: s.y ?? 0, z: s.z, h: s.h, mode: this.i % 3 === 2 ? 1 : 0 }); if (this.n < 0 || this.ws.readyState !== 1) return; const k = this.knots.step(now, this.me, false); if (k) { this.ws.send(write.state(k)); sent++; } if ((this.speaks -= dt) < 0) { this.speaks = 15 + r() * 40; this.ws.send(write.say(Math.floor(r() * 8))); sent++; } }
  }
  for (let g = 0; g * 4 < N; g++) { const code = newCode(); for (let k = 0; k < 4 && g * 4 + k < N; k++) all.push(new Walker(g * 4 + k, code)); await new Promise((ok) => setTimeout(ok, 20)); }
  const began = T(); let was = began, left = 0, next = began + 10; await new Promise((ok) => { const timer = setInterval(() => { const now = T(), dt = Math.min(0.1, now - was); was = now; for (const w of all) w.step(dt, now); if (now > next) { next = now + 10; const w = all[Math.floor(r() * all.length)], old = w.ws; w.ws = null; old.close(); w.n = -1; w.knots.again(); left++; w.open(); } if (now - began > minutes * 60) { clearInterval(timer); ok(); } }, 16); });
  const secs = T() - began, q = (u) => late.sort((a, b) => a - b)[Math.floor((late.length - 1) * u)], last = seen.at(-1) ?? {}, first = seen[1] ?? seen[0] ?? {};
  console.log(`${all.length} walkers in ${Math.ceil(N / 4)} groups, ${(secs / 60).toFixed(1)} minutes, ${left} left and came back`); console.log(`  in: ${(sent / secs / all.length).toFixed(2)} messages a second from each, ${(sent / secs).toFixed(0)} altogether; out: ${(got / secs).toFixed(0)}`);
  console.log(`  on the way: ${q(0.5).toFixed(0)} ms in the middle, ${q(0.99).toFixed(0)} ms in 99 %, ${q(1).toFixed(0)} ms at most, of ${states} places`); console.log(`  the server: ${seen.length ? (seen.reduce((a, s) => a + s.cpu, 0) / seen.length).toFixed(1) : '?'} % of a processor, ${first.rss?.toFixed(0)} MB at first, ${last.rss?.toFixed(0)} MB at the end (${first.heap?.toFixed(1)}, ${last.heap?.toFixed(1)} of them in use), ${last.lines} lines`); console.log(`  not understood: ${wrong}, lines shut by the server: ${shut}`);
  server.disconnect(); process.exit(wrong || shut ? 1 : 0);
}
