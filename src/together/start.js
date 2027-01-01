// The way into walking with a friend (docs/together.md): which line, and what of the game it is tied to. src/main.js fetches this, and with it the rest of src/together/, when somebody comes by an
// invitation.
//
//   start({ ctx, systems, code, address, photo }) -> the running thing (./index.js), also systems.together
import { createTogether } from './index.js';
import { openLine } from './line.js';

export async function start({ ctx, systems, code, address, photo = null }) {
  const open = import.meta.env?.DEV ?? true ? (address === 'echo' ? (await import('./echo.js')).openEcho : address === 'tabs' ? (await import('./tabs.js')).openTabs : openLine(address)) : openLine(address);
  return (systems.together = createTogether(ctx, { code, open, systems, shut: () => !!photo?.isOpen }));
}
