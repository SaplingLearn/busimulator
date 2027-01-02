// Traffic and people away from the main thread: builds its own copy of the world from the same files and runs
// src/life-core.js on it. Pure modules only, no three.js. The other end is src/life.js; the messages:
//
//   in   { start: { base, baked, seed, busSpacing, warmSeconds, trees, walls } }   first
//        { walls, kind }        walls that systems add later (src/collision.js addWalls)
//        { parked }             the parked cars; the ways and walls of the ground are complete: build the rest
//        { moved }              { k, x, z, h, y, home }: the player has taken or left a parked car (src/driving.js)
//        { struck }             [slot, serial, x, z, heading, what]: he has run into that vehicle of the traffic (src/loose.js)
//        { posts }              trunks, lamp posts and the like that people walk round
//        { fell }               [slot, look, x, z, heading, seconds]: the player has knocked somebody over (src/falls.js)
//        { keep }               discs where nobody stands about (src/happenings/)
//        { spots }              where they sit, stand and lie (src/seats.js)
//        { electric }           which cyclists' bikes have a motor (1 a slot)
//        { classes }            is it a day with classes (src/class-times.js)?
//        { share }              { people, vehicles }: how many of them, 0..1
//        { input, back }        one per picture: where to, seen from where; `back`: frames that are done with
//   out  { input, frames }      the answer to each input: `input` to be used again, a frame for every step
//        { error }              it cannot go on: the main thread takes over
import './file-names.js'; // first
import { baked, setBaked } from './baked.js';
import { joinLanes, joinWays, WAYS_PATH } from './beyond-ways.js';
import { buildCollision, BAKED_SEGMENTS_PATH, decodeGlbSegments } from './collision.js';
import { createLifeCore, FRAME_LENGTH } from './life-core.js';
import { createOccluders } from './occlusion.js';
import { decodePack, inflated, packsOf } from './pack.js';
import { buildPlaces } from './people-places.js';
import { buildRoadnet } from './roadnet.js';
import { createSignals } from './signals.js';
import { applyStreetRecords, RECORDS_PATH } from './street-records.js';
import { onBank } from './streets/bank.js';
import { createDecks, markDecks } from './streets/decks.js';
import { savedSurface } from './surface.js';
import { prepareLanes } from './traffic-sim.js';
import { buildTransitLayout } from './transit-data.js';
import { sweep } from './sweep.js';
import { decodeValues } from './values.js';

let world = null, core = null, wanted = null, posts = null, spots = null, electric = null, clear = null, classes = false;

/** The same steps as startFirst() and startRest() in src/world-start.js, without what is only drawn. */
async function build({ base, baked: files, seed, busSpacing, warmSeconds, trees, walls, year }) {
  const get = async (name, kind = 'json') => { const res = await fetch(base + name); if (!res.ok) throw new Error(`${name} -> HTTP ${res.status}`); return res[kind](); };
  const values = Promise.all(files.map(async (url) => {
    for (const bytes of packsOf(await inflated(url))) { const { meta, arrays } = decodePack(bytes); setBaked(meta.name, decodeValues({ tree: meta.tree, arrays })); } // (just what is read here: src/world-files.js)
  })).catch((err) => console.info('[life] not baked, worked out here:', err.message)); // the dev server while it bakes
  const [map, beyond, records, raw, models, footprints, river, segments] = await Promise.all([get('data/ground.json'), get(WAYS_PATH).catch(() => null), get(RECORDS_PATH).catch(() => null), get('data/roadnet.json'),
    get('data/building-models.json'), get('data/building-footprints.json'), get('data/river.json').catch(() => null), get(BAKED_SEGMENTS_PATH, 'arrayBuffer')]);
  await values;
  joinWays(map, null, beyond);
  joinLanes(raw, beyond);
  const ground = applyStreetRecords(map, records);
  markDecks(ground);
  const net = buildRoadnet(raw), collision = buildCollision({ models, footprints, river, glbSegments: decodeGlbSegments(segments).segments });
  const layout = buildTransitLayout(ground);
  collision.setBounds(ground.bounds);
  collision.addWalls(walls, 'transit');
  const surface = await savedSurface(ground, () => ({ ground, layout, net, collision }));
  const decks = createDecks(ground);
  ground.trees = trees;
  world = {
    net, collision, layout, surface, ground, decks: decks.legs.length ? onBank(decks) : null, seed, busSpacing, warmSeconds, year, signals: createSignals({ roadnet: net, clock: { seconds: 0 } }),
    prepared: baked('traffic-lanes', () => prepareLanes(net)), occluders: await createOccluders({ collision, camera: {}, models }),
  };
}
function begin(parked) {
  world.places = buildPlaces(world);
  core = createLifeCore(world);
  core.parked = parked;
  if (wanted) core.share(wanted);
  if (posts) core.posts(posts);
  if (spots) core.spots(spots);
  if (electric) core.electric(electric);
  if (clear) core.keep(clear);
  if (classes) core.classes(true);
}

const free = [], frames = [], transfer = [], answer = { input: null, frames };
const frame = () => free.pop() ?? new Float32Array(FRAME_LENGTH), keep = (f) => { frames.push(f); };
function go({ input, back }) {
  for (const f of back) free.push(f);
  core.go(input, frame, keep);
  answer.input = input;
  transfer.push(input.buffer);
  for (const f of frames) transfer.push(f.buffer);
  self.postMessage(answer, transfer);
  frames.length = transfer.length = 0;
}

async function take(data) {
  if (data.input) go(data);
  else if (data.start) { await build(data.start); sweep(); }
  else if (data.walls) world.collision.addWalls(data.walls, data.kind, { extra: data.extra });
  else if (data.parked) { begin(data.parked); sweep(); }
  else if (data.moved) core.moved(data.moved);
  else if (data.fell) core?.fell(data.fell);
  else if (data.struck) core?.struck(data.struck);
  else if (data.posts) { posts = data.posts; core?.posts(posts); }
  else if (data.electric) { electric = data.electric; core?.electric(electric); }
  else if (data.spots) { spots = data.spots; core?.spots(spots); }
  else if (data.keep) { clear = data.keep; core?.keep(clear); }
  else if (data.classes !== undefined) { classes = data.classes; core?.classes(classes); }
  else if (data.share) { wanted = { ...wanted, ...data.share }; core?.share(data.share); }
}
// one after the other, also while the world is still being built
let last = Promise.resolve(), dead = false;
self.onmessage = ({ data }) => { last = last.then(() => (dead ? null : take(data))).catch((err) => { dead = true; self.postMessage({ error: String(err?.stack ?? err) }); }); };
