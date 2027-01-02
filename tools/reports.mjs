#!/usr/bin/env node
// Reads the crash reports (docs/crash-reports.md) out of Cloudflare's database:  npm run reports -- [what]      It only ever reads.
const HELP = `node tools/reports.mjs                 faults of the last 7 days, alike ones together, what met most visits first
  --days <n>                         further back (at most 90: older ones are deleted)
  --new                              the newest first
  --bots                             with those of robots (our own test browsers)
  --group <number or words>          the single reports of a group: its number in the list (with the same --days, --new, --bots), or words of it
  <id>                               one report whole, with its last steps; the first letters of the id are enough
  --trace <id>                       ... and its stack as lines of our source: builds the report's commit once more, with source maps, in a
                                     temporary folder (half a minute to two; the names of the scripts come out the same)
  --trace <id> --dist <folder>       ... with a build that is there already: npx vite build --sourcemap hidden --outDir <folder>, of the same commit
  --json                             the same as JSON
  --local <folder>                   out of a local database (wrangler's --persist-to) instead`;
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { SourceMap } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), CONFIG = path.join(ROOT, 'server/reports/wrangler.jsonc'), DAY = 86_400_000, MOST = 5000; // reports read at once
class Wrong extends Error {} // something to say in one line, without a stack

// ---- what is asked. Nothing of the command line gets into SQL but numbers and ids that look like one
export const quoted = (s) => `'${String(s).replaceAll('\0', '').replaceAll("'", "''")}'`;
const COLUMNS = `id, at, visit, kind, what, alike, ms, over, version, browser, system, gpu, quality, playing, stage, place, bot, json_extract(more, '$.chip') AS chip`;
export const listSql = ({ days = 7, bots = false }, now = Date.now()) => `SELECT ${COLUMNS} FROM reports WHERE at >= ${Math.round(now - days * DAY)}${bots ? '' : ' AND coalesce(bot, 0) = 0'} ORDER BY at DESC LIMIT ${MOST}`;
export function oneSql(id) { if (!/^[\w-]{4,40}$/.test(id ?? '')) throw new Wrong(`not an id: ${plain(id)}`); return `SELECT * FROM reports WHERE substr(id, 1, ${id.length}) = ${quoted(id)} ORDER BY at DESC LIMIT 5`; }

export function wranglerArgs(sql, local = null) { return ['wrangler', 'd1', 'execute', 'busimulator-reports', ...(local ? ['--local', '--persist-to', path.resolve(local)] : ['--remote']), '--json', '-c', CONFIG, '--command', sql]; }
function ask(sql, local) {
  if (!local && !process.env.CLOUDFLARE_ACCOUNT_ID) throw new Wrong('CLOUDFLARE_ACCOUNT_ID is not set: export CLOUDFLARE_ACCOUNT_ID=<the account the game is published in; `npx wrangler whoami` lists them>');
  const r = spawnSync('npx', wranglerArgs(sql, local), { cwd: ROOT, encoding: 'utf8', maxBuffer: 1e9, stdio: ['ignore', 'pipe', 'pipe'] }); // (no shell in between)
  let said = null; try { said = JSON.parse(r.stdout.slice(r.stdout.search(/^[[{]/m))); } catch { /* not JSON: wrangler did not get that far */ }
  if (r.status || !Array.isArray(said)) throw new Wrong(`wrangler: ${plain(said?.error?.text ?? said?.error ?? (r.stderr || r.stdout || r.error?.message || 'said nothing')).slice(0, 600)}`);
  return said[0]?.results ?? [];
}

// ---- what is made of it (pure: tools/test_reports_server.mjs)
/** Others wrote this: nothing of it may steer the terminal. */
export const plain = (s) => (typeof s === 'string' ? s : s == null ? '' : typeof s === 'object' ? JSON.stringify(s) : String(s)).replace(/[^\P{C}\n]/gu, '');
const most = (list) => { const n = new Map(); for (const v of list) if (v) n.set(v, (n.get(v) ?? 0) + 1); return [...n].sort((a, b) => b[1] - a[1]).map(([value, times]) => ({ value, times })); };
/** Reports, newest first -> groups of alike ones: what met most visits first, or the newest. */
export function grouped(rows, { newest = false } = {}) {
  const by = new Map(); for (const r of rows) { if (!by.has(r.alike)) by.set(r.alike, []); by.get(r.alike).push(r); }
  const list = [...by].map(([alike, l]) => ({
    alike, kind: l[0].kind, what: l[0].what, times: l.length, visits: new Set(l.map((r) => r.visit ?? r.id)).size, last: Math.max(...l.map((r) => r.at)), first: Math.min(...l.map((r) => r.at)), worst: Math.max(0, ...l.map((r) => r.ms ?? 0)) || null,
    versions: most(l.map((r) => r.version)), chips: most(l.map((r) => r.gpu ?? r.chip)), systems: most(l.map((r) => [r.system, r.browser].filter(Boolean).join(', '))),
  }));
  return list.sort((a, b) => (newest ? 0 : b.visits - a.visits || b.times - a.times) || b.last - a.last || (a.alike < b.alike ? -1 : 1));
}
/** The groups meant by --group: a number of the list, or words. */
export function picked(groups, which) { if (/^\d{1,4}$/.test(which)) return groups.slice(which - 1, which); const w = which.toLowerCase(); return groups.filter((g) => g.alike.toLowerCase().includes(w) || g.what.toLowerCase().includes(w)); }

export const long = (ms) => (ms == null ? '' : ms < 1000 ? `${ms} ms` : ms < 120_000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.round(ms / 60_000)} min`);
export const ago = (at, now = Date.now()) => { const m = Math.max(0, now - at) / 60_000; return m < 1 ? 'just now' : m < 60 ? `${Math.round(m)} min ago` : m < 48 * 60 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`; };
const few = (l, n = 3) => l.slice(0, n).map((v) => `${v.value}${v.times > 1 ? ` (${v.times})` : ''}`).join(', ') + (l.length > n ? ` and ${l.length - n} more` : ''), s = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
export const groupText = (g, n, now) => plain([`${String(n).padStart(3)}  ${g.kind}: ${g.what.replaceAll('\n', ' ')}`, `     ${s(g.times, 'time')}, ${s(g.visits, 'visit')}, last ${ago(g.last, now)}${g.worst ? `, at worst ${long(g.worst)}` : ''}`, ...[['versions', g.versions], ['chips', g.chips], ['on', g.systems]].filter(([, l]) => l.length).map(([w, l]) => `     ${w}: ${few(l)}`)].join('\n'));
export const rowText = (r, now) => plain(`${r.id}  ${new Date(r.at).toISOString().slice(0, 16).replace('T', ' ')} UTC (${ago(r.at, now)})\n     ${[`${r.kind}: ${r.what}`, r.ms != null && `${long(r.ms)}${r.over === 0 ? ' and going on' : ''}`, r.version, r.system, r.browser, r.gpu, r.quality, r.place ? `at ${r.place}` : r.stage && `stage ${r.stage}`].filter(Boolean).join(', ').replaceAll('\n', ' ')}`);
export function oneText(r, lines = null) {
  let more = {}; try { more = JSON.parse(r.more) ?? {}; } catch { /* as if there were none */ }
  const { steps = [], stack, ...rest } = more, out = [`${r.kind}: ${r.what}`, ''];
  for (const [k, v] of Object.entries({ ...r, at: new Date(r.at).toISOString(), ms: r.ms == null ? null : `${r.ms} (${long(r.ms)})`, ...rest })) if (v !== null && v !== '' && !['kind', 'what', 'alike', 'more'].includes(k)) out.push(`  ${k.padEnd(9)} ${v}`);
  if (steps.length) out.push('', 'what happened before (seconds of the visit)', ...steps.map(([t, w]) => `  ${String(t ?? '').padStart(8)}  ${w}`));
  if (stack) out.push('', 'stack', ...stack.split('\n').map((l) => `  ${l}`));
  if (lines) out.push('', 'in our source', ...lines.map((l) => `  ${l}`));
  return plain(out.join('\n'));
}

/** A minified stack as lines of the source. mapOf('play-AbCd1234.js') -> node's SourceMap, or null: that line stays as it is. Chrome, Firefox and Safari alike. */
export function resolved(stack, mapOf) {
  return stack.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
    let tail = '';
    const to = l.replace(/(?:[\w.-]*\/)*([\w.-]+\.js):(\d+):(\d+)/, (as, file, line, column) => {
      const map = mapOf(file), e = map?.findEntry(line - 1, column - 1); if (!e?.originalSource) return as; // (a stack counts from 1, the map from 0)
      const i = map.payload.sources.indexOf(e.originalSource), code = map.payload.sourcesContent?.[i]?.split('\n')[e.originalLine]?.trim();
      if (code) tail = `\n      ${code.length > 140 ? `${code.slice(0, 140)} ...` : code}`;
      return `${e.originalSource.replace(/^(\.\.?\/)+/, '').replace(/^.*?\/(?=(src|node_modules)\/)/, '')}:${e.originalLine + 1}:${e.originalColumn + 1}${e.name ? ` ${e.name}` : ''}`;
    });
    return to + tail;
  });
}
/** The maps of a build's folder. */
export function mapsIn(dist) {
  const read = new Map();
  return (file) => { if (!read.has(file)) { const f = ['assets', '.'].map((d) => path.join(dist, d, `${path.basename(file)}.map`)).find((p) => fs.existsSync(p)); read.set(file, f ? new SourceMap(JSON.parse(fs.readFileSync(f, 'utf8'))) : null); } return read.get(file); };
}

/** The report's commit, built with maps in a folder of its own: this one may have moved on. fn(the build's folder). */
function withBuild(version, fn) {
  if (!/^[\da-f]{7,40}$/.test(version ?? '')) throw new Wrong(`the report's version is "${plain(version) || 'not known'}", no commit: nothing to build. With a build at hand: --dist <folder>`);
  let commit; try { commit = execFileSync('git', ['rev-parse', '--verify', '--quiet', `${version}^{commit}`], { cwd: ROOT, encoding: 'utf8' }).trim(); } catch { throw new Wrong(`commit ${version} is not here: git fetch`); }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'reports-trace-'));
  try {
    console.error(`building ${version} with source maps ...`);
    fs.mkdirSync(path.join(tmp, 'tree')); const tar = path.join(tmp, 'tree.tar'), tree = path.join(tmp, 'tree');
    execFileSync('git', ['archive', '-o', tar, commit], { cwd: ROOT }); execFileSync('tar', ['-xf', tar, '-C', tree]); fs.rmSync(tar);
    fs.symlinkSync(fs.realpathSync(path.join(ROOT, 'node_modules')), path.join(tree, 'node_modules')); // (the packages of today: if three.js was another then, its names differ, and the lines stay as they are)
    const r = spawnSync(process.execPath, [path.join(tree, 'node_modules/vite/bin/vite.js'), 'build', '--sourcemap', 'hidden', '--outDir', path.join(tree, 'dist')], { cwd: tree, encoding: 'utf8', maxBuffer: 1e8, env: { ...process.env, WORKERS_CI_COMMIT_SHA: commit } });
    if (r.status) throw new Wrong(`the build failed: ${(r.stderr || r.stdout).slice(-600)}`);
    return fn(path.join(tree, 'dist'));
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

export function options(argv) {
  const o = { days: 7 }, words = { '--days': 'days', '--group': 'group', '--trace': 'trace', '--dist': 'dist', '--local': 'local' }, flags = { '--json': 'json', '--bots': 'bots', '--new': 'newest', '--help': 'help', '-h': 'help' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]; if (flags[a]) o[flags[a]] = true; else if (words[a]) { if (argv[i + 1] === undefined) throw new Wrong(`${a} wants a word after it`); o[words[a]] = argv[++i]; } else if (a.startsWith('-') || o.id) throw new Wrong(`what is ${plain(a)}? --help`); else o.id = a;
  }
  o.days = Number(o.days); if (!(o.days > 0 && o.days <= 3650)) throw new Wrong('--days wants a number');
  if (o.dist && !o.trace) throw new Wrong('--dist goes with --trace <id>');
  return o;
}

function main() {
  const o = options(process.argv.slice(2)), show = (json, say) => console.log(o.json ? JSON.stringify(json, null, 2) : say()); if (o.help) return console.log(HELP);
  if (o.id || o.trace) {
    const rows = ask(oneSql(o.trace ?? o.id), o.local); if (!rows.length) throw new Wrong('no such report'); if (rows.length > 1) throw new Wrong(`more than one begins like that: ${rows.map((r) => plain(r.id)).join(' ')}`);
    const r = rows[0]; let lines = null;
    if (o.trace) {
      let stack = null; try { stack = JSON.parse(r.more).stack; } catch { /* none */ }
      if (!stack) throw new Wrong('this report has no stack (only errors do)');
      const look = (dist) => { const mapOf = mapsIn(dist); lines = resolved(stack, mapOf); if (![...stack.matchAll(/([\w.-]+\.js):\d+:\d+/g)].some(([, f]) => mapOf(f))) console.error(`no source map in the build fits this stack: ${o.dist ? 'another commit, or built without --sourcemap hidden' : 'the packages were others then, or it comes from a page and not a script'}`); };
      if (o.dist) look(path.resolve(o.dist)); else withBuild(r.version, look);
    }
    return show({ ...r, more: JSON.parse(r.more ?? 'null'), ...(lines && { source: lines }) }, () => oneText(r, lines));
  }
  const rows = ask(listSql(o), o.local), groups = grouped(rows, o);
  if (rows.length === MOST) console.error(`only the newest ${MOST} were read`);
  if (o.group) {
    const names = new Set(picked(groups, o.group).map((g) => g.alike)), of = rows.filter((r) => names.has(r.alike)); if (!of.length) throw new Wrong('no such group');
    return show(of, () => of.map((r) => rowText(r)).join('\n'));
  }
  return show(groups, () => (groups.length ? `${s(rows.length, 'report')} in ${s(o.days, 'day')}, ${s(groups.length, 'kind')}\n\n${groups.map((g, i) => groupText(g, i + 1)).join('\n\n')}` : `nothing in ${s(o.days, 'day')}`));
}
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) try { main(); } catch (e) { if (!(e instanceof Wrong)) throw e; console.error(e.message); process.exitCode = 1; }
