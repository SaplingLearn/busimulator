// The order in which the world comes to be. src/main.js runs it in the browser, tools/bake_world.mjs
// under node to work out ahead whatever is wrapped in baked() (src/baked.js). One list for both: a
// system that is added here is baked and deferred without another word anywhere.
//
//   startFirst(ctx)   what a player needs to stand and walk: buildings, collision, ground, kerbs
//   startRest(ctx)    everything else, a system at a time: yields [name] or [name, system] when one is
//                     in the scene. main.js then compiles its shaders, lets it join the picture and calls
//                     its update() from the next frame on. ctx.transit and others are filled in on the way.
import { breathe, inSteps } from './baked.js';
import { bakedGround, fetchGround } from './ground.js';
import { savedSurface } from './surface.js';
import { streetKerbs } from './street-kerbs.js';
import { transitSteps, transitRailIds } from './transit.js';
import { loadRoadnet } from './roadnet.js';
import { createSignals } from './signals.js';
import { createCityLights } from './citylights.js';
import { createTraffic } from './traffic.js';
import { createPeople } from './people.js';
import { createMarkings } from './markings.js';
import { createTreesLandscape } from './trees-landscape.js';
import { createStreetFurniture } from './street-furniture.js';
import { createStreets } from './streets.js';
import { addStreetSolids } from './street-solids.js';

/** ctx: with scene and params. load: { buildings(), collision(), props(), baked? }, promises of what they are named for. */
export async function startFirst(ctx, load, mark = () => {}) {
  const timed = (name, promise) => promise.then((v) => { mark(name); return v; });
  const buildings = timed('buildings', load.buildings()), collision = timed('collision', load.collision());
  let map = null;
  /** The map and what is worked out from it, once. In the built game nobody asks before the first picture. */
  const street = () => (map ??= (async () => {
    const [{ data, river }, roadnet, walls] = await Promise.all([fetchGround(), loadRoadnet(ctx), collision]);
    await breathe();
    const transit = await inSteps(transitSteps(data)); // the Green Line B branch; its rails are omitted from the ground
    walls.setBounds(data.bounds);
    walls.addWalls(transit.walls, 'transit');
    await breathe();
    // what is road, what is sidewalk, and the kerbs between them: everybody's ground height
    const surface = await savedSurface(data, () => ({ ground: data, layout: transit.layout, net: roadnet, collision: walls }));
    return { data, river, roadnet, transit, surface };
  })());
  ctx.start = { street, props: load.props };
  const ground = timed('ground', (load.baked?.() ?? Promise.resolve()).then(() => bakedGround(async () => { const s = await street(); return [s.data, s.river, { omitRails: transitRailIds, surface: s.surface }]; })));
  const kerbs = ground.then(() => streetKerbs(async () => (await street()).surface));
  Object.assign(ctx, { buildings: await buildings, ground: await ground, collision: await collision });
  ctx.ground.group.add(await kerbs);
  ctx.collision.setBounds(ctx.ground.bounds);
  ctx.scene.add(ctx.ground.group, ctx.buildings.group);
}

export async function* startRest(ctx) {
  const { scene, start, ground, buildings, dayNight, culling } = ctx;
  const { data, roadnet, transit, surface } = await start.street();
  data.trees = ground.trees;
  Object.assign(ground, { data, surface });
  Object.assign(ctx, { roadnet, surface, transit });
  ctx.player?.setGround?.(surface.surfaceY); // until people.js knows the platforms and steps too
  const add = (o) => { scene.add(o); dayNight.adopt(o); culling.manage(o); };
  add(transit.group);
  yield ['transit'];
  ctx.props = await start.props();
  add(ctx.props.group);
  yield ['props'];
  await buildings.loadTiers(breathe);
  culling.manage(buildings.group);
  yield ['building-tiers'];
  ctx.signals = createSignals(ctx);
  yield ['signals', ctx.signals];
  yield ['markings', await createMarkings(ctx)];
  const cityLights = await createCityLights(ctx);
  yield ['cityLights', cityLights];
  const traffic = await createTraffic(ctx);
  yield ['traffic', traffic];
  const people = await createPeople(ctx);
  yield ['people', people];
  const treesLandscape = await createTreesLandscape(ctx); // trees' close-up layer, pits, kerbs, shrubs
  yield ['treesLandscape', treesLandscape];
  const streetFurniture = await createStreetFurniture(ctx, { cityLights, places: people.places });
  yield ['streetFurniture', streetFurniture];
  yield ['streets', await createStreets(ctx)]; // the street's close tier; null until `npm run streets`
  await addStreetSolids(ctx, { cityLights, traffic, people, treesLandscape, streetFurniture }); // what of all this stops the player
}
