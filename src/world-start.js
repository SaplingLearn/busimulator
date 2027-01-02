// The order in which the world comes to be. src/main.js runs it in the browser, tools/bake_world.mjs
// under node to work out ahead whatever is wrapped in baked() (src/baked.js). One list for both: a
// system that is added here is baked and deferred without another word anywhere.
//
//   startFirst(ctx)   what a player needs to stand and walk: buildings, collision, ground, kerbs
//   startRest(ctx)    everything else, a system at a time: yields [name] or [name, system] when one is
//                     in the scene. main.js then compiles its shaders, lets it join the picture and calls
//                     its update() from the next frame on. ctx.transit and others are filled in on the way.
import { baked, breathe, inSteps } from './baked.js';
import { bare } from './memory.js';
import { bakedGround, fetchGround } from './ground.js';
import { savedSurface } from './surface.js';
import { streetKerbs } from './street-kerbs.js';
import { transitSteps, transitRailIds } from './transit.js';
import { loadRoadnet } from './roadnet.js';
import { createSignals } from './signals.js';
import { createCityLights } from './citylights.js';
import { startLife } from './life.js';
import { createTraffic } from './traffic.js';
import { createPeople } from './people.js';
import { createFalls } from './falls.js';
import { happeningSteps } from './happenings/index.js';
import { eventsOf } from './happenings/all.js';
import { createDriving } from './driving.js';
import { createTireMarks } from './tire-marks.js';
import { createTireSmoke } from './tire-smoke.js';
import { createTramRide } from './tram-ride.js';
import { createRowBoat } from './row-boat.js';
import { createErrands } from './errands/index.js';
import { createEncounters } from './encounters/index.js';
import { createMarkings } from './markings.js';
import { createTreesLandscape } from './trees-landscape.js';
import { TREE_DETAIL, createForest } from './trees/forest.js';
import { standSteps } from './stand-height.js';
import { startNursery } from './trees/nursery.js';
import { createDrift } from './drift.js';
import { createShower } from './shower.js';
import { loadOpenSky } from './open-sky.js';
import { bareFaces, loadCameraFaces } from './camera-faces.js';
import { shedRoof } from './warren-works.js';
import { seasonNow } from './trees/season.js';
import { createStreetFurniture } from './street-furniture.js';
import { parkedSteps } from './parked-bikes.js';
import { birdSteps } from './birds.js';
import { markSteps, riverSteps } from './streets/river-bridges.js';
import { createPlanting } from './planting.js';
import { bakeDecks, bakeFields, bakeLamps } from './look-fields.js';
import { layRoofs } from './snow.js';
import { createStreets } from './streets.js';
import { addStreetSolids } from './street-solids.js';
import { bindHops, wayHops } from './overview-way.js';
import { edge } from './world-edge.js';
import { createRoofSign } from './roof-sign.js';
import { createBeyond, loadBeyond } from './beyond.js';

/** ctx: with scene and params. load: { buildings(), collision(), props(), baked? }, promises of what they are named for. */
export async function startFirst(ctx, load, mark = () => {}) {
  const timed = (name, promise) => promise.then((v) => { mark(name); return v; });
  const buildings = timed('buildings', load.buildings()), collision = timed('collision', load.collision());
  let map = null;
  /** The map and what is worked out from it, once. In the built game nobody asks before the first picture. */
  const street = () => (map ??= (async () => {
    const [{ data, river }, roadnet, walls] = await Promise.all([fetchGround(), loadRoadnet(ctx), collision]);
    await inSteps(markSteps(data)); // the ways that stand above the ground are drawn by src/streets/bridges.js
    await breathe();
    const transit = await inSteps(transitSteps(data)); // the Green Line B branch; its rails are omitted from the ground
    walls.setBounds(data.bounds);
    walls.addWalls(transit.walls, 'transit');
    await breathe();
    // what is road, what is sidewalk, and the kerbs between them: everybody's ground height
    const surface = await savedSurface(data, () => ({ ground: data, layout: transit.layout, net: roadnet, collision: walls }));
    await breathe();
    await inSteps(transit.finishSteps({ surface, net: roadnet, collision: walls })); // the verges to the road's kerb, the bus stops
    return { data, river, roadnet, transit, surface };
  })());
  ctx.start = { street, props: load.props };
  const ground = timed('ground', (load.baked?.() ?? Promise.resolve()).then(() => bakedGround(async () => { const s = await street(); return [s.data, s.river, { omitRails: transitRailIds, surface: s.surface, net: s.roadnet, layout: s.transit.layout, collision: await collision }]; })));
  const kerbs = ground.then(() => streetKerbs(street));
  Object.assign(ctx, { buildings: await buildings, ground: await ground, collision: await collision });
  ctx.ground.group.add(await kerbs);
  ctx.collision.setBounds(ctx.ground.bounds);
  ctx.collision.setBorder(edge); // the player's own, narrower world
  ctx.scene.add(ctx.ground.group, ctx.buildings.group);
}

export async function* startRest(ctx) {
  const { scene, start, ground, buildings, dayNight, culling, params } = ctx;
  const outside = ctx.renderer.render && params.get('beyond') !== '0' && !bare() ? loadBeyond() : null; // comes while the rest is made
  const walls = ctx.player?.cameraWay ? loadCameraFaces() : null; // what of the houses stops the camera besides their outlines
  const { data, river, roadnet, transit, surface } = await start.street();
  const nursery = ctx.renderer.render ? startNursery(ground.treePlan.trees, seasonNow(params), (TREE_DETAIL[ctx.preset] ?? TREE_DETAIL.high).leaf) : null; // the trees grow meanwhile
  const roofs = ctx.renderer.render ? loadOpenSky() : null; // what keeps the rain off
  data.trees = ground.trees;
  Object.assign(ground, { data, surface });
  Object.assign(ctx, { roadnet, surface, transit });
  ctx.life = startLife(ctx); // traffic and people in a worker, which builds its world meanwhile; or null: then they are stepped here
  const add = (o) => { scene.add(o); dayNight.adopt(o); culling.manage(o); };
  // raised ways, water, parkway (src/streets/); first, because the water's openings go into the railway cut's mask
  const riverBridges = await inSteps(riverSteps({ scene, data, river, collision: ctx.collision, surface, net: roadnet, cutMask: transit.group.getObjectByName('transit-cut-mask') }));
  if (riverBridges.batch) dayNight.adopt(riverBridges.batch, riverBridges.nets);
  ctx.decks = riverBridges.decks;
  if (dayNight.sky) riverBridges.bindSky(dayNight.sky.material.uniforms); // what the water mirrors
  // until people.js knows the platforms and steps too
  ctx.player?.setGround?.((x, z, from) => { const low = surface.surfaceY(x, z); return ctx.decks ? ctx.decks.groundY(x, z, from, low) : low; });
  riverBridges.attach(ctx);
  { const F = await walls; if (F) ctx.player.cameraWay.faces.push(F, bareFaces(shedRoof())); }
  await breathe();
  add(transit.group);
  culling.manage(riverBridges.batch, riverBridges.nets);
  yield ['riverBridges', riverBridges];
  ctx.props = await start.props();
  add(ctx.props.group);
  yield ['props'];
  await buildings.loadTiers(breathe);
  culling.manage(buildings.group);
  yield ['building-tiers'];
  ctx.signals = createSignals(ctx);
  yield ['signals', ctx.signals];
  yield ['markings', await createMarkings(ctx)];
  const cityLights = ctx.cityLights = await createCityLights(ctx);
  yield ['cityLights', cityLights];
  const roofSign = createRoofSign(ctx); // the lit faces over Kenmore Square
  scene.add(roofSign.mesh);
  yield ['roofSign', roofSign];
  // the maps that the street's surfaces and the lamps' light go by (src/look.js)
  await bakeFields({ bounds: data.bounds, surface, footprints: cityLights.footprints });
  await breathe();
  await bakeLamps(data.bounds, cityLights.lights);
  await breathe();
  bakeDecks(data.bounds, ctx.decks);
  await layRoofs(ctx.roadnet.crossings); // in winter
  yield ['look-fields'];
  const traffic = await createTraffic(ctx);
  yield ['traffic', traffic];
  const people = await createPeople(ctx);
  yield ['people', people];
  await breathe();
  ctx.ride = createTramRide(ctx, { people });
  yield ['ride', ctx.ride]; // the player and others in the trolleys
  yield ['boat', ctx.boat = createRowBoat(ctx, { water: riverBridges.plan?.water })]; // the player on the river
  const errands = createErrands(ctx, { people });
  await breathe();
  const encounters = createEncounters(ctx, { people, errands });
  await breathe();
  const happenings = await inSteps(happeningSteps(ctx, { people, events: [...eventsOf(seasonNow(params)), ...errands.events, ...encounters.events] }));
  errands.setVoice(happenings.say); encounters.attach(happenings);
  yield ['happenings', happenings]; // club tables and whatever else goes on
  yield ['errands', errands]; // small jobs for people on the campus; their places are events too
  yield ['encounters', encounters]; // what happens to the player: src/encounters/
  await inSteps(standSteps(ground.treePlan.trees, ctx.decks)); // on the bank: on its slope
  if (ctx.renderer.render) { // (not where the world is baked: the trees' pictures need a graphics card)
    const beyond = ctx.beyond = await createBeyond(ctx, outside); // the town round the map; its trees stand in the same forest
    if (beyond) { scene.add(beyond.group); culling.manage(beyond.group); cityLights.addFar(beyond.lamps); }
    yield ['beyond', beyond];
    const everyTree = beyond ? { ...ground.treePlan, trees: [...ground.treePlan.trees, ...beyond.trees] } : ground.treePlan;
    const forest = await createForest({ renderer: ctx.renderer, camera: ctx.camera, plan: everyTree, season: seasonNow(params), quality: ctx.preset, culling, nursery, kit: ctx.treePictures });
    ctx.treePictures = null;
    scene.add(forest.mesh); // every tree
    await inSteps(forest.lampSteps(cityLights.lamps, cityLights.lampHeads, cityLights.bannerY)); // light on the crowns, and room in them for the lanterns and banners
    yield ['forest', forest];
    const drift = createDrift(ctx, { plan: ground.treePlan, season: seasonNow(params), heightAt: (x, z) => (ctx.decks ? ctx.decks.standY(x, z, ctx.surface.surfaceY(x, z)) : ctx.surface.surfaceY(x, z)) });
    if (drift) { scene.add(drift.mesh); yield ['drift', drift]; } // leaves and petals on the wind
    if (ctx.weather) { const sky = await roofs; if (sky) await inSteps(sky.deckSteps()); ctx.weather.fall = createShower(ctx); scene.add(ctx.weather.fall.mesh); yield ['fall']; } // the evening shower, snowflakes: src/weather.js says when
  }
  const streetFurniture = await createStreetFurniture(ctx, { cityLights, places: people.places });
  yield ['streetFurniture', streetFurniture];
  const treesLandscape = await createTreesLandscape(ctx, { seats: streetFurniture.items.filter((it) => /^bench/.test(it.t)) }); // mall kerbs and fence, beds, shrubs, hedges
  yield ['treesLandscape', treesLandscape];
  const planting = await createPlanting(ctx); // hedges and front gardens from afar; null until `npm run streets`
  yield ['planting', planting];
  const streets = await createStreets(ctx); // the street's close tier; null until `npm run streets`
  yield ['streets', streets];
  streetFurniture.connect(streets);         // where a close-up is drawn, the shape seen from afar steps aside
  yield ['parkedBikes', await inSteps(parkedSteps(ctx, { items: streetFurniture.items, places: people.places }))]; // at every rack and dock
  yield ['birds', await inSteps(birdSteps(ctx, { places: people.places }))];
  await addStreetSolids(ctx, { cityLights, traffic, people, treesLandscape, streetFurniture }); // what of all this stops the player
  bindHops(people.places, await baked('way-hops', () => wayHops(ctx, people.places))); // how one gets over the squares on foot, for the view from above
  ctx.driving = createDriving(ctx, { traffic, people }); // any parked car
  yield ['tireMarks', createTireMarks(ctx)]; // where its tyres slide
  yield ['tireSmoke', createTireSmoke(ctx)];
  ctx.falls = createFalls(ctx, { people, say: happenings.say }); // who runs into whom
}
