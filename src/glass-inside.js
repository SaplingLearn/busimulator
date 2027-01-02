// The real room behind the panes of a front, upstairs too. From across the street the glass of a house that can be walked into shows a
// picture of its rooms, baked (src/front-pictures.js); that is coarse, and nobody is in it. From nearer by one sees the built rooms themselves (src/interiors.js).
//
// HOW. Before the outdoors is drawn, the rooms behind the panes near the camera are drawn, as they are seen from it, into a
// picture of their own (glassInside). The walls' shader and the lit windows take the room behind a pane out of that picture, at the
// same pixel, instead of the baked one or of working one out. So everything that makes it a window stays as it is: frames and bars, the reveal, blinds,
// neon, dust, what the glass mirrors, and whatever stands before it. Nothing is cut into the walls and nothing is sorted.
//   Which panes: last of all every opening of these rooms to the street writes its distance from the eye into the picture's alpha
//   (`marks`). A pane that lies elsewhere than where the picture says one lies keeps what it had.
//   How much: a pane that comes nearer than its reach (reachOf: the larger the row of glass, the farther) melts from the one room
//   into the other in MELT seconds, and back a little beyond (or before its house is let go): nobody who stands still ever sees both at once. That share is in the alpha too: SHARES steps + distance.
//   A front of glass goes on where the room has a post or a wall between two openings: a mark reaches half-way to the next one, and
//   over a door as high as the windows beside it. Only glass ever asks, so it does not matter what else lies under a mark.
//   At night: the picture has the light of the lamps in it. By day the wall shows it; as it gets dark the wall lets go and the lit
//   quad of a window takes over (src/citylights-windows.js), so a window that is dark stays dark and none is lit twice.
// COST: one picture of a room or two in their simple form (PANES in src/interiors-building.js): one draw call a house, one more
// if there is glass in it, one for the marks; only as far as the panes
// reach. Over about so many triangles (DRAWN) all reaches shrink until it is less.
import * as THREE from 'three';
import { pictured } from './front-pictures.js';
/** Air without haze. Not null: without fog every material would need a second program. */
export const CLEAR = new THREE.Fog(0x000000, 1e6, 2e6);
/** Four planes that cut nothing away. The insides are always drawn with four, an open door's or these: their number is part of the program. */
export const UNCUT = [0, 1, 2, 3].map(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e6));
const NONE = [];

// ---- Tunables ----------------------------------------------------------------------------------
export const NEAR = 11, MORE = 7, LAST = 28, SLACK = 1.18; // m from the eye to a pane where it begins to show the built room: MORE times the side of a square as
                                        // large as its row of glass, from NEAR to LAST; SLACK times that: there it lets go of it
const FEWER = 0.35;                      // the least that the reaches shrink to when there is too much to draw
const DOOR = 1.8;                        // the panes round a front door and over it: their reach shrinks so much later
const MELT = 0.6;                       // s
const LOW_ = 4.6;                       // m above that ground: a pane whose middle is higher is upstairs, and lets go first when there is too much to draw
const LOW = 2.6, SMALL = 0.9;           // m above the house's own ground: what begins higher is no ground floor, and has to be so large (m2)
// Every preset shows the built rooms, the weaker ones from nearer by; beyond that there is their picture (src/front-pictures.js).
// scale: of the picture's size, each way; reach: of reachOf(); many: triangles behind panes in one picture, and up to `more` in a view whose
// other triangles leave room under `all`; most: houses in it
const DRAWN = {
  low: { scale: 0.7, reach: 0.6, many: 16000, more: 40000, all: 180000, most: 1 }, medium: { scale: 0.75, reach: 0.9, many: 26000, more: 90000, all: 320000, most: 2 },
  high: { scale: 0.8, reach: 1.35, many: 45000, more: 100000, all: 400000, most: 3 }, ultra: { scale: 1, reach: 1.45, many: 45000, more: 120000, all: 450000, most: 3 } };
const DAY = 0.86, LAMPS = 0.8;          // the light of the built rooms as it is taken over: what a pane lets through, so that the room looks the same as through the open door beside it (how bright it looks from the street: fromStreet() in interiors.js)
const WIDER = 0.07, END = 0.4;          // m: a mark reaches over its opening, so that no edge of it lies on glass; and at the end of a front
const BETWEEN = 3.6;                    // m: openings of one front no farther apart are one sheet of glass, as far as anybody can tell
const OFF = 0.5;                        // m: a pane lies so far from the opening it belongs to, at most
// ------------------------------------------------------------------------------------------------
const SHARES = 7, RANGE = 48;           // (a half float still tells 19 cm apart at 7 + distance / RANGE)
const QUADS = 512;

const nothing = new THREE.DataTexture(new Uint8Array(4), 1, 1);
nothing.needsUpdate = true;
export const insideUniforms = {
  glassInside: { value: nothing },
  glassInsideInfo: { value: new THREE.Vector4() }, // its pixels to one of the picture's (0: there is none), 1 / its width, the share the walls show, the share the lit windows show
};
insideUniforms.glassInsideInfo.value.clone = function clone() { return this; }; // shared by all materials, also those that copy their uniforms

export const INSIDE_GLSL = /* glsl */ `
uniform highp sampler2D glassInside;
uniform vec4 glassInsideInfo;
/** The built room behind this pixel: its light, and how much of it is seen (0: there is none). dist: from the eye to the pane; flat_: how straight one looks at it. */
vec4 glassBuilt(float dist, float flat_) {
  if (glassInsideInfo.x <= 0.0 || dist > ${RANGE.toFixed(1)}) return vec4(0.0);
  vec2 at = gl_FragCoord.xy * glassInsideInfo.x;
  float k = texelFetch(glassInside, ivec2(at), 0).a;
  if (k < 1.0 || abs(fract(k) * ${RANGE.toFixed(1)} - dist) * flat_ > ${OFF.toFixed(2)}) return vec4(0.0);
  return vec4(textureLod(glassInside, at / vec2(textureSize(glassInside, 0)), 0.0).rgb, floor(k) * ${(1 / SHARES).toFixed(8)});
}
`;

/** Is this opening of a house one that shows its room to the street? Upper floors too: whatever of them is built. */
export const isPane = (o, down = 0) => o.b < 0 && !o.link && o.y1 - down > 0.4 && (o.y0 - down < LOW || (o.y1 - o.y0) * o.w > SMALL) && o.light > 0.6 && (o.kind === 'window' || o.kind === 'entry' && !!o.door?.clear);

/** m: how far off a row of glass of so many square metres shows the built room. */
export const reachOf = (area) => Math.min(LAST, Math.max(NEAR, MORE * Math.sqrt(area)));
const rowOf = (p) => { while (p.row) p = p.row; return p; };

/**
 * The panes of a house. Each: { o: the opening, wide: as an opening again, but as far as its mark reaches, for look(); x0, z0, x1, z1, y0,
 * y1: the mark, in the world; x, z: its middle; r: half its width; nx, nz: out to the street; reach: m; melt: 0 .. 1, how far it shows the built room }.
 * b: decodeBuilding(); toWorld(x, z).
 */
export function panesOf(b, toWorld) {
  const own = b.ports.filter((o) => isPane(o, b.down)).map((o) => {
    const [p, q] = o.pb, l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, tx = (q[0] - p[0]) / l, tz = (q[1] - p[1]) / l;
    return { o, tx, tz, p, q, left: END, right: END, top: o.y1, row: null };
  });
  for (const p of own) for (const q of own) {
    if (p === q || p.o.n[0] * q.o.n[0] + p.o.n[1] * q.o.n[1] < 0.98 || p.o.y0 > q.o.y1 || q.o.y0 > p.o.y1) continue;
    const along = (a, b) => (b[0] - a[0]) * p.tx + (b[1] - a[1]) * p.tz; // from the pane itself: the wall may bend a little on its way
    const right = along(p.q, q.p), left = along(q.q, p.p);               // (all openings of a front run the same way: seen from its room, left to right)
    const near = right > left ? [p.q, q.p] : [p.p, q.q];
    if (Math.abs((near[1][0] - near[0][0]) * p.o.n[0] + (near[1][1] - near[0][1]) * p.o.n[1]) > 0.35) continue;
    if (right > -0.02 && right < BETWEEN) p.right = Math.min(p.right === END ? Infinity : p.right, Math.max(WIDER, right / 2 + 0.01));
    if (left > -0.02 && left < BETWEEN) p.left = Math.min(p.left === END ? Infinity : p.left, Math.max(WIDER, left / 2 + 0.01));
    if (right > -0.02 && right < BETWEEN || left > -0.02 && left < BETWEEN) { const a = rowOf(p), c = rowOf(q); if (a !== c) c.row = a; }
    if (p.o.kind === 'entry' && q.o.kind === 'window' && Math.max(right, left) < BETWEEN * 2) p.top = Math.max(p.top, q.o.y1);
  }
  // the door one walks up to and what is over it: when there is too much to draw these are the last to let go (melt() below)
  const doors = own.filter((p) => p.o.kind === 'entry'), door = (p) => doors.some((d) => { const [x, z] = d.o.pb[0], t = (q) => (q[0] - x) * d.tx + (q[1] - z) * d.tz;
    return p.o.n[0] * d.o.n[0] + p.o.n[1] * d.o.n[1] > 0.98 && Math.abs((p.p[0] - x) * d.o.n[0] + (p.p[1] - z) * d.o.n[1]) < 1 && t(p.p) < d.o.w + 1 && t(p.q) > -1; });
  const areas = new Map();
  for (const p of own) areas.set(rowOf(p), (areas.get(rowOf(p)) ?? 0) + (p.o.y1 - p.o.y0) * p.o.w);
  return own.map((own_) => {
    const { o, tx, tz, left, right, top } = own_;
    const reach = ([p, q]) => [[p[0] - tx * left, p[1] - tz * left], [q[0] + tx * right, q[1] + tz * right]];
    const wide = { i: o.i, a: o.a, b: o.b, n: o.n, gap: o.gap, pa: reach(o.pa), pb: reach(o.pb), y0: o.y0 - WIDER, y1: top + WIDER };
    const [x0, z0] = toWorld(...wide.pb[0]), [x1, z1] = toWorld(...wide.pb[1]), [mx, mz] = toWorld(o.pb[0][0] - o.n[0], o.pb[0][1] - o.n[1]), [fx, fz] = toWorld(...o.pb[0]);
    return { o, wide, x0, z0, x1, z1, y0: wide.y0, y1: wide.y1, y: (o.y0 + o.y1) / 2, x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: Math.hypot(x1 - x0, z1 - z0) / 2, nx: mx - fx, nz: mz - fz, melt: 0, reach: reachOf(areas.get(rowOf(own_))), door: door(own_), up: (o.y0 + o.y1) / 2 - b.down > LOW_ };
  });
}
/** Metres from (x, y, z) to a pane, or Infinity for whoever stands behind it. */
export function toPane(p, x, z, y = p.y0) {
  const dx = x - p.x0, dz = z - p.z0;
  if (dx * p.nx + dz * p.nz < 0.05) return Infinity;
  const ex = p.x1 - p.x0, ez = p.z1 - p.z0, t = Math.max(0, Math.min(1, (dx * ex + dz * ez) / (ex * ex + ez * ez || 1)));
  return Math.hypot(dx - ex * t, dz - ez * t, y > p.y1 ? y - p.y1 : y < p.y0 ? p.y0 - y : 0);
}

/**
 * How much of the built room the walls show, and how much a lit window over them adds. night: 0 .. 1; shops: how much of the light of shops and halls is on.
 * While that is on, the walls show all of it: the lamps in there burn whether or not this very window is one of the lit ones, and one room is never
 * bright behind one pane and black behind the next. Late at night only the lit windows do, so no front lights up because somebody walks past.
 */
export function sharesOf(night, shops, out) {
  const open = Math.min(1, Math.max(0, (shops - 0.2) / 0.8)); // (a fifth of it stays on all night)
  out.wall = (1 - night) * DAY + night * LAMPS * open; out.lit = night * LAMPS * (1 - open);
  return out;
}

/** inner: the scene of the insides; uniforms: its light (src/interiors.js); quality(): the preset's name, now; shops: the uniform glassShops. */
export function createGlassInside({ renderer, inner, uniforms, quality, shops }) {
  const at = new Float32Array(QUADS * 12), what = new Float32Array(QUADS * 16), index = new Uint16Array(QUADS * 6);
  for (let q = 0; q < QUADS; q++) index.set([0, 1, 2, 0, 2, 3].map((v) => q * 4 + v), q * 6);
  const g = new THREE.BufferGeometry(), aAt = new THREE.BufferAttribute(at, 3), aWhat = new THREE.BufferAttribute(what, 4);
  aAt.setUsage(THREE.DynamicDrawUsage); aWhat.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', aAt); g.setAttribute('what', aWhat); g.setIndex(new THREE.BufferAttribute(index, 1));
  // First the windows on the far side of the rooms, a plain bright sheet where nothing stands before them; then the marks, which
  // leave the colour alone. (rgb: source + (1 - source) * what is there; alpha: the source's)
  const marks = new THREE.Mesh(g, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.ZeroFactor,
    vertexShader: /* glsl */ `
      attribute vec4 what; flat varying vec4 vWhat; varying vec3 vAt;
      void main() {
        vWhat = what; vAt = (viewMatrix * vec4(position, 1.0)).xyz;
        float d = length(vAt);
        gl_Position = projectionMatrix * vec4(what.a > 0.5 ? vAt * (1.0 - min(0.4, 0.3 / d)) : vAt, 1.0); // a mark before sills and frames of its own room
      }`,
    fragmentShader: /* glsl */ `
      flat varying vec4 vWhat; varying vec3 vAt;
      void main() { gl_FragColor = vWhat.a > 0.5 ? vec4(0.0, 0.0, 0.0, vWhat.a + min(length(vAt) * ${(1 / RANGE).toFixed(8)}, 0.99)) : vec4(vWhat.rgb, 0.0); }`,
  }));
  marks.name = 'glass-inside-marks';
  marks.frustumCulled = false; marks.matrixAutoUpdate = false; marks.renderOrder = 1000; marks.visible = false;
  inner.add(marks);

  let into = null, n = 0, pull = 1; // pull: how much of their reach the panes have, by what they cost
  const shown = [], share = { wall: 0, lit: 0 }; // shown: the Insides in the last picture
  const chosen = [], ways = [], black = new THREE.Color(), was = new THREE.Color(), dim = new THREE.Color(), sky = new THREE.Color(), rect = [0, 0, 0, 0], old = [0, 0, 0, 0], WHOLE = [-1, -1, 1, 1];
  const numbers = { calls: 0, tris: 0, houses: 0, ms: 0 };

  function quad(p, r, g_, b, k) {
    if (n >= QUADS) return;
    for (let v = 0, i = n * 12, w = n * 16; v < 4; v++, i += 3, w += 4) {
      const right = v === 1 || v === 2;
      at[i] = right ? p.x1 : p.x0; at[i + 1] = v > 1 ? p.y1 : p.y0; at[i + 2] = right ? p.z1 : p.z0;
      what[w] = r; what[w + 1] = g_; what[w + 2] = b; what[w + 3] = k;
    }
    n++;
  }
  function off() { insideUniforms.glassInsideInfo.value.x = 0; numbers.calls = numbers.tris = numbers.houses = 0; shown.length = 0; }

  return {
    numbers, off, shown, built: true, // false: none is drawn, so that one sees what stands for them farther off (tools/compare_fronts.mjs)
    /** How brightly the rooms behind panes are shown, for a picture in which none is drawn. */
    shares(night) { sharesOf(night, shops.value, share); insideUniforms.glassInsideInfo.value.z = share.wall; insideUniforms.glassInsideInfo.value.w = share.lit; },
    /** compile(): with the marks in the scene. */
    warm(compile) { marks.visible = true; compile(); marks.visible = false; },
    /**
     * Let the panes melt in or out, by where the camera is. h.leaves: the house is to be dropped; it can be once h.melt, the most of
     * any of its panes, is 0. now: at once, for a camera that has just been put there; drawn: triangles in the last picture, these among them.
     */
    melt(houses, camera, dt, now, drawn = Infinity) {
      const c = camera.position, Q = DRAWN[quality()], on = !!Q;
      const many = Q ? Math.min(Q.more, Math.max(Q.many, Q.all - drawn + numbers.tris)) : 0;
      pull = numbers.tris > many ? Math.max(FEWER, pull - dt * 0.5) : numbers.tris < many * 0.7 ? Math.min(1, pull + dt * 0.1) : pull;
      for (const [ref, h] of houses) {
        h.melt = 0;
        if (!h.inside?.ready || !h.inside.fronts) continue;
        if (!h.panes) { h.panes = panesOf(h.inside.data, (x, z) => h.inside.toWorld(x, z)); for (const p of h.panes) p.never = p.up && !pictured(ref, p.o.a, p.x, p.y, p.z); }
        for (const p of h.panes) {
          const d = on && !h.leaves && !p.never ? toPane(p, c.x, c.z, c.y) : Infinity, r = Math.max(NEAR * 0.4, p.reach * Q?.reach * (p.door ? Math.min(1, pull * DOOR) : p.up ? pull * pull : Math.sqrt(pull))), to = d < r || d < r * SLACK && p.melt > 0 ? 1 : 0;
          p.melt = now || !on ? to : p.melt < to ? Math.min(1, p.melt + dt / MELT) : Math.max(0, p.melt - dt / MELT);
          h.melt = Math.max(h.melt, p.melt);
        }
      }
    },
    /**
     * Draw what is behind the panes round the camera. wide, high: size of the picture of the outdoors;
     * lights(): sets the lamps of the insides; body: the player who stands in one of the rooms, or null; horizon: colour of the sky low down.
     */
    draw(camera, houses, { wide, high, lights, night, horizon, body, samples, look }) {
      const { scale, most } = DRAWN[quality()] ?? {};
      off();
      this.shares(night);
      if (!scale) { into?.dispose(); into = null; insideUniforms.glassInside.value = nothing; return; }
      const c = camera.position;
      chosen.length = 0;
      if (this.built) for (const h of houses.values()) {
        if (!(h.melt > 0)) continue;
        h.near = Infinity;
        for (const p of h.panes) if (p.melt > 0) h.near = Math.min(h.near, toPane(p, c.x, c.z, c.y));
        let i = chosen.length;
        chosen.push(h);
        for (; i > 0 && chosen[i - 1].near > h.near; i--) chosen[i] = chosen[i - 1]; // the nearest first
        chosen[i] = h;
      }
      if (!chosen.length) return;
      const t0 = performance.now(), info = renderer.info.render, calls = info.calls, tris = info.triangles;
      n = 0; rect[0] = rect[1] = 1; rect[2] = rect[3] = -1;
      dim.setRGB(0, 0, 0);
      lights();
      sky.copy(horizon).multiplyScalar(0.8);
      let seen = 0;
      for (const h of chosen) {
        const I = h.inside;
        I.group.visible = false;
        if (seen >= most) continue;
        ways.length = 0;
        for (const p of h.panes) if (p.melt > 0 && toPane(p, c.x, c.z) < Infinity) ways.push(p.wide, WHOLE);
        if (!ways.length) continue;
        I.look(camera, null, ways, look);
        if (!I.numbers.rooms) continue;
        seen++;
        shown.push(I);
        for (let i = 0; i < I.paned.length; i++) I.paned[i] = I.seen[i].on ? 1 : 0;
        I.group.visible = true;
        const q = I.through;
        rect[0] = Math.min(rect[0], q[0]); rect[1] = Math.min(rect[1], q[1]); rect[2] = Math.max(rect[2], q[2]); rect[3] = Math.max(rect[3], q[3]);
        const m = I.light.rooms[ways[0].a].bounce;
        if (seen === 1) dim.setRGB(uniforms.uDay.value.r * m[0] + uniforms.uEve.value.r * m[1], uniforms.uDay.value.g * m[0] + uniforms.uEve.value.g * m[1], uniforms.uDay.value.b * m[0] + uniforms.uEve.value.b * m[1]).multiplyScalar(0.3 / Math.PI);
        for (const p of h.panes) if (n < QUADS / 2 && I.seen[p.o.a].on && (c.x - p.x) * p.nx + (c.z - p.z) * p.nz < 0) quad(p, sky.r, sky.g, sky.b, 0);
      }
      if (!seen) return;
      // the marks after all sheets: they have the last word on the alpha
      for (const h of chosen) {
        if (!h.inside.group.visible) continue;
        for (const p of h.panes) if (p.melt > 0 && toPane(p, c.x, c.z) < Infinity) quad(p, 0, 0, 0, Math.max(1, Math.round(p.melt * SHARES)));
      }
      aAt.clearUpdateRanges(); aAt.addUpdateRange(0, n * 12); aAt.needsUpdate = true;
      aWhat.clearUpdateRanges(); aWhat.addUpdateRange(0, n * 16); aWhat.needsUpdate = true;
      g.setDrawRange(0, n * 6);

      const w = Math.max(1, Math.round(wide * scale)), h_ = Math.max(1, Math.round(high * scale));
      if (!into || into.width !== w || into.height !== h_) {
        into?.dispose();
        into = new THREE.WebGLRenderTarget(w, h_, { type: THREE.HalfFloatType, samples, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
        old[0] = old[1] = old[2] = old[3] = 0;
      }
      // only the part of it with panes in it, and where the last picture had some: with more than one sample a pixel only what lies inside the scissor
      // gets from the samples into the texture, and another house's room would stay there for a pane that happens to be as far off
      const x0 = Math.max(0, Math.floor((rect[0] + 1) / 2 * w) - 2), y0 = Math.max(0, Math.floor((rect[1] + 1) / 2 * h_) - 2);
      into.scissorTest = true;
      const x1 = Math.min(w, Math.ceil((rect[2] + 1) / 2 * w) + 2), y1 = Math.min(h_, Math.ceil((rect[3] + 1) / 2 * h_) + 2), L = Math.min(x0, old[0]), B = Math.min(y0, old[1]);
      into.scissor.set(L, B, Math.max(x1, old[2]) - L, Math.max(y1, old[3]) - B);
      old[0] = x0; old[1] = y0; old[2] = x1; old[3] = y1;
      const target = renderer.getRenderTarget(), auto = renderer.autoClear, shadows = renderer.shadowMap.autoUpdate, alpha = renderer.getClearAlpha(), fog = inner.fog;
      renderer.getClearColor(was);
      renderer.setRenderTarget(into);
      renderer.setClearColor(black, 0);
      into.scissorTest = false; renderer.setRenderTarget(into); renderer.clear(); // (alpha 0 everywhere, or a pane beside the part drawn would find an old mark)
      into.scissorTest = true; renderer.setRenderTarget(into);
      renderer.setClearColor(dim, 0); renderer.clear();
      marks.visible = true; inner.fog = CLEAR;
      renderer.autoClear = false; renderer.shadowMap.autoUpdate = false;
      if (body) inner.children.push(body);
      renderer.clippingPlanes = UNCUT;
      renderer.render(inner, camera);
      renderer.clippingPlanes = NONE;
      if (body) inner.children.pop();
      marks.visible = false; inner.fog = fog;
      for (const h of chosen) h.inside.group.visible = false;
      renderer.autoClear = auto; renderer.shadowMap.autoUpdate = shadows;
      renderer.setClearColor(was, alpha);
      renderer.setRenderTarget(target);

      insideUniforms.glassInside.value = into.texture;
      insideUniforms.glassInsideInfo.value.x = w / wide; insideUniforms.glassInsideInfo.value.y = 1 / w;
      numbers.calls = info.calls - calls; numbers.tris = info.triangles - tris; numbers.houses = seen;
      numbers.ms += (performance.now() - t0 - numbers.ms) * 0.05;
    },
  };
}
