// The kinds of street lamp and their measures, in ONE table: src/lamp-models.js draws the far and
// middle shapes from it, src/citylights.js puts the light where the lantern is, and the close-up
// parts (tools/streets/parts/lamp_*.mjs) read it through S.lamps[i].look. Pure: no three.js.
//
// Sizes: docs/streets/poles_signs.md 1.1 (READ: the city's lighting standards, unless ESTIMATE).
// Frame of a lamp: y up from its foot, the arm reaches along -z (over the road), +z is the sidewalk.
//   post     [[radius, y], ...] from the ground up, straight between the points
//   sides    of the post when seen close; colour: which material (src/street-materials.js name + hex)
//   arm      { y, reach, r, rise }  a straight pipe from the post's centre; rise = its climb in m
//   top      height of the highest point
//   lantern  { y0, y1, r } the box round it: bottom, top, radius (z = -reach)
//   lens     { y, r, h } what glows: an ellipsoid r wide and h high (half sizes)
export const LAMP_LOOKS = {
  // Commonwealth Avenue and the other main streets: fluted black post, straight arm, bell pendant
  avenue: { material: 'lamp_black', color: 0x1b1e1e, sides: 12,
    post: [[0.215, 0], [0.23, 0.06], [0.215, 0.3], [0.15, 0.52], [0.12, 0.66], [0.125, 0.73], [0.095, 0.76], [0.09, 7.62]],
    arm: { y: 7.57, reach: 1.55, r: 0.03, rise: 0 }, top: 7.98, lantern: { y0: 6.6, y1: 7.48, r: 0.28 }, lens: { y: 6.7, r: 0.2, h: 0.1 } },
  // platforms and Lansdowne Street: a clear globe with a pointed cap on a fluted post
  acorn: { material: 'lamp_black', color: 0x1b1e1e, sides: 12,
    post: [[0.215, 0], [0.23, 0.06], [0.21, 0.3], [0.14, 0.52], [0.115, 0.66], [0.12, 0.73], [0.084, 0.76], [0.08, 4.08]],
    arm: null, top: 4.98, lantern: { y0: 4.08, y1: 4.98, r: 0.23 }, lens: { y: 4.5, r: 0.21, h: 0.3 } },
  // side streets: six-sided exposed-stone post, thin aluminium arm rising 5 degrees, flat head
  concrete: { material: 'lamp_stone', color: 0x8d8a83, sides: 6, armColor: 0xa9adb0,
    post: [[0.085, 0], [0.055, 7.5]],
    arm: { y: 7.25, reach: 1.83, r: 0.026, rise: 0.16 }, top: 7.52, lantern: { y0: 7.3, y1: 7.5, r: 0.22, long: 0.77 }, lens: { y: 7.3, r: 0.16, h: 0.025 } },
  // Bay State Road and others: eight-sided tapered steel on a flared foot (sizes ESTIMATE)
  octagon: { material: 'lamp_steel', color: 0xb9b8b6, sides: 8, armColor: 0xa9adb0,
    post: [[0.25, 0], [0.25, 0.08], [0.17, 0.5], [0.11, 0.7], [0.1, 0.72], [0.06, 7.6]],
    arm: { y: 7.35, reach: 1.83, r: 0.026, rise: 0.16 }, top: 7.62, lantern: { y0: 7.4, y1: 7.6, r: 0.22, long: 0.77 }, lens: { y: 7.4, r: 0.16, h: 0.025 } },
  // the parkways and the turnpike: a tall plain steel pole (height and form ESTIMATE)
  highway: { material: 'lamp_steel', color: 0xa3a7aa, sides: 8, armColor: 0xa3a7aa,
    post: [[0.13, 0], [0.13, 0.12], [0.1, 0.14], [0.06, 9.5]],
    arm: { y: 9.2, reach: 2.4, r: 0.035, rise: 0.3 }, top: 9.6, lantern: { y0: 9.35, y1: 9.55, r: 0.22, long: 0.77 }, lens: { y: 9.35, r: 0.17, h: 0.025 } },
  // the river side, its bridges and the parkway: tall, dark green, a square flared foot, a long bent arm and a flat
  // head (LOOK 2022 to 2025, docs/streets/river.md 1.1 and 3; sizes ESTIMATE)
  river: { material: 'green_paint', color: 0x2f5a50, sides: 8, armColor: 0x2f5a50,
    post: [[0.25, 0], [0.24, 0.1], [0.15, 0.78], [0.1, 0.84], [0.065, 8.6]],
    arm: { y: 8.45, reach: 2.6, r: 0.04, rise: 0.55 }, top: 8.7, lantern: { y0: 8.86, y1: 9.06, r: 0.22, long: 0.77 }, lens: { y: 8.86, r: 0.17, h: 0.025 } },
  // hung on the arches of the river bridge: a short bracket at the lower chord (LOOK 2018; sizes ESTIMATE)
  arch: { material: 'green_paint', color: 0x2f5a50, sides: 6, armColor: 0x2f5a50,
    post: [[0.07, 0], [0.07, 0.5]],
    arm: { y: 0.35, reach: 1.5, r: 0.035, rise: 0.12 }, top: 0.5, lantern: { y0: 0.34, y1: 0.54, r: 0.2, long: 0.7 }, lens: { y: 0.34, r: 0.17, h: 0.025 } },
  // a flat head on a timber pole (Mountfort Street and the like; sizes ESTIMATE)
  timber: { material: 'timber', color: 0x857861, sides: 8, armColor: 0xa9adb0,
    post: [[0.15, 0], [0.11, 10]],
    arm: { y: 7.4, reach: 1.9, r: 0.026, rise: 0.25 }, top: 10, lantern: { y0: 7.55, y1: 7.75, r: 0.22, long: 0.77 }, lens: { y: 7.55, r: 0.16, h: 0.025 } },
  // campus paths, plazas, the river: a short post with a flared shade (survey; sizes ESTIMATE)
  path: { material: 'lamp_black', color: 0x1b1e1e, sides: 8,
    post: [[0.13, 0], [0.1, 0.4], [0.055, 0.42], [0.04, 3.2]],
    arm: null, top: 3.72, lantern: { y0: 3.18, y1: 3.54, r: 0.38 }, lens: { y: 3.18, r: 0.3, h: 0.045 } },
  // before the science center: a bunch of globes on short arms round a taller one (height and spread from the lidar of 2021;
  // number of globes ESTIMATE; src/metcalf-plaza.js). globes: the others' middles, [x, y, z]
  cluster: { material: 'lamp_black', color: 0x1b1e1e, sides: 8,
    post: [[0.16, 0], [0.15, 0.3], [0.07, 0.45], [0.06, 4.5]],
    arm: null, top: 4.98, lantern: { y0: 4.5, y1: 4.98, r: 0.2 }, lens: { y: 4.76, r: 0.19, h: 0.19 },
    globes: Array.from({ length: 6 }, (_, i) => [0.56 * Math.sin((i * Math.PI) / 3), 4.5, 0.56 * Math.cos((i * Math.PI) / 3)]) },
};
export const LAMP_LOOK_NAMES = Object.keys(LAMP_LOOKS);

/** Radius of a lamp's post at height y above its foot. */
export function lampPostRadius(look, y) {
  const p = LAMP_LOOKS[look].post;
  if (y <= p[0][1]) return p[0][0];
  for (let i = 1; i < p.length; i++) if (y <= p[i][1]) { const t = (y - p[i - 1][1]) / (p[i][1] - p[i - 1][1] || 1); return p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t; }
  return p.at(-1)[0];
}

/** Which look a lamp gets where the records name none. */
export function lampLookFor(kind, cls, mainClasses) {
  if (kind === 1) return 'path';
  if (/^(motorway|trunk)/.test(cls)) return 'highway';
  return mainClasses.includes(cls) ? 'avenue' : 'concrete';
}
