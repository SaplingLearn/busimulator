#!/usr/bin/env node
// The little server for walking together, on this computer only, without wrangler: node tools/together_serve.mjs [port 8787] [origin ...]
// Then open the development server with ?together=ws://localhost:8787 (docs/together.md). Only 127.0.0.1 can reach it, and nothing goes out.
//
// Plain node: http, its "upgrade", and the frames of a WebSocket by hand. Behind them run the very files that would be published, server/together/worker.js and campus.js, with the stand-ins of
// ./together_cloud.mjs. Origins: any page of localhost and 127.0.0.1, unless others are named.
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { createCloud } from './together_cloud.mjs';

const MOST = 4096; // bytes of a frame: more is no message of ours
/** One frame to the browser. */
function frame(op, data) { const n = data.length, head = n < 126 ? Buffer.from([0x80 | op, n]) : Buffer.from([0x80 | op, 126, n >> 8, n & 255]); return Buffer.concat([head, data]); }
/** What comes from the browser: whole frames out of bytes that come as they like. on(op, data, last); false: shut it. */
export function reader(on) {
  let rest = Buffer.alloc(0);
  return (chunk) => {
    rest = Buffer.concat([rest, chunk]);
    while (rest.length >= 2) {
      const op = rest[0] & 15, last = (rest[0] & 128) !== 0; let n = rest[1] & 127, at = 2; if (!(rest[1] & 128) || rest[0] & 112 || n === 127) return false; // (a browser always masks)
      if (n === 126) { if (rest.length < 4) return true; n = rest.readUInt16BE(2); at = 4; } if (n > MOST) return false; if (rest.length < at + 4 + n) return true;
      const mask = rest.subarray(at, at + 4), data = Buffer.from(rest.subarray(at + 4, at + 4 + n)); for (let i = 0; i < n; i++) data[i] ^= mask[i & 3];
      rest = rest.subarray(at + 4 + n); if (on(op, data, last) === false) return false;
    }
    return true;
  };
}

export function serve({ port = 8787, origins = null, env = {} } = {}) {
  const cloud = createCloud({ env: { ...env, ORIGINS: origins?.join() ?? '' } }), local = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/, lines = new Set(); let inn = 0, out = 0;
  const ask = (req) => { const headers = new Headers(); for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v); if (!origins && local.test(headers.get('origin') ?? '')) cloud.env.ORIGINS = headers.get('origin'); return cloud.fetch({ url: `http://localhost${req.url}`, method: req.method, headers }); };
  const server = createServer(async (req, res) => { const a = await ask(req); res.writeHead(a.status === 101 ? 400 : a.status, Object.fromEntries(a.headers)); res.end(await a.text()); });
  server.on('upgrade', async (req, socket) => {
    socket.on('error', () => socket.destroy()); socket.setNoDelay(true);
    const a = await ask(req), key = req.headers['sec-websocket-key'], end = a.webSocket;
    if (a.status !== 101 || !key) { socket.end(`HTTP/1.1 ${a.status === 101 ? 400 : a.status} No\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`); return; }
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${createHash('sha1').update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64')}\r\n\r\n`);
    lines.add(socket); let over = false;
    const shut = (code) => { if (over) return; over = true; lines.delete(socket); if (!socket.destroyed) socket.end(frame(8, Buffer.from([code >> 8, code & 255]))); };
    end.on('message', (data) => { if (over) return; out++; socket.write(typeof data === 'string' ? frame(1, Buffer.from(data)) : frame(2, Buffer.from(data))); });
    end.on('close', shut); // (the server has shut it)
    const gone = () => { if (over) return; over = true; lines.delete(socket); try { end.close(1000); } catch { /* it was */ } };
    let parts = [], kind = 0;
    const take = reader((op, data, last) => {
      if (over) return false; if (op === 8) { shut(1000); try { end.close(1000); } catch { /* it was */ } return false; } if (op === 9) { socket.write(frame(10, data)); return true; } if (op === 10) return true; if (op > 2) return false;
      if (op) { kind = op; parts = []; } parts.push(data); if (!last) return parts.length < 8; inn++; const all = Buffer.concat(parts); parts = [];
      try { end.send(kind === 1 ? all.toString('utf8') : new Uint8Array(all)); } catch { return false; } return true;
    });
    socket.on('data', (chunk) => { if (!take(chunk)) { gone(); socket.destroy(); } }); socket.on('close', gone); socket.on('end', gone);
  });
  return new Promise((ok, no) => { server.once('error', no); server.listen(port, '127.0.0.1', () => ok({ cloud, port: server.address().port, get lines() { return lines.size; }, get counted() { return { in: inn, out }; }, stop: () => new Promise((done) => { for (const s of lines) s.destroy(); server.close(done); server.closeAllConnections?.(); }) })); });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.argv[2]) || 8787, origins = process.argv.slice(3), s = await serve({ port, origins: origins.length ? origins : null });
  console.log(`walking together: ws://localhost:${s.port}  (only this computer; open the game with ?together=ws://localhost:${s.port})`);
}
