// What the admin page asks the database (server/reports/schema.sql), and what is made of the answers. No door here: worker.js has checked who asks.
// D1 counts every row it looks at, so each question goes along an index, and the one asked every minute (now) looks at today and the last five minutes only.
const MIN = 60_000, DAY = 86_400_000;
export const KEPT = 91, NOW = 5 * MIN, PAGE = 50; // days of visits there can be (older ones: the table daily); who was heard of so lately plays now (the game says so every two minutes); rows of a list
export const STATES = { bug: ['new', 'seen', 'fixed'], crash: ['open', 'seen', 'fixed'] };

const PARTS = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' });
/** The day in Boston: 2027-01-31, as the visits carry it. */
export function dayOf(ms) { const p = Object.fromEntries(PARTS.formatToParts(ms).map((v) => [v.type, v.value])); return `${p.year}-${p.month}-${p.day}`; }
export const dayBack = (day, n) => new Date(Date.parse(`${day}T12:00:00Z`) - n * DAY).toISOString().slice(0, 10); // (days by the calendar: noon is never an hour short)

const PEOPLE = '(?2 OR coalesce(bot, 0) = 0)'; // robots only when asked for
const COUNTS = 'count(*) AS visits, sum(max(seen - began, 0)) AS ms, sum(first_day = 1) AS players, sum(first_month = 1) AS monthly, sum(first_ever = 1) AS fresh, sum(playing = 1) AS played';
export const SQL = {
  now: `SELECT count(*) AS visits, sum(playing = 1) AS playing FROM visits WHERE seen >= ?1 AND ${PEOPLE}`,
  // (by whole minutes too: from so few rows come the sums and the medians)
  days: `SELECT day, CAST(max(seen - began, 0) / 60000.0 + 0.5 AS INTEGER) AS m, ${COUNTS} FROM visits WHERE day >= ?1 AND ${PEOPLE} GROUP BY day, m`,
  daily: 'SELECT * FROM daily WHERE day >= ?1',
  splits: `SELECT system, browser, chip, quality, count(*) AS n FROM visits WHERE day >= ?1 AND ${PEOPLE} GROUP BY system, browser, chip, quality`,
  lastReport: 'SELECT max(at) AS at FROM reports', lastBug: 'SELECT max(at) AS at FROM bugs',
  groups: (one) => `SELECT r.alike, max(kind) AS kind, max(what) AS what, count(*) AS times, count(DISTINCT coalesce(visit, id)) AS visits, max(r.at) AS last, min(r.at) AS first, max(ms) AS worst,
    json_group_array(DISTINCT version) AS versions, json_group_array(DISTINCT coalesce(gpu, CASE WHEN json_valid(more) THEN json_extract(more, '$.chip') END)) AS chips, json_group_array(DISTINCT system) AS systems, max(d.state) AS state, max(d.at) AS dealt
    FROM reports AS r ${one ? 'INDEXED BY reports_alike' : 'INDEXED BY reports_at'} LEFT JOIN dealt AS d ON d.alike = r.alike WHERE r.at >= ?1 AND ${PEOPLE}${one ? ' AND r.alike = ?3' : ''} GROUP BY r.alike ORDER BY last DESC LIMIT 300`,
  reports: `SELECT id, at, kind, what, ms, over, version, browser, system, gpu, quality, fps, place, stage, bot FROM reports WHERE alike = ?3 AND at < ?1 AND ${PEOPLE} ORDER BY at DESC LIMIT ${PAGE + 1}`,
  report: 'SELECT * FROM reports WHERE id = ?1',
  // (instr and not LIKE: D1 takes no LIKE longer than 50 bytes, and nothing in the words steers it)
  bugs: `SELECT * FROM bugs WHERE at < ?1 AND ${PEOPLE} AND (?3 = '' OR state = ?3) AND (?4 = '' OR instr(lower(what || ' ' || coalesce(place, '') || ' ' || coalesce(reach, '') || ' ' || coalesce(version, '')), lower(?4)) > 0) ORDER BY at DESC LIMIT ${PAGE + 1}`,
  bugCounts: 'SELECT state, count(*) AS n FROM bugs WHERE coalesce(bot, 0) = 0 GROUP BY state',
  bugState: 'UPDATE bugs SET state = ?2 WHERE id = ?1', bugGone: 'DELETE FROM bugs WHERE id = ?1',
  deal: 'INSERT INTO dealt (alike, at, state) SELECT ?1, ?2, ?3 WHERE EXISTS (SELECT 1 FROM reports WHERE alike = ?1) ON CONFLICT (alike) DO UPDATE SET at = excluded.at, state = excluded.state',
  undeal: 'DELETE FROM dealt WHERE alike = ?1',
};

// ---- what is made of it (pure: tools/test_admin_server.mjs)
/** The middle of a heap of whole minutes: [[minutes, how many], ...]. */
export function median(heap) {
  const l = heap.filter((h) => h[1] > 0).sort((a, b) => a[0] - b[0]), n = l.reduce((s, h) => s + h[1], 0); if (!n) return null;
  const at = (i) => { for (const [m, k] of l) { if (i < k) return m; i -= k; } }; return (at(Math.floor((n - 1) / 2)) + at(Math.floor(n / 2))) / 2;
}
const sumUp = (rows) => {
  const s = { visits: 0, players: 0, monthly: 0, fresh: 0, played: 0, ms: 0 }, heap = []; for (const r of rows) { for (const k in s) s[k] += r[k] ?? 0; if (r.m != null) heap.push([r.m, r.visits]); }
  const { ms, ...rest } = s; return { ...rest, median: median(heap), mean: s.visits ? Math.round(ms / s.visits / MIN * 10) / 10 : null };
};
/** Every day from the first one known to today, those without anybody too. Of a day both tables know the fuller word counts: its visits may be half thrown away. */
export function daysOf(rows, daily, today) {
  const by = Map.groupBy(rows, (r) => r.day), kept = new Map(daily.map((d) => [d.day, d])), first = [...by.keys(), ...kept.keys()].filter((d) => d <= today).sort()[0] ?? today, out = [];
  for (let day = first; day <= today; day = dayBack(day, -1)) {
    const own = by.get(day) ?? [], k = kept.get(day), d = { day, ...sumUp(own) };
    out.push(k && k.visits >= d.visits ? { day, visits: k.visits ?? 0, players: k.players ?? 0, monthly: k.month_firsts ?? 0, fresh: k.new_players ?? 0, played: k.played ?? 0, median: d.visits === k.visits ? d.median : null, mean: k.visits ? Math.round((k.minutes ?? 0) / k.visits * 10) / 10 : null } : d);
  }
  return out;
}
/** The last n days together. players: each day's added up (nobody is known from one day to the next), so what one may say is how many a day. */
export function spanOf(days, rows, today, n) {
  const from = dayBack(today, n - 1), of = days.filter((d) => d.day >= from), s = { days: of.length }; for (const k of ['visits', 'players', 'fresh', 'played']) s[k] = of.reduce((t, d) => t + d[k], 0);
  const { median: m, mean } = sumUp(rows.filter((r) => r.day >= from)); return { ...s, aDay: Math.round(s.players / Math.max(1, of.length) * 10) / 10, median: m, mean };
}
/** How many different people in a month of the calendar: their browsers remember that. */
export const monthOf = (days, month) => ({ month, players: days.filter((d) => d.day.startsWith(month)).reduce((t, d) => t + d.monthly, 0) });
export function splitsOf(rows) {
  const out = {}; for (const k of ['system', 'browser', 'chip', 'quality']) {
    const n = new Map(); for (const r of rows) { const v = (k === 'browser' ? r[k]?.replace(/ \d+$/, '') : r[k]) || 'not known'; n.set(v, (n.get(v) ?? 0) + r.n); } // (a browser without its number)
    const l = [...n].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || (a.name < b.name ? -1 : 1)); out[k] = l.length > 5 ? [...l.slice(0, 4), { name: 'others', count: l.slice(4).reduce((t, v) => t + v.count, 0) }] : l;
  }
  return out;
}
const list = (json) => { let l = []; try { l = JSON.parse(json); } catch { /* none */ } return l.filter((v) => v !== null && v !== ''); };
/** A group and how it stands: what came after somebody dealt with it opens it again. */
export function groupOf({ state, dealt, ...g }) { const again = state != null && g.last > dealt; return { ...g, versions: list(g.versions), chips: list(g.chips), systems: list(g.systems), state: state == null || again ? 'open' : state, again, dealt: dealt ?? null }; }
/** What the game said besides, as it was kept: words, whatever is in it. */
export function wholeOf(r) { let more = {}; try { const m = JSON.parse(r.more); if (m && typeof m === 'object' && !Array.isArray(m)) more = m; } catch { /* as if there were none */ } return { ...r, more }; }
const pageOf = (rows) => ({ rows: rows.slice(0, PAGE), before: rows.length > PAGE ? rows[PAGE - 1].at : null }); // (before: ask for what is older than that)

// ---- the questions
const all = (r) => r.results, whole = (v, from, to, or) => { const n = Number(v ?? NaN); return Number.isFinite(n) ? Math.min(to, Math.max(from, Math.round(n))) : or; };
export const READS = {
  async now(db, q, at) {
    const today = dayOf(at), b = q.get('bots') === '1' ? 1 : 0, [n, d, k, r, g] = (await db.batch([db.prepare(SQL.now).bind(at - NOW, b), db.prepare(SQL.days).bind(today, b), db.prepare(SQL.bugCounts), db.prepare(SQL.lastReport), db.prepare(SQL.lastBug)])).map(all);
    return { at, now: { visits: n[0].visits, playing: n[0].playing ?? 0 }, today: { day: today, ...sumUp(d.filter((v) => v.day === today)) }, bugs: Object.fromEntries(k.map((v) => [v.state, v.n])), lastReport: r[0].at, lastBug: g[0].at }; // (the last two: has anything come since the lists were read?)
  },
  async players(db, q, at) {
    const today = dayOf(at), b = q.get('bots') === '1' ? 1 : 0, n = whole(q.get('days'), 1, 730, 371), [v, k, s] = (await db.batch([db.prepare(SQL.days).bind(dayBack(today, KEPT), b), db.prepare(SQL.daily).bind(dayBack(today, Math.max(n, KEPT))), db.prepare(SQL.splits).bind(dayBack(today, 29), b)])).map(all);
    const days = daysOf(v, k, today), month = today.slice(0, 7), before = dayBack(`${month}-01`, 1).slice(0, 7);
    return { at, today, days: days.filter((d) => d.day > dayBack(today, n)), last: { 1: spanOf(days, v, today, 1), 7: spanOf(days, v, today, 7), 30: spanOf(days, v, today, 30) }, months: [monthOf(days, month), monthOf(days, before)], splits: splitsOf(s) };
  },
  async crashes(db, q, at) { const days = whole(q.get('days'), 1, 90, 30), r = await db.prepare(SQL.groups(false)).bind(at - days * DAY, q.get('bots') === '1' ? 1 : 0).all(); return { at, days, groups: r.results.map(groupOf) }; },
  async crash(db, q, at) {
    const alike = q.get('alike') ?? '', b = q.get('bots') === '1' ? 1 : 0, [g, r] = (await db.batch([db.prepare(SQL.groups(true)).bind(0, b, alike), db.prepare(SQL.reports).bind(whole(q.get('before'), 0, 1e15, 1e15), b, alike)])).map(all);
    return g.length ? { at, group: groupOf(g[0]), ...pageOf(r) } : null;
  },
  async report(db, q, at) { const r = await db.prepare(SQL.report).bind(q.get('id') ?? '').first(); return r && { at, report: wholeOf(r) }; },
  async bugs(db, q, at) {
    const state = STATES.bug.includes(q.get('state')) ? q.get('state') : '', [r, k] = (await db.batch([db.prepare(SQL.bugs).bind(whole(q.get('before'), 0, 1e15, 1e15), q.get('bots') === '1' ? 1 : 0, state, (q.get('q') ?? '').trim().slice(0, 100)), db.prepare(SQL.bugCounts)])).map(all), p = pageOf(r);
    return { at, state, counts: Object.fromEntries(k.map((v) => [v.state, v.n])), ...p, rows: p.rows.map(wholeOf) };
  },
};
const text = (v, n) => typeof v === 'string' && v.length > 0 && v.length <= n;
/** Changes: true, null when there is no such thing, or undefined when it was asked wrongly. */
export const WRITES = {
  async bug(db, { id, state }) { return text(id, 40) && STATES.bug.includes(state) ? (await db.prepare(SQL.bugState).bind(id, state).run()).meta.changes > 0 || null : undefined; },
  async 'bug/delete'(db, { id }) { return text(id, 40) ? (await db.prepare(SQL.bugGone).bind(id).run()).meta.changes > 0 || null : undefined; },
  async crash(db, { alike, state }, at) {
    if (!text(alike, 200) || !STATES.crash.includes(state)) return undefined;
    if (state === 'open') { await db.prepare(SQL.undeal).bind(alike).run(); return true; }
    return (await db.prepare(SQL.deal).bind(alike, at, state).run()).meta.changes > 0 || null;
  },
};
