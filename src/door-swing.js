// How a door's leaf stands while the door turns. Pure: src/interiors-building.js draws by it, tools/test_door_match.mjs holds it.
//
// l: a leaf of decodeBuilding() (src/interiors-data.js): where its hinge is, `turn` while shut, `sign` the way it opens; d: its door.
const DOOR_TURN = 88 * Math.PI / 180;

/** open 0..1, away: 1 into the house, -1 out of it. Fills out: { x, y, z } and { c, s }, the turn about the upright axis. */
export function leafPose(l, d, open, away, out) {
  const e = open * open * (3 - 2 * open), a = l.turn + (d.slides ? 0 : away * l.sign * DOOR_TURN * e);
  out.c = Math.cos(a); out.s = Math.sin(a); out.x = l.x + l.dx * e; out.y = l.y; out.z = l.z + l.dz * e;
  if (d.front) { // it turns about the edge on the side it opens to, as on real hinges: about its middle it would cut into the frame
    const p = away > 0 ? -l.thick : 0, c = Math.cos(l.turn), s = Math.sin(l.turn);
    out.x += p * (s - out.s); out.z += p * (c - out.c);
  }
  return out;
}

/**
 * How far out of the wall the edge of the doorway is laid through which the inside is drawn, for an eye `away` metres before the wall:
 * where the shut leaves' faces are, but never behind the eye. (A camera that followed somebody in was for a moment between the face of a
 * door that stands out 9 cm and its wall: all it saw was a brown wall.)
 */
export const lineOut = (face, away) => Math.min(face, away - Math.max(0.001, away * 0.5));
