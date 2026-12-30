// The seven short addresses, one for each stop: /packards ... /kenmore. Each is the game's own page (play.html) with a title, a description and a
// link picture of its own, written at the end of the build by tools/vite-share.mjs: a chat or a social app draws its picture from the path of a
// link alone, never from what stands behind the question mark. Plain data, nothing is imported here.
//
//   id     the stop, as in PLACES of src/menu.js; the name of the page and of its pictures: public/share/<id>.jpg (tools/make_previews.py cuts
//          it from the front page's), public/front/<id>.webp (behind the menu while the campus loads)
//   at     the time of day it starts at, as on the front page
//   alt    what the picture shows
// An id must not be the name of a file or folder in public/: the host would serve that.
export const SITE = 'https://campus.proto.boston';
const END = 'Walk around in your browser: a low-poly campus with trams, a river and doors that open. A free fan project.';

export const SHARE = [
  { id: 'packards', name: 'Packard\'s Corner', at: 'morning', text: `The west end of the map, where the trams bend with the avenue. ${END}`, alt: 'A tram taking the bend at Packard\'s Corner in the early light' },
  { id: 'babcock', name: 'Babcock Street', at: 'morning', text: `The arena, the running track and the two tall dormitories. ${END}`, alt: 'The tram stop at Babcock Street in the morning' },
  { id: 'amory', name: 'Amory Street', at: 'midday', text: `Old car showrooms on the avenue, on the way to the bridge. ${END}`, alt: 'The old car showrooms on the avenue at noon' },
  { id: 'bu-central', name: 'BU Central', at: 'midday', text: `The chapel, its plaza and the lawn above the river. ${END}`, alt: 'The chapel and its plaza in the afternoon, with students at the tables' },
  { id: 'bu-east', name: 'BU East', at: 'evening', text: `The stack of books, the three towers and the row houses. ${END}`, alt: 'The tower that looks like a stack of books, in low sun' },
  { id: 'blandford', name: 'Blandford Street', at: 'evening', text: `The green dome and the river landing. ${END}`, alt: 'The river from the landing at sunset' },
  { id: 'kenmore', name: 'Kenmore Square', at: 'night', text: `The east end of the walk, with its long glass canopy. ${END}`, alt: 'Kenmore Square at night, with the lit glass canopy' },
];
