// The green timber benches along the river path (MAP), world x, z: drawn by src/streets/parkway.js, facing the river (-z), and
// sat on through src/seats.js. The city's records list the same benches: src/furniture/bench_iron.js leaves those out.
export const RIVER_BENCHES = [[-182.4, -223.1], [-118.4, -226.3], [-105.4, -221.3], [-90.3, -220.5], [-77.2, -219], [-55, -212.4], [256, -157.3], [461.6, -170.2], [481.1, -165.9], [511.6, -176.4], [523.6, -178.2], [537.6, -175.3], [544.6, -129], [549.6, -141.5], [552.9, -156], [553.6, -177.6], [564.1, -128.6], [578.7, -181.5], [607.4, -169.2], [627.3, -161.6], [645.4, -151], [686.7, -143.4], [702, -128.5], [720.5, -124.5], [751.2, -116.5]];
/** One of them stands where a record says a bench is. */
export const riverBench = (x, z, r = 2.5) => RIVER_BENCHES.some((b) => Math.hypot(b[0] - x, b[1] - z) < r);
