// The page behind tools/look_street.mjs: draws pieces of the street's close tier on a neutral ground with the
// game's own light, sky and material, and puts the pictures on one sheet.
import * as THREE from 'three';
import { CloseTier, parseClose } from '../../src/buildings-close.js';
import { streetAttributes, streetMaterial } from '../../src/streets.js';
import { createClock } from '../../src/clock.js';
import { createDayNight } from '../../src/daynight.js';

window.sheet = async ({ data, shots, cols, w, h, context = [], title }) => {
  const canvas = document.getElementById('c'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(w, h, false);
  const pack = parseClose(Uint8Array.from(atob(data), (c) => c.charCodeAt(0)));
  const scenes = new Map();
  const scene = (hour) => {
    if (scenes.has(hour)) return scenes.get(hour);
    const s = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, w / h, 0.05, 6000);
    const params = new URLSearchParams(`hour=${hour}&t=0&view=street`), clock = createClock(params, () => 0);
    const ctx = { scene: s, camera, renderer, params, clock, focus: new THREE.Vector3() };
    const dn = createDayNight(ctx); clock.update(0);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600, 100, 100).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial());
    ground.receiveShadow = true; // (in small squares: software drawing misplaces the depth of large triangles)
    const tier = new CloseTier(pack, { plain: null, atlas: streetMaterial() }, streetAttributes(pack), { name: 'look', far: 1e4, capacity: 1e6 });
    const lamp = new THREE.PointLight(0xffd9a8, 0, 30, 2);
    s.add(ground, tier, lamp);
    const pale = new THREE.MeshLambertMaterial({ color: 0x777b80 });
    for (const c of context) { // what the game stands there, in plain grey
      const m = new THREE.Mesh(c.r ? new THREE.CylinderGeometry(c.top ?? c.r, c.r, c.h, 16) : new THREE.BoxGeometry(c.w, c.h, c.d), pale);
      m.position.set(c.x, c.y + c.h / 2, c.z); m.rotation.y = c.turn ?? 0; m.castShadow = m.receiveShadow = true; s.add(m);
    }
    const e = { s, camera, dn, ctx, clock, ground, tier, lamp }; scenes.set(hour, e); return e;
  };
  const out = document.createElement('canvas'), top = title ? 26 : 0, rows = Math.ceil(shots.length / cols);
  out.width = cols * w; out.height = rows * h + top;
  const g = out.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, out.width, out.height);
  g.fillStyle = '#111'; g.font = '15px sans-serif'; if (title) g.fillText(title, 8, 18);
  shots.forEach((q, i) => {
    const e = scene(q.hour), { camera } = e;
    camera.position.set(...q.eye); camera.fov = q.fov ?? 60; camera.updateProjectionMatrix(); camera.lookAt(...q.look); camera.updateMatrixWorld();
    e.ctx.focus.set(q.look[0], 0, q.look[2]);
    e.ground.position.set(q.look[0], q.ground, q.look[2]); e.ground.material.color.setHex(q.color);
    e.lamp.position.set(q.look[0] + 1.5, q.ground + 6, q.look[2] + 1.5); e.lamp.intensity = q.lamp ? 90 : 0;
    e.dn.update(0, e.ctx); e.tier.last.set(Infinity, 0, 0); e.tier.update(0, camera, 1e4);
    e.s.updateMatrixWorld(); renderer.render(e.s, camera);
    const x = (i % cols) * w, y = Math.floor(i / cols) * h + top;
    g.drawImage(canvas, x, y);
    g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(x, y, g.measureText(q.label).width + 12, 21); g.fillStyle = '#111'; g.fillText(q.label, x + 6, y + 15);
  });
  return out.toDataURL('image/png').split(',')[1];
};
window.ready = true;
