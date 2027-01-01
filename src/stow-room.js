// Places in a buffer that is given out in pieces of any length: who comes gets the tightest gap, who goes gives his back, and gaps
// that touch become one. Pure (src/stow.js, tools/test_stow.mjs).

/** from: where the room begins; size: how much there is. */
export function createRoom(from, size) {
  const at = size ? [from] : [], len = size ? [size] : []; let end = from + size, free = size;
  return {
    get size() { return end - from; },
    get free() { return free; },
    /** Where n have room, or -1. */
    take(n) {
      let best = -1; for (let i = 0; i < at.length; i++) if (len[i] >= n && (best < 0 || len[i] < len[best])) { best = i; if (len[i] === n) break; }
      if (best < 0) return -1;
      const a = at[best]; free -= n;
      if (len[best] === n) { at.splice(best, 1); len.splice(best, 1); } else { at[best] += n; len[best] -= n; }
      return a;
    },
    give(a, n) {
      if (!n) return;
      let lo = 0, hi = at.length; while (lo < hi) { const m = (lo + hi) >> 1; if (at[m] < a) lo = m + 1; else hi = m; }
      free += n;
      const before = lo > 0 && at[lo - 1] + len[lo - 1] === a, after = lo < at.length && a + n === at[lo];
      if (before && after) { len[lo - 1] += n + len[lo]; at.splice(lo, 1); len.splice(lo, 1); } else if (before) len[lo - 1] += n; else if (after) { at[lo] = a; len[lo] += n; } else { at.splice(lo, 0, a); len.splice(lo, 0, n); }
    },
    /** n more at the end. */
    more(n) { const a = end; end += n; this.give(a, n); },
    gaps: () => at.map((a, i) => [a, len[i]]),
  };
}
