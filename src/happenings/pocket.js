// What the player has been given: flyers, stickers, buttons ... Counted and kept in the browser; nothing is done with
// them yet. A gift { kind: 'flyer', id: 'pigeons' } is one thing: taken twice it is still one.
const KEY = 'busimulator.pocket';
const PLURAL = (kind, n) => (n === 1 ? `1 ${kind}` : `${n} ${/(s|x|ch)$/.test(kind) ? `${kind}es` : /[^aeiou]y$/.test(kind) ? `${kind.slice(0, -1)}ies` : `${kind}s`}`);

export function createPocket(storage = null) {
  const store = storage ?? (() => { try { return globalThis.localStorage ?? null; } catch { return null; } })();
  let has = {};
  try { const v = JSON.parse(store?.getItem(KEY) ?? '{}'); if (v && typeof v === 'object') for (const [k, l] of Object.entries(v)) if (Array.isArray(l)) has[k] = l.filter((q) => typeof q === 'string'); } catch { has = {}; }
  return {
    has: ({ kind, id }) => !!has[kind]?.includes(id),
    /** True when it is new. */
    take({ kind, id }) {
      if (has[kind]?.includes(id)) return false;
      (has[kind] ??= []).push(id);
      try { store?.setItem(KEY, JSON.stringify(has)); } catch { /* private window, storage full */ }
      return true;
    },
    count: (kind) => has[kind]?.length ?? 0,
    /** 'You have 3 flyers and 1 button.' */
    line() { const l = Object.entries(has).filter(([, q]) => q.length).map(([k, q]) => PLURAL(k, q.length)); return l.length ? `You have ${l.length > 1 ? `${l.slice(0, -1).join(', ')} and ` : ''}${l[l.length - 1]}.` : ''; },
  };
}
