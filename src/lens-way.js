// What stands on the street right before the lens melts away: with a bus shelter or the board of a street's name between the
// camera and the player he would see nothing else. The camera itself stays where it is (it only comes nearer for walls), so
// nothing leaps while he walks past posts. src/player.js says how far it goes; the materials of the street's furniture
// (src/street-furniture.js, src/streets.js) and of the line's shelters (src/transit-surface.js) leave out what lies in it. Shadows stay.
export const lensWay = { value: { x: 0, y: 0 } }; // x: m from the lens along the view; 0: nothing melts (query cameras, start menu, rooms). y: the ground he stands on

const WIDE = 1.35, SOFT = 0.3; // m to each side of the line from the lens to the player; share of it that is a ragged edge
const LOW = 0.5; // m over that ground: what lies lower (covers, kerbs, ballast) stays, however low the camera is
/** Into a Lambert material's fragment shader, before its three.js includes are replaced. */
export function meltBeforeLens(shader) {
  shader.uniforms.lensWay = lensWay;
  shader.fragmentShader = shader.fragmentShader.replace('void main() {', `uniform vec2 lensWay;
void main() {
  if (lensWay.x > 0.0 && vViewPosition.z < lensWay.x && cameraPosition.y - dot(vViewPosition, viewMatrix[1].xyz) > lensWay.y + ${LOW.toFixed(1)}) {
    float r = length(vViewPosition.xy) / ${WIDE.toFixed(2)}, l = vViewPosition.z / lensWay.x;
    if (r * r + l * l * l * l < 1.0 - ${SOFT.toFixed(2)} * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))) discard;
  }`);
}
