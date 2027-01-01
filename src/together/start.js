// The way into walking with a friend (docs/together.md), and all the game has to do with it. src/main.js fetches this, and with it the rest of src/together/, when somebody opens the page in the
// menu or comes by an invitation (./where.js entry()).
//
//   createDoor({ ctx, systems, here, params, photo, overview }) -> { walk, begin(code), invite(), goTo(friend), leave() }       while there is a group it is systems.together too, with update(dt, now)
//     walk: ./index.js, or null       here: src/here.js
//
// The code of the group stands in the page's own address after the # (and, with the name, in this tab's history, so that a page that is loaded again comes back to the same group under the same
// name: beside whoever is there, for the game itself begins at a stop again). Nothing else is kept anywhere.
import './together.css';
import { passOn, sayOver } from '../here.js';
import { KIND } from '../obstacles.js';
import { across, besideHim } from './arrive.js';
import { createTogether } from './index.js';
import { openLine } from './line.js';
import { PHRASES } from './names.js';
import { createPage } from './page.js';
import { createTags } from './tags.js';
import { codeIn, invite, lineOf } from './where.js';
import { MODES, newCode, NONE } from './wire.js';

export const DOOR = { news: 5, most: 3, comes: 8, moved: 3, near: 6 }; // s between two lines of news, so many wait; s and m: later, or farther from where he began, a guest is not put beside his friend any more; m: so near he need not be
const LINES = { lost: 'The connection is gone. You walk alone.', over: 'The connection is gone. You walk alone.', full: 'There are eight of them already. You walk alone.', old: 'One of you has an older version of the game. Load the page again.', shut: 'Walking together is switched off just now.' };

export async function createDoor({ ctx, systems, here, params, photo = null, overview = null, win = window, tell = sayOver }) {
  const { player } = ctx, doc = win.document, address = lineOf(params), places = systems.people.places, news = [], foot = [MODES.indexOf('foot'), MODES.indexOf('bike')]; let T = 0, toldAt = -1e9;
  const open = import.meta.env?.DEV ?? true ? (address === 'echo' ? (await import('./echo.js')).openEcho : address === 'tabs' ? (await import('./tabs.js')).openTabs : openLine(address)) : openLine(address);
  let walk = null, tags = null, guest = null, lost = false; // guest: { x, z, until }, somebody who has just come by an invitation, until he stands beside his friend
  const say = (text) => { news.push(text); if (news.length > DOOR.most) news.shift(); };
  const off = (x, z) => Math.min(places.roadClear(x, z), places.railSlack(x, z));
  const keep = () => { const h = win.history; h?.replaceState({ ...h.state, together: walk ? { code: walk.code, name: walk.me.number } : undefined }, '', walk ? `#with=${walk.code}` : win.location.pathname + win.location.search); };

  function begin(code, { name = NONE, comes = false } = {}) {
    leave(true); guest = comes ? { x: player.position.x, z: player.position.z, until: Infinity, next: 0 } : null; lost = false;
    walk = createTogether(ctx, { code, open, name, systems, shut: () => !!photo?.isOpen, waits: () => !!guest }); tags = createTags(ctx, { together: walk, places, hidden: () => !!photo?.isOpen, map: () => !!overview?.isOpen, doc, win });
    systems.together = door; walk.on(heard); keep(); page.draw();
  }
  function heard(what, f) {
    const w = walk; if (!w) return;
    if (what === 'state') {
      if (w.state === 'here') { if (lost) say('Connected again.'); lost = false; keep(); if (guest && guest.until === Infinity) guest.until = T + DOOR.comes; systems.gestures?.row?.second(PHRASES, (k) => w.say(k)); } else if (LINES[w.state]) { if (!lost || w.state !== 'over') say(LINES[w.state]); lost = w.state === 'lost'; }
      if (w.state !== 'here') systems.gestures?.row?.second(null);
    } else if (what === 'come') say(`${f.name} is here.`); else if (what === 'there') { const n = w.friends.length, one = w.friends[0].name; for (let i = news.length; i--;) if (news[i].startsWith('You walk with ')) news.splice(i, 1); say(`You walk with ${one}${n > 1 ? ` and ${n - 1} more` : ''}.`); } else if (what === 'gone') say(`${f.name} has left.`);
    page.draw();
  }
  function leave(quiet = false) { if (!walk) return; const w = walk; walk = null; w.leave(); tags.remove(); tags = null; guest = null; news.length = 0; systems.gestures?.row?.second(null); if (systems.together === door) delete systems.together; if (!quiet) { keep(); page.draw(); tell('You walk alone again.'); } }
  /** The link, while the click is being answered: to the spot, at this hour, and into the group. */
  async function ask() {
    const code = walk?.code ?? newCode(), l = here.link(), url = invite(l.url, code, params), way = passOn(url, { phone: doc.body.classList.contains('touch') }); if (!walk || walk.state === 'over') begin(code);
    const how = await way; if (how === 'copied') tell('Link copied. Send it to a friend.'); else if (how === 'shown') tell('The address of this page is the link now. Send it to a friend.');
    return url;
  }
  const taken = (x, z) => { const o = ctx.obstacles; for (let i = 0; i < o.count; i++) if (o.kind[i] === KIND.person && Math.hypot(o.x[i] - x, o.z[i] - z) < 0.7) return true; return !!walk?.friends.some((f) => f.here && Math.hypot(f.x - x, f.z - z) < 0.7); };
  function beside(f) {
    const col = ctx.collision.forPlayer, at = besideHim({ x: f.x, y: f.y, z: f.z, h: f.h }, { stand: (x, z, y) => here.find({ x, z, y }, 0)?.y ?? NaN, height: (x, z, y) => player.groundAt(x, z, y) ?? NaN, free: (x, y, z) => col.isFree(x, z, 0.3, y + 0.3, y + 1.7), off, taken });
    if (!at) return false; player.place(at.x, at.y, at.z, at.yaw); ctx.focus.copy(player.position); return true;
  }
  /** Somebody new stands beside the one who has been there longest, if that one is on foot and outdoors; else where the link has put him. */
  function arrive() {
    const p = player.position; if (T > guest.until || Math.hypot(p.x - guest.x, p.z - guest.z) > DOOR.moved || player.indoors || player.car || player.rideState) { guest = null; return; }
    const f = walk.friends[0]; if (!f?.here || T < guest.next) return; if (f.mode !== foot[0] || beside(f) || f.far < DOOR.near) guest = null; else guest.next = T + 1;
  }

  const door = {
    get walk() { return walk; }, get tags() { return tags; }, get canGo() { return !player.indoors && !player.car && !systems.ride?.on && !player.fallen; }, begin, invite: ask, leave: () => leave(), across: (f) => f.far < 400 && across(player.position, f, off),
    goTo(f) { if (!door.canGo || !f.here || !foot.includes(f.mode)) return false; if (player.riding) player.leaveBike?.(); const ok = beside(f); if (ok) doc.getElementById('loading')?.dispatchEvent(new win.Event('resume')); else tell('There is no room beside them just now.'); return ok; },
    update(dt, now) {
      T += dt; walk?.update(dt, now); if (!walk) return; if (guest && walk.state === 'here') arrive(); tags.update(dt); page.update(dt);
      if (news.length && T - toldAt > DOOR.news) { toldAt = T; tell(news.shift()); }
    },
    stats: () => walk?.stats() ?? '',
  };
  const page = createPage({ doc, door }), code = codeIn(win.location.hash), was = win.history?.state?.together;
  if (code) begin(code, { name: was?.code === code ? was.name : NONE, comes: true });
  return door;
}
