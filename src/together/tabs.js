// Two tabs of one browser walk together, without a server: for the development server (?together=tabs, ./where.js) and the tests. The tab that holds the lock runs the room for all of them.
// The same interface as ./line.js.
//
//   openTabs({ hello, got, up, down }) -> { send(bytes), busy, close(), rest(), wake() }
import { createRooms } from './room.js';

const NAME = 'busimulator-together';

export function openTabs({ hello, got, up, down }, { Channel = BroadcastChannel, locks = navigator.locks } = {}) {
  const me = globalThis.crypto.randomUUID(), channel = new Channel(NAME); let rooms = null, shut = false, letGo = null, resting = false;
  const inbox = (to, bytes) => { if (to === me) { if (!shut) queueMicrotask(() => { if (!shut) got(bytes); }); } else channel.postMessage({ to, bytes }); };
  const toRoom = (from, bytes) => { if (bytes) rooms.message(from, bytes); else rooms.leave(from); };
  const send = (bytes) => { if (rooms) toRoom(me, bytes); else channel.postMessage({ room: true, from: me, bytes }); };
  const join = () => { if (shut || resting) return; up(); send(hello()); };
  channel.onmessage = ({ data }) => { if (shut) return; if (data.to === me) { if (!resting) got(data.bytes); } else if (data.room && rooms) toRoom(data.from, data.bytes); else if (data.again && !rooms) { down(false); join(); } };
  locks.request(NAME, () => new Promise((ok) => { // (now, or when the tab that had it goes)
    if (shut) { ok(); return; }
    letGo = ok; rooms = createRooms({ send: inbox, close: () => {} }); channel.postMessage({ again: true }); down(false); join();
  }));
  setTimeout(() => { if (!rooms) join(); }, 150);
  const close = () => { if (shut) return; send(null); shut = true; letGo?.(); channel.close(); };
  globalThis.addEventListener?.('pagehide', close);
  return { send, get busy() { return false; }, close, rest() { resting = true; send(null); }, wake() { if (!resting) return; resting = false; join(); } };
}
