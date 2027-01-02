// Everything that glows at night: lit windows, street and path lamps with their
// glows, the Green Line platforms, the ballpark's floodlights and Marsh Chapel's floodlit front.
// Driven only by ctx.clock (night, hours). No real lights: everything is emissive or additive.
//
// Contract (docs/plan-life-and-light.md): createCityLights(ctx) -> { update(dt, ctx), stats() }.
// Also exposes:
//   cityLights.lamps      Float32Array [x, z, height, kind, ...]  kind 0 main street lamp,
//                         1 path / plaza lantern, 2 side-street lamp (same family, shorter).
//                         height = lantern height (m). For banners, posters ...
//   cityLights.lampHeads  Float32Array [x, y, z, r, ...]  where the lantern itself hangs, and its half width
//   cityLights.lampDirs   Float32Array [dx, dz, ...] unit vector the lamp's arm points (toward
//                         the roadway); the street runs perpendicular to it.
//   cityLights.bannerY    Float32Array, per lamp: height of the middle of its banners, 0 without (the trees are pruned round them)
//   cityLights.banners    Uint8Array, per lamp: 0 none, else 1 + index into BANNERS (src/banner-art.js)
//                         (Comm Ave on the BU stretch only: see LAMPS.street.banner*)
//
// Night looks follow refs/survey/b5/07-night.md (and street-life-and-night.md): interiors lit,
// surfaces unlit, Marsh Chapel the only floodlit facade; per-landmark window looks in
// WINDOWS.looks; BU Beach kept dark (LAMPS.path.thin). Far glows hidden behind buildings with
// ctx.culling's occlusion test when it is there.
//
// Draw calls with everything on: windows 1, posts and banners 1 (src/lamp-models.js), lenses 1, glows 1,
// the light on walls none (src/wall-lights.js). Lamp placement is static (citylights-place.js); per frame only the instances
// near ctx.focus and inside ctx.frustum are copied into the instance buffers (no allocation).
//
// Files: citylights-place.js (lamp rules), citylights-windows.js (lit windows; data from
// public/data/lit-windows.bin, written by `python3 tools/make_building_models.py --lights`).
import * as THREE from 'three';
import { toWorld } from './frame.js';
import { lampSteps, hash01, lampSunk } from './citylights-place.js';
import { LAMP_LOOKS, lampLookFor } from './lamp-looks.js';
import { createLampPosts } from './lamp-models.js';
import { CLOTH, HANG, chooseBanners } from './banner-art.js';
import { atOnce, baked, breathe, inSteps } from './baked.js';
import { LAMPS as STATION_LAMPS } from './kenmore-station.js';
import { GAS_LAMPS } from './gas-station.js';
import { buildWindows } from './citylights-windows.js';
import { glassUniforms } from './building-glass.js';
import { skyUniforms } from './look.js';
import { sportsPlan } from './sports-fields.js';
import { addFrontLight, addPointLight, addStreetLight, addTowerLight, addUnderLight, frontOf, wallLightUniforms } from './wall-lights.js';

// ---- Tunables ------------------------------------------------------------------------------
// Shape and spacing follow a survey of the Comm Ave lamps (acorn lantern on one curved arm, black
// pole, a pair of banners); spacing is a low-confidence estimate.
export const LAMPS = {
  street: {
    classes: ['trunk', 'primary', 'secondary', 'tertiary', 'trunk_link', 'unclassified', 'residential', 'living_street'],
    mainClasses: ['trunk', 'primary', 'secondary', 'tertiary', 'trunk_link'], // the full-size lamp; the rest get the short one
    wideWidthMajor: 8.5,   // main streets at least this wide get lamps on both sides, staggered
    wideWidth: 11,         // other streets need this width for both sides
    spacingMin: 25, spacingMax: 30,   // metres along a side of a main street (per street, seeded)
    sideSpacingMin: 28, sideSpacingMax: 35,
    kerbOffset: 0.7,       // beyond half the road width
    minGap: 9,             // no two lamps closer than this
    recordGap: 20,         // no lamp by rule this close to a recorded one
    asideReach: 4,         // so far a recorded lantern may step off the asphalt of a drive or a car park
    hole: 26, holeMain: 24, // Boston, whose list is nearly whole: a lamp by rule only where a street has none within so many metres (ESTIMATE)
    // heights, arms and lanterns: src/lamp-looks.js
    bannerShare: 0.8,      // Comm Ave lamps carrying a pair of banners (src/banner-art.js), on the BU stretch only:
    bannerReach: 40,       // ... within this many metres of the Green Line's centre line,
    bannerEastLng: -71.0952,   // ... not east of Kenmore Square,
    bannerBrooklineS: 682,     // ... and not on the south side from St Mary's St (chainage) west,
    bannerBrooklineLng: -71.1058, // (fallback when the transit layout is missing) which is Brookline
  },
  path: {
    kinds: ['f', 'c', 'b'], // footpath, cycle path, footbridge
    minLength: 30,
    spacingMin: 32, spacingMax: 42,
    edgeOffset: 0.5,
    sidewalkClear: 6,      // a path this close to a street's carriageway edge is its sidewalk: skipped
    minGap: 13,
    plazaGrid: 20,         // plaza lanterns on a grid this coarse
    plazaEdge: 3,
    height: 3.2,           // short pedestrian lamp with a flared conical shade
    // BU Beach is a dark lawn with little permanent lighting: keep only this share of lamps there
    thin: [{ x0: 60, x1: 270, z0: -180, z1: -100, keep: 0.34 }],
  },
  buildingClear: 0.8, railClear: 5.2, roadClear: 0.3,
  // roads whose carriageway counts for the sidewalk test
  streetClasses: ['primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary', 'tertiary_link',
    'unclassified', 'residential', 'living_street', 'busway', 'trunk', 'trunk_link', 'motorway', 'motorway_link'],
  poleColor: 0x1b1e1e,     // black satin
  // dusk ripple: each lamp switches on when clock.night passes its own threshold in this range
  // (all on by about 0.6) and off the same way at dawn
  rippleFrom: 0.12, rippleTo: 0.55, rippleFade: 0.05,
};

// Light colours (sRGB) and strengths (linear, additive). Two temperatures: cool LED streets,
// warm paths, plazas and the chapel.
export const GLOW = {
  colors: {
    lantern: 0xfff3e4,     // the lit lantern itself and its halo: neutral white (the only figure the city gives is 4000 K)
    globe: 0xffe3bd,       // clear acorn globes and path lanterns, a little warmer
    platform: 0xeef3ff,
    flood: 0xf2f5ff,
    chapel: 0xffb35c,      // warm amber
  },
  lens: { street: 2.2, path: 2.4, platform: 1.6 },
  glow: { street: 0.75, path: 0.45, platform: 0.45, flood: 7, chapel: 4 }, // world half-size (m): just around the lantern
  haloPerLens: { bell: 3.1, flat: 3.6, globe: 2.4 }, // halo half-size of a lamp, in lens half-sizes
  glowGain: { street: 0.55, path: 0.55, platform: 0.45, flood: 0.9, chapel: 0.5 },
  glowMinAngle: 0.0075,    // radians: far glows never get smaller than this on screen ...
  glowFarGain: 0.55,       // ... and get dimmer as they are held at that size
  drawDistance: { lens: 420, glow: 1600 },
  occludeFrom: 60,         // glows farther than this are hidden when ctx.culling says buildings cover them
  floodlights: [15.0, 23.5],   // ballpark lamps (manifest `floodlights` overrides)
};

const LED_TINTS = [0xab97cf, 0xcf98ac, 0x92a8d2, 0x9cc4bd, 0xdca070]; // violet, rose, blue, teal, amber

export const WINDOWS = {
  intensity: 1.15,
  onSpread: 1.6,      // hours: a window that switches on before lateOn waits a random share of this
  lateOn: 21.5,       // ... so the evening fills in gradually through dusk instead of all at once
  drawDistance: 1300, // metres
  maxQuadWidth: 170,  // the widest lit quad (Warren Towers' ribbon), for the draw range
  // the generator lights most windows; keep this share per material (warm, soft, neutral, cool),
  // so dorms peak around 45 % lit and offices/classrooms fewer
  keep: [0.56, 0.56, 0.7, 0.45],
  whiteColor: 0xf2efe6,  // homes: most lit windows are white (half this, half the cool white) ...
  colourShare: 0.03,     // ... a few have a coloured lamp or an LED strip, seen as a tint of the whole room ...
  ledColors: LED_TINTS,
  dimShare: 0.18,        // ... some are only a soft glow, the rest warm yellow
  tvShare: 0.07,         // ... and in a few of the lit ones a television is all the light
  neonLight: { top: 0.9, far: 9, thr: 0.12 }, // what a front with neon throws on the pavement, the wall and the mist (src/look-fields.js)
  officeGain: 0.8,       // offices and classrooms (cool), a little dimmer
  shopMinWidth: 2.2,     // a ground-floor lit pane at least this wide is a shopfront ...
  shopColor: 0xf0d3ae,   // ... a warm interior (about 3000 K) ...
  shopBoost: 0.72,       // ... a little brighter than the windows above, not a white light box
  // Per-building night looks (survey b5 chunk 7; every colour temperature there is an estimate).
  // Keyed by OSM id; fields are documented at applyLook() in citylights-windows.js. Buildings not
  // listed get the material's ordinary look above. Only interiors glow, apart from the few walls
  // in `washes` below.
  looks: {
    // CDS: lit from inside, warm, nearly every storey from end to end and the top block thinner (that share is
    // in the bake: cds_lights()), the lobby and floor 2 brightest and amber from the timber (photos after dark,
    // refs/survey/cds-as-built.md).
    'way/277434241': {
      share: 0.96, colors: [[0xffe2b6, 4], [0xffd49a, 1]], gain: 0.3, jitter: 0.2,
      low: [10.4, 1.8, 1, 0xffd79a], on: [16.5, 17.5], off: [22.0, 24.5],
    },
    // 860-872 Commonwealth Ave: shop glass bright and warm over its full height, amber at 870's door, the west shop
    // cool white, the centre one dim (photos of 2016 and August 2022, refs/survey/west-small-as-built.md)
    'way/212272917': { shops: false, share: 1, color: 0xffeccb, gain: 0.95, jitter: 0.04, zones: [{ x0: -552, x1: -547.5, z0: -80, z1: -73, share: 1, color: 0xff8c2e, gain: 0.9 },
      { x0: -569, x1: -563.5, z0: -82, z1: -75, share: 1, color: 0xeef3ff, gain: 1.15 }, { x0: -563, x1: -558, z0: -82, z1: -74, share: 1, color: 0xffeccb, gain: 0.4 }] },
    // The western avenue (tools/closeup/avenue_west.py): shop glass lit over its full height, transoms with the panes under
    // them; offices and homes above a scatter. None of them was seen after dark: ESTIMATE.
    ...Object.fromEntries(['way/1189678818', 'way/29680682'].map((id) => [id, { shops: false, share: 1, color: 0xf0d3ae, gain: 0.72, jitter: 0.05 }])),
    ...Object.fromEntries([['way/29591283', 5.7, 0.4], ['way/29588471', 4.2, 0.56], ['way/1119478977', 4.2, 0.56]].map(([id, y, share]) => [id, { shops: false, share, gain: 0.8,
      colors: share < 0.5 ? [[0xf2efe6, 1]] : [[0xf2efe6, 3], [0xcfd6db, 2], [0xf0cfa4, 3]], low: [y, 0.9, 1, 0xf0d3ae] }])),
    // Physics and Biology, the Kilachand Center (tools/closeup/fronts_mall.py): laboratories over lit lobbies, no shops and no neon. ESTIMATE.
    ...Object.fromEntries(['way/29630569', 'way/337489367'].map((id) => [id, { shops: false, share: 0.5, colors: [[0xf2efe6, 2], [0xe2e9f2, 3]], gain: 0.8, zones: [{ x0: -1e4, x1: 1e4, z0: -1e4, z1: 1e4, y1: 4.4, share: 1, color: 0xf2dfc0, gain: 0.72, jitter: 0.05 }] }])),
    // 808 Commonwealth Avenue (tools/closeup/auto_row.py, _fuller): halls and a gallery behind the show windows of two floors, no
    // shop and no neon; studios above, some of them late. The center's hours are its own (to 21:00), the lamps go half an hour later. ESTIMATE.
    'relation/65269': { share: 0.36, shops: false, colors: [[0xf2efe6, 3], [0xf4e2c0, 2]], gain: 0.75, lateShare: 0.06, lateOff: 26,
      zones: [{ x0: -1e4, x1: 1e4, z0: -1e4, z1: 1e4, y1: 5.4, share: 1, color: 0xffe9cc, gain: 0.8, jitter: 0, off: 22.5 },
        { x0: -1e4, x1: 1e4, z0: -1e4, z1: 1e4, y0: 5.4, y1: 9.7, share: 0.9, color: 0xfff0dc, gain: 0.75, jitter: 0.05, off: 21.5 }] },
    // Leventhal Center and the glass room beside the Castle: the glass of the ground floor, the stair tower and the
    // upper windows all lit and warm, the limestone dark (the architect's dusk photograph, refs/survey/realism/bay_state.md)
    'way/822625894': { share: 1, color: 0xffe0b0, gain: 0.6, jitter: 0.2, on: [16, 17.2], off: [22.5, 24.5], shops: false },
    'way/1563657701': { share: 1, color: 0xffd9a0, gain: 0.6, jitter: 0.2, on: [16, 17.2], off: [23.5, 25], shops: false },
    // Warren Towers as it stands (STATE in tools/closeup/warren_works.py): the new and the old tower lit like homes (dorm
    // scatter), the one in its wrap dark but for what shines dimly through and the lamps on the hoist's landings; the
    // podium's dining band even and bright (3000-4000 K) where the works leave it to be seen: the third storey of the
    // B+3 podium, 8.75 to 12.6 m (WARREN_POD_YS in tools/make_building_models.py).
    'relation/20512578': {
      share: 0.56, colors: [[0xf2efe6, 3], [0xcfd6db, 3], [0xdab07e, 2], [0xeacda7, 1]],
      leds: 0.03, ledColors: LED_TINTS, dim: 0.18,
      zones: [{ x0: -1e4, x1: 1e4, z0: -1e4, z1: 1e4, y0: 8.75, y1: 12.6, share: 1, color: 0xffe0b4, gain: 0.85, jitter: 0, off: 21.5 },
        // the glazed main entrance (west of the middle tower): lit late, even, never an LED colour
        { x0: 271, x1: 284, z0: 50, z1: 61, y1: 3, share: 1, color: 0xf4ead6, gain: 0.9, jitter: 0 },
        // lamps on the hoist's landings south of the middle tower, then its wrap
        { x0: 278, x1: 315, z0: 101, z1: 1e4, y0: 12.7, share: 1, color: 0xfff1d8, gain: 1, jitter: 0 },
        { x0: 278, x1: 315, z0: -1e4, z1: 1e4, y0: 12.7, share: 1, color: 0xffe9c8, gain: 0.09, jitter: 0.5 },
        // the caged lamps under the covered ways
        { x0: -1e4, x1: 1e4, z0: -1e4, z1: 1e4, y0: 2.55, y1: 3.35, share: 1, color: 0xfff0d2, gain: 1, jitter: 0 }],
    },
    // CAS and Theology (the limestone range): spill banded by bay (pointed-arch bays), lower two
    // floors brighter, thinning after about 10 pm. 3500-4000 K, older bays about 3000 K.
    'way/1007090939': { groups: 'bay', bayWidth: 7, share: 0.42, within: 0.85, gain: 0.8,
      colors: [[0xfff0dc, 3], [0xffd9a8, 1]], low: [8, 1.35, 0.6], off: [21.3, 23.2] },
    'way/1007090933': { groups: 'bay', bayWidth: 7, share: 0.38, within: 0.85, gain: 0.8,
      colors: [[0xfff0dc, 3], [0xffd9a8, 1]], low: [8, 1.35, 0.55], off: [21.3, 23.2] },
    // GSU: the brightest, whitest interior after CDS, even strips through the dark frame (~4000 K),
    // stays lit late, a small coloured note from stained glass.
    'way/130209090': { groups: 'floor', share: 0.92, within: 0.97, color: 0xfff4e6, gain: 1.0, jitter: 0.03,
      offMin: 24.2, leds: 0.025, ledColors: [0xc48a78, 0x8c9fc6, 0xd6b67a] },
    // StuVi 1 and 2: apartments, larger softer warmer patches (2700-3000 K), more of them late;
    // StuVi 2's top (event / lounge) level a bright warm crown band.
    'way/29927783': { share: 0.52, colors: [[0xf6d4ac, 5], [0xffe6c4, 3], [0xf2efe6, 2]], gain: 0.8, grow: 1.15,
      dim: 0.12, leds: 0.025, ledColors: LED_TINTS, lateShare: 0.35, lateOff: 27.5 },
    'way/155291470': { share: 0.52, colors: [[0xf6d4ac, 5], [0xffe6c4, 3], [0xf2efe6, 2]], gain: 0.8, grow: 1.15,
      dim: 0.12, leds: 0.025, ledColors: LED_TINTS, lateShare: 0.35, lateOff: 27.5,
      // the corridor's end window on every storey: one upright line on the core over the south tower, one below it
      // in that tower's short north wall; then the hall of storey 26 and the crown
      zones: [{ x0: -844.2, x1: -839.5, z0: -369.5, z1: -357, y0: 63, y1: 88, share: 1, color: 0xf6e6c8, gain: 0.9, jitter: 0 },
        { x0: -842.2, x1: -837.6, z0: -371.8, z1: -369.6, y0: 7, y1: 63, share: 1, color: 0xffd890, gain: 0.9, jitter: 0 },
        { x0: -1e4, x1: 1e4, z0: -1e4, z1: 1e4, y0: 80.4, share: 1, color: 0xffce7a, gain: 1.15, jitter: 0, off: 24.5 },
        // the hall behind the main entrance
        { x0: -858, x1: -850, z0: -347, z1: -331, y1: 5.2, share: 1, color: 0xffe6c4, gain: 0.7, jitter: 0 }] },
    // The Photonics Center: both doors, the box windows, the window under the west one and the crown's all lit, the
    // laboratories a scatter (a photograph of 2005 from the turnpike, refs/survey/photonics-as-built.md; hours ESTIMATE)
    'way/29581513': { share: 0.55, shops: false, colors: [[0xf2efe6, 3], [0xdfe6ee, 2], [0xf4e2c0, 2]], gain: 0.7, lateShare: 0.12, lateOff: 30,
      zones: [{ x0: 71, x1: 76.5, z0: 78, z1: 92, y1: 8.7, share: 1, color: 0xffe4b8, gain: 0.75, jitter: 0, off: 30.5 },
        { x0: 110, x1: 130, z0: 77, z1: 84, y1: 3.9, share: 1, color: 0xffe4b8, gain: 0.8, jitter: 0, off: 30.5 },
        { x0: 74, x1: 80.5, z0: 79, z1: 92, y0: 13.6, share: 1, color: 0xfff0d2, gain: 0.85, jitter: 0.04, off: 29 },
        { x0: 153, x1: 159, z0: 91, z1: 104, y0: 18, share: 1, color: 0xfff0d2, gain: 0.8, jitter: 0.04, off: 29 }] },
    // The West Campus slabs (tools/closeup/west_slabs.py): dorm scatter over a softly lit podium; the dining link.
    // No photograph after dark was found: every value an ESTIMATE.
    ...Object.fromEntries(['way/29889456', 'way/813732836', 'way/29680668'].map((id) => [id, { share: 0.52,
      colors: [[0xf2efe6, 3], [0xcfd6db, 2], [0xf0cfa4, 3]], leds: 0.03, ledColors: LED_TINTS, dim: 0.18,
      zones: [{ x0: -1e4, x1: 1e4, z0: -1e4, z1: 1e4, y1: 4.6, share: 1, color: 0xf4e2c4, gain: 0.42, jitter: 0.1 }] }])),
    'way/813732837': { share: 1, shops: false, color: 0xffe8c8, gain: 0.6, jitter: 0.08, off: [22.5, 23.5] },
    // Agganis Arena on an ordinary evening (a published dusk photo of the south-west entrance): the ground
    // floor and the two glazed corner lobbies warm and even, the glass above them a dim blue-grey.
    'way/102384832': { share: 0, shops: false, lateShare: 0,
      zones: [{ x0: -900, x1: -790, z0: -240, z1: -150, y0: -1, y1: 5, share: 1, color: 0xffd9a0, gain: 0.95, jitter: 0, off: 23.5 },
        { x0: -900, x1: -790, z0: -240, z1: -150, y0: 5, y1: 16, share: 1, color: 0x8ea6bd, gain: 0.26, jitter: 0, off: 23 }] },
    // FitRec: the drum and the lobby box beside it even and bright (~4000 K, ESTIMATE), the gyms dimmer.
    'way/102385045': { share: 0.8, color: 0xe8eefa, gain: 0.5,
      zones: [{ x0: -800, x1: -766, z0: -198, z1: -163, share: 1, color: 0xf4ead6, gain: 0.52, jitter: 0, off: 23.5 }] },
    // One Kenmore Square: an even continuous warm base band behind the ground-floor glass, brighter
    // than the shopfronts either side; offices above a sparse scatter, mostly dark after hours.
    'way/1188211556': { share: 0.15, color: 0xe6ecf6, gain: 0.7, shops: false, off: [19.5, 21.5],
      low: [6, 1.6, 1, 0xffd6a0, 24.5] }, // (the band outlasts the offices; hour ESTIMATE)
  },
  // Light falling on a facade from outside (survey b5 CHANGE-PLAN (f)1.7 and 07-night, the CAS
  // row; every value an ESTIMATE, CAS floodlighting itself NOT RESOLVED so none is added): the pale
  // limestone of CAS and Theology picks up a cool grey bounce from the roadway LEDs on its lower
  // two to three storeys on the Comm Ave side (~5000 K apparent), and CAS's west end, across
  // Marsh Plaza, an amber bleed from the chapel's floodlit front. The stone above stays dark.
  // Worked out on the walls themselves (src/wall-lights.js); gain is light on white.
  washes: {
    street: { osm: ['way/1007090939', 'way/1007090933'], facing: [0, 1], top: 10.5, colour: 0xc8d2e2, gain: 0.11 },
    // CDS: the timber underside of the podium, warm from the lamps in it and from the lobby (photos after dark)
    under: { osm: 'way/277434241', facing: [0, 1], top: 5.3, deep: 37, colour: 0xffd8a6, gain: 0.42 },
    chapel: { nearest: 14, reach: 45, top: 15, colour: 0xffc27a, gain: 0.6 },
    // Theology's belfry: strong orange floodlight up to the foot of its dark spire (photo from the river after dusk; hours NOT RESOLVED)
    belfry: { x: 46.6, z: -49.5, reach: 5.6, foot: 27.0, top: 35.45, colour: 0xff8a2a, gain: 0.9 },
  },
};

// Marsh Chapel floodlighting: warm amber uplight on the plaza front, strongest low, falling off to
// the gable peak (src/wall-lights.js); the entrance and the big window glow.
export const CHAPEL = {
  enabled: true,
  osm: 'way/1007090937',
  ridge: 18.7, halfWidth: 5.9,
  strength: 0.8,       // on white, at the foot of the wall
  entrance: [0, 4.2],  // (u along the front from its centre, height) of the entrance glow
  window: [0, 10.5],    // ... and of the big window's glow
  // what the bright front throws back on the plaza: a wall 12 m wide gives about 0.07 of its light 14 m off, where the seal lies,
  // and a quarter close by; the two lamps at the steps are too low to reach that far
  bounce: { y: 14, top: 0.26, far: 32, thr: 0.25 },
  onAt: 0.3,           // clock.night at which the floodlights are fully on
  // the lamps on the blocks at the foot of the steps (the building's own model draws them): (u, metres from the front, height)
  stepLamps: [[-2.725, -2.95, 3.36], [2.725, -2.95, 3.36]],
};

// Theology's plaza door: the lamps on the blocks at the foot of its steps, [x, height, z] of the heads (its own model draws them)
export const THEOLOGY_LAMPS = [[57.54, 3.03, -54.19], [58.02, 3.03, -57.46]];

// The Photonics Center's wall lamps along Babbitt St and in the soffits of both ways in, [x, height, z]: their light on the
// ground only, the building's own model draws them (tools/closeup/photonics.py, lane(); metres from its north-west corner)
export const PHOTONICS_LAMPS = [...[1.0, 5.6, 9.9, 16.25, 22.5, 28.9, 35.3, 41.65, 48.05, 54.5, 60.8, 67.2, 73.5, 79.7].map((x) => [x, 4, -0.45]),
  ...[37.4, 39.4, 44.8, 50.6, 52.6].map((x) => [x, 4.6, 2.1]), [0.4, 4.4, 12.2], [0.4, 4.4, 15.6], [0.4, 4.4, 19]].map(([x, y, v]) => [75.43 + 0.9883 * x - 0.1524 * v, y, 69.45 + 0.1524 * x + 0.9883 * v]);

// --------------------------------------------------------------------------------------------

const FAR_LAMPS = 3600; // glows at most from outside the map (api.addFar)
/** Masts of the playing fields: the glow of their heads, and the light each pool of src/sports-fields.js lays on the ground. */
const FIELD_LIGHT = { thr: 0.42, glow: 3.2, color: 0xf0f3ff, top: 1.15, y: 24 };
const KIND_MAIN = 0, KIND_PATH = 1, KIND_SIDE = 2, KIND_PLATFORM = 3, KIND_FLOOD = 4, KIND_CHAPEL = 5;

async function getJson(path) {
  const base = import.meta.env?.BASE_URL ?? '/';
  const res = await fetch(base + path);
  if (!res.ok) throw new Error(`citylights: ${path} -> HTTP ${res.status}`);
  return res.json();
}
async function getBin(path) {
  const base = import.meta.env?.BASE_URL ?? '/';
  const res = await fetch(base + path);
  if (!res.ok) return null;
  return res.arrayBuffer();
}

// ---- light shaders (instanced, additive) ----------------------------------------------------
// Shared instance layout: iA = (x, y, z, angle), iB = (kind, threshold, a, b).
const LIGHT_COMMON = /* glsl */ `
attribute vec4 iA;
attribute vec4 iB;
uniform float uNight;
uniform float uFade;
uniform float uFlood;
uniform float uChapel;
uniform vec3 uColors[6];
float lampOn() {
  int k = int(iB.x + 0.5);
  if (k == ${KIND_FLOOD}) return uFlood;
  if (k == ${KIND_CHAPEL}) return uChapel;
  return smoothstep(iB.y, iB.y + uFade, uNight);
}
`;
const FOG_FRAG = /* glsl */ `
float fogK() {
  float f = 0.0;
  #ifdef USE_FOG
    #ifdef FOG_EXP2
      f = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
    #else
      f = smoothstep(fogNear, fogFar, vFogDepth);
    #endif
  #endif
  return 1.0 - f;
}`;

// A lantern's glass is a card toward the eye on which the fragment shader finds the egg (or the flat lens) by its ray:
// two triangles, a round edge from any distance, and its own depth, so that the lamp's housing covers it as before.
const LENS_VERT = LIGHT_COMMON + /* glsl */ `
uniform float uGain[6];
varying vec3 vColor, vAt, vRay; flat varying vec3 vSize; varying float vOn;
#include <fog_pars_vertex>
void main() {
  int k = int(iB.x + 0.5);
  vOn = lampOn(); vColor = uColors[k] * uGain[k];
  vSize = iB.zwz;
  vec3 back = cameraPosition - iA.xyz; float d = max(length(back), 0.05), R = max(iB.z, iB.w); back /= d;
  vec3 right = normalize(vec3(back.z, 0.0, -back.x) + vec3(1e-5, 0.0, 0.0)), up = cross(back, right);
  // its outline, wider close by, and a pixel round it
  vec2 reach = vec2(length(right * vSize), length(up * vSize)) * (d / sqrt(max(d * d - R * R, 0.04 * d * d))) + d * 0.0016;
  vAt = right * (position.x * reach.x) + up * (position.y * reach.y);
  vec3 w = iA.xyz + vAt; vRay = w - cameraPosition;
  vec4 mvPosition = modelViewMatrix * vec4(w, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
// Frosted glass with the light inside it. What the eye gets is the bulb, spread by the glass, and the light that wanders
// in the glass itself: much of it where the eye looks straight through, less and warmer toward the rim, where the way
// through the glass is long. An acorn globe is pressed in upright ribs, thin and thick. By day it is a pale shell under
// the sky, lighter above than below, with the sun in it.
const LENS_FRAG = /* glsl */ `
uniform vec3 uOff;
uniform float uNight;
uniform mat4 projectionMatrix;
uniform vec3 skyZenith, skyHorizon, skySunC, skySun;
uniform float skySunVis;
varying vec3 vColor, vAt, vRay; flat varying vec3 vSize; varying float vOn;
#include <fog_pars_fragment>
void main() {
  vec3 ray = normalize(vRay), p = vAt / vSize, q = ray / vSize;     // in a space where the lens is a ball of radius 1
  float a = dot(q, q), b = dot(p, q) / a, s = 1.0 - dot(p - q * b, p - q * b); // s: 1 through the middle, 0 at the rim
  float cover = clamp(s / max(fwidth(s), 1e-4) + 0.5, 0.0, 1.0);
  if (cover < 0.1) discard;
  float mid = sqrt(max(s, 0.0)), way = -b - mid / sqrt(a);
  vec3 near = p - q * b, hit = p + q * way, n = normalize(hit / vSize);
  vec3 col = uOff * (1.0 - 0.8 * uNight) * (0.62 + 0.42 * n.y) + 0.22 * (1.0 - mid) * (1.0 - mid) * mix(skyHorizon, skyZenith, 0.3);
  col += skySunC * skySunVis * (0.8 * pow(max(dot(reflect(ray, n), skySun), 0.01), 60.0) + 0.16 * max(-dot(n, skySun), 0.0));
  if (vOn > 0.0) {
    bool globe = vSize.y > 0.7 * vSize.x;
    float bulb = globe ? exp(-9.0 * dot(near.xz, near.xz) - 3.2 * (near.y - 0.1) * (near.y - 0.1)) : 0.8 * exp(-7.0 * dot(near, near));
    float thin = 1.0;
    if (globe) {
      float turn = atan(hit.x, hit.z) * 14.0;
      thin += 0.16 * cos(turn) * (1.0 - smoothstep(0.6, 2.0, fwidth(turn))) * smoothstep(0.0, 0.4, mid); // (the seam of atan is one pixel, and quiet)
      thin *= 0.72 + 0.28 * smoothstep(-0.95, -0.35, hit.y);         // the fitter at its foot
    }
    vec3 skin = mix(vec3(0.78, 0.36, 0.12), vec3(1.0, 0.86, 0.68), smoothstep(0.0, 0.7, mid)) * (0.34 + 0.6 * mid * mid);
    col = mix(col, vColor * (skin * thin + bulb * vec3(1.5, 1.42, 1.3)), vOn);
  }
  gl_FragColor = vec4(col, cover);
  vec4 c = viewMatrix * vec4(cameraPosition + vRay + ray * way, 1.0);
  gl_FragDepth = clamp(0.5 - 0.5 * (projectionMatrix[2][2] * c.z + projectionMatrix[3][2]) / c.z, 0.0, 1.0);
  #include <fog_fragment>
}`;

const GLOW_VERT = LIGHT_COMMON + /* glsl */ `
uniform float uGain[6];
uniform float uMinAngle;
uniform float uFarGain;
varying vec2 vUv;
varying vec3 vColor;
varying float vNear;
#include <fog_pars_vertex>
void main() {
  float on = lampOn();
  int k = int(iB.x + 0.5);
  vec4 c = modelViewMatrix * vec4(iA.xyz, 1.0);
  float d = max(0.5, -c.z);
  float size = iB.z;
  vNear = 1.0 - smoothstep(12.0, 55.0, d);
  float minSize = d * uMinAngle;
  float g = uGain[k] * on;
  if (minSize > size) { g *= mix(1.0, uFarGain, clamp((minSize / size - 1.0) * 0.5, 0.0, 1.0)); size = minSize; }
  c.xyz *= max(0.0, 1.0 - max(0.6, k == ${KIND_CHAPEL} ? 0.0 : 0.5 * iB.z) / d);   // a little toward the camera, clear of the lamp head (a mast's bank of them is 3 m wide)
  vColor = uColors[k] * g;
  vUv = position.xy;
  vec4 mvPosition = c + vec4(position.xy * size, 0.0, 0.0);
  gl_Position = g < 0.002 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const GLOW_FRAG = /* glsl */ `
varying vec2 vUv;
varying vec3 vColor;
varying float vNear;
#include <fog_pars_fragment>
${FOG_FRAG}
void main() {
  float r = length(vUv);
  if (r >= 1.0) discard;
  // the lamp itself, small and white; round it the light that hangs in the air, wider and warmer. Close by the glass
  // is there to be seen (LENS_FRAG), and the light before it steps back.
  float a = (1.0 - r * r) * exp(-r * r * 4.2) * (1.0 - 0.45 * vNear);
  gl_FragColor = vec4(vColor * (a * mix(vec3(0.95, 0.97, 1.0), vec3(1.06, 0.74, 0.46), smoothstep(0.05, 0.75, r)) + 0.9 * (1.0 - vNear) * exp(-r * r * 60.0)) * fogK(), 1.0);
}`;

function lightMaterial(vert, frag, uniforms) {
  return new THREE.ShaderMaterial({
    vertexShader: vert, fragmentShader: frag, fog: true,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uNight: { value: 0 }, uFade: { value: LAMPS.rippleFade }, uFlood: { value: 0 }, uChapel: { value: 0 },
      uColors: { value: [] }, uGain: { value: [0, 0, 0, 0, 0, 0] }, ...uniforms,
    }]),
  });
}

/** An instanced light mesh with room for `cap` instances of iA / iB. */
function lightMesh(base, material, cap, name) {
  const g = new THREE.InstancedBufferGeometry();
  g.index = base.index;
  g.setAttribute('position', base.attributes.position);
  const iA = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const iB = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('iA', iA);
  g.setAttribute('iB', iB);
  g.instanceCount = 0;
  const m = new THREE.Mesh(g, material);
  m.name = name;
  m.frustumCulled = false;
  m.matrixAutoUpdate = false;
  m.renderOrder = 6;
  return { mesh: m, iA, iB, n: 0, tris: (base.index ? base.index.count : base.attributes.position.count) / 3 };
}

/** Every lamp the game stands on the ground: placeLamps() with this file's tunables, without the plaza
 *  lanterns that would stand in the chapel's steps. Pure, so that tools/bake_streets.mjs finds the very same posts. */
export const placeCityLamps = (...o) => atOnce(cityLampSteps(...o));
function* cityLampSteps(groundData, footprints, net = null, surface = null, keep = false) {
  const placeT = {
    buildingClear: LAMPS.buildingClear, railClear: LAMPS.railClear, roadClear: LAMPS.roadClear,
    streetClasses: LAMPS.streetClasses, street: LAMPS.street, path: LAMPS.path,
    sunk: surface ? lampSunk(surface) : null, // surface: src/surface.js createSurface(...)
  };
  const { lamps: placed } = keep ? baked('city-lamps', () => atOnce(lampSteps(groundData, footprints, placeT, net))) : yield* lampSteps(groundData, footprints, placeT, net); // worked out at build time (src/baked.js)
  const chapelFp = CHAPEL.enabled ? footprints.find((f) => f.osm === CHAPEL.osm) : null;
  const chapel = chapelFp ? buildChapelFront(chapelFp.rings[0]) : null;
  if (chapel) {
    for (const [x, z] of [...CHAPEL.stepLamps.map(([u, dv]) => { const p = chapel.at(u, 0, dv); return [p[0], p[2]]; }), ...THEOLOGY_LAMPS.map((p) => [p[0], p[2]])]) {
      for (let i = placed.length - 1; i >= 0; i--) if (placed[i].kind === 1 && Math.hypot(placed[i].x - x, placed[i].z - z) < 6) placed.splice(i, 1);
    }
  }
  for (const l of placed) l.look ??= lampLookFor(l.kind, l.cls, LAMPS.street.mainClasses);
  return { placed, chapel };
}

// ---- the system ----------------------------------------------------------------------------

export async function createCityLights(ctx) {
  const { scene, camera, clock } = ctx;
  const groundData = ctx.ground.data;
  const [footprints, manifest, litBuf] = await Promise.all([
    getJson('data/building-footprints.json'),
    getJson('data/building-models.json').catch(() => null),
    getBin('data/lit-windows.bin'),
  ]);
  const group = new THREE.Group();
  group.name = 'citylights';
  scene.add(group);

  // ---- lamps ----
  const { placed, chapel } = await inSteps(cityLampSteps(groundData, footprints, ctx.roadnet, ctx.surface, true));
  await breathe();
  if (ctx.decks?.lamps) await inSteps(ctx.decks.lamps(placed)); // lamps on bridges stand on their decks (src/streets/river-bridges.js)
  const S = LAMPS.street, P = LAMPS.path;
  const nL = placed.length;
  const lamps = new Float32Array(nL * 4), lampDirs = new Float32Array(nL * 2), lampHeads = new Float32Array(nL * 4), banners = new Uint8Array(nL), bannerY = new Float32Array(nL);
  const lampThr = new Float32Array(nL), lampY0 = new Float32Array(nL);

  // banners: Comm Ave on the BU stretch only (survey: none east of Kenmore Square; the south side
  // from St Mary's St west is the Town of Brookline). Read from the transit layout at load.
  const lay = ctx.transit?.layout;
  const [eastX] = toWorld(S.bannerEastLng, 42.349);
  const p0 = lay?.at ? lay.at(0, {}) : null;
  const bq = {};
  let brooklineX = toWorld(S.bannerBrooklineLng, 42.35)[0];
  if (lay?.at) brooklineX = lay.at(S.bannerBrooklineS, {}).x;
  const hung = []; // the posts with banners: { i, x, z, s: along the avenue, side: north -1, south 1 }
  function bannerPlace(x, z) { // null: none here
    if (x > eastX) return null;
    if (!lay?.project) return { s: -x, side: 1 };
    let s, cx, cz;
    if (p0 && (x - p0.x) * p0.tx + (z - p0.z) * p0.tz < 0) { // east of the portal: the line runs on straight
      const t = (x - p0.x) * p0.tx + (z - p0.z) * p0.tz;
      cx = p0.x + p0.tx * t; cz = p0.z + p0.tz * t; s = t;
    } else {
      s = lay.project(x, z).s; lay.at(s, bq); cx = bq.x; cz = bq.z;
    }
    if (Math.hypot(x - cx, z - cz) > S.bannerReach) return null;
    if (x < brooklineX && z > cz) return null;   // south side, west of St Mary's St
    return { s, side: z < cz ? -1 : 1 };
  }

  await breathe();
  // light sources ("heads"): every lamp's lantern, then the extras (platforms, floodlights, chapel)
  await breathe();
  const heads = []; // init-time only: { x, y, z, ang, kind, thr, lamp, light: LAMP_LIGHT name|null, lens:[s,h]|null, glow:size|null }
  for (const [i, L] of placed.entries()) {
    if (!(i & 63)) await breathe();
    const highway = /^(motorway|trunk)/.test(L.cls);   // recorded lamps of the parkway and the turnpike
    const main = L.kind === 0 && (highway || S.mainClasses.includes(L.cls));
    const kind = L.kind === 1 ? KIND_PATH : main ? KIND_MAIN : KIND_SIDE;
    const look = LAMP_LOOKS[L.look], H = look.lens.y;
    const y0 = L.y ?? 0.03 * Math.max(0, L.layer);
    lamps[i * 4] = L.x; lamps[i * 4 + 1] = L.z; lamps[i * 4 + 2] = H; lamps[i * 4 + 3] = kind;
    lampDirs[i * 2] = L.dx; lampDirs[i * 2 + 1] = L.dz;
    lampY0[i] = y0;
    // ripple: mostly random, a little wave along x so neighbourhoods tend to go together
    const wave = 0.5 + 0.5 * Math.sin(L.x / 180 + L.z / 260);
    lampThr[i] = LAMPS.rippleFrom + (LAMPS.rippleTo - LAMPS.rippleFrom) * (0.7 * hash01(i, 31) + 0.3 * wave);
    if (kind === KIND_MAIN && !highway) { const at = bannerPlace(L.x, L.z); if (at) hung.push({ i, x: L.x, z: L.z, ...at }); }
    const reach = look.arm ? look.arm.reach : 0, hy = look.lens.y;
    lampHeads.set([L.x + L.dx * reach, y0 + hy, L.z + L.dz * reach, look.lantern.r], i * 4);
    const ang = Math.atan2(L.az, L.ax);
    heads.push({
      x: L.x + L.dx * reach, y: y0 + hy, z: L.z + L.dz * reach, ang, kind, thr: lampThr[i], lamp: i,
      light: kind === KIND_PATH ? 'path' : 'street', floor: L.floor ?? y0,
      lens: [look.lens.r, look.lens.h],
      glow: Math.max(look.lens.r, look.lens.h) * GLOW.haloPerLens[look.arm && look.lantern.long ? 'flat' : look.arm ? 'bell' : 'globe'],
    });
    for (const [x, y, z] of look.globes ?? []) heads.push({ x: L.x + x, y: y0 + y, z: L.z + z, ang, kind, thr: lampThr[i], lamp: i, light: null, lens: [look.lens.r, look.lens.h], glow: look.lens.r * GLOW.haloPerLens.globe });
  }

  { // some stay bare: those that would hang deepest in a tree
    const trees = ctx.ground.treePlan?.trees ?? [];
    for (const h of hung) { await breathe(); h.deep = trees.reduce((most, t) => Math.max(most, t.w / 2 - Math.hypot(t.x - h.x, t.z - h.z)), -1); }
    hung.sort((a, b) => a.deep - b.deep || a.i - b.i).length = Math.round(hung.length * S.bannerShare);
    chooseBanners(hung).forEach((d, k) => { banners[hung[k].i] = 1 + d; bannerY[hung[k].i] = lampY0[hung[k].i] + HANG.y + CLOTH.h / 2; });
  }

  // Green Line platforms: light along both platforms and a light under each shelter roof
  const layout = ctx.transit?.layout;
  if (layout?.stops && layout.at) {
    const D = layout.D, q = {};
    const mid = D.platformEdge + D.platformWidth / 2;
    for (const st of layout.stops) {
      for (const side of [1, -1]) {
        for (let s = st.s0 + 4; s <= st.s1 - 3; s += 9) {
          layout.at(s, q);
          const nx = (q.ox / (q.h || 1)) * side, nz = (q.oz / (q.h || 1)) * side;
          const y = (q.y ?? 0) + D.platformHeight;
          const lat = q.h + mid;
          heads.push({
            x: q.x + nx * lat, y: y + 2.7, z: q.z + nz * lat, ang: Math.atan2(q.tz, q.tx), kind: KIND_PLATFORM,
            thr: LAMPS.rippleFrom + 0.05 * hash01(s | 0, side + 5), lamp: -1, light: 'platform',
            lens: null, glow: null, // the shelters' own lamps shine (src/transit.js); a halo here would hang over the roof
          });
        }
      }
    }
  }
  // the pendants under the canopy at Kenmore, the lamps under that of the service station
  for (const [i, p] of [...STATION_LAMPS, ...GAS_LAMPS].entries()) heads.push({ ...p, ang: 0, kind: KIND_PLATFORM, thr: LAMPS.rippleFrom + 0.05 * hash01(i, 77), lamp: -1, light: 'platform', lens: null, glow: GLOW.glow.platform });

  // ballpark floodlights (manifest `floodlights`)
  let floodOn = GLOW.floodlights;
  for (const e of manifest?.campuses?.[0]?.buildings ?? []) {
    if (!e.floodlights) continue;
    floodOn = [e.floodlights.on, e.floodlights.off];
    for (const [lng, lat, h] of e.floodlights.lamps) {
      const [x, z] = toWorld(lng, lat);
      heads.push({ x, y: h, z, ang: 0, kind: KIND_FLOOD, thr: 0, lamp: -1, light: null, lens: null, glow: GLOW.glow.flood });
    }
  }

  for (const [x, y, z] of PHOTONICS_LAMPS) heads.push({ x, y, z, ang: 0, kind: KIND_PATH, thr: LAMPS.rippleFrom, lamp: -1, light: 'path', floor: 0, lens: null, glow: null });
  // the playing fields the map calls lit (src/sports-fields.js): on after dark like the street lamps, for what they throw on the grass is baked once
  const fields = sportsPlan();
  for (const m of fields.things) if (m.t === 'mast') heads.push({ x: m.x, y: (m.y ?? 0) + m.top, z: m.z, ang: 0, kind: KIND_PLATFORM, thr: FIELD_LIGHT.thr, lamp: -1, light: null, lens: null, glow: FIELD_LIGHT.glow });

  // Marsh Chapel front, and the lamps at its steps
  if (chapel) {
    for (const [x, y, z] of [...CHAPEL.stepLamps.map(([u, dv, y]) => { const p = chapel.at(u, 0, dv); return [p[0], y, p[2]]; }), ...THEOLOGY_LAMPS]) {
      heads.push({ x, y, z, ang: 0, kind: KIND_PATH, thr: LAMPS.rippleFrom, lamp: -1, light: 'path', floor: 0, lens: [0.2, 0.04], glow: 0.2 * GLOW.haloPerLens.globe });
    }
    for (const [px, py, pz, size] of chapel.glows) {
      heads.push({ x: px, y: py, z: pz, ang: 0, kind: KIND_CHAPEL, thr: 0, lamp: -1, light: null, lens: null, glow: size });
    }
  }

  const nH = heads.length;
  const hA = new Float32Array(nH * 4), hFlags = new Uint8Array(nH), hLamp = new Int32Array(nH);
  const hLens = new Float32Array(nH * 2), hGlow = new Float32Array(nH), hKind = new Uint8Array(nH), hThr = new Float32Array(nH);
  heads.forEach((h, j) => {
    hA[j * 4] = h.x; hA[j * 4 + 1] = h.y; hA[j * 4 + 2] = h.z; hA[j * 4 + 3] = h.ang;
    hKind[j] = h.kind; hThr[j] = h.thr; hLamp[j] = h.lamp;
    if (h.lens) { hFlags[j] |= 2; hLens[j * 2] = h.lens[0]; hLens[j * 2 + 1] = h.lens[1]; }
    if (h.glow) { hFlags[j] |= 4; hGlow[j] = h.glow; }
  });

  await breathe();
  // ---- meshes ----
  const posts = await createLampPosts(placed.map((L, i) => ({ x: L.x, y: lampY0[i], z: L.z, h: Math.atan2(-L.dx, -L.dz), look: L.look, banner: banners[i] ? banners[i] - 1 : null })), ctx.culling);
  const nPath = placed.reduce((n, L, i) => n + (lamps[i * 4 + 3] === KIND_PATH ? 1 : 0), 0), nStreet = nL - nPath, nBanner = banners.reduce((n, b) => n + (b ? 1 : 0), 0);
  const postGroup = new THREE.Group();
  postGroup.name = 'citylights-posts';
  postGroup.add(posts.batch);
  scene.add(postGroup);
  ctx.culling?.manage?.(postGroup);

  const lin = (hex) => new THREE.Color(hex);
  const C = GLOW.colors;
  const lanternColors = [C.lantern, C.globe, C.lantern, C.platform, C.flood, C.chapel].map(lin); // by kind

  const lensBase = new THREE.PlaneGeometry(2, 2);
  const lenses = lightMesh(lensBase, lightMaterial(LENS_VERT, LENS_FRAG, { uOff: { value: new THREE.Color(0xc3c8c8) } }), nH, 'citylights-lenses');
  Object.assign(lenses.mesh.material, { transparent: false, blending: THREE.NormalBlending, depthWrite: true, alphaToCoverage: true });
  Object.assign(lenses.mesh.material.uniforms, skyUniforms); // the sky's own, not copies
  lenses.mesh.material.uniforms.uColors.value = lanternColors;
  lenses.mesh.material.uniforms.uGain.value = [GLOW.lens.street, GLOW.lens.path, GLOW.lens.street, GLOW.lens.platform, 0, 0];

  const glowBase = new THREE.PlaneGeometry(2, 2);
  const glows = lightMesh(glowBase, lightMaterial(GLOW_VERT, GLOW_FRAG, {
    uMinAngle: { value: GLOW.glowMinAngle }, uFarGain: { value: GLOW.glowFarGain },
  }), nH + FAR_LAMPS, 'citylights-glows');
  glows.mesh.material.uniforms.uColors.value = lanternColors;
  const G = GLOW.glowGain;
  glows.mesh.material.uniforms.uGain.value = [G.street, G.path, G.street, G.platform, G.flood, G.chapel];
  group.add(lenses.mesh, glows.mesh);

  // ---- windows ----
  await breathe();
  const windows = litBuf ? await buildWindows(litBuf, WINDOWS)
    .catch((err) => { console.warn('[citylights] no lit windows:', err); return null; }) : null;
  if (windows) group.add(windows.mesh);
  {
    const { street, chapel: spill, under, belfry } = WINDOWS.washes;
    addTowerLight(belfry);
    if (chapel) {
      addFrontLight(chapel.front, { half: CHAPEL.halfWidth, top: CHAPEL.ridge, colour: GLOW.colors.chapel, gain: CHAPEL.strength });
      const [x, , z] = chapel.at(0, 0, -3);
      addPointLight(x, z, spill);
    }
    for (const osm of street.osm) {
      const fp = footprints.find((f) => f.osm === osm), front = fp && frontOf(fp.rings[0].map((p) => toWorld(p[0], p[1])), street.facing);
      if (front) addStreetLight(front, street);
    }
    const cds = footprints.find((f) => f.osm === under.osm), front = cds && frontOf(cds.rings[0].map((p) => toWorld(p[0], p[1])), under.facing);
    if (front) addUnderLight(front, under);
  }

  // ---- per-frame ----
  const sphere = new THREE.Sphere();
  const lastCam = new Float32Array(16).fill(NaN);
  let lastLit = -1, lightsOn = false, ms = 0, litCount = 0, winLit = 0, winT = -1;
  const dLens2 = GLOW.drawDistance.lens ** 2, dGlow2 = GLOW.drawDistance.glow ** 2;
  const allMats = [lenses, glows].map((l) => l.mesh.material);

  let far = new Float32Array(0); // [x, z, main street ? 1 : 0, ...]
  function cull(fx, fz, lightsVisible) {
    const fr = ctx.frustum;
    let nLe = 0, nG = 0;
    const lA = lenses.iA.array, lB = lenses.iB.array, gA = glows.iA.array, gB = glows.iB.array;
    for (let j = 0; j < nH; j++) {
      const x = hA[j * 4], y = hA[j * 4 + 1], z = hA[j * 4 + 2];
      const dx = x - fx, dz = z - fz, d2 = dx * dx + dz * dz;
      const f = hFlags[j];
      if (d2 > dGlow2) continue;
      const kind = hKind[j], thr = hThr[j];
      sphere.center.set(x, y, z); sphere.radius = 2;
      if (!fr.intersectsSphere(sphere)) continue;
      if ((f & 2) && d2 < dLens2) {
        const o = nLe * 4;
        lA[o] = x; lA[o + 1] = y; lA[o + 2] = z; lA[o + 3] = 0;
        lB[o] = kind; lB[o + 1] = thr; lB[o + 2] = hLens[j * 2]; lB[o + 3] = hLens[j * 2 + 1];
        nLe++;
      }
      if ((f & 4) && lightsVisible) {
        // far glows: skip the ones the culling's occlusion buffer says are behind buildings
        if (d2 > GLOW.occludeFrom * GLOW.occludeFrom && ctx.culling?.occluded && ctx.culling.occluded(x, y, z, 0.5)) continue;
        const o = nG * 4;
        gA[o] = x; gA[o + 1] = y; gA[o + 2] = z; gA[o + 3] = 0;
        gB[o] = kind; gB[o + 1] = thr; gB[o + 2] = hGlow[j]; gB[o + 3] = 0;
        nG++;
      }
    }
    if (lightsVisible) for (let j = 0; j < far.length; j += 3) { // the lamps of the town round the map: a point of light each
      const x = far[j], z = far[j + 1], main = far[j + 2] > 0, y = main ? 8.2 : 6.4, dx = x - fx, dz = z - fz;
      if (dx * dx + dz * dz > dGlow2) continue;
      sphere.center.set(x, y, z); sphere.radius = 2;
      if (!fr.intersectsSphere(sphere) || (ctx.culling?.occluded && ctx.culling.occluded(x, y, z, 0.5))) continue;
      const o = nG * 4;
      gA[o] = x; gA[o + 1] = y; gA[o + 2] = z; gA[o + 3] = 0;
      gB[o] = main ? KIND_MAIN : KIND_SIDE; gB[o + 1] = LAMPS.rippleFrom + 0.05 * ((j * 0.618) % 1); gB[o + 2] = GLOW.glow.street; gB[o + 3] = 0;
      nG++;
    }
    for (const [l, n] of [[lenses, nLe], [glows, nG]]) {
      l.n = n;
      l.mesh.geometry.instanceCount = n;
      for (const at of [l.iA, l.iB]) { at.clearUpdateRanges(); at.addUpdateRange(0, n * 4); at.needsUpdate = true; }
    }
  }

  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  const api = {
    lamps, lampY0, lampDirs, lampHeads, lampLooks: placed.map((L) => L.look), banners, bannerY, group, footprints, headPoints: { n: nH, x: heads.map((h) => h.x), y: heads.map((h) => h.y), z: heads.map((h) => h.z) },
    /** every light that falls on the street, for bakeLamps() of src/look-fields.js; y: above the ground or deck it lights */
    lights: [...heads.filter((h) => h.light).map(({ x, y, z, light, thr, floor }) => ({ x, y: y - (floor ?? 0), z, light, thr })),
      ...(chapel ? [{ x: chapel.front.x, y: CHAPEL.bounce.y, z: chapel.front.z, thr: CHAPEL.bounce.thr, own: { ...CHAPEL.bounce, color: GLOW.colors.chapel, facing: [chapel.front.nx, chapel.front.nz] } }] : []),
      ...fields.light.map(({ x, z, far }) => ({ x, y: FIELD_LIGHT.y, z, thr: FIELD_LIGHT.thr, own: { ...FIELD_LIGHT, far } })),
      ...(windows?.neons ?? []).map(({ x, y, z, color }) => ({ x, y, z, thr: WINDOWS.neonLight.thr, own: { color, ...WINDOWS.neonLight } }))],
    /** more lamps, outside the map: only their glow. list: [x, z, main street ? 1 : 0, ...] */
    addFar(list) { far = list.subarray(0, FAR_LAMPS * 3); lastCam.fill(NaN); },
    update(dt, c = ctx) {
      const t0 = performance.now();
      const night = clock.night, hours = clock.hours;
      const tAxis = hours < 12 ? hours + 24 : hours;
      const flood = smooth(0.05, 0.4, night) * smooth(floodOn[0], floodOn[0] + 0.1, tAxis) * (1 - smooth(floodOn[1] - 0.1, floodOn[1], tAxis));
      const chapelOn = smooth(0.05, CHAPEL.onAt, night);
      for (const m of allMats) {
        const u = m.uniforms;
        if (u.uNight) { u.uNight.value = night; u.uFlood.value = flood; u.uChapel.value = chapelOn; }
      }
      wallLightUniforms.wallLightOn.value = chapelOn;
      const vis = night > LAMPS.rippleFrom || flood > 0.002 || chapelOn > 0.002;
      glows.mesh.visible = vis;

      // recull only when the camera moved or the lights switched between visible and dark
      const me = camera.matrixWorld.elements, pe = camera.projectionMatrix.elements;
      let moved = vis !== lightsOn;
      for (let k = 0; k < 16 && !moved; k++) if (lastCam[k] !== me[k] + pe[k] * 1e-3) moved = true;
      if (moved) {
        for (let k = 0; k < 16; k++) lastCam[k] = me[k] + pe[k] * 1e-3;
        lightsOn = vis;
        cull(c.focus.x, c.focus.z, vis);
      }

      if (windows) {
        const u = windows.mesh.material.uniforms;
        u.uT.value = tAxis; u.uSec.value = clock.seconds % 3600;
        u.uFade.value = smooth(0.08, 0.75, night);
        windows.mesh.visible = u.uFade.value > 0.002;
        windows.mesh.hidden = c.culling?.occluded ?? null;
      }
      glassUniforms.glassShops.value = smooth(0.08, 0.6, night) * (1 - 0.8 * smooth(23, 24.6, tAxis)); // awnings and boards; most go out with the shops
      if (night !== lastLit) {
        lastLit = night;
        litCount = 0;
        for (let i = 0; i < nL; i++) if (night >= lampThr[i] + LAMPS.rippleFade * 0.5) litCount++;
      }
      const dtm = performance.now() - t0;
      ms = ms ? ms * 0.95 + dtm * 0.05 : dtm;
    },
    stats() {
      let calls = 0, tris = 0;
      const post = posts.drawn(); if (post) { calls++; tris += post; }
      if (lenses.n) { calls++; tris += lenses.n * lenses.tris; }
      if (glows.mesh.visible && glows.n) { calls++; tris += glows.n * 2; }
      let w = '';
      if (windows) {
        if (windows.mesh.visible) { calls++; tris += windows.mesh.quads * 2; }
        const t = Math.round((clock.hours < 12 ? clock.hours + 24 : clock.hours) * 20) / 20;
        if (t !== winT) { winT = t; winLit = windows.countLit(t); }
        w = `  windows ${windows.mesh.visible ? winLit : 0}/${windows.count}`;
      }
      return `lights: lamps ${litCount}/${nL} lit${w}  ${calls} draws ${tris.toLocaleString()} tris  ${ms.toFixed(2)} ms`;
    },
    /** numbers for checks and reports */
    info() {
      return { lamps: nL, street: nStreet, path: nPath, banners: nBanner, heads: nH, lit: litCount,
        windows: windows?.count ?? 0, postTris: posts.tris, drawn: { posts: posts.drawn(), lenses: lenses.n, glows: glows.n, windowQuads: windows?.range.count ?? 0 }, ms };
    },
  };
  return api;
}

/** Marsh Chapel's plaza front: its axis, and glow points for the entrance and the big window. */
function buildChapelFront(ring) {
  const front = frontOf(ring.map(([lng, lat]) => toWorld(lng, lat)), [0, 1], 1), { x, z, nx, nz } = front;
  // u across the front, y up, dv into the building from 0.45 m in front of the wall
  const W = (u, y, dv = 0) => [x + nz * u + nx * (0.45 - dv), y, z - nx * u + nz * (0.45 - dv)];
  const glows = [
    [...W(CHAPEL.entrance[0], CHAPEL.entrance[1]), GLOW.glow.chapel],
    [...W(CHAPEL.window[0], CHAPEL.window[1]), GLOW.glow.chapel * 0.6],
  ];
  return { front, glows, at: W };
}
