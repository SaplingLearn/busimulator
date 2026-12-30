// The noise bank between the lawn and the parkway, as ground: what stands and walks on it. Pure: no
// three.js, src/life-worker.js has it too. Drawn by src/streets/parkway.js.
const hyp = Math.hypot;
/** The bank between the lawn and the parkway: along `line`, half width, height (READ it exists; from the lawn 0.4 m, to the parkway it goes on down as the slope of src/land.js). */
export const BANK = { line: [[97.3, -131], [235.3, -115.5]], half: 6.2, y: 0.4, end: 12 };
const [[AX, AZ], [BX, BZ]] = BANK.line, X0 = Math.min(AX, BX) - BANK.half, X1 = Math.max(AX, BX) + BANK.half, Z0 = Math.min(AZ, BZ) - BANK.half, Z1 = Math.max(AZ, BZ) + BANK.half;
export function bankY(x, z) {
  if (x < X0 || x > X1 || z < Z0 || z > Z1) return 0;
  const [[ax, az], [bx, bz]] = BANK.line, ex = bx - ax, ez = bz - az, L = hyp(ex, ez), s = ((x - ax) * ex + (z - az) * ez) / L, u = Math.abs(((x - ax) * -ez + (z - az) * ex) / L);
  if (s <= 0 || s >= L || u >= BANK.half) return 0;
  const e = Math.min(1, s / BANK.end, (L - s) / BANK.end), k = (1 + Math.cos((u / BANK.half) * Math.PI)) / 2;
  return BANK.y * k * e * e * (3 - 2 * e);
}
/** The raised ways of decks.js with the bank as ground under them. */
export function onBank(decks) {
  const { groundY, standY } = decks;
  decks.groundY = (x, z, y, low = 0) => groundY(x, z, y, low + bankY(x, z));
  decks.standY = (x, z, low = 0) => standY(x, z, low + bankY(x, z));
  return decks;
}
