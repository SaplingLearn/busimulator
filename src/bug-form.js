// "Report a bug" in the menu: what somebody writes goes to our own server, with where he is and what the game was doing (docs/crash-reports.md, "Bug reports").
// Sent because he presses Send, so the switch of the crash reports does not matter here. The words stay in the field until they have arrived.
const SAID = { empty: 'Write a few words about what went wrong first.', going: 'Sending.', sent: 'Thank you. We have it, with where you are and what the game was doing.',
  many: 'Too many reports came in just now. Try again in a minute: your words stay here.', lost: 'It did not get through. Check your connection and press Send again: your words stay here.' };

export function createBugForm({ crash, mode = () => '', doc = document, newId = () => crypto.randomUUID() }) {
  const $ = (id) => doc.getElementById(id), form = $('menu-bug'); if (!form) return;
  const what = $('bug-what'), reach = $('bug-reach'), send = $('bug-send'), said = $('bug-said');
  let id = null, going = false;
  const say = (k) => { said.textContent = SAID[k] ?? ''; };
  for (const el of [what, reach]) el.addEventListener('input', () => { if (!going) { say(''); id = null; } }); // (other words are another report; the same ones sent twice are one)
  send.onclick = async () => {
    if (going) return;
    const words = what.value.trim(); if (words.replace(/[^\p{L}\p{N}]/gu, '').length < 3) { say('empty'); what.focus(); return; }
    going = true; say('going'); id ??= newId();
    const status = await crash.tell({ kind: 'bug', id, what: words, ...(mode() && { mode: mode() }), ...(reach.value.trim() && { reach: reach.value.trim() }) }, true);
    going = false; say(status === 204 ? 'sent' : status === 429 ? 'many' : 'lost');
    if (status === 204 && what.value.trim() === words) { what.value = ''; id = null; }
  };
}
