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

/** What draws: 'software' (the processor), 'shared' (graphics inside the processor), 'card', or '' where the browser does not say. */
export const chipOf = (gpu = '') => (SOFTWARE.test(gpu) ? 'software' : isShared(gpu) ? 'shared' : gpu ? 'card' : '');
const RANK = { software: 0, shared: 1, card: 2 };

/**
 * The preset to start with. saved: what the player chose once, savedChip: chipOf() on that day (null: from before it was
 * kept). A choice made on a better chip is not taken over by a weaker one: a laptop's browser may be on another chip today.
 * Returns { name, source: 'saved' or 'auto', left: the choice that was passed over, or null }.
 */
export function startQuality({ saved = null, savedChip = null, ...rest }) {
  const now = chipOf(rest.gpu), name = defaultQuality(rest);
  if (!saved) return { name, source: 'auto', left: null };
  const order = ['low', 'medium', 'high', 'ultra'];
  if (RANK[now] < RANK[savedChip] && order.indexOf(saved) > order.indexOf(name)) return { name, source: 'auto', left: saved };
  return { name: saved, source: 'saved', left: null };
}

/**
 * What the settings page says where the game is not drawn by a graphics card: { text, how: [steps] }, or null. A page can
 * neither choose the chip nor see whether there is a second one. system: navigator.userAgent.
 */
export function graphicsNote({ gpu = '', system = '', left = null }) {
  const chip = chipOf(gpu), how = [];
  if (chip !== 'software' && chip !== 'shared' || /Mobi|Android|iPhone|iPad/i.test(system)) return null;
  if (chip === 'software') how.push(/firefox/i.test(system)
    ? 'In Firefox, open Settings, General, Performance. Untick "Use recommended performance settings", tick "Use hardware acceleration when available", then restart Firefox.'
    : 'In your browser\'s settings, open System and turn on graphics (or hardware) acceleration, then restart the browser.');
  const card = 'If your computer has a separate graphics card, ';
  if (/windows/i.test(system)) how.push(`${card}open Windows Settings, System, Display, Graphics. Pick your browser, choose High performance, then restart the browser.`);
  else if (/mac os/i.test(system)) { if (chip === 'shared') how.push('If your Mac has two graphics chips, open System Settings, Battery, Options and turn off "Automatic graphics switching". Without that switch, your Mac has only one.'); }
  else how.push(`${card}start your browser on it: right-click its icon and look for "Launch using Discrete Graphics Card". Not every desktop has this.`);
  const text = chip === 'software' ? 'Your browser is drawing without your graphics chip, so the game will be slow.' : 'Your browser is using the graphics built into your processor.';
  return { text: left ? `${text} Quality starts lower than your last choice for that reason.` : text, how };
}
