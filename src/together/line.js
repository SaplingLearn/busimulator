// The line to the little server (server/together/, ./where.js): a WebSocket that is opened again when it breaks.
//
//   openLine(address)({ hello, got, up, down }) -> { send(bytes), busy, close(), rest(), wake() }
//     hello() -> bytes     the first thing said over every new line (the code of the group is in there, never in the address)
//     got(bytes)           what comes        up(): it is open        down(final): it is not; final: it does not try again
//     busy                 what was sent is still waiting here: only what matters is to be sent on top of it
//     rest(), wake()       shut it for now (the window has been hidden for long), and open it again
//
// Tried again after 2, 5, 15 and 60 s, then given up; a line that has held for a minute starts anew. A "ping" every 25 s, which the server answers in its sleep: a line on which nothing has come
// for 60 s is dead. No timer runs before it is opened and none after it is closed.
export const LINE = { again: [2, 5, 15, 60], held: 60, ping: 25, dead: 60, stuck: 200 }; // s; bytes

export const openLine = (address, { Socket = globalThis.WebSocket, later = setTimeout, never = clearTimeout, now = () => performance.now() / 1000 } = {}) => ({ hello, got, up, down }) => {
  let ws = null, shut = false, tries = 0, timer = null, since = 0, heard = 0, resting = false;
  const clear = () => { never(timer); timer = null; };
  function drop(s) { if (!s) return; s.onopen = s.onmessage = s.onclose = s.onerror = null; try { s.close(); } catch { /* it never was one */ } }
  function open() {
    clear(); if (shut || resting) return;
    let s; try { s = new Socket(`${address}/v1/join`); } catch { lost(null); return; }
    ws = s; s.binaryType = 'arraybuffer'; heard = now(); timer = later(() => lost(s), 20000); // (one that neither opens nor fails)
    s.onopen = () => { if (ws !== s) return; since = heard = now(); up(); s.send(hello()); clear(); timer = later(beat, LINE.ping * 1000); };
    s.onmessage = ({ data }) => { if (ws !== s) return; heard = now(); if (typeof data !== 'string') got(new Uint8Array(data)); };
    s.onclose = s.onerror = () => lost(s);
  }
  function beat() { const s = ws; if (!s) return; if (now() - heard > LINE.dead) { lost(s); return; } try { s.send('ping'); } catch { lost(s); return; } timer = later(beat, LINE.ping * 1000); }
  function lost(s) {
    if (shut || resting || s !== ws) return;
    if (s && since && now() - since > LINE.held) tries = 0;
    drop(s); ws = null; since = 0; clear();
    if (tries >= LINE.again.length) { shut = true; down(true); return; }
    timer = later(open, LINE.again[tries++] * 1000); down(false);
  }
  open();
  return {
    send(bytes) { if (ws?.readyState === 1) ws.send(bytes); },
    get busy() { return !!ws && (ws.readyState !== 1 || ws.bufferedAmount > LINE.stuck); },
    close() { shut = true; clear(); drop(ws); ws = null; },
    rest() { resting = true; clear(); drop(ws); ws = null; },
    /** Somebody looks again: at once, not when the next try is due. */
    wake() { if (shut) return; if (resting) { resting = false; tries = 0; open(); } else if (!ws && timer) { tries = Math.max(0, tries - 1); open(); } else if (ws && (ws.readyState > 1 || now() - heard > LINE.dead)) { drop(ws); ws = null; tries = 0; down(false); open(); } }, // (a phone has let it die meanwhile)
  };
};
