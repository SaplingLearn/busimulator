// Stand-ins for what Cloudflare gives a Worker and a Durable Object, as far as server/together/ asks for it: enough to run the very same files under node (tools/together_serve.mjs,
// tools/test_together_server.mjs). They do not prove Cloudflare's own runtime: falling asleep by itself, waking up, its limits and its bill (docs/together.md).
//
//   const cloud = createCloud({ env }) -> { fetch(request) -> answer, sleep(), object, sockets }
//     an answer of 101 has .webSocket: the browser's end, { on(what, fn), send(data), close(code) }      sleep(): the object forgets everything, its lines stay
import { Campus } from '../server/together/campus.js';
import worker from '../server/together/worker.js';

/** As the Worker's own: it may say 101, and carry a socket. All else is node's. */
class Answer extends Response { constructor(body = null, { status = 200, webSocket = null, ...rest } = {}) { super(body, { status: status === 101 ? 200 : status, ...rest }); if (status === 101) Object.defineProperty(this, 'status', { value: 101 }); this.webSocket = webSocket; } }
globalThis.Response = Answer;

class End { // one end of a line
  constructor() { this.other = null; this.heard = new Map(); this.kept = null; this.shut = false; this.readyState = 1; }
  on(what, fn) { this.heard.set(what, fn); }
  send(data) { if (this.shut) throw new Error('the line is shut'); this.other.take(data); }
  take(data) { this.heard.get('message')?.(typeof data === 'string' ? data : data.slice().buffer); }
  close(code = 1000) { if (code !== 1000 && !(code >= 3000 && code < 5000) && code !== 1008) throw new Error(`nobody may close with ${code}`); if (this.shut) return; this.shut = this.other.shut = true; this.readyState = this.other.readyState = 3; this.other.heard.get('close')?.(code); this.heard.get('mine')?.(code); }
  serializeAttachment(v) { const long = JSON.stringify(v)?.length ?? 0; if (long > 2048) throw new Error(`${long} bytes are too many to keep`); this.kept = structuredClone(v); }
  deserializeAttachment() { return structuredClone(this.kept); }
}
globalThis.WebSocketPair = class { constructor() { this[0] = new End(); this[1] = new End(); this[0].other = this[1]; this[1].other = this[0]; } };

export function createCloud({ env = {} } = {}) {
  const sockets = new Set(); let object = null, stored = 0;
  const ctx = { storage: new Proxy({}, { get() { stored++; throw new Error('nothing is stored'); } }), getWebSockets: () => [...sockets], setWebSocketAutoResponse() {},
    acceptWebSocket(ws) { sockets.add(ws); ws.on('message', (data) => object.webSocketMessage(ws, data)); ws.on('close', (code) => { sockets.delete(ws); object.webSocketClose(ws, code, '', true); }); ws.on('mine', () => sockets.delete(ws)); } };
  const all = { OPEN: '1', ORIGINS: 'http://localhost', ...env }, hints = [];
  all.CAMPUS = { idFromName: (name) => name, get: (id, more) => { hints.push([id, more]); return { fetch: (r) => (object ??= new Campus(ctx, all)).fetch(r) }; } };
  return { fetch: (request) => worker.fetch(request, all), sleep() { object = new Campus(ctx, all); }, get object() { return object; }, sockets, env: all, hints, get stored() { return stored; } };
}
