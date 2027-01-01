// Takes in crash reports (docs/crash-reports.md): POST /report, only from the game's own pages. What the game sends is not believed: every field is cut to its
// kind and length, and what is not known is left out. The sender's address is used to count how often it asks, in memory, and is written down nowhere.
const MOST = 12_000, A_DAY = 3000, KEEP = 90 * 86_400_000; // characters in a report; reports in a day; ms until one is thrown away
export const KINDS = ['error', 'start', 'freeze', 'pictures', 'stall', 'graphics', 'crash'];
const no = (status, text = null) => new Response(text, { status, headers: { 'Cache-Control': 'no-store' } });

const text = (v, n) => (typeof v === 'string' && v ? v.slice(0, n) : null);
const number = (v, from, to) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(to, Math.max(from, v)) : null);
const whole = (v, from, to) => { const n = number(v, from, to); return n === null ? null : Math.round(n); };
const yes = (v) => (v === true ? 1 : v === false ? 0 : null);

/** What is kept of a report, or null. Pure: tools/test_crash_watch.mjs. */
export function taken(r, now) {
  if (!r || typeof r !== 'object' || !KINDS.includes(r.kind) || !/^[\w-]{8,40}$/.test(r.id ?? '')) return null;
  const what = text(r.what, 300) ?? '';
  const steps = Array.isArray(r.steps) ? r.steps.slice(-25).map((s) => [number(s?.[0], -1e6, 1e6), text(s?.[1], 80)]).filter((s) => s[1]) : [];
  const more = { steps, stack: text(r.stack, 2000), chip: text(r.chip, 20), screen: text(r.screen, 40), cores: whole(r.cores, 0, 1024), memory: number(r.memory, 0, 1024), drawn: text(r.drawn, 20), car: text(r.car, 20), lastMs: whole(r.lastMs, 0, 1e9), times: whole(r.times, 0, 1e6) };
  return {
    id: r.id, at: now, visit: /^[\w-]{8,40}$/.test(r.visit ?? '') ? r.visit : null, kind: r.kind, what,
    alike: `${r.kind}: ${what.replace(/0x[\da-f]+|\d+(\.\d+)?/gi, '#')}`.slice(0, 200), // (the same fault with other numbers in it)
    ms: whole(r.ms, 0, 86_400_000), over: yes(r.over), version: text(r.version, 40), browser: text(r.browser, 40), system: text(r.system, 40), gpu: text(r.gpu, 120),
    quality: text(r.quality, 12), fps: number(r.fps, 0, 1000), playing: yes(r.playing), stage: text(r.stage, 40), percent: text(r.percent, 6), mode: text(r.mode, 20), place: text(r.place, 60),
    x: whole(r.x, -1e5, 1e5), z: whole(r.z, -1e5, 1e5), hour: number(r.hour, 0, 24), bot: yes(r.bot), more: JSON.stringify(more),
  };
}

const COLUMNS = ['id', 'at', 'visit', 'kind', 'what', 'alike', 'ms', 'over', 'version', 'browser', 'system', 'gpu', 'quality', 'fps', 'playing', 'stage', 'percent', 'mode', 'place', 'x', 'z', 'hour', 'bot', 'more'];
// (again under the same id: the stop has grown longer, or is over; when it began, and what it was, stays)
const KEEP_IT = `INSERT INTO reports (${COLUMNS}) VALUES (${COLUMNS.map(() => '?')}) ON CONFLICT (id) DO UPDATE SET ms = max(coalesce(ms, 0), coalesce(excluded.ms, 0)), over = max(coalesce(over, 0), coalesce(excluded.over, 0)), more = excluded.more WHERE reports.kind = excluded.kind`;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/report') return no(404, 'not here');
    if (request.method !== 'POST') return no(405, 'reports are sent here, and read elsewhere');
    if (String(env.OPEN) !== '1') return no(503, 'shut');
    if (!String(env.ORIGINS ?? '').split(',').map((o) => o.trim()).filter(Boolean).includes(request.headers.get('Origin') ?? '')) return no(403, 'not from there');
    if (Number(request.headers.get('Content-Length')) > MOST) return no(413, 'too long');
    if (env.OFTEN && !(await env.OFTEN.limit({ key: request.headers.get('CF-Connecting-IP') ?? 'nobody' })).success) return no(429, 'too often');
    const body = await request.text(); if (body.length > MOST) return no(413, 'too long');
    let r = null; try { r = taken(JSON.parse(body), Date.now()); } catch { /* not JSON */ }
    if (!r) return no(400, 'not a report');
    const day = new Date(r.at).toISOString().slice(0, 10);
    const { n } = await env.DB.prepare('INSERT INTO days (day, n) VALUES (?, 1) ON CONFLICT (day) DO UPDATE SET n = n + 1 RETURNING n').bind(day).first();
    if (n > A_DAY) return no(429, 'enough for today');
    await env.DB.prepare(KEEP_IT).bind(...COLUMNS.map((c) => r[c])).run();
    return no(204);
  },
  async scheduled(_, env) {
    const old = Date.now() - KEEP;
    await env.DB.batch([env.DB.prepare('DELETE FROM reports WHERE at < ?').bind(old), env.DB.prepare('DELETE FROM days WHERE day < ?').bind(new Date(old).toISOString().slice(0, 10))]);
  },
};
