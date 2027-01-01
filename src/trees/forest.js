// Every tree of the campus in one mesh, one draw call (plus one in the shadow pass).
//
//   const forest = await createForest({ renderer, camera, plan, season, quality })
//   forest.update(ctx)      a few comparisons a frame; the draw list is made anew only when the
//                           camera has moved MOVE metres or turned TURN degrees
//   forest.setSeason(name)  grows the crowns again in that season's leaves (about a second)
//   forest.setLamps(array)  [x, z, height, ...] lamps that light the crowns at night
//
// Trees are drawn with one multi-draw: three.js does that for objects with `isBatchedMesh` and the
// fields below, so the mesh fills them itself. A tree within reach is two ranges of its variant's
// index (bark, then the first n cards), a far one is two triangles with its picture.
//
// The pictures are baked once at load, on the GPU, from the same geometry at the level of detail at
// which they take over, 21 directions for each variant (red: light and dark, under 0.5 bark, over 0.5
// leaf; green, blue: normal in the picture's axes; alpha: how much of the pixel is covered).
import * as THREE from 'three';
import { atOnce, inSteps } from '../baked.js';
import { drawsAreDear } from '../multi-draw.js';
import { hash01 } from './hash.js';
import { growTree, STYLE } from './grow.js';
import { least } from '../memory.js';
import { formOf, pruning, standing } from './stand.js';
import { leafSteps, sheetOf } from './leaves.js';
import { PARS, Q, VIEWS, VIEW_COUNT, barkShare, cardShare, treeDepthMaterial, treeMaterial, treeUniforms } from './shade.js';

const MOVE = 1.5, TURN = Math.cos(4 * Math.PI / 180);
const FOV_MARGIN = 0.12;        // rad: trees this far outside the picture stay in the list
const SHADOW_REACH = 190;       // m: trees this near can throw a shadow into the shadow map's square
// by quality preset: how far the near trees reach, pixels of one picture, pixels of one leaf tile
const DETAIL = {
  low: { lod: 0.55, picture: 64, leaf: 256 }, medium: { lod: 0.8, picture: 96, leaf: 256 },
  high: { lod: 1, picture: 128, leaf: 512 }, ultra: { lod: 1.35, picture: 128, leaf: 512 },
};
export const TREE_DETAIL = DETAIL;
// Triangles for the trees: what the rest of the game leaves of the whole budget, but never under `least` nor over
// `most`. With more in view all near trees are drawn as if a little farther away, in steps of a tenth. So a quiet
// street gets full crowns and Kenmore at rush hour thin ones. (MARGIN: for whoever walks or drives into the picture next.)
const SHARE = { high: { budget: 450_000, least: 15_000, most: 70_000 }, ultra: { budget: 500_000, least: 22_000, most: 94_000 },
  medium: { budget: 450_000, least: 14_000, most: 34_000 }, low: { budget: 450_000, least: 11_000, most: 20_000 } };
const MARGIN = 15_000;
const NEAREST = 0.4;            // however little is left: pictures no nearer than this share of the usual distance
const LAMP_ROOM = 0.7;         // m of air left round a lantern that hangs in a crown

const linear = (hex) => new THREE.Color(hex).toArray();
/** Leaf colour, amount and sprays of a kind in a season. leafy: a tree of this shape that is not in flower then. */
export function dressed(kind, season, leafy = false) {
  const autumn = kind.leaf.autumn;
  if (season === 'winter') {
    if (kind.winter >= 1) return { colors: [kind.leaf.summer] };
    if (kind.winter > 0) return { colors: [autumn[autumn.length - 1]], leaf: kind.winter, dull: 0.45 }; // dead since November: brown, not orange
    return { colors: [kind.bark.hex], tile: [12, 13], leaf: 0.47, spend: 0.55, cardScale: 1.1, bare: true, along: true };
  }
  if (season === 'autumn') return { colors: autumn, leaf: 0.86, uneven: 0.4, dull: 0.9 };
  const f = kind.flower, flower = f?.season === season ? { tile: f.tile, second: linear(f.second), share: f.share } : undefined;
  if (season === 'spring') return flower && !leafy ? { colors: [f.hex], flower, leaf: f.leaf, spend: f.leaf, cardScale: f.scale, along: true } : { colors: [kind.leaf.spring], leaf: kind.blossom ? 0.45 : 0.6, cardScale: kind.blossom ? 1 : 0.85, dull: 0.85 };
  return { colors: [kind.leaf.summer], olive: kind.winter >= 1 ? 0 : 1, flower };
}

/** Which forms these trees want in a season: key -> { kind, K, si, size, rngSeed, key, leafy, look, list: their numbers }. */
export function formsOf(trees, season) {
  const wanted = new Map();
  trees.forEach((t, i) => {
    const o = formOf(t), leafy = season === 'spring' && t.bloom === -1 && !!o.K.flower, key = leafy ? `${o.key}/leafy` : o.key; // (Japanese maples and others that borrow the cherry's shape)
    let v = wanted.get(key); if (!v) { o.K.bark.rgb ??= linear(o.K.bark.hex); wanted.set(key, (v = { ...o, key, leafy, look: dressed(o.K, season, leafy), list: [] })); }
    v.list.push(i);
  });
  return wanted;
}

class ForestMesh extends THREE.Mesh {
  constructor(geometry, material) {
    super(geometry, material);
    this.isBatchedMesh = true;           // see the header
    this._colorsTexture = this._matricesTexture = this._indirectTexture = null;
    this._multiDrawStarts = this._multiDrawCounts = null; this._multiDrawCount = 0;
    this.main = this.shade = null;
    this.frustumCulled = false; this.matrixAutoUpdate = false;
    this.name = 'trees';
  }
  use(list) { this._multiDrawStarts = list.starts; this._multiDrawCounts = list.counts; this._multiDrawCount = list.n; this._indirectTexture = list.ids; }
  onBeforeRender() { this.use(this.main); }
  onBeforeShadow() { this.use(this.shade); }
}
class DrawList {
  constructor(max) {
    const n = Math.ceil(Math.sqrt(max));
    this.starts = new Int32Array(max); this.counts = new Int32Array(max); this.n = 0; this.max = max;
    this.ids = new THREE.DataTexture(new Uint32Array(n * n), n, n, THREE.RedIntegerFormat, THREE.UnsignedIntType);
  }
  add(start, count, id) { const i = this.n; if (i >= this.max || count <= 0) return; this.starts[i] = start * 4; this.counts[i] = count; this.ids.image.data[i] = id; this.n = i + 1; }
  done() { this.ids.needsUpdate = true; }
  /** Trees of one form side by side: without WEBGL_multi_draw they are then one instanced call (src/multi-draw.js). Of the first n entries; form: of each tree. */
  byForm(n, form, forms) {
    const { starts, counts } = this, ids = this.ids.image.data, at = (this._at ??= new Uint32Array(1024)), old = (this._old ??= new Uint32Array(this.max * 3));
    if (forms >= at.length) return;
    at.fill(0);
    for (let i = 0; i < n; i++) { at[form[ids[i]] + 1]++; old[i * 3] = starts[i]; old[i * 3 + 1] = counts[i]; old[i * 3 + 2] = ids[i]; }
    for (let f = 1; f < forms; f++) at[f] += at[f - 1];
    for (let i = 0; i < n; i++) { const k = at[form[old[i * 3 + 2]]]++; starts[k] = old[i * 3]; counts[k] = old[i * 3 + 1]; ids[k] = old[i * 3 + 2]; }
  }
}

/**
 * @param plan  { n, trees: [{ x, y?, z, kind, dbh, h, w }] } metres (src/trees/place.js)
 */
export async function createForest({ renderer, camera, plan, season = 'summer', quality = 'high', culling = null, nursery = null }) {
  const U = treeUniforms(), D = DETAIL[quality] ?? DETAIL.high;
  const material = treeMaterial(U), depth = treeDepthMaterial(U);
  const trees = plan.trees, NT = trees.length;
  let geometry = null, variants = [], target = null, grownMs = 0, bakeMs = 0;
  U.uLod.value = D.lod;
  let lod0 = D.lod;
  let software = false; // a renderer without a GPU (every headless picture) gets coarser pictures: four times less to fill
  try { const gl = renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); software = /swiftshader|llvmpipe|software/i.test(String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER))); } catch { /* unknown */ }

  // ---- which form each tree takes -------------------------------------------------------------
  const texN = (n) => Math.max(4, Math.ceil(Math.sqrt(n) / 4) * 4);
  const mSize = texN(NT * 4), matrices = new THREE.DataTexture(new Float32Array(mSize * mSize * 4), mSize, mSize, THREE.RGBAFormat, THREE.FloatType);
  const cSize = texN(NT), colors = new THREE.DataTexture(new Float32Array(cSize * cSize * 4), cSize, cSize, THREE.RGBAFormat, THREE.FloatType);
  const tRows = Math.max(1, Math.ceil(NT * 4 / 1024)), data = new Float32Array(1024 * tRows * 4);
  U.uTree.value = new THREE.DataTexture(data, 1024, tRows, THREE.RGBAFormat, THREE.FloatType);
  const X = new Float32Array(NT), Y = new Float32Array(NT), Z = new Float32Array(NT), S = new Float32Array(NT), VI = new Uint16Array(NT);

  /** Grow the forms and paint their pictures; a frame may pass at every yield (src/baked.js). */
  function* seasonSteps(name) {
    const t0 = performance.now();
    if (!U.uLeaves.value || sheetOf(name) !== sheetOf(season)) { U.uLeaves.value?.dispose(); U.uLeaves.value = yield* leafSteps(D.leaf, sheetOf(name)); }
    season = name;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), e = new THREE.Euler();
    variants = [...formsOf(trees, season).values()];
    // ---- grow them ----
    let nv = 0, ni = 0;
    for (const v of variants) {
      v.g = grown?.get(v.key) ?? growTree(v.K, v.size, v.rngSeed, v.look);
      v.v0 = nv; v.i0 = ni; nv += v.g.count; ni += v.g.index.length;
      yield;
    }
    const pos = new Float32Array(nv * 3), off = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), uv = new Float32Array(nv * 2), k = new Float32Array(nv * 4), col = new Uint8Array(nv * 4), index = new Uint32Array(ni);
    for (const v of variants) {
      const g = v.g, o = v.v0;
      pos.set(g.pos, o * 3); off.set(g.off, o * 3); uv.set(g.uv, o * 2); k.set(g.k, o * 4);
      for (let i = 0; i < g.count; i++) {
        for (let c = 0; c < 3; c++) { nor[(o + i) * 4 + c] = Math.round(g.nor[i * 3 + c] * 127); col[(o + i) * 4 + c] = Math.min(255, Math.round(g.col[i * 3 + c] * (g.k[i * 4 + 1] === STYLE.leaf ? 160 : 255))); }
        col[(o + i) * 4 + 3] = 255;
      }
      for (let i = 0; i < g.index.length; i++) index[v.i0 + i] = g.index[i] + o;
      v.fine = g.fine; v.coarse = g.coarse - g.fine; v.cards = g.cards; v.S = g.S; v.cy = g.cy;
      v.rank = Float32Array.from(g.ranks, (r) => r[0]); v.upTo = Uint32Array.from(g.ranks, (r) => r[1]);
      v.at = { fine: v.i0, coarse: v.i0 + g.fine, cards: v.i0 + g.coarse, picture: v.i0 + g.coarse + g.cards * 6 };
      v.g = null;
      yield;
    }
    geometry?.dispose();
    geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geometry.setAttribute('aOff', new THREE.BufferAttribute(off, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geometry.setAttribute('aK', new THREE.BufferAttribute(k, 4));
    geometry.setAttribute('color', new THREE.BufferAttribute(col, 4, true));
    geometry.setIndex(new THREE.BufferAttribute(index, 1));
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    // ---- set them in place ----
    const c = new THREE.Color(), hsl = {};
    variants.forEach((v, vi) => {
      for (const i of v.list) {
        const t = trees[i], h = (salt) => hash01(t.x, t.z, salt), o = standing(t, v.size);
        q.setFromEuler(e.set(o.rx, o.yaw, o.rz));
        m.compose(p.set(t.x, t.y ?? 0, t.z), q, s.set(o.sx, o.sy, o.sz));
        m.toArray(matrices.image.data, i * 16);
        X[i] = t.x; Y[i] = t.y ?? 0; Z[i] = t.z; S[i] = v.S * Math.max(o.wide, o.high); VI[i] = vi;
        data.set([S[i], o.girth, vi, h(36) + pruning(t)], i * 16); // over 2: its limbs kept off people's heads
        const L = t.tint && season === 'summer' ? [t.tint] : t.bloom > 0 && season === 'spring' && v.look.flower ? [t.bloom] : v.look.colors;
        c.setHex(L[Math.floor(h(37) * L.length) % L.length]).getHSL(hsl);
        // city leaves in summer: duller and nearer to olive than the colour of a fresh leaf
        if (v.look.olive && hsl.h > 0.2) { hsl.h = Math.max(Math.min(hsl.h, 0.232), hsl.h - 0.022); hsl.s *= 0.84; }
        const dull = v.look.dull ?? 1, vary = v.look.bare ? 0.3 : 1;
        c.setHSL(hsl.h + (h(38) - 0.5) * 0.03 * vary, THREE.MathUtils.clamp(hsl.s * dull * (0.92 + h(39) * 0.16), 0, 1), THREE.MathUtils.clamp(hsl.l * (0.9 + h(40) * 0.2), 0, 1));
        // the card tint is stored at 160 of 255
        colors.image.data.set([c.r, c.g, c.b, 1], i * 4);
      }
    });
    matrices.needsUpdate = colors.needsUpdate = U.uTree.value.needsUpdate = true;
    grownMs = performance.now() - t0;
    yield* bakeSteps();
    if (mesh) { mesh.geometry = geometry; last.set(1e9, 0, 0); }
  }

  // ---- the pictures ----------------------------------------------------------------------------
  function* bakeSteps() {
    const t0 = performance.now(), px = Math.min(D.picture, software ? 96 : least() ? 64 : 128), SS = software ? 2 : 4, total = variants.length * VIEW_COUNT;
    const across = Math.min(32, Math.floor(renderer.capabilities.maxTextureSize / px)), down = Math.ceil(total / across);
    U.uAtlas.value.set(across, down);
    target?.dispose();
    target = new THREE.WebGLRenderTarget(across * px, down * px, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 2 });
    const cols = 7, rows = Math.ceil(VIEW_COUNT / cols);
    const big = new THREE.WebGLRenderTarget(cols * px * SS, rows * px * SS, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
    const mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: { uLeaves: U.uLeaves, uLod: { value: 1 }, uTree: U.uTree, uTime: { value: 0 }, uQ: { value: Q.picture + Q.blend * 0.5 }, uCenter: { value: 0 }, uSecond: { value: 0 } },
      vertexColors: true,
      vertexShader: /* glsl */`${PARS}
        uniform float uQ; uniform float uCenter; varying vec4 vLeaf; varying vec3 vN; varying float vLum;
        void main() {
          vec3 p = position + aOff * (pieceScale(uQ, 1.0) - 1.0);
          vLeaf = vec4(uv, aK.y, aK.w); vN = mat3(viewMatrix) * normal; vLum = aK.y > LEAF ? 1.0 : dot(color.rgb, vec3(0.3, 0.5, 0.2)) * 1.594;
          gl_Position = projectionMatrix * viewMatrix * vec4(p.x, p.y - uCenter, p.z, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D uLeaves; uniform float uSecond; varying vec4 vLeaf; varying vec3 vN; varying float vLum;
        void main() {
          vec3 n = normalize(vN); float r;
          if (vLeaf.z >= 15.0) {
            vec4 t = texture2D(uLeaves, vLeaf.xy);
            // sprays finer than a pixel: leave out as many pixels as are not covered
            vec2 px = vLeaf.xy * float(textureSize(uLeaves, 0).x);
            float mip = max(0.0, 0.5 * log2(max(dot(dFdx(px), dFdx(px)), dot(dFdy(px), dFdy(px)))));
            float a = t.a * (1.0 + 0.3 * mip), door = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
            if (a < mix(0.42, 0.12 + 0.6 * door, min(1.0, mip))) discard;
            float two = vLeaf.z > 16.5 ? clamp((t.b - 0.62) * 2.8, 0.0, 1.0) : 0.0; t.b = mix(t.b, 0.5, two);
            n = normalize(n + vec3((t.gb * 2.0 - 1.0) * vec2(1.0, 0.8), 0.0) * 0.7);
            // the second colour: so much lighter than the leaves, or (0) twigs, which go with the bark
            if (two > 0.5 && uSecond == 0.0) r = min(0.44, t.r * vLeaf.w);
            else r = 0.5 + min(0.5, t.r * 1.85 * vLeaf.w * vLum * mix(1.0, uSecond, two) / 3.8);
          } else r = min(0.44, 1.04 * vLeaf.w / 2.5);
          gl_FragColor = vec4(r, n.xy * 0.5 + 0.5, 1.0);
        }`,
    });
    const down4 = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, uniforms: { tBig: { value: big.texture }, uFrom: { value: new THREE.Vector2() } },
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: /* glsl */`
        uniform sampler2D tBig; uniform vec2 uFrom; 
        void main() {
          ivec2 cell = ivec2(gl_FragCoord.xy) % ${px}, o = (ivec2(uFrom) * ${px} + cell) * ${SS};
          ivec2 base = ivec2(uFrom) * ${px * SS};
          vec4 s = vec4(0.0);
          for (int y = 0; y < ${SS}; y++) for (int x = 0; x < ${SS}; x++) { vec4 t = texelFetch(tBig, o + ivec2(x, y), 0); s += vec4(t.rgb * t.a, t.a); }
          vec4 wide = s;
          if (s.a == 0.0) for (int k = 0; k < 8; k++) { // just outside the outline: the colour of the nearest leaves
            ivec2 d = ivec2(k % 3 - 1, k / 3 - 1); if (k == 4) d = ivec2(1, 1);
            vec4 t = texelFetch(tBig, clamp(cell * ${SS} + d * ${SS} + ${SS >> 1}, ivec2(0), ivec2(${px * SS - 1})) + base, 0); wide += vec4(t.rgb * t.a, t.a);
          }
          vec3 rgb = wide.a > 0.0 ? wide.rgb / wide.a : vec3(0.68, 0.5, 0.55);
          gl_FragColor = vec4(rgb, s.a / ${SS * SS}.0);
        }`,
    });
    const mesh1 = new THREE.Mesh(geometry, mat), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), down4);
    mesh1.frustumCulled = quad.frustumCulled = false;
    const sc = new THREE.Scene(), sq = new THREE.Scene(); sc.add(mesh1); sq.add(quad);
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    let old = null;
    const enter = () => {
      old = { target: renderer.getRenderTarget(), auto: renderer.autoClear, color: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha(), sm: renderer.shadowMap.enabled };
      renderer.autoClear = false; renderer.shadowMap.enabled = false; renderer.setClearColor(0, 0);
    };
    const leave = () => { renderer.setRenderTarget(old.target); renderer.autoClear = old.auto; renderer.shadowMap.enabled = old.sm; renderer.setClearColor(old.color, old.alpha); };
    const views = VIEWS.flatMap(([el, n]) => Array.from({ length: n }, (_, k) => [el * Math.PI / 180, (k / n) * Math.PI * 2]));
    target.scissorTest = big.scissorTest = false;
    target.texture.generateMipmaps = false; // once, with the last picture: three.js would make them after every one
    enter(); renderer.setRenderTarget(target); renderer.clear(); leave();
    for (const [vi, v] of variants.entries()) {
      enter();
      const S_ = v.S / 0.98; // the quad's picture coordinates stop at 0.49 of a cell
      mat.uniforms.uCenter.value = v.cy; mat.uniforms.uSecond.value = v.look.flower?.share ? 2.4 : 0;
      // cards at the share drawn at the take-over, with the coarse bark
      geometry.setDrawRange(v.at.coarse, v.coarse + Math.ceil(v.cards * cardShare(Q.picture)) * 6);
      cam.left = cam.bottom = -S_; cam.right = cam.top = S_; cam.updateProjectionMatrix();
      renderer.setRenderTarget(big); big.viewport.set(0, 0, big.width, big.height); renderer.setRenderTarget(big); renderer.clear();
      views.forEach(([el, az], k) => {
        const d = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
        cam.position.set(d[0] * 100, d[1] * 100, d[2] * 100); cam.up.set(0, 1, 0); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
        big.viewport.set((k % cols) * px * SS, Math.floor(k / cols) * px * SS, px * SS, px * SS);
        renderer.setRenderTarget(big); renderer.render(sc, cam);
      });
      views.forEach((_, k) => {
        const at = vi * VIEW_COUNT + k;
        down4.uniforms.uFrom.value.set(k % cols, Math.floor(k / cols));
        target.viewport.set((at % across) * px, Math.floor(at / across) * px, px, px);
        target.texture.generateMipmaps = at === total - 1;
        renderer.setRenderTarget(target); renderer.render(sq, flat);
      });
      leave();
      yield;
    }
    geometry.setDrawRange(0, Infinity);
    target.viewport.set(0, 0, target.width, target.height);
    big.dispose(); mat.dispose(); down4.dispose(); quad.geometry.dispose();
    U.uPictures.value = target.texture;
    bakeMs = performance.now() - t0;
  }

  // ---- mesh and lists --------------------------------------------------------------------------
  let mesh = null;
  const last = new THREE.Vector3(1e9, 0, 0), lastDir = new THREE.Vector3(), eye = new THREE.Vector3(), dir = new THREE.Vector3();
  let grown = nursery?.season === season ? await nursery.ready(trees) : null; // (src/trees/nursery.js)
  await inSteps(seasonSteps(season));
  grown = null;
  mesh = new ForestMesh(geometry, material);
  mesh._matricesTexture = matrices; mesh._colorsTexture = colors;
  mesh.main = new DrawList(NT * 2 + 8); mesh.shade = new DrawList(NT + 4);
  mesh.use(mesh.main);
  mesh.customDepthMaterial = depth;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.userData.shadowSeen = true;       // src/daynight.js leaves the shadow flags alone
  const near = new Uint32Array(NT), nearQ = new Float32Array(NT), seen = new Uint32Array(NT), seenD = new Float32Array(NT);
  let nSeen = 0;
  let nNear = 0, nFar = 0, nPictures = 0, tris = 0, lists = 0, listMs = 0;

  const countAt = (v, q) => {            // [bark triangles, cards] of a variant at q
    const c = Math.min(v.cards, Math.ceil(v.cards * cardShare(q)) + 1);
    return c;
  };
  function barkAt(v, q) {
    if (q >= Q.coarse) return v.coarse;
    const n = barkShare(q), r = v.rank; let lo = 0, hi = r.length;
    if (n >= 1) return v.fine;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (r[mid] <= n * 1.02) lo = mid + 1; else hi = mid; }
    return v.upTo[Math.max(0, lo - 1)];
  }
  let squeeze = 1, share = SHARE[quality] ?? SHARE.high, others = 0, capUsed = 0;
  const roomLeft = () => share.budget - MARGIN - others - mesh.shade.n * 2, capWanted = () => Math.max(share.least, Math.min(share.most, roomLeft()));
  /** The list for this view; when the near trees cost too much, again with a shorter reach. */
  function relist() {
    const t0 = performance.now(), cap = capWanted();
    capUsed = cap; look();
    U.uLod.value = lod0 * squeeze; list();
    // room again: step back up only with a margin, so that it does not swing
    while (squeeze < 1 && tris < cap * 0.75) { squeeze = Math.min(1, squeeze * 1.1); U.uLod.value = lod0 * squeeze; list(); if (tris > cap) break; }
    for (let k = 0; tris > cap && k < 9 && lod0 * squeeze * 0.9 > NEAREST; k++) { squeeze *= 0.9; U.uLod.value = lod0 * squeeze; list(); }
    if (drawsAreDear.value) { mesh.main.byForm(nPictures, VI, variants.length); mesh.shade.byForm(mesh.shade.n, VI, variants.length); }
    mesh.main.done(); mesh.shade.done();
    lists++; listMs = performance.now() - t0;
  }
  /** The trees in the picture and how far they are: the same for every reach that relist() tries. */
  function look() {
    const B = mesh.shade; B.n = nSeen = 0;
    const cx = eye.x, cy = eye.y, cz = eye.z, dx = dir.x, dy = dir.y, dz = dir.z;
    const half = Math.atan(Math.tan(camera.fov * Math.PI / 360) * Math.hypot(1, camera.aspect)) + FOV_MARGIN, cosH = Math.cos(Math.min(3, half)), sinH = Math.sin(Math.min(3, half));
    for (let i = 0; i < NT; i++) {
      const s = S[i], x = X[i] - cx, y = Y[i] + s * 0.8 - cy, z = Z[i] - cz, d = Math.sqrt(x * x + y * y + z * z);
      if (x * x + z * z < SHADOW_REACH * SHADOW_REACH) { const v = variants[VI[i]]; B.add(v.at.picture, 6, i); }
      // a sphere against the cone round the picture
      const along = x * dx + y * dy + z * dz, side = Math.sqrt(Math.max(0, d * d - along * along)), r = s * 1.15 + MOVE;
      if (d > r && along * sinH + r < side * cosH) continue;
      if (d > r && along < -r) continue;
      if (culling && culling.occluded(X[i], Y[i] + s * 0.8, Z[i], s * 1.05 + MOVE)) continue;
      seen[nSeen] = i; seenD[nSeen++] = d;
    }
  }
  function list() {
    const A = mesh.main, lod = U.uLod.value;
    A.n = 0; nNear = nFar = 0;
    for (let k = 0; k < nSeen; k++) {
      const i = seen[k], d = seenD[k], s = S[i], q = (d - MOVE) / (s * lod), qFar = (d + MOVE) / (s * lod);
      if (qFar > Q.picture) { A.add(variants[VI[i]].at.picture, 6, i); nFar++; }
      if (q < Q.picture + Q.blend) { near[nNear] = i; nearQ[nNear] = q; nNear++; }
    }
    nPictures = A.n;
    tris = nFar * 2;
    for (let k = 0; k < nNear; k++) {
      const i = near[k], v = variants[VI[i]], q = nearQ[k];
      const bark = barkAt(v, q), cards = countAt(v, q);
      if (q >= Q.coarse && v.at.coarse + bark === v.at.cards) A.add(v.at.coarse, bark + cards * 6, i); // side by side in the buffer: one range
      else { A.add(q >= Q.coarse ? v.at.coarse : v.at.fine, bark, i); A.add(v.at.cards, cards * 6, i); }
      tris += bark / 3 + cards * 2;
    }
  }

  return {
    mesh, uniforms: U, plan, setSeason: (name) => atOnce(seasonSteps(name)),
    /** The graphics card has forgotten the pictures of the far trees (its context was lost and is back). */
    again: () => atOnce(bakeSteps()),
    get season() { return season; },
    get variants() { return variants; },
    /** Triangles that the rest of the game leaves over once the trees have their least; below 0: too few. */
    get spare() { return others ? roomLeft() - share.least : Infinity; },
    setQuality(name, budget = 0) { const d = DETAIL[name]; share = SHARE[name] ?? share; if (budget) share = { ...share, budget }; if (d && d.lod !== lod0) { lod0 = d.lod; squeeze = 1; last.set(1e9, 0, 0); } },
    /**
     * lamps: x, z, height of the lantern, kind (1: a warm path lantern), four numbers each; heads: x, y, z, half
     * width of each lamp's lantern (src/citylights.js). Each tree is lit by the nearest one, and is pruned round
     * the one that hangs deepest in its crown, and round that one's banners. bannerY: height of their middle, 0 without.
     */
    setLamps(lamps, heads = null, bannerY = null) {
      let pruned = 0;
      const hx = (k) => (heads ? heads[k] : lamps[k]), hz = (k) => (heads ? heads[k + 2] : lamps[k + 1]);
      // the lamps by squares of 16 m: a tree asks its own and the eight round it
      const CELL = 16, squares = new Map(), key = (x, z) => Math.floor(x / CELL) * 100003 + Math.floor(z / CELL);
      for (let k = 0; k < lamps.length; k += 4) { const at = key(hx(k), hz(k)); if (!squares.has(at)) squares.set(at, []); squares.get(at).push(k); }
      for (let i = 0; i < NT; i++) {
        if (trees[i].out) { data.fill(0, i * 16 + 4, i * 16 + 16); continue; } // far outside the map: no lamp of ours
        let bd = 14 * 14, b = -1, inn = 0, c = -1; const t = trees[i];
        for (let sx = -1; sx <= 1; sx++) for (let sz = -1; sz <= 1; sz++) for (const k of squares.get(key(X[i] + sx * CELL, Z[i] + sz * CELL)) ?? []) {
          const d = (hx(k) - X[i]) ** 2 + (hz(k) - Z[i]) ** 2; if (d < bd) { bd = d; b = k; }
          // in the crown's reach, or its arm is; the sprays themselves decide in the shader
          if (heads && t.kind !== 'shrub' && heads[k + 1] < t.h + 1) { const deep = t.w * 0.7 + 1.5 - Math.min(Math.sqrt(d), Math.hypot(lamps[k] - X[i], lamps[k + 1] - Z[i])); if (deep > inn) { inn = deep; c = k; } }
        }
        const o = i * 16 + 4;
        if (b >= 0) data.set([hx(b), lamps[b + 2], hz(b), lamps[b + 3] === 1 ? 2 : 1], o); else data.fill(0, o, o + 4);
        if (c >= 0) { data.set([heads[c], heads[c + 1], heads[c + 2], heads[c + 3] + LAMP_ROOM, lamps[c], lamps[c + 1], bannerY?.[c / 4] ?? 0, 0], o + 4); pruned++; } else data.fill(0, o + 4, o + 12);
      }
      U.uTree.value.needsUpdate = true;
      return pruned;
    },
    /** drawn: triangles of the whole last frame, all systems, both passes. */
    update(seconds, night = 0, drawn = 0) {
      U.uTime.value = seconds % 3600; U.uLampOn.value = night; // (seconds since 1970 reach a shader in steps of two minutes: the trees stood still)
      const e = camera.matrixWorld.elements;
      eye.set(e[12], e[13], e[14]); dir.set(-e[8], -e[9], -e[10]);
      if (drawn) { const o = drawn - tris - mesh.shade.n * 2; others = others ? others + (o - others) * 0.1 : o; }
      const want = capWanted(), off = Math.abs(want - capUsed) > 0.2 * capUsed && (tris > want || squeeze < 1);
      if (off || eye.distanceToSquared(last) > MOVE * MOVE * 0.8 || dir.dot(lastDir) < TURN) { last.copy(eye); lastDir.copy(dir); relist(); }
    },
    stats: () => `trees: ${nNear} near, ${nFar} pictures, ${tris.toLocaleString()} tris; ${variants.length} forms (grown ${grownMs.toFixed(0)} ms, pictures ${bakeMs.toFixed(0)} ms); ${lists} lists (${listMs.toFixed(2)} ms)`,
    numbers: () => ({ near: nNear, far: nFar, tris, forms: variants.length, grownMs, bakeMs, listMs, lists, squeeze, cap: Math.round(capUsed), shadow: mesh.shade.n * 2 }),
  };
}
