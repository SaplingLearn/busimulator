// Safari keeps what nobody uses any more; here it is asked to look (the page while the world is put up, and the workers). Pure, no three.js.
const APPLE = /AppleWebKit/, OTHERS = /Chrome|Chromium|Android|Edg\//; // (every browser on an iPhone is Safari inside, and none of them says "Chrome")
let swept = 0;
/**
 * Lets Safari look for what nobody uses any more, now. While the world is put up its collector only ever looks through what is new, and what has once been
 * passed over stays: 800 MB of it at the end. No page can ask for more, but more than two of these small memories make the engine look through everything
 * before it gives out the next (JavaScriptCore, where it keeps count of its WebAssembly memories). Where that is not so nothing happens: each takes 64 KB.
 * every: ms that must have passed since the last time. Says whether it was done. tools/test_memory.mjs; measured with WebKitGTK 2.52, see docs/memory.md.
 */
export function sweep(every = 0, now = performance.now(), agent = globalThis.navigator?.userAgent ?? '') {
  if ((swept && now - swept < every) || !APPLE.test(agent) || OTHERS.test(agent) || typeof WebAssembly === 'undefined') return false;
  swept = now; try { for (let i = 0; i < 6; i++) new WebAssembly.Memory({ initial: 1 }); } catch { /* none to be had */ }
  return true;
}
