// Which quality preset a player starts with who has not chosen one. Pure: tools/test_loading.mjs checks it.

const SOFTWARE = /swiftshader|llvmpipe|softpipe|software/i;
/**
 * Graphics inside the processor, by the name the browser gives. Firefox names a similar chip and not the real one
 * ("Intel(R) HD Graphics, or similar"). Intel's own cards (Arc A..., B...) are not meant, nor Apple's chips.
 */
const isShared = (gpu) => (/intel/i.test(gpu) && !/arc\W.*\b[ab]\d{3}/i.test(gpu)) || /radeon(\(tm\))?( rx)?( vega( \d+)?)? graphics|radeon(\(tm\))? (vega \d+\b|[678]\d0m)/i.test(gpu);

const LOWER = { ultra: 'high', high: 'medium', medium: 'low', low: 'low' };
/** After the graphics driver gave up on a preset nobody chose, the next start takes the one below it. */
export const oneLower = (name) => LOWER[name] ?? 'low';

/**
 * high on a desktop-class device with a graphics card, medium on others, low where the processor's own graphics (or the
 * processor itself) has to draw. lowered: what oneLower() said when the graphics were lost, or null.
 */
export function defaultQuality({ gpu = '', fine = true, mobile = false, cores = 4, memory = 8, lowered = null }) {
  const name = SOFTWARE.test(gpu) || isShared(gpu) ? 'low' : fine && !mobile && cores >= 4 && memory >= 4 ? 'high' : 'medium';
  const order = ['low', 'medium', 'high'];
  return order.includes(lowered) && order.indexOf(lowered) < order.indexOf(name) ? lowered : name;
}
