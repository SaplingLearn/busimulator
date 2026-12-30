// Music, effects, mute: the sliders of the settings page (play.html), the key, and what the browser keeps of it. There from the start,
// long before anything sounds: src/sound.js comes when the player is in.
import { read, write } from './sound-rules.js';

export const KEY_MUTE = 'KeyX';
export function createSoundSettings({ store = null, doc = globalThis.document, target = globalThis } = {}) {
  try { store ??= globalThis.localStorage; } catch { /* blocked */ }
  const now = read(store), told = new Set(), $ = (id) => doc?.getElementById?.(id) ?? null, music = $('menu-music'), effects = $('menu-effects'), mute = $('menu-mute');
  const show = () => { if (music) music.value = now.music; if (effects) effects.value = now.effects; if (mute) mute.checked = now.mute; };
  const api = {
    get music() { return now.music; }, get effects() { return now.effects; }, get mute() { return now.mute; },
    set(k, v, by = '') { now[k] = v; show(); write(store, now); for (const f of told) f(k, by); },
    /** fn(what, by): something has changed; by 'slider' or 'key'. */
    on(f) { told.add(f); return () => told.delete(f); },
  };
  if (music) music.oninput = () => api.set('music', +music.value, 'slider');
  if (effects) effects.oninput = () => api.set('effects', +effects.value, 'slider');
  if (mute) mute.onchange = () => api.set('mute', mute.checked, 'slider');
  target.addEventListener?.('keydown', (e) => {
    if (e.code !== KEY_MUTE || e.repeat || e.ctrlKey || e.metaKey || e.altKey || (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName ?? '') && !/^(radio|range|checkbox)$/.test(e.target.type))) return;
    e.preventDefault?.(); api.set('mute', !now.mute, 'key');
  }, true);
  show();
  return api;
}
