// All groups of those who walk together, in one Durable Object of Cloudflare's (docs/together.md). What a group is and who is told what: src/together/room.js, the same as in the tests.
//
// It may fall asleep between two messages and forget everything but the lines themselves: what is to be known of each hangs on its line (serializeAttachment), and the constructor puts
// the groups together again. So there is no timer in here, nothing is stored and nothing is written down. No import of Cloudflare's own modules either: node can load it
// (tools/test_together_server.mjs, tools/together_serve.mjs).
import { createRooms } from '../../src/together/room.js';
import { LONGEST } from '../../src/together/wire.js';

export const CAMPUS = {
  lines: 120,                  // at once: then it is full
  wrong: 40,                   // messages nobody here can have sent, and a line is shut
  dumb: 3,                     // ... and so many before the first word that is right
  hello: 20,                   // s a line may say nothing at all, before others make it go
};
const SHUT = { fine: 1000, wrong: 1008 };

export class Campus {
  constructor(ctx, env) {
    this.ctx = ctx; this.env = env; this.lines = new Map(); this.keys = new Map(); this.next = 1; // key -> socket; socket -> { key, wrong, came }
    this.rooms = createRooms({ now: () => Date.now(), send: (key, bytes) => this.send(key, bytes), close: (key) => this.shut(key, SHUT.fine) });
    if (typeof WebSocketRequestResponsePair !== 'undefined') ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); // (answered without waking anything up)
    for (const ws of ctx.getWebSockets()) { const kept = ws.deserializeAttachment(), key = this.know(ws, kept?.wrong ?? 0, kept?.came ?? Date.now()); if (kept?.who) this.rooms.restore(key, kept.who); }
  }

  know(ws, wrong = 0, came = Date.now()) { const key = this.next++; this.lines.set(key, ws); this.keys.set(ws, { key, wrong, came }); return key; }
  send(key, bytes) { const ws = this.lines.get(key); if (ws) try { ws.send(bytes); } catch { /* it has just gone: webSocketClose() comes */ } }
  /** The line is done with, whoever shut it. */
  forget(ws) { const k = this.keys.get(ws); if (!k) return; const mates = this.rooms.mates(k.key); this.keys.delete(ws); this.lines.delete(k.key); if (this.rooms.leave(k.key)) this.keep(mates); }
  shut(key, code) { const ws = this.lines.get(key); if (!ws) return; try { ws.close(code); } catch { /* gone already */ } this.forget(ws); }
  /** What is to be known after a sleep, on the lines themselves. */
  keep(keys) { for (const key of keys) { const ws = this.lines.get(key), k = ws && this.keys.get(ws); if (k) try { ws.serializeAttachment({ who: this.rooms.keep(key), wrong: k.wrong, came: k.came }); } catch { /* gone */ } } }

  async fetch() {
    if (this.lines.size >= CAMPUS.lines) { this.rooms.sweep(); const T = Date.now(); for (const [ws, k] of [...this.keys]) if (!this.rooms.has(k.key) && T - k.came > CAMPUS.hello * 1000) this.shut(k.key, SHUT.wrong); } // who has gone silent, in any group, and who came and never said a word
    if (this.lines.size >= CAMPUS.lines) return new Response('full', { status: 503 });
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server); this.know(server); server.serializeAttachment({ who: null, wrong: 0, came: this.keys.get(server).came });
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(ws, message) {
    if (message === 'ping') { this.reply(ws); return; } // (where nobody answers it before)
    if (!this.keys.has(ws)) this.know(ws);
    const k = this.keys.get(ws), inside = this.rooms.has(k.key);
    const fine = typeof message !== 'string' && message.byteLength <= LONGEST && this.rooms.message(k.key, new Uint8Array(message));
    if (!this.keys.has(ws)) return; // (it has been shut meanwhile: full, or another version)
    if (!fine) { k.wrong++; if (typeof message === 'string' || message.byteLength > LONGEST || k.wrong >= (inside ? CAMPUS.wrong : CAMPUS.dumb)) this.shut(k.key, SHUT.wrong); return; }
    this.keep(!inside || new Uint8Array(message)[0] !== 2 ? this.rooms.mates(k.key) : [k.key]); // a place: his own; the hour, or somebody new: everybody's
  }
  reply(ws) { try { ws.send('pong'); } catch { /* gone */ } }
  webSocketClose(ws, code) { this.forget(ws); try { ws.close(code === 1005 || code === 1006 ? SHUT.fine : code); } catch { /* it is shut */ } }
  webSocketError(ws) { this.forget(ws); }
}
