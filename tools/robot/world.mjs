// The world the robot walks in, put together under node the way src/main.js puts it together in the
// browser: the same modules, in the same order, with the few browser things they touch (fetch of
// public/ files, a canvas) replaced by stand-ins. Nothing about the world is copied here: collision,
// ground height, furniture, lamps, parked cars and the player are the game's own code.
//
//   const w = await loadWorld({ drawn: true })
//   w = { collision, player, press(code), release(code), releaseAll(), look(yaw), net, ground, layout,
//         places, parked: [{ x, z, h, hl, hw }], items, lamps, poles, drawn, groundY }
//   drawn (when asked for): the triangles of everything that stands still, see drawn.mjs

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PUBLIC = path.join(ROOT, 'public');
export const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
const src = (f) => import(pathToFileURL(path.join(ROOT, 'src', f)).href);

// ---- the browser things the modules touch while they build -----------------------------------------
const nodeFetch = globalThis.fetch;
globalThis.fetch = async (url, ...rest) => {
  const u = String(url);
  if (/^[a-z]+:\/\//i.test(u)) throw new Error(`the robot has no network: ${u}`);
  const f = path.join(PUBLIC, decodeURIComponent(u.split('?')[0]));
  if (!f.startsWith(PUBLIC) || !fs.existsSync(f)) return new Response('', { status: 404 });
  void nodeFetch; void rest;
  return new Response(fs.readFileSync(f));
};
/** Any property, any call: what a 2D canvas context is to code that only paints a texture. */
const anything = () => new Proxy(function () {}, {
  get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : k === 'data' ? new Uint8ClampedArray(4) : anything()),
  apply: () => anything(), set: () => true,
});
const fakeCanvas = () => ({ width: 1, height: 1, style: {}, getContext: () => anything(), addEventListener() {}, toDataURL: () => '' });

/** Just enough of a page for src/player.js: one handler per event type (as tools/test_collision.mjs). */
function fakePage() {
  const on = {};
  const target = () => ({ addEventListener: (type, fn) => { on[type] = fn; }, removeEventListener() {} });
  const win = target();
  const doc = { ...target(), defaultView: win, pointerLockElement: null, hidden: false, getElementById: () => null };
  const canvas = { ...target(), ownerDocument: doc, requestPointerLock() {} };
  doc.pointerLockElement = canvas; // the mouse is captured: moving it turns the view
  return { on, canvas };
}

/** bodies: true: cars and people really stand in each other's way (src/obstacles.js), for tests that let them move. address: what stands after the ? of the page's address. */
export async function loadWorld({ drawn = false, log = false, bodies = false, address = '' } = {}) {
  const quiet = console.info; if (!log) console.info = () => {};
  const hadDoc = 'document' in globalThis;
  if (!hadDoc) globalThis.document = { createElement: fakeCanvas, getElementById: () => null, addEventListener() {} };
  try {
    return await build(drawn, bodies, address);
  } finally {
    console.info = quiet;
    if (!hadDoc) delete globalThis.document;
  }
}

async function build(wantDrawn, bodies, address) {
  const THREE = await import('three');
  const [{ fetchGround, buildGround }, { loadCollision }, transitMod, { loadRoadnet }, { createSignals }, lightsMod, trafficMod, peopleMod, treesMod, furnMod, playerMod, hwMod, propsData, { buildArtProps }] = await Promise.all([
    src('ground.js'), src('collision.js'), src('transit.js'), src('roadnet.js'), src('signals.js'), src('citylights.js'), src('traffic.js'), src('people.js'),
    src('trees-landscape.js'), src('street-furniture.js'), src('player.js'), src('signal-hardware.js'), src('props-data.js'), src('props-art.js')]);
  // draw everything at once: the pieces that are normally only filled in near the camera
  const far = 1e6;
  if (wantDrawn) {
    Object.assign(treesMod.TREES_LANDSCAPE, { tree: far, pit: far, land: far, capTris: 4e6 });
    for (const k of Object.keys(lightsMod.GLOW.drawDistance)) lightsMod.GLOW.drawDistance[k] = far;
    hwMod.HARDWARE.drawDistance = far;
  }

  const params = new URLSearchParams(address);
  const base = await fetchGround(), collision = await loadCollision(), river = await src('streets/river-bridges.js');
  river.markDecks(base.data);
  const transit = transitMod.buildTransit(base.data);
  collision.setBounds(base.data.bounds);
  const { edge } = await src('world-edge.js'); collision.setBorder(edge);
  collision.addWalls(transit.walls, 'transit');
  const roadnet = await loadRoadnet({ THREE, scene: new THREE.Scene(), params: new URLSearchParams() });
  const surface = (await src('surface.js')).createSurface({ ground: base.data, layout: transit.layout, net: roadnet, collision });
  transit.finish?.({ surface, net: roadnet, collision });
  const ground = buildGround(base.data, base.river, { omitRails: transitMod.transitRailIds, surface });
  const page = fakePage(), scene = new THREE.Scene(), raised = river.createRiverBridges({ scene, data: base.data, river: base.river, collision, surface, net: roadnet }), camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.3, 6000);
  const player = playerMod.createPlayer({ scene, camera, domElement: page.canvas, collision });
  await player.characterReady;
  player.teleport(collision.spawn.x, collision.spawn.z, collision.spawn.yaw);

  const always = { intersectsSphere: () => true, intersectsBox: () => true, containsPoint: () => true };
  const obstacles = bodies ? (await src('obstacles.js')).createObstacles() : { count: 0, addBox() {}, addCircle() {}, swap() {}, forNear() {}, blocked: () => -1, pushOut: (x, z, r, o) => { o.x = x; o.z = z; o.hit = -1; return o; } };
  const ctx = {
    THREE, scene, camera, canvas: page.canvas, params, frame: {}, renderer: { shadowMap: { enabled: true } },
    ground, buildings: { group: new THREE.Group() }, props: { group: new THREE.Group() }, collision, transit, player,
    clock: { seconds: 40, hours: 13, night: 0 }, focus: new THREE.Vector3(), frustum: always, surface, roadnet, decks: raised.decks, signals: null, culling: null, obstacles,
  };
  raised.attach?.(ctx); player.cameraWay.bodies = obstacles; // what the camera keeps clear of, as src/world-start.js and src/main.js do it
  { const { bareFaces, loadCameraFaces } = await src('camera-faces.js'), F = await loadCameraFaces(); if (F) player.cameraWay.faces.push(F, bareFaces((await src('warren-works.js')).shedRoof())); }
  ctx.signals = createSignals(ctx);
  const cityLights = await lightsMod.createCityLights(ctx);
  const traffic = await trafficMod.createTraffic(ctx);
  const people = await peopleMod.createPeople(ctx);      // gives the player its ground height
  const furniture = await furnMod.createStreetFurniture(ctx, { cityLights, places: people.places });
  const trees = await treesMod.createTreesLandscape(ctx, { seats: furniture.items.filter((it) => /^bench/.test(it.t)) });
  (await src('stand-height.js')).standTrees(ground.treePlan.trees, raised.decks);
  const streets = await (await src('streets.js')).createStreets(ctx); // what the parts call solid; null until `npm run streets`
  const told = {}; // what the simulation of the people is told last (src/street-solids.js)
  for (const k of ['Posts', 'Spots']) { const set = people[`set${k}`]; people[`set${k}`] = (l) => { told[k.toLowerCase()] = l; set?.(l); }; }
  const solidsFile = path.join(ROOT, 'src/street-solids.js');
  if (fs.existsSync(solidsFile)) await (await src('street-solids.js')).addStreetSolids(ctx, { cityLights, traffic, people, treesLandscape: trees, streetFurniture: furniture });
  { const { bindHops, wayHops } = await src('overview-way.js'); bindHops(people.places, wayHops(ctx, people.places)); }

  if (bodies) ctx.falls = (await src('falls.js')).createFalls(ctx, { people }); // who runs into whom: as long as the test calls ctx.falls.update()
  const parkedBikes = (await src('parked-bikes.js')).createParkedBikes(ctx, { items: furniture.items, places: people.places }); // gives the player its bikes

  const pk = traffic.parkedCars, parked = [];
  const { onHojo } = await src('hojo-grounds.js'); // (its cars are walls of the collision)
  for (let k = 0; k < pk.n; k++) if (!onHojo(pk.x[k], pk.z[k])) { parked.push({ x: pk.x[k], z: pk.z[k], h: pk.h[k], hl: pk.hl[k], hw: pk.hw[k] }); }

  // the player's own view of the collision world, trees and lamps included
  const seen = { ...collision, ...(collision.forPlayer ?? {}) };
  const world = {
    THREE, ctx, people, traffic, edge, surface, decks: raised.decks, collision: seen, STEP_UP: playerMod.STEP_UP ?? Infinity, player, net: ctx.roadnet, ground: ground.data, bounds: ground.bounds, layout: transit.layout, places: people.places, bikes: parkedBikes.list,
    parked, items: furniture.items, lamps: cityLights.lamps, trees: ground.treePlan, signals: ctx.signals, still: { ground: ground.group, transit: transit.group, scene }, lampFoot: cityLights.lampY0, landscape: trees, camera, hardware: traffic.hardware, thin: raised.plan?.walls ?? [], base: collision, ...told,
    streetWalls: streets ? (await src('streets.js')).solidWalls(streets.solids) : [],
    groundY: (x, z, from) => groundOf(x, z, from), // from: the height one has now (src/streets/decks.js)
    WALK: playerMod.WALK_SPEED, RUN: playerMod.RUN_SPEED, RADIUS: playerMod.PLAYER_RADIUS, HEIGHT: playerMod.PLAYER_HEIGHT,
    press: (code) => page.on.keydown({ code, repeat: false, target: {}, preventDefault() {} }),
    release: (code) => page.on.keyup({ code }),
    releaseAll: () => page.on.blur({}),
    /** turn the view by moving the mouse, as a player does */
    mouse: (dx, dy = 0) => page.on.mousemove({ movementX: dx, movementY: dy }),
  };
  // the height the player really follows: whatever was handed to player.setGround
  const groundOf = player.groundAt;

  if (wantDrawn) {
    cityLights.update(0.016, ctx);
    ctx.signals.update(40);
    traffic.hardware.update();
    trees.update(0.016, ctx);
    const { collectDrawn } = await import('./drawn.mjs');
    world.drawn = await collectDrawn({ THREE, world, ground, transit, cityLights, traffic, trees, furniture, people, buildArtProps, propsData, zlib, PUBLIC, src, raw: typeof wantDrawn === 'function' ? wantDrawn : null });
  }
  return world;
}
