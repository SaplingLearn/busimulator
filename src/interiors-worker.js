// Builds what of an inside takes long (src/interiors-make.js) away from the main thread. The other end is src/interiors.js.
//   in   { kit }                                 first: the address of kit.bin
//        { ref, job, url, eye, far, empty }         a building, seen from eye (world: x, z): the rooms behind the panes within `far` first
//        { stop }                                not wanted any more
//   out  { ref, job, made } then { ref, job, rest }, or { ref, job, error }
// Two buildings on the way take turns, one piece each: a small one is not held up by a large one.
import './file-names.js'; // first
import { decodeBuilding, decodeKit } from './interiors-data.js';
import { panesOf } from './glass-inside.js';
import { frontRooms, makeInside } from './interiors-make.js';

const jobs = new Map();
let kit = null, kitAt = '', runs = false;
const get = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.arrayBuffer(); };
const buffers = (o) => [...new Set(Object.values(o).filter((v) => ArrayBuffer.isView(v)).map((v) => v.buffer))];

const furniture = () => get(kitAt).then(decodeKit).catch((e) => { kit = null; throw e; }); // (failed: the next house asks again)

async function start(m) {
  const job = { ref: m.ref, job: m.job, steps: null };
  jobs.set(m.ref, job);
  try {
    const [b, k] = await Promise.all([get(m.url).then(decodeBuilding), kit ??= furniture()]);
    if (jobs.get(m.ref) !== job) return;
    const cos = Math.cos(b.yaw), sin = Math.sin(b.yaw), panes = panesOf(b, (x, z) => [b.x + x * cos + z * sin, b.z - x * sin + z * cos]);
    job.steps = makeInside(b, k, { empty: m.empty, front: frontRooms(b, m.eye, m.far, panes) });
    run();
  } catch (e) { fail(job, e); }
}
function fail(job, e) { if (jobs.get(job.ref) === job) { jobs.delete(job.ref); postMessage({ ref: job.ref, job: job.job, error: e.message }); } }

const pause = new MessageChannel(), next = () => pause.port2.postMessage(0);
pause.port1.onmessage = () => {
  const until = performance.now() + 12;
  runs = false;
  while (performance.now() < until) {
    let any = false;
    for (const job of [...jobs.values()]) {
      if (!job.steps) continue;
      any = true;
      try {
        const r = job.steps.next();
        if (r.done) jobs.delete(job.ref);
        else if (r.value) postMessage({ ref: job.ref, job: job.job, ...r.value }, buffers(r.value.made ?? r.value.rest));
      } catch (e) { fail(job, e); }
    }
    if (!any) return;
  }
  run();
};
function run() { if (!runs) { runs = true; next(); } }

onmessage = ({ data }) => {
  if (data.kit) { kitAt = data.kit; kit = furniture(); kit.catch(() => {}); } else if (data.stop) jobs.delete(data.stop); else start(data);
};
