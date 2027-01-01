// Takes in crash reports (docs/crash-reports.md): POST /report, only from the game's own pages. What the game sends is not believed: every field is cut to its
// kind and length, and what is not known is left out. The sender's address is used to count how often it asks, in memory, and is written down nowhere.
const MOST = 16_000, A_DAY = 3000, KEEP = 90 * 86_400_000, ROWS = 30_000; // bytes of a report; reports in a day; ms until one is thrown away; and never more than so many (the free database holds 500 MB)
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

/** What is kept of a report, or null. Pure: tools/test_reports_server.mjs, tools/test_crash_watch.mjs. */
export function taken(r, now) {
  if (!r || typeof r !== 'object' || !KINDS.includes(r.kind) || !word(r.id, ID)) return null;
  const what = text(r.what, 300) ?? '';
  const steps = Array.isArray(r.steps) ? r.steps.slice(-25).filter(Array.isArray).map((s) => [number(s[0], -1e6, 1e6), text(s[1], 80)]).filter((s) => s[1]) : [];
  const more = { steps, stack: text(r.stack, 2000, true), chip: text(r.chip, 20), screen: text(r.screen, 40), cores: whole(r.cores, 0, 1024), memory: number(r.memory, 0, 1024), drawn: text(r.drawn, 20), car: text(r.car, 20), lastMs: whole(r.lastMs, 0, 1e9), times: whole(r.times, 0, 1e6) };
  for (const k in more) if (more[k] === null) delete more[k];
  return {
    id: r.id, at: now, visit: word(r.visit, ID), kind: r.kind, what, alike: alike(r.kind, what),
    ms: whole(r.ms, 0, 86_400_000), over: yes(r.over), version: word(r.version, /^[\w.-]{1,40}$/), browser: word(r.browser, /^[a-z]{1,12}( \d{1,4})?$/i), system: word(r.system, /^[a-z]{1,12}$/i), gpu: text(r.gpu, 120), // (a name and a number: no room for the whole line)
    quality: text(r.quality, 12), fps: number(r.fps, 0, 1000), playing: yes(r.playing), stage: text(r.stage, 40), percent: text(r.percent, 6), mode: text(r.mode, 20), place: text(r.place, 60),
    x: whole(r.x, -1e5, 1e5), z: whole(r.z, -1e5, 1e5), hour: number(r.hour, 0, 24), bot: yes(r.bot), more: JSON.stringify(more),
  };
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

const COLUMNS = ['id', 'at', 'visit', 'kind', 'what', 'alike', 'ms', 'over', 'version', 'browser', 'system', 'gpu', 'quality', 'fps', 'playing', 'stage', 'percent', 'mode', 'place', 'x', 'z', 'hour', 'bot', 'more'];
// (again under the same id: the stop has grown longer, or is over; when it began, and what it was, stays)
const KEEP_IT = `INSERT INTO reports (${COLUMNS}) VALUES (${COLUMNS.map(() => '?')}) ON CONFLICT (id) DO UPDATE SET ms = max(coalesce(ms, 0), coalesce(excluded.ms, 0)), over = max(coalesce(over, 0), coalesce(excluded.over, 0)), more = excluded.more WHERE reports.kind = excluded.kind AND reports.visit IS excluded.visit`;
// (when the day is full nothing is written any more, not even the count: a flood costs reading only)
const COUNT = 'INSERT INTO days (day, n) VALUES (?, 1) ON CONFLICT (day) DO UPDATE SET n = n + 1 WHERE n < ? RETURNING n';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/report' || url.search) return no(404, 'not here');
    if (request.method !== 'POST') return no(405, 'reports are sent here, and read elsewhere');
    if (String(env.OPEN) !== '1') return no(503, 'shut');
    if (!String(env.ORIGINS ?? '').split(',').map((o) => o.trim()).filter(Boolean).includes(request.headers.get('Origin') ?? '')) return no(403, 'not from there');
    if (env.OFTEN && !(await env.OFTEN.limit({ key: counted(request.headers.get('CF-Connecting-IP')) })).success) return no(429, 'too often');
    let body = null, r = null;
    try { body = await bodyOf(request); } catch { return no(400, 'not a report'); } // (broken off)
    if (body === null) return no(413, 'too long');
    try { r = taken(JSON.parse(body), Date.now()); } catch { /* not JSON */ }
    if (!r) return no(400, 'not a report');
    try {
      if (!(await env.DB.prepare(COUNT).bind(new Date(r.at).toISOString().slice(0, 10), A_DAY).first())) return no(429, 'enough for today');
      await env.DB.prepare(KEEP_IT).bind(...COLUMNS.map((c) => r[c])).run();
    } catch { return no(503, 'not now'); } // (full, or away: the game does not ask again)
    return no(204);
  },
  async scheduled(_, env) {
    const old = Date.now() - KEEP;
    await env.DB.batch([
      env.DB.prepare('DELETE FROM reports WHERE at < ?').bind(old), env.DB.prepare('DELETE FROM days WHERE day < ?').bind(new Date(old).toISOString().slice(0, 10)),
      env.DB.prepare('DELETE FROM reports WHERE at < (SELECT at FROM reports ORDER BY at DESC LIMIT 1 OFFSET ?)').bind(ROWS - 1), // (fewer: compared with nothing, none goes)
    ]);
  },
};
