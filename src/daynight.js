// Sky, sun, moon, ambient light and fog. STUB: today's fixed daytime look, moved here from
// main.js unchanged. The real day/night cycle replaces the body of this file.
//
// Contract (see docs/plan-life-and-light.md): createDayNight(ctx) -> { update(dt, ctx) }.
// Owns scene.fog, scene lights and the sky dome. Reads ctx.clock, never writes it.
import * as THREE from 'three';

const SKY_TOP = 0x6fa8dc;
const SKY_HORIZON = 0xdcebf5;
const FOG_NEAR = 500;
const FOG_FAR = 2600;
const SUN_COLOR = 0xfff3dc;
const SUN_INTENSITY = 1.6;
const SKY_LIGHT = 0xdfefff;
const GROUND_LIGHT = 0xb9b3a4;
const HEMI_INTENSITY = 1.5;

export function createDayNight(ctx) {
  const { scene, camera } = ctx;
  scene.fog = new THREE.Fog(SKY_HORIZON, FOG_NEAR, FOG_FAR);
  scene.add(new THREE.HemisphereLight(SKY_LIGHT, GROUND_LIGHT, HEMI_INTENSITY));
  const sun = new THREE.DirectionalLight(SUN_COLOR, SUN_INTENSITY);
  sun.position.set(-0.45, 0.8, 0.4); // from the south-west, fairly high
  scene.add(sun);

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(1, 24, 12),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
      uniforms: { top: { value: new THREE.Color(SKY_TOP) }, horizon: { value: new THREE.Color(SKY_HORIZON) } },
      vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 horizon; varying vec3 d; void main(){ float h = clamp(normalize(d).y, 0.0, 1.0); gl_FragColor = vec4(mix(horizon, top, pow(h, 0.55)), 1.0); }',
    }),
  );
  sky.scale.setScalar(5000);
  sky.renderOrder = -1000;
  sky.frustumCulled = false;
  scene.add(sky);

  return {
    update() { sky.position.copy(camera.position); },
  };
}
