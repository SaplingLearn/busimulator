// The ONE place lng/lat <-> world conversion lives. Everything else imports this.
//
// It matches the Frame class in tools/make_building_models.py (from Flowcast) exactly:
// local metres on a web-mercator plane scaled at the origin latitude, using the same
// earth-circumference constant, so anything projected here lines up with the building glb.
//
// World (three.js / glTF) axes: +x east, +y up, +z south. North is -z.
// No three.js import: this file also runs under node for the tools/ scripts.

export const ORIGIN = Object.freeze({ lng: -71.1075, lat: 42.35 });

// @math.gl/web-mercator's constant, the one Flowcast's generator uses. Not the WGS84 value.
const DECK_EARTH_CIRCUMFERENCE = 40.03e6;
const RAD = Math.PI / 180;

const merc = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * RAD) / 2));

// metres per unit of (lng radians) and per unit of mercator-y, at the origin
const K = (DECK_EARTH_CIRCUMFERENCE / (2 * Math.PI)) * Math.cos(ORIGIN.lat * RAD);
const Y0 = merc(ORIGIN.lat);

/** lng/lat -> [east, north] metres. Same as Frame.to_local. */
export function toLocal(lng, lat) {
  return [(lng - ORIGIN.lng) * RAD * K, (merc(lat) - Y0) * K];
}

/** [east, north] metres -> [lng, lat]. Same as Frame.to_lnglat. */
export function toLngLat(east, north) {
  const lng = ORIGIN.lng + east / K / RAD;
  const lat = (2 * Math.atan(Math.exp(north / K + Y0)) - Math.PI / 2) / RAD;
  return [lng, lat];
}

/** lng/lat -> world [x, z] on the ground plane (z = -north). */
export function toWorld(lng, lat) {
  const [e, n] = toLocal(lng, lat);
  return [e, -n];
}

/** world x, z -> [lng, lat]. */
export function fromWorld(x, z) {
  return toLngLat(x, -z);
}
