// The season of the campus. Everything that grows reads it: leaf colour, how full the crowns are, bare twigs, blossom; so do the snow
// (src/snow.js), what people wear and what goes on. It is chosen in Settings (src/season-choice.js); `?season=` overrides that for one page load.
//
//   summer   full green (the game's light is a late-spring sun, src/clock.js)
//   autumn   city peak, mid to late October: every kind in its own colour, crowns a little thinner
//   winter   bare twigs; pin oaks keep brown leaves, conifers stay green; snow
//   spring   late April: small fresh leaves, red maples hazy red, pears in white bloom
export { SEASONS, seasonNow } from '../season-choice.js';
