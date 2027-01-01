// Where the server for walking together is (server/together/, docs/together.md). null: there is none. Then the menu does not speak of it, nothing of src/together/ but this is fetched, and
// the crowd has no places for friends. The owners put their address here to switch it on, and null to switch it off.
//
//   lineOf(params) -> address, 'tabs', 'echo' or null     in the development server (and in tests) ?together=... chooses: ws://localhost:<port>, tabs (two tabs of one browser, ./tabs.js)
//                                                         or echo (oneself, three seconds ago: ./echo.js). Never in the built game
//   codeIn(hash) -> code or null                          the group of an invitation: #with=<ten letters and digits>, after the # so that no server ever reads it (src/together/wire.js isCode)
//   placesFor(params) -> 7 or 0                           how many friends there can be (src/people.js)

/** wss://<name of the server>, without a path. */
export const WHERE = null;
const TRIED = /^(tabs|echo|ws:\/\/(localhost|127\.0\.0\.1):\d{2,5})$/;

export function lineOf(params) {
  const asked = import.meta.env?.DEV ?? true ? params?.get('together') ?? '' : '';
  return TRIED.test(asked) ? asked : WHERE;
}
export const codeIn = (hash) => /^#(?:.*&)?with=([bcdfghjklmnpqrstvwxyz0-9]{10})(?:&|$)/.exec(hash ?? '')?.[1] ?? null;
export const placesFor = (params) => (lineOf(params) ? 7 : 0);
