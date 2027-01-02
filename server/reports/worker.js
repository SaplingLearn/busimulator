// Takes in crash reports (docs/crash-reports.md), what somebody writes about a bug (kind "bug"), and that somebody plays (kind "here"): POST /report, only from the game's own pages.
// What the game sends is not believed: every field is cut to its kind and length, and what is not known is left out. The sender's address is used to count how often it
// asks, in memory, and is written down nowhere.
//
// The free plan writes 100,000 rows a day, and each index of a table is one more. Full, they would be: crashes 3000 x 5, bugs 300 x 4, here 40,000 x 2. Measured: a visit begins with
// 4 rows, each sign of life after that writes 2, so one of 20 minutes costs about 25, and 1 when it is thrown away.
const DAY = 86_400_000, MOST = 16_000, ROWS = 30_000;             // ms; bytes of a report; crash reports that are kept at most (the free database holds 500 MB)
const KEEP = 90 * DAY, KEEP_BUGS = 365 * DAY;                     // ms until a report and a visit, or a bug, is thrown away
const A_DAY = { crash: 3000, bug: 300, here: 40_000 };            // in a day (UTC, as the plan counts): each its own, so that one cannot shut out the others
const LIMITER = { crash: 'OFTEN', bug: 'BUGS', here: 'HERE' };    // in a minute from one address (wrangler.jsonc)
const AGAIN = 60_000, ONE_IN = 10;                                // ms before the next sign of life of a visit is written; only one in so many is counted, as so many
export const KINDS = ['error', 'start', 'freeze', 'pictures', 'stall', 'graphics', 'crash'];
const no = (status, text = null) => new Response(text, { status, headers: { 'Cache-Control': 'no-store' } });

/**
 * A line of words without what is nobody's business. The page does this too (clean() in src/crash-rules.js), but anybody can send: what stands behind ? or # in an
 * address (also in one without its site, /play?...), mail and network addresses, the reader's own folders, a browser's whole line. And no signs that steer a terminal
 * or turn the writing round: developers read this in one. Word by word, so that a long one costs no more than its length.
 */
export function decent(s, lines = false) {
  return s.toWellFormed().replace(lines ? /[^\P{C}\n]/gu : /\p{C}/gu, ' ').replace(/\bMozilla\/\d[^\n]*/g, '(browser)').replace(/[^\s()'"]+/g, (w) => {
    if (/^file:|^[a-z]:\\|^\/(home|Users)\//i.test(w)) return 'file';
    const i = w.search(/[?#]/); if (i > 0 && w.slice(0, i).includes('/')) w = w.slice(0, i) + (/(:\d{1,7}){1,2}$/.exec(w)?.[0] ?? ''); // (line and column stay)
    return w.replace(/[\w.+-]{1,64}@[\w-]{1,64}\.[\w.-]{1,64}/g, '(mail)').replace(/(?<![\d.])\d{1,3}(\.\d{1,3}){3}(?![\d.])/g, '(address)');
  });
}
const text = (v, n, lines = false) => (typeof v === 'string' ? decent(v.slice(0, 2 * n), lines).trim().slice(0, n).toWellFormed() : '') || null;
const word = (v, like) => (typeof v === 'string' && like.test(v) ? v : null);
const number = (v, from, to) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(to, Math.max(from, v)) : null);
const whole = (v, from, to) => { const n = number(v, from, to); return n === null ? null : Math.round(n); };
const yes = (v) => (v === true ? 1 : v === false ? 0 : null);
const ID = /^[\w-]{8,40}$/;

/** What faults have in common that are the same one: other numbers in it, and the names files get anew with each version, do not count. */
export const alike = (kind, what) => `${kind}: ${what.replace(/-[\w-]{8}(?=\.(js|css)\b)/g, '-#').replace(/0x[\da-f]+|\d+(\.\d+)?/gi, '#')}`.slice(0, 200);

/** On what the game ran. (A browser is a name and a number: no room for the whole line) */
const machine = (r) => ({ version: word(r.version, /^[\w.-]{1,40}$/), browser: word(r.browser, /^[a-z]{1,12}( \d{1,4})?$/i), system: word(r.system, /^[a-z]{1,12}$/i), quality: text(r.quality, 12), bot: yes(r.bot) });
/** Where he was. */
const spot = (r) => ({ gpu: text(r.gpu, 120), fps: number(r.fps, 0, 1000), mode: text(r.mode, 20), place: text(r.place, 60), x: whole(r.x, -1e5, 1e5), z: whole(r.z, -1e5, 1e5), hour: number(r.hour, 0, 24) });
/** The rest, as JSON. */
function rest(r, also) {
  const steps = Array.isArray(r.steps) ? r.steps.slice(-25).filter(Array.isArray).map((s) => [number(s[0], -1e6, 1e6), text(s[1], 80)]).filter((s) => s[1]) : [];
  const more = { steps, ...also, chip: text(r.chip, 20), screen: text(r.screen, 40), cores: whole(r.cores, 0, 1024), memory: number(r.memory, 0, 1024), drawn: text(r.drawn, 20), car: text(r.car, 20), lastMs: whole(r.lastMs, 0, 1e9), times: whole(r.times, 0, 1e6) };
  for (const k in more) if (more[k] === null) delete more[k];
  return JSON.stringify(more);
}

/** What is kept of a crash report, or null. Pure, like the two after it: tools/test_reports_server.mjs, tools/test_crash_watch.mjs. */
export function taken(r, now) {
  if (!r || typeof r !== 'object' || !KINDS.includes(r.kind) || !word(r.id, ID)) return null;
  const what = text(r.what, 300) ?? '';
  return { id: r.id, at: now, visit: word(r.visit, ID), kind: r.kind, what, alike: alike(r.kind, what), ms: whole(r.ms, 0, DAY), over: yes(r.over), ...machine(r), ...spot(r), playing: yes(r.playing), stage: text(r.stage, 40), percent: text(r.percent, 6), more: rest(r, { stack: text(r.stack, 2000, true) }) };
}

/** What somebody typed himself stays as it is, a mail address too: only what steers a terminal or turns the writing round goes, and line breaks where there is one line. */
const typed = (v, n, lines = false) => (typeof v === 'string' ? v.slice(0, 2 * n).toWellFormed().replace(/\r\n?|[\u2028\u2029]/g, '\n').replace(lines ? /[^\P{C}\n]/gu : /\p{C}/gu, ' ').trim().slice(0, n).toWellFormed() : '') || null;
/** What is kept of "Report a bug", or null: also when there are not even three letters in it. */
export function takenBug(r, now) {
  if (!r || typeof r !== 'object' || r.kind !== 'bug' || !word(r.id, ID)) return null;
  const what = typed(r.what, 2000, true); if (!(what?.match(/[\p{L}\p{N}]/gu)?.length >= 3)) return null;
  return { id: r.id, at: now, visit: word(r.visit, ID), what, reach: typed(r.reach, 120), ...machine(r), ...spot(r), more: rest(r, { stage: text(r.stage, 40), playing: yes(r.playing) }) };
}

const BOSTON = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' });
/** The day it is in Boston: 2027-01-31. */
export function dayOf(ms) { const p = Object.fromEntries(BOSTON.formatToParts(ms).map((q) => [q.type, q.value])); return `${p.year}-${p.month}-${p.day}`; }
/** What is kept of a sign that somebody plays, or null. */
export function takenHere(r, now) {
  if (!r || typeof r !== 'object' || r.kind !== 'here' || !word(r.visit, ID)) return null;
  return { visit: r.visit, began: now, seen: now, day: dayOf(now), first_day: yes(r.first?.day), first_month: yes(r.first?.month), first_ever: yes(r.first?.ever), playing: yes(r.playing), chip: text(r.chip, 20), ...machine(r) };
}

/** Whom the count is for: an address, or the network of 64 bits that one household has of the newer kind (each of its devices can take a new address at will). */
export function counted(ip) {
  if (!ip?.includes(':')) return ip || 'nobody';
  const [head, tail] = ip.split('::').map((p) => (p ? p.split(':') : []));
  return [...head, ...(tail ? Array(Math.max(0, 8 - head.length - tail.length)).fill('0') : []), ...(tail ?? [])].slice(0, 4).map((g) => g.replace(/^0+(?=.)/, '').toLowerCase()).join(':');
}

/** The body, or null when it is longer than allowed: read no further than that, whatever its Content-Length says (one sent in pieces has none). */
async function bodyOf(request) {
  if (Number(request.headers.get('Content-Length')) > MOST) return null;
  const parts = new TextDecoder(); let all = '', n = 0;
  for await (const part of request.body ?? []) { n += part.byteLength; if (n > MOST) return null; all += parts.decode(part, { stream: true }); }
  return all + parts.decode();
}

const into = (table, columns) => `INSERT INTO ${table} (${columns}) VALUES (${columns.map(() => '?')}) ON CONFLICT`;
const REPORT = ['id', 'at', 'visit', 'kind', 'what', 'alike', 'ms', 'over', 'version', 'browser', 'system', 'gpu', 'quality', 'fps', 'playing', 'stage', 'percent', 'mode', 'place', 'x', 'z', 'hour', 'bot', 'more'];
const BUG = ['id', 'at', 'visit', 'what', 'reach', 'version', 'browser', 'system', 'gpu', 'quality', 'fps', 'mode', 'place', 'x', 'z', 'hour', 'bot', 'more'];
const VISIT = ['visit', 'began', 'seen', 'day', 'first_day', 'first_month', 'first_ever', 'playing', 'version', 'browser', 'system', 'chip', 'quality', 'bot'];
// (again under the same id: the stop has grown longer, or is over; when it began, and what it was, stays)
const KEEP_IT = `${into('reports', REPORT)} (id) DO UPDATE SET ms = max(coalesce(ms, 0), coalesce(excluded.ms, 0)), over = max(coalesce(over, 0), coalesce(excluded.over, 0)), more = excluded.more WHERE reports.kind = excluded.kind AND reports.visit IS excluded.visit`;
const KEEP_BUG = `${into('bugs', BUG)} (id) DO NOTHING`;
// (written only when a minute has gone by, or when he has begun to play: who sends it ten times a second writes nothing. What comes back says whether anything was written)
const KEEP_HERE = `${into('visits', VISIT)} (visit) DO UPDATE SET seen = max(seen, excluded.seen), playing = max(coalesce(playing, 0), coalesce(excluded.playing, 0)), quality = coalesce(excluded.quality, quality) WHERE excluded.seen - visits.seen >= ${AGAIN} OR coalesce(excluded.playing, 0) > coalesce(visits.playing, 0) RETURNING began = seen AS fresh`;
// (when the day is full nothing is written any more, not even the count: a flood costs reading only)
const COUNT = 'INSERT INTO days (day, n) VALUES (?, 1) ON CONFLICT (day) DO UPDATE SET n = n + 1 WHERE n < ? RETURNING n';
const ADD = 'INSERT INTO days (day, n) VALUES (?, ?) ON CONFLICT (day) DO UPDATE SET n = n + excluded.n';

const put = (env, sql, columns, r) => env.DB.prepare(sql).bind(...columns.map((c) => r[c]));
/** The line of the table days that counts a sort: '2027-01-31' for crashes, 'bug 2027-01-31', 'here 2027-01-31'. */
const line = (sort, now) => `${sort === 'crash' ? '' : `${sort} `}${new Date(now).toISOString().slice(0, 10)}`;
/** Each: false when the day is full. */
const SORTS = {
  crash: { taken, async keep(env, r) { if (!(await env.DB.prepare(COUNT).bind(line('crash', r.at), A_DAY.crash).first())) return false; await put(env, KEEP_IT, REPORT, r).run(); return true; } },
  bug: { taken: takenBug, async keep(env, r) {
    if (await env.DB.prepare('SELECT 1 AS there FROM bugs WHERE id = ?').bind(r.id).first()) return true; // (sent twice: it is kept, and not counted again)
    if (!(await env.DB.prepare(COUNT).bind(line('bug', r.at), A_DAY.bug).first())) return false; await put(env, KEEP_BUG, BUG, r).run(); return true;
  } },
  here: { taken: takenHere, async keep(env, r) { // (counted by chance, one in ten as ten: the count would be a third of all that is written. A new visit writes twice as much, and counts so)
    const day = line('here', r.seen); if ((await env.DB.prepare('SELECT n FROM days WHERE day = ?').bind(day).first())?.n >= A_DAY.here) return false;
    const wrote = await put(env, KEEP_HERE, VISIT, r).first(); if (wrote && Math.random() * ONE_IN < 1) await env.DB.prepare(ADD).bind(day, ONE_IN * (wrote.fresh ? 2 : 1)).run(); return true;
  } },
};
const sortOf = (said) => (said?.kind === 'here' || said?.kind === 'bug' ? said.kind : 'crash');

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/report' || url.search) return no(404, 'not here');
    if (request.method !== 'POST') return no(405, 'reports are sent here, and read elsewhere');
    if (String(env.OPEN) !== '1') return no(503, 'shut');
    if (!String(env.ORIGINS ?? '').split(',').map((o) => o.trim()).filter(Boolean).includes(request.headers.get('Origin') ?? '')) return no(403, 'not from there');
    let body = null, said = null;
    try { body = await bodyOf(request); } catch { return no(400, 'not a report'); } // (broken off)
    if (body === null) return no(413, 'too long');
    try { said = JSON.parse(body); } catch { /* not JSON */ }
    const sort = sortOf(said), limiter = env[LIMITER[sort]]; // (read first: what it is says how often it may come. What is nothing counts with the crashes)
    if (limiter && !(await limiter.limit({ key: counted(request.headers.get('CF-Connecting-IP')) })).success) return no(429, 'too often');
    const r = SORTS[sort].taken(said, Date.now()); if (!r) return no(400, 'not a report');
    try { if (!(await SORTS[sort].keep(env, r))) return no(429, 'enough for today'); } catch { return no(503, 'not now'); } // (full, or away: the game does not ask again)
    return no(204);
  },
  async scheduled(_, env) {
    const now = Date.now(), old = now - KEEP, day = dayOf(old), sql = (q, ...v) => env.DB.prepare(q).bind(...v);
    await env.DB.batch([ // (all of it or nothing: no day is added up and not thrown away, or the other way round)
      sql('DELETE FROM reports WHERE at < ?', old), sql('DELETE FROM bugs WHERE at < ?', now - KEEP_BUGS), sql('DELETE FROM days WHERE substr(day, -10) < ?', new Date(old).toISOString().slice(0, 10)),
      sql('DELETE FROM reports WHERE at < (SELECT at FROM reports ORDER BY at DESC LIMIT 1 OFFSET ?)', ROWS - 1), // (fewer: compared with nothing, none goes)
      // Visits go by whole days of Boston, so a day is added up once. Run again there is nothing left of it to add; should something be, it is added to what is there
      sql(`INSERT INTO daily (day, visits, players, month_firsts, new_players, played, minutes)
        SELECT day, count(*), ${['first_day', 'first_month', 'first_ever', 'playing'].map((c) => `coalesce(sum(${c}), 0)`)}, CAST(round(sum(seen - began) / 60000.0) AS INTEGER) FROM visits WHERE day < ? AND coalesce(bot, 0) = 0 GROUP BY day
        ON CONFLICT (day) DO UPDATE SET ${['visits', 'players', 'month_firsts', 'new_players', 'played', 'minutes'].map((c) => `${c} = ${c} + excluded.${c}`)}`, day),
      sql('DELETE FROM visits WHERE day < ?', day),
    ]);
  },
};
