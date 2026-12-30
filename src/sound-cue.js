// What cannot be seen from outside says so here: cue('bump'), and src/sound.js, when it is there, makes a sound of it. Costs nothing otherwise.
let on = null;
export const cue = (what, x, z, n) => { if (on) on(what, x, z, n); };
export const listen = (fn) => { on = fn; };
