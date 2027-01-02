// Music, effects, all of it off: the sliders of the settings page, every switch with data-sound (play.html: settings, start menu, menu in the game), the key,
// and what the browser keeps of it; all of them show the same at once. There from the start,
// long before anything sounds: src/sound.js comes when the player is in.
import { read, write } from './sound-rules.js';

export const KEY_MUTE = 'KeyX';
export function createSoundSettings({ store = null, doc = globalThis.document, target = globalThis } = {}) {
  try { store ??= globalThis.localStorage; } catch { /* blocked */ }
  const now = read(store), told = new Set(), $ = (id) => doc?.getElementById?.(id) ?? null, music = $('menu-music'), effects = $('menu-effects'), switches = [...(doc?.querySelectorAll?.('[data-sound]') ?? [])], notice = $('notice');
  let gone = 0;
  const show = () => { if (music) music.value = now.music; if (effects) effects.value = now.effects; 
    $('menu-sound')?.classList.toggle('off', now.mute);
    for (const s of switches) { s.setAttribute('aria-checked', String(!now.mute)); s.querySelector('[data-state]').textContent = now.mute ? 'off' : 'on'; }
  };
  /** By the key nothing else would say it (in the menu the switches do). */
  const tell = () => { if (!notice) return; notice.firstElementChild.textContent = now.mute ? 'Sound off' : 'Sound on'; notice.classList.add('on'); clearTimeout(gone); gone = setTimeout(() => notice.classList.remove('on'), 1600); };
  const api = {
    get music() { return now.music; }, get effects() { return now.effects; }, get mute() { return now.mute; },
    set(k, v, by = '') { now[k] = v; show(); write(store, now); for (const f of told) f(k, by); },
    /** fn(what, by): something has changed; by 'slider' or 'key'. */
    on(f) { told.add(f); return () => told.delete(f); },
  };
  if (music) music.oninput = () => api.set('music', +music.value, 'slider');
  if (effects) effects.oninput = () => api.set('effects', +effects.value, 'slider');
  for (const s of switches) s.onclick = () => { api.set('mute', !now.mute, 'slider'); if (s.id === 'sound-open') { s.blur(); tell(); } }; // (while playing Space is a key of the game's: the button must not keep it)
  target.addEventListener?.('keydown', (e) => {
    if (e.code !== KEY_MUTE || e.repeat || e.ctrlKey || e.metaKey || e.altKey || (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName ?? '') && !/^(radio|range)$/.test(e.target.type))) return;
    e.preventDefault?.(); api.set('mute', !now.mute, 'key'); tell();
  }, true);
  show();
  return api;
}
