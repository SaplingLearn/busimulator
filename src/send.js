// Sends only the entries in use of a per-instance attribute to the graphics card, not its whole room. No allocation.
import * as THREE from 'three';

const ranges = new WeakMap(); // one range object an attribute, used again and again
/** The first n entries of the attribute have changed. */
export function send(attribute, n) {
  if (!n) return;
  let r = ranges.get(attribute);
  if (!r) ranges.set(attribute, (r = { start: 0, count: 0 }));
  r.count = n * attribute.itemSize;
  attribute.clearUpdateRanges();
  attribute.updateRanges.push(r);
  attribute.needsUpdate = true;
}

/**
 * A large texture of plain bytes (DataTexture, RGBA) onto the graphics card some rows at a time: in one go the page stands still for it.
 * For inSteps() (src/baked.js). Afterwards three.js knows it as sent.
 */
export function* sendTexture(renderer, texture, rows = 256) {
  const { state, properties } = renderer, gl = renderer.getContext(), { width: w, height: h, data } = texture.image;
  if (!gl.texSubImage2D || w > renderer.capabilities.maxTextureSize || h > renderer.capabilities.maxTextureSize) return; // (three.js makes it smaller then)
  texture.source.dataReady = false;
  renderer.initTexture(texture); // room for it, nothing in it
  texture.source.dataReady = true;
  const it = properties.get(texture).__webglTexture;
  for (let y = 0; y < h; y += rows) {
    yield;
    state.activeTexture(gl.TEXTURE0); state.bindTexture(gl.TEXTURE_2D, it);
    state.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); state.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); state.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); state.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    const n = Math.min(rows, h - y);
    state.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, w, n, gl.RGBA, gl.UNSIGNED_BYTE, data.subarray(y * w * 4, (y + n) * w * 4));
  }
  if (texture.generateMipmaps) gl.generateMipmap(gl.TEXTURE_2D);
  state.unbindTexture();
}

/**
 * A large geometry onto the graphics card, one attribute at a time. For inSteps() (src/baked.js); nothing is drawn. three.js sends the
 * attributes of whatever is in a picture, also where the material is not visible.
 */
export function* sendGeometry(renderer, geometry) {
  const scene = new THREE.Scene(), camera = new THREE.Camera(), material = new THREE.MeshBasicMaterial({ visible: false }), mesh = new THREE.Mesh(geometry, material), all = geometry.attributes;
  mesh.frustumCulled = false; scene.add(mesh);
  for (const name of Object.keys(all)) {
    const auto = renderer.autoClear; renderer.autoClear = false; geometry.attributes = { [name]: all[name] };
    try { renderer.render(scene, camera); } finally { geometry.attributes = all; renderer.autoClear = auto; }
    yield;
  }
  material.dispose();
}
