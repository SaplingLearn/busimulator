// Watches the game from a thread of its own (src/crash-watch.js): this one still runs, and can send, while the game stands.
import { createJudge, RULES } from './crash-rules.js';

let to = null;
const send = (r) => { fetch(to, { method: 'POST', body: JSON.stringify(r), keepalive: true, credentials: 'omit', referrerPolicy: 'origin' }).catch(() => {}); };
const judge = createJudge({ send, newId: () => crypto.randomUUID() });
let clock = 0;
onmessage = ({ data }) => {
  to = data.to; judge.hear(data.now, performance.now());
  clock ||= setInterval(() => judge.look(performance.now(), Date.now()), RULES.look);
};
