// A large buffer goes to the graphics card in pieces, over several pictures. gl.bufferData() copies the whole array before it
// returns: 26 MB of walls are 30 to 50 ms in which the page does nothing else (15 ms twice on a MacBook M4, 1 January 2027).
//
//   const pieces = sendPieces(gl)   from now on what is over LEAST bytes is only made room for
//   pieces.send(bytes)              the next ones, up to so many bytes; returns how many went
//   pieces.waiting                  bytes still to go: until it is 0 nothing that was sent meanwhile may be shown
//   pieces.stop()                   sends what is left and gives the context its own functions back
//
// Only for pictures nobody sees (holdBack() in src/main.js). The array stays here until its last piece is gone, whoever lets go of it (src/let-go.js).
const LEAST = 6e6, PIECE = 4e6;
/** @param {WebGL2RenderingContext} gl */
export function sendPieces(gl, { least = LEAST, piece = PIECE } = {}) {
  const own = { bindBuffer: gl.bindBuffer, bufferData: gl.bufferData, bufferSubData: gl.bufferSubData, deleteBuffer: gl.deleteBuffer }, bound = new Map(), queue = [];
  let waiting = 0;
  const forget = (i) => { waiting -= queue[i].bytes.byteLength - queue[i].at; queue.splice(i, 1); };
  const find = (buffer) => queue.findIndex((q) => q.buffer === buffer);
  function one(q) { // its next piece
    const n = Math.min(piece, q.bytes.byteLength - q.at);
    own.bindBuffer.call(gl, gl.COPY_WRITE_BUFFER, q.buffer); // (an index may lie there too, and three.js keeps no notes of it)
    own.bufferSubData.call(gl, gl.COPY_WRITE_BUFFER, q.at, q.bytes, q.at, n);
    own.bindBuffer.call(gl, gl.COPY_WRITE_BUFFER, null);
    q.at += n; waiting -= n;
    return n;
  }
  gl.bindBuffer = function (target, buffer) { bound.set(target, buffer); own.bindBuffer.call(gl, target, buffer); };
  gl.bufferData = function (target, data, usage, ...rest) {
    const buffer = bound.get(target), old = buffer ? find(buffer) : -1;
    if (old >= 0) forget(old);
    if (!buffer || rest.length || !ArrayBuffer.isView(data) || data.byteLength < least || usage !== gl.STATIC_DRAW) return own.bufferData.call(gl, target, data, usage, ...rest);
    own.bufferData.call(gl, target, data.byteLength, usage);
    const q = { buffer, bytes: new Uint8Array(data.buffer, data.byteOffset, data.byteLength), at: 0 };
    queue.push(q); waiting += data.byteLength;
  };
  gl.bufferSubData = function (target, ...rest) { // changed before all of it was there: first the rest, or that would lie over the change
    const i = find(bound.get(target)); if (i >= 0) { while (queue[i].at < queue[i].bytes.byteLength) one(queue[i]); forget(i); }
    own.bufferSubData.call(gl, target, ...rest);
  };
  gl.deleteBuffer = function (buffer) { const i = find(buffer); if (i >= 0) forget(i); own.deleteBuffer.call(gl, buffer); };
  function send(most) {
    let sum = 0;
    while (queue.length && sum < most) { sum += one(queue[0]); if (queue[0].at >= queue[0].bytes.byteLength) forget(0); }
    return sum;
  }
  return { send, get waiting() { return waiting; }, stop() { send(Infinity); for (const k of Object.keys(own)) delete gl[k]; } };
}
