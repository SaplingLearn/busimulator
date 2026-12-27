// What the player has been given: flyers, stickers, buttons ... They go into the campus passport (src/passport.js), which
// keeps them and shows them (B). A gift { kind: 'flyer', id: 'pigeons' } is one thing: taken twice it is still one.
import { createPassport } from '../passport.js';

const PLURAL = (kind, n) => (n === 1 ? `1 ${kind}` : `${n} ${/(s|x|ch)$/.test(kind) ? `${kind}es` : /[^aeiou]y$/.test(kind) ? `${kind.slice(0, -1)}ies` : `${kind}s`}`);
const nameOf = ({ kind, id }) => `${kind}/${id}`;

/** from: the passport; or a storage for one of its own (tests). */
export function createPocket(from = undefined) {
  const passport = from?.add ? from : createPassport({ storage: from });
  const kinds = () => { const n = new Map(); for (const k of passport.list('gift')) { const kind = k.slice(0, k.indexOf('/')); n.set(kind, (n.get(kind) ?? 0) + 1); } return n; };
  return {
    has: (gift) => passport.has('gift', nameOf(gift)),
    /** True when it is new. */
    take: (gift) => passport.add('gift', nameOf(gift)),
    count: (kind) => kinds().get(kind) ?? 0,
    /** 'You have 3 flyers and 1 button.' */
    line() { const l = [...kinds()].map(([k, n]) => PLURAL(k, n)); return l.length ? `You have ${l.length > 1 ? `${l.slice(0, -1).join(', ')} and ` : ''}${l[l.length - 1]}.` : ''; },
  };
}
