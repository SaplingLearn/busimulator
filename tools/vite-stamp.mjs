// Vite plugin: every built page says which version it is, <meta name="build" content="<commit>">, for the crash reports (src/crash-watch.js; tools/reports.mjs --trace
// builds that commit again). In the page and not in a script: a script with the commit in it would get a new name, and be fetched again, at every push.
// tools/vite-share.mjs copies the finished play.html for the seven stops, so those say it too.
import { execFileSync } from 'node:child_process';

const LONG = 9; // letters of a commit
/** The commit this is built from. Cloudflare's builder says it itself; "unknown" where there is no git. */
export function commitOf(root, env = process.env) {
  let sha = env.WORKERS_CI_COMMIT_SHA;
  if (!sha) try { sha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { /* no git, or a copy without its history */ }
  return /^[\da-f]{7,64}$/i.test(sha ?? '') ? sha.slice(0, LONG).toLowerCase() : 'unknown';
}

export default function stamp() {
  let content = 'dev';
  return {
    name: 'stamp',
    configResolved(c) { if (c.command === 'build') content = commitOf(c.root); },
    transformIndexHtml: () => [{ tag: 'meta', attrs: { name: 'build', content }, injectTo: 'head-prepend' }], // (first: a script in the page may ask for it at once)
  };
}
