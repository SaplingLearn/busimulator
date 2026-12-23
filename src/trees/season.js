// The one place where the season of the campus is chosen. Everything that grows reads it: leaf
// colour, how full the crowns are, bare twigs, blossom. `?season=` overrides it for one page load.
//
//   summer   full green (the game's light is a late-spring sun, src/clock.js)
//   autumn   city peak, mid to late October: every kind in its own colour, crowns a little thinner
//   winter   bare twigs; pin oaks keep brown leaves, conifers stay green
//   spring   late April: small fresh leaves, red maples hazy red, pears in white bloom
export const SEASONS = ['summer', 'autumn', 'winter', 'spring'];
export const SEASON = 'summer';

export function seasonNow(params) {
  const s = (params ?? new URLSearchParams(globalThis.location?.search ?? '')).get('season');
  return SEASONS.includes(s) ? s : SEASON;
}
