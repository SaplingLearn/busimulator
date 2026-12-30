// How long a way takes on foot in real life. Pure. Used by the view from above (src/overview.js), by the signposts in the street
// (src/furniture/fingerposts.js) and by tools/make_signposts.mjs, so that a card and a sign never say two different things.
/** Metres a minute: how fast a grown-up walks who is not in a hurry. (The player in the game is more than twice as fast.) */
export const PACE = 80;

/** Length of a way [[x, z], ...] in metres. */
export function metres(points) { let m = 0; for (let i = 1; i < points.length; i++) m += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]); return m; }
/** Whole minutes for so many metres, never less than one. */
export const minutes = (m) => Math.max(1, Math.round(m / PACE));
/** '4 minutes on foot' */
export const onFoot = (m) => { const n = minutes(m); return `${n} minute${n === 1 ? '' : 's'} on foot`; };
/** '420 m, 5 min' */
export const short = (m) => `${m < 100 ? Math.round(m) : Math.round(m / 10) * 10} m, ${minutes(m)} min`;
