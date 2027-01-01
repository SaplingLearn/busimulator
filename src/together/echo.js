// One tab alone sees somebody else: oneself, three seconds ago. For pictures and for looking at how it feels (?together=echo in the development server). The same interface as ./line.js.
import { KIND, read, write } from './wire.js';

export const ECHO = { late: 3000 }; // ms
export function openEcho({ hello, got, up }) {
  let shut = false, look = null; const later = (bytes, ms = ECHO.late) => setTimeout(() => { if (!shut) got(bytes); }, ms);
  function send(bytes) {
    const m = read(bytes); if (!m || shut) return;
    if (m.kind === KIND.hello) { look = write.look(m.look).slice(1); later(write.you(0, 64, m), 0); later(write.come(1, 1337, true, look), 10); } else if (m.kind === KIND.state) later(write.moves(1, bytes)); else if (m.kind === KIND.say) later(write.says(1, m.phrase));
    else if (m.kind === KIND.look) later(write.wears(1, bytes.slice(1))); else if (m.kind === KIND.hour) later(write.clock(0, m), 0);
  }
  setTimeout(() => { if (!shut) { up(); send(hello()); } }, 0);
  return { send, get busy() { return false; }, close() { shut = true; }, rest() {}, wake() { send(hello()); } };
}
