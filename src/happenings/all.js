// Every event of the campus: one import and one entry a line, so that two branches that add some merge.
// How to write one: docs/happenings.md.
import clubTables from './club-tables.js';
import clubFair from './clubfair.js';
import busker from './busker.js';
import eggdrop from './eggdrop.js';
import census from './census.js';
import filmcrew from './filmcrew.js';
import firealarm from './firealarm.js';
import tour from './tour.js';
import beach from './beach.js';
import movie from './movie.js';
import market from './market.js';
import brass from './brass.js';
import dogs from './dogs.js';
import arenaline from './arenaline.js';
import { gameboard, gamecall } from './gamenight.js';
import couch from './couch.js';
import seal from './seal.js';
import boatrace from './boatrace.js';
import longNight from './longnight.js';

export const EVENTS = [
  clubTables,
  clubFair,
  busker,
  eggdrop,
  census,
  filmcrew,
  firealarm,
  tour,
  beach,
  movie,
  market,
  brass,
  dogs,
  arenaline,
  gameboard,
  gamecall,
  couch,
  seal,
  boatrace,
  longNight,
];

const by = new Map();
/** The same list for a season: what does not go on then (`seasons` of an event) never opens, so that nobody is sent there and nothing is set up.
 *  It stays in the list, with `usual`, the hours it keeps else: the passport goes on naming it, and its mark waits for another season. */
export function eventsOf(season) {
  if (!by.has(season)) by.set(season, EVENTS.map((e) => (!e.seasons || e.seasons.includes(season) ? e : { ...e, open: () => false, usual: e.open })));
  return by.get(season);
}
