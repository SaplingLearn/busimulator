// What src/streets/parkway.js draws along the river path (MAP), world x, z: green timber benches that face the river (-z), green
// picnic tables, bins, a fountain. The city's records list the same things: src/street-records.js leaves those out, or
// each would stand there twice. People sit on them through src/seats.js.
export const RIVER_BENCHES = [[-182.4, -223.1], [-118.4, -226.3], [-105.4, -221.3], [-90.3, -220.5], [-77.2, -219], [-55, -212.4], [256, -157.3], [461.6, -170.2], [481.1, -165.9], [511.6, -176.4], [523.6, -178.2], [537.6, -175.3], [544.6, -129], [549.6, -141.5], [552.9, -156], [553.6, -177.6], [564.1, -128.6], [578.7, -181.5], [607.4, -169.2], [627.3, -161.6], [645.4, -151], [686.7, -143.4], [702, -128.5], [720.5, -124.5], [751.2, -116.5]];
export const RIVER_TABLES = [[708.9, -125.1], [121.1, -125.7]];
export const RIVER_BINS = [[-136.6, -216.4], [258.6, -157.1], [540.4, -175.6], [604, -168.6]];
export const RIVER_FOUNTAINS = [[598, -132.7]];
/** None of `list` within r of (x, z). */
export const farFrom = (list, r = 2.5) => (p) => !list.some((b) => Math.hypot(b[0] - p.x, b[1] - p.z) < r);
