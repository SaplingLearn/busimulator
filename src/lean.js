// How far the presets for weaker graphics (low, medium: QUALITY in src/main.js) draw what is small.
//
// They draw a smaller picture, so everything is fewer pixels wide in it: a thing that ends at 400 m on high is as many
// pixels there as it is on low at 180 m. `small` is that ratio. High and ultra: all ones, and nothing below does anything.
// Read every frame by whoever draws; set by applyQuality().

export const lean = {
  small: 1,          // distances of small fixed things (SMALL_THINGS), times this
  near: 1,           // how near people and bicycles get their finer bodies, times this
  cast: Infinity,    // m: people, bicycles and vehicles farther from the eye throw no shadow (or their own, shorter, limit)
  shadowView: 400,   // m in front of the camera: shadows that fall farther off are not drawn (src/chunks.js)
  castFar: Infinity, // m: what stands still farther away throws none
  wholeShadow: false, // while src/daynight.js draws the map it keeps: whatever the camera looks at
  // What walls hide (src/occlusion.js): the width of its buffer in pixels (0: its own. 256 leaves out 5,000 triangles
  // more and costs 0.6 ms a picture while one turns: not worth it), how far off walls are drawn into it (m; 0: its own), and by
  // how much of one of its pixels something farther off than looseFrom may stick out and still be left out.
  hideWidth: 0, hideRange: 0, loose: 0, looseFrom: 400,
  smallCast: true,   // small parts of the houses throw shadows of their own
};
const USUAL = { ...lean };
lean.set = 0; // counts the changes
export function setLean(numbers = {}) { Object.assign(lean, USUAL, numbers); lean.set++; }

/** Kinds of the fixed world (chunks.kind, src/culling.js) whose distances shrink with `small`. Walls, ground and roads are not among them. */
export const SMALL_THINGS = /^(building-(small|flat|strip)|street-|river-(mid|close)|planting|ground-(thin|paths|ties)|transit-(detail|ties|station|shelter|pole)|lamp-post|mk-|beyond-lines|prop-art)/;
/** Kinds that lie flat and that high draws to the horizon: where small < 1 up to so many metres times it, and 60 m more for each metre of height. */
export const FLAT_THINGS = { 'transit-track': 900, 'transit-bed': 1500, ground: 1500 };
/** Parts of houses too small for a shadow of their own where smallCast is off. */
export const SMALL_PARTS = /^building-(small-2|flat|strip)/;
