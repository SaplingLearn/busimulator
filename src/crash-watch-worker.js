// Watches the game from a thread of its own (src/crash-watch.js): this one still runs, and can send, while the game stands.
import { createJudge, newId, post, RULES } from './crash-rules.js';

let to = null, clock = 0;
const judge = createJudge({ send: (r) => post(to, r), newId });
onmessage = ({ data }) => {
  to = data.to; judge.hear(data.sign, performance.now(), Date.now());
  clock ||= setInterval(() => judge.look(performance.now(), Date.now()), RULES.look);
};
