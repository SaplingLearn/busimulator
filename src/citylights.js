// Everything that glows at night: lit windows, street and path lamps with their pools of light and
// glows, the Green Line platforms, the ballpark's floodlights and Marsh Chapel's floodlit front.
// Driven only by ctx.clock (night, hours). No real lights: everything is emissive or additive.
//
// Contract (docs/plan-life-and-light.md): createCityLights(ctx) -> { update(dt, ctx), stats() }.
// Also exposes:
//   cityLights.lamps      Float32Array [x, z, height, kind, ...]  kind 0 main street lamp,
//                         1 path / plaza lantern, 2 side-street lamp (same family, shorter).
//                         height = lantern height (m). For banners, posters ...
//   cityLights.lampDirs   Float32Array [dx, dz, ...] unit vector the lamp's arm points (toward
//                         the roadway); the street runs perpendicular to it.
//   cityLights.banners    Uint8Array, per lamp: 0 none, else 1 + colour index into LAMPS.bannerColors
//                         (Comm Ave on the BU stretch only: see LAMPS.street.banner*)
//
// Night looks follow refs/survey/b5/07-night.md (and street-life-and-night.md): interiors lit,
// surfaces unlit, Marsh Chapel the only floodlit facade; per-landmark window looks in
// WINDOWS.looks; BU Beach kept dark (LAMPS.path.thin). Far glows hidden behind buildings with
// ctx.culling's occlusion test when it is there.
//
// Draw calls with everything on: windows 1, poles 2 + banners 1, lenses 1, pools 1, glows 1,
// chapel front 1. Lamp placement is static (citylights-place.js); per frame only the instances
// near ctx.focus and inside ctx.frustum are copied into the instance buffers (no allocation).
//
// Files: citylights-place.js (lamp rules), citylights-windows.js (lit windows; data from
// public/data/lit-windows.bin, written by `python3 tools/make_building_models.py --lights`).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toWorld } from './frame.js';
import { placeLamps, hash01 } from './citylights-place.js';
import { buildWindows, washQuads } from './citylights-windows.js';

// ---- Tunables ------------------------------------------------------------------------------
// Shape and spacing follow a survey of the Comm Ave lamps (acorn lantern on one curved arm, black
// pole, a pair of banners); spacing is a low-confidence estimate.
export const LAMPS = {
  street: {
    classes: ['primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street'],
    mainClasses: ['primary', 'secondary', 'tertiary'], // the full-size lamp; the rest get the short one
    wideWidthMajor: 8.5,   // main streets at least this wide get lamps on both sides, staggered
    wideWidth: 11,         // other streets need this width for both sides
    spacingMin: 25, spacingMax: 30,   // metres along a side of a main street (per street, seeded)
    sideSpacingMin: 28, sideSpacingMax: 35,
    kerbOffset: 0.7,       // beyond half the road width
    minGap: 9,             // no two lamps closer than this
    height: 8.6,           // lantern (bowl) height of the full-size lamp
    sideScale: 0.8,        // side-street lamps: the same lamp scaled down
    armReach: 1.35,        // the lantern hangs this far out from the pole, over the kerb
    // The City's Comm Ave posts at the Kenmore end (survey b5 11-second-pass, READ from a Kenmore
    // Square / Mall source): 24 ft 10 in (7.57 m) posts, top of the finial, with a 5 ft 1 in
    // (1.55 m) single arm. Main-street lamps east of kenmoreX only (where the boundary falls is an
    // ESTIMATE); the lamp above stays elsewhere. Same instanced mesh: the vertex shader lowers the
    // head and lengthens the arm per instance (no extra draw call).
    kenmoreX: 800, kenmorePost: 7.57, kenmoreArm: 1.55,
    bannerShare: 0.8,      // Comm Ave lamps carrying a pair of banners, on the BU stretch only:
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
  bannerColors: [0x9e1b2a, 0x9e1b2a, 0x9e1b2a, 0x1f4f9a, 0x1f4f9a, 0x2f8a6a, 0xd99a2b], // crimson most often
  // dusk ripple: each lamp switches on when clock.night passes its own threshold in this range
  // (all on by about 0.6) and off the same way at dawn
  rippleFrom: 0.12, rippleTo: 0.55, rippleFade: 0.05,
};

// Light colours (sRGB) and strengths (linear, additive). Two temperatures: cool LED streets,
// warm paths, plazas and the chapel.
export const GLOW = {
  colors: {
    street: 0xe4ecff,      // cool white LED
    path: 0xffc580,        // warm
    platform: 0xeef3ff,
    flood: 0xf2f5ff,
    chapel: 0xffb35c,      // warm amber
  },
  pool: { street: 0.5, path: 0.42, platform: 0.34 },
  poolSize: { main: [12, 8.5], side: [9.5, 7], path: [6.5, 6.5], platform: [5.5, 1.9] }, // half-axes: along, across
  poolY: 0.12,             // above the ground (roads at 0.045); bridges add 0.03 per layer
  lens: { street: 2.2, path: 2.4, platform: 1.6 },
  glow: { street: 0.75, path: 0.45, platform: 0.45, flood: 7, chapel: 4 }, // world half-size (m): just around the lantern
  glowGain: { street: 0.55, path: 0.55, platform: 0.45, flood: 0.9, chapel: 0.5 },
  glowMinAngle: 0.0075,    // radians: far glows never get smaller than this on screen ...
  glowFarGain: 0.55,       // ... and get dimmer as they are held at that size
  drawDistance: { pole: 380, lens: 420, pool: 450, glow: 1600 },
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
  officeGain: 0.8,       // offices and classrooms (cool), a little dimmer
  shopMinWidth: 2.2,     // a ground-floor lit pane at least this wide is a shopfront ...
  shopColor: 0xf0d3ae,   // ... a warm interior (about 3000 K) ...
  shopBoost: 0.72,       // ... a little brighter than the windows above, not a white light box
  // Per-building night looks (survey b5 chunk 7; every colour temperature there is an estimate).
  // Keyed by OSM id; fields are documented at applyLook() in citylights-windows.js. Buildings not
  // listed get the material's ordinary look above. Only interiors glow, apart from the few walls
  // in `washes` below.
  looks: {
    // CDS: lit from inside, banded by block (rotated volumes: a block shows a full glazed face or
    // stays dark), floors 1-2 brightest, the upper floors a looser scatter thinning upward; soft
    // and even across a floor rather than bay-sized patches. 3500-4000 K, warm pockets low.
    'way/277434241': {
      groups: 'block', blockHeight: 12, share: 0.72, within: 0.97, thinUp: 0.35,
      colors: [[0xf6eee0, 4], [0xffe6c8, 1]], gain: 0.25, jitter: 0.1,
      brightShare: 0.18, brightGain: 1.9,
      low: [9, 2.4, 1, 0xffe2b8], on: [16.5, 17.5], off: [22.0, 24.5],
      // the crown: the floor-17 event space under the open three-storey pavilion frame, lit
      // whole and warm so the frame reads as a lit void, not a dark penthouse box (survey b5
      // CHANGE-PLAN (f)2.3 / 09 #12; colour and switch-off ESTIMATE, 2700-3000 K)
      crown: [4.0, 0xffdcb0, 1.25, 23.5],
    },
    // Warren Towers, finished: three towers occupied and lit alike (dorm scatter, the common
    // homes look), the podium dining band even and bright (3000-4000 K, the wide ribbon quads): the third storey of
    // the B+3 podium, 8.75 to 12.6 m (WARREN_POD_YS in tools/make_building_models.py).
    'relation/20512578': {
      share: 0.56, colors: [[0xf2efe6, 3], [0xcfd6db, 3], [0xdab07e, 2], [0xeacda7, 1]],
      leds: 0.03, ledColors: LED_TINTS, dim: 0.18,
      zones: [{ x0: -1e4, x1: 1e4, z0: -1e4, z1: 1e4, y0: 8.75, y1: 12.6, share: 1, color: 0xffe0b4, gain: 0.85, jitter: 0, off: 21.5 },
        // the glazed main entrance (warren_entrance): lit late, even, never an LED colour
        { x0: 293, x1: 306, z0: 56, z1: 63, y1: 8.5, share: 1, color: 0xf4ead6, gain: 0.9, jitter: 0 }],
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
      crown: [4.5, 0xffd8a0, 1.15, 23.5] },
    // Agganis Arena on an ordinary night: the darkest large object on the corridor. Only the glazed
    // entrance pavilion at the Comm Ave corner glows, even and bright (3000-3500 K).
    'way/102384832': { share: 0, shops: false,
      zones: [{ x0: -870, x1: -800, z0: -205, z1: -150, share: 1, color: 0xffdcb0, gain: 1.05, jitter: 0, off: 23.5 }] },
    // FitRec: gym windows as offices; the glazed rotunda at the junction with the arena brighter (~4000 K).
    // The zone is the drum of landmark_fitrec (centre x -771.8, z -183.5, radius 17.9: its outside arc).
    'way/102385045': { share: 0.45, color: 0xe8eefa, gain: 0.7,
      zones: [{ x0: -790.5, x1: -773, z0: -187, z1: -163.5, share: 1, color: 0xf6f4ee, gain: 0.6, jitter: 0, off: 23.5 }] },
    // One Kenmore Square: an even continuous warm base band behind the ground-floor glass, brighter
    // than the shopfronts either side; offices above a sparse scatter, mostly dark after hours.
    'way/1188211556': { share: 0.15, color: 0xe6ecf6, gain: 0.7, shops: false, off: [19.5, 21.5],
      low: [6, 1.6, 1, 0xffd6a0] },
  },
  // Light falling on a facade from outside (survey b5 CHANGE-PLAN (f)1.7 and 07-night, the CAS
  // row; every value an ESTIMATE, CAS floodlighting itself NOT RESOLVED so none is added): the pale
  // limestone of CAS and Theology picks up a cool grey bounce from the roadway LEDs on its lower
  // two to three storeys on the Comm Ave side (~5000 K apparent), and CAS's west end, across
  // Marsh Plaza, an amber bleed from the chapel's floodlit front. The stone above stays dark.
  // Fields at washQuads() in citylights-windows.js.
  washes: [
    { osm: 'way/1007090939', facing: [0, 1], y: 10.5, color: 0xc8d2e2, gain: 0.055, out: 0.8 },
    { osm: 'way/1007090933', facing: [0, 1], y: 10.5, color: 0xc8d2e2, gain: 0.055, out: 0.8 },
    { osm: 'way/1007090939', source: 'chapel', reach: 45, y: 15, color: 0xffc27a, gain: 0.32 },
  ],
};

// Marsh Chapel floodlighting: warm amber uplight on the plaza front, strongest low, falling off to
// the gable peak; the entrance and the big window glow.
export const CHAPEL = {
  enabled: true,
  osm: 'way/1007090937',
  eave: 13.0, ridge: 19.8, halfWidth: 5.9,
  strength: 0.42,      // at the foot of the wall
  entrance: [0, 2.8],  // (u along the front from its centre, height) of the entrance glow
  window: [0, 9.5],    // ... and of the big window's glow
  onAt: 0.3,           // clock.night at which the floodlights are fully on
  stepLamps: [[-7.2, -4.5], [7.2, -4.5]],   // short warm lamps flanking the steps: (u, metres out from the front)
};

// --------------------------------------------------------------------------------------------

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

// ---- lamp models ---------------------------------------------------------------------------

function at(g, x, y, z) { return g.translate(x, y, z); }
function stripUv(g) { if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); return g; }

/** Acorn lantern on a curved arm with a scroll; arm along +x, lantern bowl at (reach, H). */
function streetLampGeometry(S) {
  const H = S.height, R = S.armReach;
  const top = H + 0.55;
  const arm = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, H + 0.15, 0), new THREE.Vector3(0.1, H + 1.2, 0), new THREE.Vector3(R, H + 1.0, 0));
  const parts = [
    at(new THREE.CylinderGeometry(0.17, 0.22, 1.0, 8), 0, 0.5, 0),                        // base
    at(new THREE.CylinderGeometry(0.065, 0.12, top - 1.0, 6), 0, (top + 1.0) / 2, 0),     // tapered shaft
    at(new THREE.ConeGeometry(0.09, 0.3, 6), 0, top + 0.15, 0),                            // finial
    new THREE.TubeGeometry(arm, 6, 0.045, 4, false),                                      // curved arm
    at(new THREE.TorusGeometry(0.16, 0.025, 4, 8), 0.36, H + 0.42, 0),                     // scroll
    at(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 4), R, H + 0.78, 0),                    // drop
    at(new THREE.ConeGeometry(0.36, 0.5, 8), R, H + 0.36, 0),                              // ribbed cap
    at(new THREE.CylinderGeometry(0.31, 0.31, 0.07, 8), R, H + 0.1, 0),                    // band
    at(new THREE.ConeGeometry(0.07, 0.2, 6), R, H + 0.68, 0),                              // cap finial
    at(new THREE.ConeGeometry(0.1, 0.16, 6).rotateX(Math.PI), R, H - 0.56, 0),             // bowl tip
  ];
  return mergeGeometries(parts.map(stripUv));
}

/** Short pedestrian lamp: slender pole, flared conical shade with a pale underside at (0, H). */
function pathLampGeometry(P) {
  const H = P.height;
  const parts = [
    at(new THREE.CylinderGeometry(0.1, 0.13, 0.4, 6), 0, 0.2, 0),
    at(new THREE.CylinderGeometry(0.04, 0.055, H - 0.4, 6), 0, 0.4 + (H - 0.4) / 2, 0),
    at(new THREE.ConeGeometry(0.38, 0.34, 8, 1, true), 0, H + 0.17, 0),                    // flared shade
    at(new THREE.ConeGeometry(0.05, 0.2, 6), 0, H + 0.42, 0),
  ];
  const g = mergeGeometries(parts.map(stripUv));
  return g;
}

/** A pair of vertical banners on brackets either side of the shaft, in the plane of the arm. */
function bannerGeometry() {
  const parts = [];
  const col = [];
  const add = (g, c) => { g = stripUv(g); const n = g.attributes.position.count; for (let i = 0; i < n; i++) col.push(c, c, c); parts.push(g); };
  for (const s of [-1, 1]) {
    add(at(new THREE.PlaneGeometry(0.6, 1.8), s * 0.48, 5.1, 0), 1);
    add(at(new THREE.BoxGeometry(0.8, 0.035, 0.035), s * 0.45, 6.03, 0), 0.06);
    add(at(new THREE.BoxGeometry(0.8, 0.035, 0.035), s * 0.45, 4.18, 0), 0.06);
  }
  const g = mergeGeometries(parts);
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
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

const POOL_VERT = LIGHT_COMMON + /* glsl */ `
uniform float uGain[6];
varying vec2 vUv;
varying vec3 vColor;
#include <fog_pars_vertex>
void main() {
  float on = lampOn();
  int k = int(iB.x + 0.5);
  vColor = uColors[k] * on * uGain[k];
  vUv = position.xz;
  float c = cos(iA.w), s = sin(iA.w);
  vec2 l = vec2(position.x * iB.z, position.z * iB.w);
  vec3 w = vec3(iA.x + c * l.x - s * l.y, iA.y, iA.z + s * l.x + c * l.y);
  vec4 mvPosition = modelViewMatrix * vec4(w, 1.0);
  gl_Position = on < 0.002 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const POOL_FRAG = /* glsl */ `
varying vec2 vUv;
varying vec3 vColor;
#include <fog_pars_fragment>
${FOG_FRAG}
void main() {
  float r2 = dot(vUv, vUv);
  if (r2 >= 1.0) discard;
  float a = (1.0 - r2);
  a = a * a * (0.35 + 0.65 * exp(-3.0 * r2));
  gl_FragColor = vec4(vColor * a * fogK(), 1.0);
}`;

const LENS_VERT = LIGHT_COMMON + /* glsl */ `
uniform float uGain[6];
uniform vec3 uOff;
varying vec3 vColor;
#include <fog_pars_vertex>
void main() {
  float on = lampOn();
  int k = int(iB.x + 0.5);
  vColor = mix(uOff, uColors[k] * uGain[k], on);
  vec3 w = iA.xyz + position * vec3(iB.z, iB.w, iB.z);
  vec4 mvPosition = modelViewMatrix * vec4(w, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const LENS_FRAG = /* glsl */ `
varying vec3 vColor;
#include <fog_pars_fragment>
void main() {
  gl_FragColor = vec4(vColor, 1.0);
  #include <fog_fragment>
}`;

const GLOW_VERT = LIGHT_COMMON + /* glsl */ `
uniform float uGain[6];
uniform float uMinAngle;
uniform float uFarGain;
varying vec2 vUv;
varying vec3 vColor;
#include <fog_pars_vertex>
void main() {
  float on = lampOn();
  int k = int(iB.x + 0.5);
  vec4 c = modelViewMatrix * vec4(iA.xyz, 1.0);
  float d = max(0.5, -c.z);
  float size = iB.z;
  float minSize = d * uMinAngle;
  float g = uGain[k] * on;
  if (minSize > size) { g *= mix(1.0, uFarGain, clamp((minSize / size - 1.0) * 0.5, 0.0, 1.0)); size = minSize; }
  c.xyz *= max(0.0, 1.0 - 0.6 / d);   // a little toward the camera, clear of the lamp head
  vColor = uColors[k] * g;
  vUv = position.xy;
  vec4 mvPosition = c + vec4(position.xy * size, 0.0, 0.0);
  gl_Position = g < 0.002 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const GLOW_FRAG = /* glsl */ `
varying vec2 vUv;
varying vec3 vColor;
#include <fog_pars_fragment>
${FOG_FRAG}
void main() {
  float r = length(vUv);
  if (r >= 1.0) discard;
  float a = exp(-r * r * 5.0) + 0.35 * exp(-r * r * 40.0);
  gl_FragColor = vec4(vColor * a * fogK(), 1.0);
}`;

const CHAPEL_VERT = /* glsl */ `
attribute vec2 fl;   // (u across the front -1..1, height 0..1 of the ridge)
varying vec2 vFl;
#include <fog_pars_vertex>
void main() {
  vFl = fl;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const CHAPEL_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uOn;
varying vec2 vFl;
#include <fog_pars_fragment>
${FOG_FRAG}
void main() {
  float h = vFl.y;
  float v = pow(1.0 - h, 1.35) * (0.55 + 0.45 * smoothstep(0.0, 0.12, h));
  float e = 1.0 - smoothstep(0.55, 1.0, abs(vFl.x));
  float corner = smoothstep(0.75, 0.95, abs(vFl.x)) * 0.5 * (1.0 - h);   // pinnacles catch light
  gl_FragColor = vec4(uColor * uOn * (v * (0.35 + 0.65 * e) + corner) * fogK(), 1.0);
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
  const placeT = {
    buildingClear: LAMPS.buildingClear, railClear: LAMPS.railClear, roadClear: LAMPS.roadClear,
    streetClasses: LAMPS.streetClasses, street: LAMPS.street, path: LAMPS.path,
  };
  const { lamps: placed } = placeLamps(groundData, footprints, placeT);
  const chapelFp = CHAPEL.enabled ? footprints.find((f) => f.osm === CHAPEL.osm) : null;
  const chapel = chapelFp ? buildChapelFront(chapelFp.rings[0]) : null;
  if (chapel) {
    for (const [u, dv] of CHAPEL.stepLamps) {
      const [x, , z] = chapel.at(u, 0, dv);
      // drop any plaza lantern standing right there
      for (let i = placed.length - 1; i >= 0; i--) if (placed[i].kind === 1 && Math.hypot(placed[i].x - x, placed[i].z - z) < 6) placed.splice(i, 1);
      placed.push({ x, z, kind: 1, cls: 'plaza', dx: 1, dz: 0, ax: 0, az: 1, layer: 0 });
    }
  }
  const S = LAMPS.street, P = LAMPS.path;
  const nL = placed.length;
  const lamps = new Float32Array(nL * 4), lampDirs = new Float32Array(nL * 2), banners = new Uint8Array(nL);
  const lampThr = new Float32Array(nL), lampY0 = new Float32Array(nL), lampKen = new Uint8Array(nL);
  const kenDrop = S.height + 0.85 - S.kenmorePost; // the full-size post is 0.85 m taller than its lantern height
  const poleMatrix = new Float32Array(nL * 16);
  const m4 = new THREE.Matrix4(), quat = new THREE.Quaternion(), vpos = new THREE.Vector3(), vscl = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);

  // banners: Comm Ave on the BU stretch only (survey: none east of Kenmore Square; the south side
  // from St Mary's St west is the Town of Brookline). Read from the transit layout at load.
  const lay = ctx.transit?.layout;
  const [eastX] = toWorld(S.bannerEastLng, 42.349);
  const p0 = lay?.at ? lay.at(0, {}) : null;
  const bq = {};
  let brooklineX = toWorld(S.bannerBrooklineLng, 42.35)[0];
  if (lay?.at) brooklineX = lay.at(S.bannerBrooklineS, {}).x;
  function bannerAllowed(x, z) {
    if (x > eastX) return false;
    if (!lay?.project) return true;
    let s, cx, cz;
    if (p0 && (x - p0.x) * p0.tx + (z - p0.z) * p0.tz < 0) { // east of the portal: the line runs on straight
      const t = (x - p0.x) * p0.tx + (z - p0.z) * p0.tz;
      cx = p0.x + p0.tx * t; cz = p0.z + p0.tz * t; s = t;
    } else {
      s = lay.project(x, z).s; lay.at(s, bq); cx = bq.x; cz = bq.z;
    }
    if (Math.hypot(x - cx, z - cz) > S.bannerReach) return false;
    if (x < brooklineX && z > cz) return false;   // south side, west of St Mary's St
    return true;
  }

  // light sources ("heads"): every lamp's lantern, then the extras (platforms, floodlights, chapel)
  const heads = []; // init-time only: { x, y, z, ang, kind, thr, lamp, pool:[a,b]|null, lens:[s,h]|null, glow:size|null }
  placed.forEach((L, i) => {
    const main = L.kind === 0 && S.mainClasses.includes(L.cls);
    const kind = L.kind === 1 ? KIND_PATH : main ? KIND_MAIN : KIND_SIDE;
    const sc = kind === KIND_SIDE ? S.sideScale : 1;
    const ken = kind === KIND_MAIN && L.x >= S.kenmoreX;
    lampKen[i] = ken ? 1 : 0;
    const H = kind === KIND_PATH ? P.height : S.height * sc - (ken ? kenDrop : 0);
    const y0 = 0.03 * Math.max(0, L.layer);
    lamps[i * 4] = L.x; lamps[i * 4 + 1] = L.z; lamps[i * 4 + 2] = H; lamps[i * 4 + 3] = kind;
    lampDirs[i * 2] = L.dx; lampDirs[i * 2 + 1] = L.dz;
    lampY0[i] = y0;
    // ripple: mostly random, a little wave along x so neighbourhoods tend to go together
    const wave = 0.5 + 0.5 * Math.sin(L.x / 180 + L.z / 260);
    lampThr[i] = LAMPS.rippleFrom + (LAMPS.rippleTo - LAMPS.rippleFrom) * (0.7 * hash01(i, 31) + 0.3 * wave);
    if (kind === KIND_MAIN && hash01(i, 41) < S.bannerShare && bannerAllowed(L.x, L.z)) banners[i] = 1 + Math.floor(hash01(i, 42) * LAMPS.bannerColors.length);
    quat.setFromAxisAngle(UP, Math.atan2(-L.dz, L.dx));
    m4.compose(vpos.set(L.x, y0, L.z), quat, vscl.setScalar(sc)).toArray(poleMatrix, i * 16);
    const reach = kind === KIND_PATH ? 0 : ken ? S.kenmoreArm : S.armReach * sc;
    const hy = kind === KIND_PATH ? H - 0.02 : H - 0.18 * sc;
    const ang = Math.atan2(L.az, L.ax);
    const ps = kind === KIND_MAIN ? GLOW.poolSize.main : kind === KIND_SIDE ? GLOW.poolSize.side : GLOW.poolSize.path;
    heads.push({
      x: L.x + L.dx * reach, y: y0 + hy, z: L.z + L.dz * reach, ang, kind, thr: lampThr[i], lamp: i,
      poolY: y0 + GLOW.poolY, pool: ps,
      lens: kind === KIND_PATH ? [0.3, 0.045] : [0.27 * sc, 0.36 * sc],
      glow: kind === KIND_PATH ? GLOW.glow.path : GLOW.glow.street * sc,
    });
  });

  // Green Line platforms: pools along both platforms and a light under each shelter roof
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
          const sh = Math.abs(s - st.s) < D.shelterLength / 2;
          heads.push({
            x: q.x + nx * lat, y: y + 2.7, z: q.z + nz * lat, ang: Math.atan2(q.tz, q.tx), kind: KIND_PLATFORM,
            thr: LAMPS.rippleFrom + 0.05 * hash01(s | 0, side + 5), lamp: -1, poolY: y + 0.03,
            pool: GLOW.poolSize.platform, lens: null, glow: sh ? GLOW.glow.platform : null,
          });
        }
      }
    }
  }

  // ballpark floodlights (manifest `floodlights`)
  let floodOn = GLOW.floodlights;
  for (const e of manifest?.campuses?.[0]?.buildings ?? []) {
    if (!e.floodlights) continue;
    floodOn = [e.floodlights.on, e.floodlights.off];
    for (const [lng, lat, h] of e.floodlights.lamps) {
      const [x, z] = toWorld(lng, lat);
      heads.push({ x, y: h, z, ang: 0, kind: KIND_FLOOD, thr: 0, lamp: -1, poolY: 0, pool: null, lens: null, glow: GLOW.glow.flood });
    }
  }

  // Marsh Chapel front
  let chapelMesh = null;
  if (chapel) {
    chapelMesh = chapel.mesh;
    group.add(chapelMesh);
    for (const [px, py, pz, size] of chapel.glows) {
      heads.push({ x: px, y: py, z: pz, ang: 0, kind: KIND_CHAPEL, thr: 0, lamp: -1, poolY: 0, pool: null, lens: null, glow: size });
    }
  }

  const nH = heads.length;
  const hA = new Float32Array(nH * 4), hFlags = new Uint8Array(nH), hLamp = new Int32Array(nH);
  const hPool = new Float32Array(nH * 3), hLens = new Float32Array(nH * 2), hGlow = new Float32Array(nH), hKind = new Uint8Array(nH), hThr = new Float32Array(nH);
  heads.forEach((h, j) => {
    hA[j * 4] = h.x; hA[j * 4 + 1] = h.y; hA[j * 4 + 2] = h.z; hA[j * 4 + 3] = h.ang;
    hKind[j] = h.kind; hThr[j] = h.thr; hLamp[j] = h.lamp;
    if (h.pool) { hFlags[j] |= 1; hPool[j * 3] = h.pool[0]; hPool[j * 3 + 1] = h.pool[1]; hPool[j * 3 + 2] = h.poolY; }
    if (h.lens) { hFlags[j] |= 2; hLens[j * 2] = h.lens[0]; hLens[j * 2 + 1] = h.lens[1]; }
    if (h.glow) { hFlags[j] |= 4; hGlow[j] = h.glow; }
  });

  // ---- meshes ----
  const poleMat = new THREE.MeshLambertMaterial({ color: LAMPS.poleColor });
  const countKind = (k) => placed.reduce((n, L, i) => n + (lamps[i * 4 + 3] === k ? 1 : 0), 0);
  const nStreet = nL - countKind(KIND_PATH), nPath = countKind(KIND_PATH), nBanner = banners.reduce((n, b) => n + (b ? 1 : 0), 0);
  const streetGeo = streetLampGeometry(S), pathGeo = pathLampGeometry(P);
  // Kenmore-end posts (see LAMPS.street.kenmore*): per instance, everything above the base drops by
  // kenDrop (a shorter shaft) and the arm and lantern move out to the longer reach
  const kenFlag = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, nStreet)), 1).setUsage(THREE.DynamicDrawUsage);
  streetGeo.setAttribute('iKen', kenFlag);
  const streetMat = new THREE.MeshLambertMaterial({ color: LAMPS.poleColor });
  streetMat.onBeforeCompile = (sh) => {
    sh.uniforms.uKen = { value: new THREE.Vector4(kenDrop, S.kenmoreArm - S.armReach, S.armReach - 0.4, S.height - 0.7) };
    sh.vertexShader = 'attribute float iKen;\nuniform vec4 uKen;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      if (iKen > 0.5 && position.y > 1.2) {
        if (position.y > uKen.w) transformed.x += uKen.y * clamp(position.x / uKen.z, 0.0, 1.0);
        transformed.y -= uKen.x;
      }`);
  };
  streetMat.customProgramCacheKey = () => 'citylights-street-poles-kenmore';
  const streetPoles = new THREE.InstancedMesh(streetGeo, streetMat, Math.max(1, nStreet));
  const pathPoles = new THREE.InstancedMesh(pathGeo, poleMat, Math.max(1, nPath));
  const bannerMesh = new THREE.InstancedMesh(bannerGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), Math.max(1, nBanner));
  const bannerColor = new Float32Array(Math.max(1, nBanner) * 3);
  bannerMesh.instanceColor = new THREE.InstancedBufferAttribute(bannerColor, 3).setUsage(THREE.DynamicDrawUsage);
  const bannerRGB = LAMPS.bannerColors.map((c) => new THREE.Color(c));
  for (const m of [streetPoles, pathPoles, bannerMesh]) {
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.count = 0; m.frustumCulled = false; m.matrixAutoUpdate = false;
    group.add(m);
  }
  streetPoles.name = 'citylights-street-poles'; pathPoles.name = 'citylights-path-poles'; bannerMesh.name = 'citylights-banners';
  const streetTris = (streetGeo.index ? streetGeo.index.count : streetGeo.attributes.position.count) / 3;
  const pathTris = pathGeo.attributes.position.count / 3;
  const bannerTris = bannerMesh.geometry.attributes.position.count / 3;

  const lin = (hex) => new THREE.Color(hex);
  const C = GLOW.colors;
  const kindColors = [lin(C.street), lin(C.path), lin(C.street), lin(C.platform), lin(C.flood), lin(C.chapel)];

  const poolBase = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  // PlaneGeometry spans -1..1; rotateX(-90deg) maps its y to -z: position.xz is the unit disc
  const pools = lightMesh(poolBase, lightMaterial(POOL_VERT, POOL_FRAG, {}), nH, 'citylights-pools');
  pools.mesh.material.uniforms.uColors.value = kindColors;
  pools.mesh.material.uniforms.uGain.value = [GLOW.pool.street, GLOW.pool.path, GLOW.pool.street * 0.9, GLOW.pool.platform, 0, 0];

  const lensBase = new THREE.SphereGeometry(1, 8, 5);
  const lenses = lightMesh(lensBase, lightMaterial(LENS_VERT, LENS_FRAG, { uOff: { value: new THREE.Color(0x6d7377) } }), nH, 'citylights-lenses');
  lenses.mesh.material.transparent = false; lenses.mesh.material.blending = THREE.NormalBlending; lenses.mesh.material.depthWrite = true;
  lenses.mesh.material.uniforms.uColors.value = kindColors;
  lenses.mesh.material.uniforms.uGain.value = [GLOW.lens.street, GLOW.lens.path, GLOW.lens.street, GLOW.lens.platform, 0, 0];

  const glowBase = new THREE.PlaneGeometry(2, 2);
  const glows = lightMesh(glowBase, lightMaterial(GLOW_VERT, GLOW_FRAG, {
    uMinAngle: { value: GLOW.glowMinAngle }, uFarGain: { value: GLOW.glowFarGain },
  }), nH, 'citylights-glows');
  glows.mesh.material.uniforms.uColors.value = kindColors;
  const G = GLOW.glowGain;
  glows.mesh.material.uniforms.uGain.value = [G.street, G.path, G.street, G.platform, G.flood, G.chapel];
  group.add(pools.mesh, lenses.mesh, glows.mesh);

  // ---- windows ----
  const washSources = chapel ? { chapel: [chapel.at(0, 0, -3)[0], chapel.at(0, 0, -3)[2]] } : {};
  const windows = litBuf ? await buildWindows(litBuf, WINDOWS, washQuads(footprints, WINDOWS.washes, toWorld, washSources))
    .catch((err) => { console.warn('[citylights] no lit windows:', err); return null; }) : null;
  if (windows) group.add(windows.mesh);

  // ---- per-frame ----
  const sphere = new THREE.Sphere();
  const lastCam = new Float32Array(16).fill(NaN);
  let lastLit = -1, lightsOn = false, poleTris = 0, ms = 0, litCount = 0, winLit = 0, winT = -1;
  const dPole2 = GLOW.drawDistance.pole ** 2, dLens2 = GLOW.drawDistance.lens ** 2, dPool2 = GLOW.drawDistance.pool ** 2, dGlow2 = GLOW.drawDistance.glow ** 2;
  const allMats = [pools, lenses, glows].map((l) => l.mesh.material);
  if (chapelMesh) allMats.push(chapelMesh.material);
  const e = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), back = new THREE.Vector3();

  function cull(fx, fz, lightsVisible) {
    const fr = ctx.frustum;
    let ns = 0, np = 0, nb = 0;
    const sm = streetPoles.instanceMatrix.array, pm = pathPoles.instanceMatrix.array, bm = bannerMesh.instanceMatrix.array;
    for (let i = 0; i < nL; i++) {
      const x = lamps[i * 4], z = lamps[i * 4 + 1];
      const dx = x - fx, dz = z - fz;
      if (dx * dx + dz * dz > dPole2) continue;
      const h = lamps[i * 4 + 2];
      sphere.center.set(x, h / 2, z); sphere.radius = h / 2 + 2;
      if (!fr.intersectsSphere(sphere)) continue;
      const kind = lamps[i * 4 + 3];
      const src = i * 16;
      if (kind === KIND_PATH) { const o = np * 16; for (let k = 0; k < 16; k++) pm[o + k] = poleMatrix[src + k]; np++; }
      else {
        const o = ns * 16; for (let k = 0; k < 16; k++) sm[o + k] = poleMatrix[src + k];
        kenFlag.array[ns] = lampKen[i]; ns++;
        if (banners[i]) {
          const ob = nb * 16; for (let k = 0; k < 16; k++) bm[ob + k] = poleMatrix[src + k];
          const c = bannerRGB[banners[i] - 1];
          bannerColor[nb * 3] = c.r; bannerColor[nb * 3 + 1] = c.g; bannerColor[nb * 3 + 2] = c.b;
          nb++;
        }
      }
    }
    streetPoles.count = ns; pathPoles.count = np; bannerMesh.count = nb;
    streetPoles.instanceMatrix.clearUpdateRanges(); streetPoles.instanceMatrix.addUpdateRange(0, ns * 16); streetPoles.instanceMatrix.needsUpdate = true;
    kenFlag.clearUpdateRanges(); kenFlag.addUpdateRange(0, ns); kenFlag.needsUpdate = true;
    pathPoles.instanceMatrix.clearUpdateRanges(); pathPoles.instanceMatrix.addUpdateRange(0, np * 16); pathPoles.instanceMatrix.needsUpdate = true;
    bannerMesh.instanceMatrix.clearUpdateRanges(); bannerMesh.instanceMatrix.addUpdateRange(0, nb * 16); bannerMesh.instanceMatrix.needsUpdate = true;
    bannerMesh.instanceColor.clearUpdateRanges(); bannerMesh.instanceColor.addUpdateRange(0, nb * 3); bannerMesh.instanceColor.needsUpdate = true;
    poleTris = ns * streetTris + np * pathTris + nb * bannerTris;

    let nPo = 0, nLe = 0, nG = 0;
    const pA = pools.iA.array, pB = pools.iB.array, lA = lenses.iA.array, lB = lenses.iB.array, gA = glows.iA.array, gB = glows.iB.array;
    for (let j = 0; j < nH; j++) {
      const x = hA[j * 4], y = hA[j * 4 + 1], z = hA[j * 4 + 2];
      const dx = x - fx, dz = z - fz, d2 = dx * dx + dz * dz;
      const f = hFlags[j];
      if (d2 > dGlow2) continue;
      const kind = hKind[j], thr = hThr[j];
      if ((f & 1) && lightsVisible && d2 < dPool2) {
        const a = hPool[j * 3], b = hPool[j * 3 + 1];
        sphere.center.set(x, hPool[j * 3 + 2], z); sphere.radius = Math.max(a, b);
        if (fr.intersectsSphere(sphere)) {
          const o = nPo * 4;
          pA[o] = x; pA[o + 1] = hPool[j * 3 + 2]; pA[o + 2] = z; pA[o + 3] = hA[j * 4 + 3];
          pB[o] = kind; pB[o + 1] = thr; pB[o + 2] = a; pB[o + 3] = b;
          nPo++;
        }
      }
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
    for (const [l, n] of [[pools, nPo], [lenses, nLe], [glows, nG]]) {
      l.n = n;
      l.mesh.geometry.instanceCount = n;
      for (const at of [l.iA, l.iB]) { at.clearUpdateRanges(); at.addUpdateRange(0, n * 4); at.needsUpdate = true; }
    }
  }

  function windowRange() {
    if (!windows) return;
    const R = WINDOWS.drawDistance;
    const me = camera.matrixWorld.elements;
    right.set(me[0], me[1], me[2]); up.set(me[4], me[5], me[6]); back.set(me[8], me[9], me[10]);
    const px = me[12];
    const tv = Math.tan((camera.fov * Math.PI) / 360), th = tv * camera.aspect;
    let lo = px, hi = px;
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      e.copy(back).multiplyScalar(-1).addScaledVector(right, sx * th).addScaledVector(up, sy * tv).multiplyScalar(R);
      lo = Math.min(lo, px + e.x); hi = Math.max(hi, px + e.x);
    }
    windows.setXRange(Math.max(lo, ctx.focus.x - R), Math.min(hi, ctx.focus.x + R));
  }

  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  const api = {
    lamps, lampDirs, banners, group,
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
      if (chapelMesh) { chapelMesh.material.uniforms.uOn.value = chapelOn * CHAPEL.strength; chapelMesh.visible = chapelOn > 0.002; }
      const vis = night > LAMPS.rippleFrom || flood > 0.002 || chapelOn > 0.002;
      pools.mesh.visible = glows.mesh.visible = vis;

      // recull only when the camera moved or the lights switched between visible and dark
      const me = camera.matrixWorld.elements, pe = camera.projectionMatrix.elements;
      let moved = vis !== lightsOn;
      for (let k = 0; k < 16 && !moved; k++) if (lastCam[k] !== me[k] + pe[k] * 1e-3) moved = true;
      if (moved) {
        for (let k = 0; k < 16; k++) lastCam[k] = me[k] + pe[k] * 1e-3;
        lightsOn = vis;
        cull(c.focus.x, c.focus.z, vis);
        windowRange();
      }

      if (windows) {
        const u = windows.mesh.material.uniforms;
        u.uT.value = tAxis;
        u.uFade.value = smooth(0.08, 0.75, night);
        windows.mesh.visible = u.uFade.value > 0.002;
      }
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
      for (const m of [streetPoles, pathPoles, bannerMesh]) if (m.count > 0) calls++;
      tris += poleTris;
      if (pools.mesh.visible && pools.n) { calls++; tris += pools.n * 2; }
      if (lenses.n) { calls++; tris += lenses.n * lenses.tris; }
      if (glows.mesh.visible && glows.n) { calls++; tris += glows.n * 2; }
      if (chapelMesh?.visible) { calls++; tris += 3; }
      let w = '';
      if (windows) {
        if (windows.mesh.visible) { calls++; tris += windows.range.count * 2; }
        const t = Math.round((clock.hours < 12 ? clock.hours + 24 : clock.hours) * 20) / 20;
        if (t !== winT) { winT = t; winLit = windows.countLit(t); }
        w = `  windows ${windows.mesh.visible ? winLit : 0}/${windows.count}`;
      }
      return `lights: lamps ${litCount}/${nL} lit${w}  ${calls} draws ${tris.toLocaleString()} tris  ${ms.toFixed(2)} ms`;
    },
    /** numbers for checks and reports */
    info() {
      return { lamps: nL, street: nStreet, path: nPath, banners: nBanner, heads: nH, lit: litCount,
        windows: windows?.count ?? 0, drawn: { street: streetPoles.count, path: pathPoles.count, banners: bannerMesh.count, pools: pools.n, lenses: lenses.n, glows: glows.n, windowQuads: windows?.range.count ?? 0 }, ms };
    },
  };
  return api;
}

/** Marsh Chapel's plaza front: a gable-shaped additive gradient just in front of the wall, and
 *  glow points for the entrance and the big window. */
function buildChapelFront(ring) {
  const pts = ring.map(([lng, lat]) => toWorld(lng, lat));
  let cx = 0, cz = 0;
  for (const [x, z] of pts) { cx += x; cz += z; }
  cx /= pts.length; cz /= pts.length;
  // principal axis (the nave runs roughly north-south)
  let sxx = 0, szz = 0, sxz = 0;
  for (const [x, z] of pts) { sxx += (x - cx) ** 2; szz += (z - cz) ** 2; sxz += (x - cx) * (z - cz); }
  const a = 0.5 * Math.atan2(2 * sxz, sxx - szz);
  let ax = Math.cos(a), az = Math.sin(a);
  if (az > 0) { ax = -ax; az = -az; }          // nax: toward the river (north, -z)
  const ux = -az, uz = ax;                      // across the front
  const uv = pts.map(([x, z]) => [(x - cx) * ux + (z - cz) * uz, (x - cx) * ax + (z - cz) * az]);
  const vf = Math.min(...uv.map((q) => q[1]));
  const front = uv.filter((q) => q[1] < vf + 0.6);
  const uc = (Math.min(...front.map((q) => q[0])) + Math.max(...front.map((q) => q[0]))) / 2;
  const v = vf - 0.45; // just in front of the wall (the model sits ~0.3 m outside the footprint)
  const W = (u, y, dv = 0) => [cx + ux * (uc + u) + ax * (v + dv), y, cz + uz * (uc + u) + az * (v + dv)];
  const hw = CHAPEL.halfWidth, E = CHAPEL.eave, Rg = CHAPEL.ridge;
  // pentagon fan from the middle of the base
  const poly = [[-hw, 0], [hw, 0], [hw, E], [0, Rg], [-hw, E]];
  const pos = [], fl = [];
  const base = [0, 0];
  const push = ([u, y]) => { pos.push(...W(u, y)); fl.push(u / hw, y / Rg); };
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    if (p[1] === 0 && q[1] === 0) continue;
    push(base); push(p); push(q);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('fl', new THREE.Float32BufferAttribute(fl, 2));
  const mat = new THREE.ShaderMaterial({
    vertexShader: CHAPEL_VERT, fragmentShader: CHAPEL_FRAG, fog: true, side: THREE.DoubleSide,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uColor: { value: new THREE.Color(GLOW.colors.chapel) }, uOn: { value: 0 } }]),
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'citylights-chapel-front';
  mesh.matrixAutoUpdate = false;
  mesh.renderOrder = 6;
  const glows = [
    [...W(CHAPEL.entrance[0], CHAPEL.entrance[1]), GLOW.glow.chapel],
    [...W(CHAPEL.window[0], CHAPEL.window[1]), GLOW.glow.chapel * 0.6],
  ];
  return { mesh, glows, at: W };
}

