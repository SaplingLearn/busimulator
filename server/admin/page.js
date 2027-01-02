// The admin page. Everything it shows was written by strangers: it goes in as text (h() below), never as markup; the browser is told to refuse anything else (worker.js).
// Three views in the address: #overview, #crashes (then #crashes/group/<alike>, #crashes/report/<id>), #bugs.
const MIN = 60_000, $ = (id) => document.getElementById(id), main = $('main');

/** An element: what is given goes in as words or as elements. 'on...' is a listener, the rest attributes; false and null leave one out. */
function put(el, props, kids) {
  for (const [k, v] of Object.entries(props ?? {})) if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (v !== null && v !== undefined && v !== false) el.setAttribute(k, v === true ? '' : v);
  el.append(...kids.flat(9).filter((k) => k !== null && k !== undefined && k !== false && k !== '')); return el;
}
const h = (tag, props, ...kids) => put(document.createElement(tag), props, kids), s = (tag, props, ...kids) => put(document.createElementNS('http://www.w3.org/2000/svg', tag), props, kids);

// ---- words
const BOSTON = { timeZone: 'America/New_York' }, full = new Intl.DateTimeFormat('en-US', { ...BOSTON, month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }), clock = new Intl.DateTimeFormat('en-US', { ...BOSTON, hour: 'numeric', minute: '2-digit' });
const day = (d, o = { month: 'short', day: 'numeric' }) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { ...o, timeZone: 'UTC' }); // (a day of the calendar, wherever one sits)
const num = (n) => (n ?? 0).toLocaleString('en-US'), many = (n, w) => `${num(n)} ${w}${n === 1 ? '' : 's'}`, mins = (m) => (m === null || m === undefined ? 'not known' : m > 0 && m < 1 ? 'under a minute' : many(m, 'minute'));
const ago = (at) => { const m = Math.max(0, Date.now() - at) / MIN, of = (n, w) => `${many(Math.round(n), w)} ago`; return m < 1 ? 'just now' : m < 59.5 ? of(m, 'minute') : m < 23.5 * 60 ? of(m / 60, 'hour') : of(m / 1440, 'day'); };
const since = (at) => h('time', { datetime: new Date(at).toISOString(), title: `${full.format(at)}, Boston`, 'data-at': at }, ago(at)), when = (at) => h('span', null, full.format(at), ' (', since(at), ')');
const long = (ms) => (ms < 1000 ? `${Math.round(ms)} ms` : ms < 120_000 ? `${Math.round(ms / 100) / 10} seconds` : `${Math.round(ms / MIN)} minutes`), plays = (n) => { if (!Number.isFinite(n)) return null; const t = Math.round(n * 60); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; } /* minutes, or hours: 18.25 is 18:15 */;
const KINDS = { error: 'Fault in the code', start: 'Did not start', freeze: 'Froze', pictures: 'Picture stood still', stall: 'Browser stood still', graphics: 'Graphics lost', crash: 'Ended without a word' };
const STATE = { new: 'New', open: 'Open', seen: 'Seen', fixed: 'Fixed' }, few = (l, n = 3) => l.slice(0, n).join(', ') + (l.length > n ? ` and ${l.length - n} more` : ''), dots = (...l) => h('span', null, l.filter((v) => v !== null && v !== undefined && v !== '' && v !== false).flatMap((v, i) => (i ? [' · ', v] : [v])));
const machine = (r) => dots(r.system, r.browser, r.gpu, r.quality && `${r.quality} quality`, r.fps !== null && r.fps !== undefined && `${Math.round(r.fps)} pictures a second`);
const say = (t) => { $('said').textContent = t; clearTimeout(say.timer); say.timer = setTimeout(() => { $('said').textContent = ''; }, 4000); };

// ---- asking. What was read stays until it is old or something has changed: the database counts every row it looks at
class Trouble extends Error {}
async function ask(path, body) {
  let r; try { r = await fetch(`/api/${path}`, { redirect: 'manual', signal: AbortSignal.timeout(20_000), ...(body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) }); } catch { throw new Trouble('The server does not answer. Is this computer online?'); }
  const json = r.headers.get('Content-Type')?.startsWith('application/json'), v = json ? await r.json().catch(() => null) : null;
  if (r.type === 'opaqueredirect' || !json && [401, 403].includes(r.status)) throw new Trouble('Your sign-in has run out. Load the page again to sign in.');
  if (!r.ok || !v) throw Object.assign(new Trouble(v?.error ?? `The server answered with an error (${r.status}).`), { gone: r.status === 404 }); return v;
}
const had = new Map(); // address -> { v, at }
const read = async (path, age = 5 * MIN) => { const c = had.get(path); if (c && Date.now() - c.at < age) return c.v; const v = await ask(path); had.set(path, { v, at: Date.now() }); return v; };
const forget = (begin) => { for (const k of had.keys()) if (k.startsWith(begin)) had.delete(k); };
const q = (o) => new URLSearchParams(Object.entries(o).filter(([, v]) => v !== '' && v !== null)).toString();

// ---- pieces
/** Buttons of which one is down. */
const choice = (name, options, now, pick, key = name) => h('div', { class: 'choice', role: 'group', 'aria-label': name }, options.map(([v, words]) => h('button', { type: 'button', 'aria-pressed': String(v === now), 'data-key': `${key}:${v}`, onclick: () => v !== now && pick(v) }, words)));
const facts = (pairs) => h('dl', { class: 'facts-list' }, pairs.filter(([, v]) => v !== null && v !== undefined && v !== '' && !(Array.isArray(v) && !v.length)).map(([k, v]) => [h('dt', null, k), h('dd', { class: 'words' }, v)]));
const copy = (words) => h('button', { type: 'button', class: 'button', 'data-key': 'copy', onclick: async () => { try { await navigator.clipboard.writeText(words); say('Copied'); } catch { say('This browser does not let the page copy'); } } }, 'Copy for a developer');
const empty = (words) => h('p', { class: 'empty' }, words);
async function change(path, body, done) { try { await ask(path, body); forget(path.split('/')[0] === 'bug' ? 'bugs' : 'crash'); had.delete('now'); say(done); read('now').then(badge, () => {}); } catch (e) { return said(e); } await show({ quiet: true }); }
/** The last steps before it, and the thing itself at the end. */
const steps = (l, end) => h('ol', { class: 'steps' }, l.map(([t, w]) => h('li', null, h('time', null, Number.isFinite(t) ? plays(Math.max(0, t) / 60) : ''), h('span', { class: 'words' }, String(w ?? '')))), end && h('li', { class: 'end' }, h('time'), h('span', { class: 'words' }, end)));
const stepsOf = (r) => (Array.isArray(r.more?.steps) ? r.more.steps.filter(Array.isArray) : []), NAMES = { chip: 'Kind of chip', screen: 'Window', cores: 'Processor cores', memory: 'Memory (GB)', drawn: 'Drawn by', car: 'In the car', lastMs: 'Last sign before (ms)', times: 'Times in this visit' };
const besides = (more) => Object.entries(more ?? {}).filter(([k, v]) => !['steps', 'stack'].includes(k) && v !== null).map(([k, v]) => [NAMES[k] ?? k, typeof v === 'object' ? JSON.stringify(v) : String(v)]);
const spot = (r) => [r.place, r.x != null && r.z != null && `x\u00a0${r.x}, z\u00a0${r.z}`].filter(Boolean).join(', '); // (metres, as the game counts them)
function plain(r, title) { // for a developer, to paste somewhere
  const out = [title, `id ${r.id}`, `at ${new Date(r.at).toISOString()} (${full.format(r.at)} in Boston)`]; for (const k of ['ms', 'over', 'version', 'system', 'browser', 'gpu', 'quality', 'fps', 'playing', 'stage', 'percent', 'mode', 'place', 'x', 'z', 'hour']) if (r[k] !== null && r[k] !== undefined) out.push(`${k} ${r[k]}`);
  for (const [k, v] of Object.entries(r.more ?? {})) if (!['steps', 'stack'].includes(k)) out.push(`${k} ${typeof v === 'object' ? JSON.stringify(v) : v}`);
  const l = stepsOf(r); if (l.length) out.push('', 'before it (seconds of the visit):', ...l.map(([t, w]) => `  ${t ?? ''}  ${w}`)); if (r.more?.stack) out.push('', 'stack:', String(r.more.stack)); return `${out.join('\n')}\n`;
}

// ---- players per day, drawn
const range = { days: 90 };
function chart(all, today) {
  const box = h('div', { class: 'chart', tabindex: '0', role: 'group', 'aria-label': 'Players per day. The arrow keys go from day to day; the same numbers are in the table below.', 'data-key': 'chart' }), tip = h('div', { class: 'tip', hidden: true, 'aria-live': 'polite' });
  const step = range.days > 120 ? 7 : 1, shown = all.slice(-range.days), list = []; // (a year: a column for each week, or they would be thinner than a hair)
  for (let i = shown.length; i > 0; i -= step) { const l = shown.slice(Math.max(0, i - step), i), sum = (k) => l.reduce((t, d) => t + d[k], 0); list.unshift({ from: l[0].day, to: l.at(-1).day, n: sum('players') / l.length, fresh: sum('fresh'), visits: sum('visits'), median: step === 1 ? l[0].median : null }); }
  let at = -1, bands = [], spots = [];
  function point(i) {
    bands[at]?.classList.remove('on'); at = i; const d = list[i]; tip.hidden = !d; if (!d) return; bands[i].classList.add('on');
    tip.replaceChildren(h('b', null, step === 1 ? many(d.n, 'player') : `${num(Math.round(d.n * 10) / 10)} players a day`), h('span', null, step === 1 ? day(d.from, { weekday: 'long', month: 'short', day: 'numeric' }) : `${day(d.from)} to ${day(d.to)}`, d.to === today ? ', so far' : ''), h('span', null, `${num(d.fresh)} new, ${many(d.visits, 'visit')}`), d.median !== null && d.visits > 0 && h('span', null, `half stayed ${mins(d.median)} or longer`));
    const w = box.clientWidth, t = tip.offsetWidth, x = spots[i] + 14 + t > w ? spots[i] - 14 - t : spots[i] + 14; tip.style.left = `${Math.max(0, Math.min(w - t, x))}px`;
  }
  function draw() {
    const W = box.clientWidth, H = box.clientHeight; if (!W || !H) return; const top = Math.max(1, ...list.map((d) => d.n)), rough = top / 4, ten = 10 ** Math.floor(Math.log10(rough)), tick = Math.max(1, [1, 2, 5, 10].map((v) => v * ten).find((v) => v >= rough)), most = Math.ceil(top / tick) * tick;
    const L = 10 + 8 * num(most).length, B = H - 24, T = 8, slot = (W - L) / list.length, wide = Math.max(1, Math.min(24, slot - 2)), y = (n) => B - (B - T) * n / most, svg = s('svg', { viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' });
    for (let v = 0; v <= most; v += tick) svg.append(s('line', { class: 'grid', x1: L, x2: W, y1: Math.round(y(v)) + .5, y2: Math.round(y(v)) + .5 }), s('text', { x: L - 8, y: y(v) + 4, 'text-anchor': 'end' }, num(v)));
    spots = list.map((_, i) => L + slot * (i + .5)); bands = list.map((_, i) => s('rect', { class: 'band', x: L + slot * i, y: T, width: slot, height: B - T, onpointerenter: () => point(i), onpointerdown: () => point(i) }));
    const bars = list.map((d, i) => { const r = Math.min(4, wide / 2, B - y(d.n)), x = spots[i] - wide / 2; return d.n > 0 && s('path', { class: `bar${d.to === today && step === 1 ? ' part' : ''}`, 'pointer-events': 'none', d: `M${x} ${B}V${y(d.n) + r}q0 ${-r} ${r} ${-r}h${wide - 2 * r}q${r} 0 ${r} ${r}V${B}Z` }); });
    const names = Math.max(1, Math.ceil(list.length / Math.max(2, Math.floor((W - L) / 90)))), dates = list.map((d, i) => { const back = list.length - 1 - i; return back % names === 0 && spots[i] > L + 20 && s('text', { x: Math.min(spots[i], W - 2), y: H - 5, 'text-anchor': back === 0 || spots[i] > W - 24 ? 'end' : 'middle' }, d.to === today && step === 1 ? 'Today' : day(d.from)); });
    put(svg, null, [bands, bars, dates]); box.replaceChildren(svg, tip); if (at >= 0) point(at);
  }
  box.addEventListener('pointerleave', () => point(-1)); box.addEventListener('blur', () => point(-1)); box.addEventListener('focus', () => { if (at < 0 && box.matches(':focus-visible')) point(list.length - 1); });
  box.addEventListener('keydown', (e) => { const to = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: list.length - 1 }[e.key]; if (e.key === 'Escape') point(-1); else if (to !== undefined) { e.preventDefault(); point(Math.max(0, Math.min(list.length - 1, to))); } });
  new ResizeObserver(draw).observe(box); return box;
}
const table = (days) => h('details', { 'data-key': 'table' }, h('summary', null, 'The same as a table'), h('div', { class: 'table', tabindex: '0', role: 'region', 'aria-label': 'Players per day as a table' }, h('table', null,
  h('thead', null, h('tr', null, ['Day', 'Players', 'New', 'Visits', 'Played', 'Half stayed over', 'On average'].map((w) => h('th', { scope: 'col' }, w)))),
  h('tbody', null, days.slice(-range.days).reverse().map((d) => h('tr', null, h('td', null, day(d.day, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })), [d.players, d.fresh, d.visits, d.played].map((n) => h('td', null, num(n))), h('td', null, d.median === null ? '' : `${num(d.median)} min`), h('td', null, d.mean === null ? '' : `${num(d.mean)} min`)))))));

// ---- the views
const views = {
  async overview() {
    const [now, p, c, b] = await Promise.all([read('now', .9 * MIN), read('players', 10 * MIN), read('crashes?days=30', 30 * MIN), read('bugs?state=new', 30 * MIN)]), days = p.today === now.today.day ? [...p.days.slice(0, -1), { ...p.days.at(-1), ...now.today }] : p.days, month = (m) => day(`${m.month}-15`, { month: 'long' }); // (today's column as of this minute)
    const open = c.groups.filter((g) => g.state === 'open').sort((x, y) => y.visits - x.visits || y.last - x.last), span = (n, title) => h('div', null, h('h2', null, title), h('p', { class: 'n' }, num(Math.round(p.last[n].aDay)), h('small', null, ' a day')), h('p', null, `${num(p.last[n].fresh)} new, ${many(p.last[n].visits, 'visit')}`));
    const tile = (title, n, words) => h('div', null, h('h2', null, title), h('p', { class: 'n' }, num(n)), h('p', null, words)), splits = [['System', 'system'], ['Browser', 'browser'], ['Graphics chip', 'chip'], ['Quality', 'quality']], visits = p.last[30].visits;
    return h('div', { class: 'overview' },
      h('h1', { class: 'sr', tabindex: '-1' }, 'Overview'),
      h('div', null,
        h('section', { class: 'sheet numbers', 'aria-label': 'Players' },
          h('div', { class: 'first' }, h('h2', null, 'Playing now'), h('p', { class: 'n' }, num(now.now.playing)), h('p', null, now.now.visits > now.now.playing ? `and ${num(now.now.visits - now.now.playing)} in the menu` : 'in the last 5 minutes')),
          tile('Today', now.today.players, `${num(now.today.fresh)} new, ${many(now.today.visits, 'visit')}`), span(7, 'Last 7 days'), span(30, 'Last 30 days'), h('div', null, h('h2', null, `${month(p.months[0])} so far`), h('p', { class: 'n' }, num(p.months[0].players), h('small', null, p.months[0].players === 1 ? ' person' : ' people')), h('p', null, `${month(p.months[1])}: ${num(p.months[1].players)}`))),
        h('section', { class: 'sheet' }, h('div', { class: 'head' }, h('h2', null, range.days > 120 ? 'Players per day, week by week' : 'Players per day'), choice('How far back', [[30, '30 days'], [90, '90 days'], [365, 'A year']], range.days, (v) => { range.days = v; show({ quiet: true }); })),
          days.some((d) => d.visits) ? [chart(days, p.today), table(days)] : empty('Nobody has been counted yet.')),
        h('section', { class: 'sheet' }, h('div', { class: 'head' }, h('h2', null, 'What they play on'), h('small', null, visits ? `${many(visits, 'visit')} in the last 30 days; half stayed ${mins(p.last[30].median)} or longer` : '')),
          visits ? h('div', { class: 'splits' }, splits.map(([title, k]) => h('div', null, h('h3', null, title), h('ul', null, p.splits[k].map((v) => { const part = v.count / visits, i = h('i'); i.style.width = `${part * 100}%`; return h('li', { title: many(v.count, 'visit') }, h('span', null, v.name), h('span', { class: 'part' }, part > 0 && part < .01 ? 'under 1%' : `${Math.round(part * 100)}%`), h('span', { class: 'track' }, i)); }))))) : empty('No visits in the last 30 days.'))),
      h('div', null,
        h('section', { class: 'sheet' }, h('div', { class: 'head' }, h('h2', null, open.length ? `Open crashes (${num(open.length)})` : 'Open crashes'), c.groups.length > 0 && h('a', { class: 'all', href: '#crashes' }, 'All crashes')),
          open.length ? h('ul', { class: 'rows' }, open.slice(0, 5).map((g) => h('li', null, h('a', { href: groupAt(g) }, h('b', { class: 'words' }, g.what || KINDS[g.kind]), h('small', null, dots(h('span', { class: 'kind' }, KINDS[g.kind] ?? g.kind), many(g.visits, 'visit'), since(g.last))))))) : empty(c.groups.length ? 'None open: all of the last 30 days are seen or fixed.' : 'No crashes in the last 30 days.')),
        h('section', { class: 'sheet' }, h('div', { class: 'head' }, h('h2', null, now.bugs.new ? `New bug reports (${num(now.bugs.new)})` : 'New bug reports'), h('a', { class: 'all', href: '#bugs' }, 'All bug reports')),
          b.rows.length ? h('ul', { class: 'rows' }, b.rows.slice(0, 5).map((r) => h('li', null, h('a', { href: '#bugs' }, h('b', { class: 'words' }, r.what), h('small', null, dots(r.place, since(r.at))))))) : empty('No new bug reports.'))));
  },

  async crashes() {
    const c = await read(`crashes?days=${crashes.days}`, 30 * MIN), n = Object.groupBy(c.groups, (g) => g.state), list = crashes.state ? n[crashes.state] ?? [] : c.groups, count = (k) => `${STATE[k]} ${num(n[k]?.length)}`, pick = (k) => (v) => { crashes[k] = v; show({ quiet: true }); };
    return [h('div', { class: 'bar-top' }, h('h1', { tabindex: '-1' }, 'Crashes'), choice('State', [['open', count('open')], ['seen', count('seen')], ['fixed', count('fixed')], ['', 'All']], crashes.state, pick('state')), h('div', { class: 'right' }, choice('How far back', [[7, '7 days'], [30, '30 days'], [90, '90 days']], crashes.days, pick('days')))),
      list.length ? h('ul', { class: 'cards' }, list.map((g) => h('li', { class: `sheet card ${g.state}` }, groupHead(g, true)))) : h('div', { class: 'sheet' }, empty(c.groups.length ? `No ${crashes.state} crashes in the last ${c.days} days.` : `No crashes in the last ${c.days} days.`))];
  },

  async group(alike) {
    const path = `crash?${q({ alike })}`, c = await read(path, 5 * MIN), g = c.group, older = h('button', { type: 'button', class: 'button more', 'data-key': 'older', onclick: () => more(older, path, c) }, 'Show older ones');
    return [h('a', { class: 'back', href: '#crashes' }, '← All crashes'), h('section', { class: 'sheet card' }, groupHead(g, false)),
      h('section', { class: 'sheet reports' }, h('h2', null, g.times > c.rows.length ? `The newest ${num(c.rows.length)} of ${num(g.times)} reports` : many(g.times, 'report')),
        h('ul', { class: 'rows' }, c.rows.map((r) => h('li', null, h('a', { href: `#crashes/report/${encodeURIComponent(r.id)}` }, h('b', { class: 'words' }, dots(since(r.at), r.ms !== null && `${long(r.ms)}${r.over === 0 ? ' and going on' : ''}`, r.place || r.stage && `loading: ${r.stage}`)), h('small', { class: 'words' }, dots(machine(r), r.version && `version ${r.version}`)))))), c.before && older)];
  },

  async report(id) {
    const { report: r } = await read(`report?${q({ id })}`, 60 * MIN), l = stepsOf(r), kind = KINDS[r.kind] ?? r.kind;
    return [h('a', { class: 'back', href: groupAt(r) }, '← All reports of this crash'), h('div', { class: 'sheet card' }, h('div', null, h('h1', { class: 'words', tabindex: '-1' }, r.what || kind), h('p', { class: 'facts' }, dots(h('span', { class: 'kind' }, kind), when(r.at)))), h('div', { class: 'do' }, copy(plain(r, `${r.kind}: ${r.what}`)))),
      h('div', { class: 'one' }, h('div', null, h('section', { class: 'sheet' }, h('h2', null, 'What is known'), facts([['Stood for', r.ms !== null && `${long(r.ms)}${r.over === 0 ? ' and going on' : r.over ? ', then it went on' : ''}`], ['Where', spot(r)], ['On foot or in', r.mode], ['Hour in the game', plays(r.hour ?? NaN)], ['Loading', r.stage && `${r.stage}${r.percent ? `, ${r.percent}` : ''}`], ['Was playing', r.playing === null ? null : r.playing ? 'yes' : 'not yet'], ['System', r.system], ['Browser', r.browser], ['Graphics', r.gpu], ['Quality', r.quality], ['Pictures a second', r.fps === null ? null : String(Math.round(r.fps * 10) / 10)], ...besides(r.more), ['Version', r.version], ['Robot', r.bot ? 'yes' : null], ['Report', r.id]].filter(([, v]) => v !== false)))),
        h('div', null, h('section', { class: 'sheet' }, h('h2', null, 'Just before'), l.length ? [h('p', { class: 'quiet' }, 'Minutes and seconds since the page was opened'), steps(l, kind)] : empty('No steps were sent with this one.')), r.more.stack && h('section', { class: 'sheet' }, h('h2', null, 'Lines of code'), h('pre', { tabindex: '0', 'aria-label': 'Lines of code' }, String(r.more.stack)))))];
  },

  async bugs() {
    const path = `bugs?${q({ state: bugs.state, q: bugs.q })}`, b = await read(path, 30 * MIN), count = (k) => `${STATE[k]} ${num(b.counts[k])}`, older = h('button', { type: 'button', class: 'button more', 'data-key': 'older', onclick: () => more(older, path, b) }, 'Show older ones');
    const find = h('input', { type: 'search', placeholder: 'Search words or places', 'aria-label': 'Search bug reports', maxlength: 100, 'data-key': 'find', oninput: () => { clearTimeout(bugs.timer); bugs.timer = setTimeout(() => { bugs.q = find.value.trim(); show({ quiet: true }); }, 350); } }); find.value = bugs.q;
    return [h('div', { class: 'bar-top' }, h('h1', { tabindex: '-1' }, 'Bug reports'), choice('State', [['new', count('new')], ['seen', count('seen')], ['fixed', count('fixed')], ['', 'All']], bugs.state, (v) => { bugs.state = v; show({ quiet: true }); }), h('div', { class: 'right' }, find)),
      b.rows.length ? h('ul', { class: 'cards' }, b.rows.map(bugCard)) : h('div', { class: 'sheet' }, empty(bugs.q ? `No bug report${bugs.state ? ` that is ${bugs.state}` : ''} has “${bugs.q}” in it.` : bugs.state ? `No ${bugs.state} bug reports.` : 'Nobody has reported a bug yet.')), b.before && older];
  },
};
const crashes = { days: 30, state: 'open' }, bugs = { state: 'new', q: '', timer: 0 }, groupAt = (g) => `#crashes/group/${encodeURIComponent(g.alike)}`;
function groupHead(g, link) {
  const title = g.what || KINDS[g.kind] || g.kind, set = (v) => change('crash', { alike: g.alike, state: v }, v === 'open' ? 'Open again' : `Marked as ${v}`);
  return [h('div', null, link ? h('a', { class: 'title words', href: groupAt(g), 'data-key': `group:${g.alike}` }, title) : h('h1', { class: 'words', tabindex: '-1' }, title),
    h('p', { class: 'facts' }, dots(h('span', { class: 'kind' }, KINDS[g.kind] ?? g.kind), `${many(g.times, 'time')} in ${many(g.visits, 'visit')}`, h('span', null, 'last ', since(g.last)), h('span', null, 'first ', since(g.first)), g.worst > 0 && `at worst ${long(g.worst)}`)),
    h('p', { class: 'facts words' }, dots(g.versions.length > 0 && `${g.versions.length > 1 ? 'versions' : 'version'} ${few(g.versions)}`, g.chips.length > 0 && few(g.chips), g.systems.length > 0 && few(g.systems)))),
  h('div', { class: 'do' }, g.again && h('small', null, 'It came again after it was dealt with'), choice(`State of: ${title}`, [['open', 'Open'], ['seen', 'Seen'], ['fixed', 'Fixed']], g.state, set, `state:${g.alike}`))];
}
function bugCard(r) {
  const l = stepsOf(r); let sure = false;
  const gone = h('button', { type: 'button', class: 'button bad', 'data-key': `gone:${r.id}`, onclick: () => { if (sure) change('bug/delete', { id: r.id }, 'Deleted'); else { sure = true; gone.textContent = 'Delete for good?'; } }, onblur: () => { sure = false; gone.textContent = 'Delete'; } }, 'Delete'); // (there is no way back: asked twice)
  return h('li', { class: `sheet card ${r.state}` },
    h('div', null, h('p', { class: 'text words' }, r.what), h('p', { class: 'facts words' }, dots(since(r.at), spot(r), r.version && `version ${r.version}`)), h('p', { class: 'facts words' }, machine(r)), r.reach && h('p', { class: 'facts words' }, 'Answer them at: ', h('b', null, r.reach))),
    h('div', { class: 'do' }, choice(`State of the report: ${r.what.slice(0, 60)}`, [['new', 'New'], ['seen', 'Seen'], ['fixed', 'Fixed']], r.state, (v) => change('bug', { id: r.id, state: v }, `Marked as ${v}`), `state:${r.id}`), gone),
    h('details', { 'data-key': `more:${r.id}` }, h('summary', null, 'What the game said'), facts([['When', full.format(r.at)], ['On foot or in', r.mode], ['Hour in the game', plays(r.hour ?? NaN)], ...besides(r.more), ['Report', r.id]]), l.length > 0 && steps(l), r.more.stack && h('pre', { tabindex: '0' }, String(r.more.stack)), h('div', { class: 'more' }, copy(plain(r, `bug: ${r.what}`)))));
}
async function more(button, path, c) { // (what is older goes into the list that is kept, so a repaint has it too)
  button.disabled = true; try { const o = await ask(`${path}${path.endsWith('?') ? '' : '&'}before=${c.before}`); c.rows.push(...o.rows); c.before = o.before; } catch (e) { button.disabled = false; return said(e); } await show({ quiet: true });
}

// ---- which one is shown
let turn = 0, shown = '';
const said = (e) => { const t = $('trouble'); t.hidden = !e; if (!e) return; if (!(e instanceof Trouble)) console.error(e); t.replaceChildren(h('span', null, e instanceof Trouble ? e.message : 'The page has a fault of its own: see the browser\'s console.'), h('button', { type: 'button', class: 'button', onclick: () => (/sign-in/.test(e.message) ? location.reload() : show({ quiet: true })) }, /sign-in/.test(e.message) ? 'Load again' : 'Try again')); };
function where() {
  const [view = '', kind, ...rest] = location.hash.slice(1).split('/'); let arg = rest.join('/'); try { arg = decodeURIComponent(arg); } catch { /* as it stands */ }
  return view === 'crashes' && ['group', 'report'].includes(kind) && arg ? [kind, arg, 'crashes'] : ['crashes', 'bugs'].includes(view) ? [view, '', view] : ['overview', '', 'overview'];
}
/** quiet: the same view once more, with the numbers of now: what was open stays open, and the keyboard stays where it was. */
async function show({ quiet = false } = {}) {
  const mine = ++turn, [view, arg, tab] = where(), late = setTimeout(() => main.classList.add('busy'), 250); let made = null, wrong = null;
  for (const a of document.querySelectorAll('nav a')) if (a.hash === `#${tab}`) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  try { made = await views[view](arg); } catch (e) { wrong = e; } clearTimeout(late); if (mine !== turn) return; main.classList.remove('busy'); said(wrong);
  if (wrong) { if (shown !== view + arg) { main.replaceChildren(h('div', { class: 'sheet' }, empty(wrong.gone ? 'It may have been deleted: reports are kept for 90 days.' : 'Nothing could be loaded.'))); shown = ''; } return; } // (else the numbers from before stay)
  const old = document.activeElement, key = quiet && main.contains(old) ? old.dataset.key : null, caret = key === 'find' ? [old.value, old.selectionStart] : null, open = quiet ? [...main.querySelectorAll('details[open]')].map((d) => d.dataset.key) : [];
  main.replaceChildren(...[made].flat().filter(Boolean)); for (const d of main.querySelectorAll('details')) if (open.includes(d.dataset.key)) d.open = true;
  const back = key && [...main.querySelectorAll('[data-key]')].find((e) => e.dataset.key === key); if (back) { back.focus({ preventScroll: true }); if (caret) { back.value = caret[0]; back.setSelectionRange(caret[1], caret[1]); } } else if (key) main.querySelector('h1')?.focus({ preventScroll: true }); // (its line is gone from the list)
  if (!quiet) { scrollTo(0, 0); main.querySelector('h1')?.focus({ preventScroll: true }); document.title = `${{ overview: 'Overview', crashes: 'Crashes', group: 'Crash', report: 'Crash report', bugs: 'Bug reports' }[view]} - Proto Campus admin`; }
  shown = view + arg; badge();
}
function badge() { const n = had.get('now')?.v.bugs.new ?? 0, b = $('bugs-new'); b.hidden = !n; b.textContent = num(n); b.title = many(n, 'new bug report'); }

// Once a minute while somebody looks: the few numbers of now; the lists only when something has come since they were read, the long count of players every ten minutes.
let last = Date.now();
async function again() {
  if (document.hidden) return; last = Date.now(); for (const t of document.querySelectorAll('time[data-at]')) t.textContent = ago(Number(t.dataset.at));
  const was = had.get('now')?.v; had.delete('now'); let now; try { now = await read('now'); } catch (e) { return said(e); } said(null);
  const crash = had.get('crashes?days=30'); let fresh = where()[0] === 'overview';
  if (was && was.lastBug !== now.lastBug) { forget('bugs'); fresh ||= where()[0] === 'bugs'; }
  if (was && was.lastReport !== now.lastReport) again.crash = true; if (again.crash && !(crash && Date.now() - crash.at < 5 * MIN)) { again.crash = false; forget('crash'); fresh ||= where()[0] === 'crashes'; } // (a month of reports is read for that: not more than every five minutes)
  if (fresh && !main.matches(':has(input:focus)')) await show({ quiet: true }); else badge();
}
setInterval(again, MIN); document.addEventListener('visibilitychange', () => { if (Date.now() - last > .9 * MIN) again(); }); addEventListener('hashchange', () => show());
ask('me').then(({ email }) => $('who').replaceChildren(...(email ? [h('span', null, email), ' '] : []), h('a', { href: '/cdn-cgi/access/logout' }, 'Sign out'))).catch(() => {});
await show(); if (!had.has('now')) read('now').then(badge, () => {});
