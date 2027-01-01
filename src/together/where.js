// Where the server for walking together is (server/together/, docs/together.md). null: there is none. Then the menu does not speak of it, nothing of src/together/ but this is fetched, and
// the crowd has no places for friends. The owners put their address here to switch it on, and null to switch it off.
//
//   lineOf(params) -> address, 'tabs', 'echo' or null     in the development server (and in tests) ?together=... chooses: ws://localhost:<port>, tabs (two tabs of one browser, ./tabs.js)
//                                                         or echo (oneself, three seconds ago: ./echo.js). Never in the built game
//   codeIn(hash) -> code or null                          the group of an invitation: #with=<ten letters and digits>, after the # so that no server ever reads it (src/together/wire.js isCode)
//   invite(url, code, params) -> address                  that invitation: a link to a spot (src/here.js) and the group; in the development server with the same ?together=
//   entry(params, make)                                   src/main.js, once he is in: the button in the menu. make() fetches and makes the rest (./start.js), when somebody opens the page or
//                                                         comes by an invitation, not before
//   placesFor(params) -> 7 or 0                           how many friends there can be (src/people.js)

/** wss://<name of the server>, without a path. */
export const WHERE = null;
const TRIED = /^(tabs|echo|ws:\/\/(localhost|127\.0\.0\.1):\d{2,5})$/;

export function lineOf(params) {
  const asked = import.meta.env?.DEV ?? true ? params?.get('together') ?? '' : '';
  return TRIED.test(asked) ? asked : WHERE;
}
export const codeIn = (hash) => /^#(?:.*&)?with=([bcdfghjklmnpqrstvwxyz0-9]{10})(?:&|$)/.exec(hash ?? '')?.[1] ?? null;
export function invite(url, code, params) { const asked = params?.get('together'); return `${url}${asked && lineOf(params) === asked ? `${url.includes('?') ? '&' : '?'}together=${asked}` : ''}#with=${code}`; }
export function entry(params, make, doc = document) {
  const screen = doc.getElementById('loading'), button = screen?.querySelector?.('[data-go="together"]'); if (!button || !lineOf(params)) return;
  let made = null; const go = () => { made ??= make().catch((e) => { made = null; console.error('together:', e); }); };
  button.hidden = false; screen.addEventListener('page', () => { if (screen.dataset.at === 'together') go(); });
  if (codeIn(globalThis.location?.hash)) go();
}
export const placesFor = (params) => (lineOf(params) ? 7 : 0);
