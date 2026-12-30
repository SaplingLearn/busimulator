// The things of the street, one file each. The order is who takes ground first: what records place and what
// needs most room comes before what a rule may put anywhere. See shared.js for what such a file holds.
import * as campus_maps from './campus_maps.js';
import * as bike_docks from './bike_docks.js';
import * as hydrants from './hydrants.js';
import * as letter_boxes from './letter_boxes.js';
import * as compactors from './compactors.js';
import * as litter_baskets from './litter_baskets.js';
import * as bench_iron from './bench_iron.js';
import * as bench_others from './bench_others.js';
import * as rack_ring from './rack_ring.js';
import * as rack_hoop from './rack_hoop.js';
import * as bollards from './bollards.js';
import * as street_cabinets from './street_cabinets.js';
import * as alley_bins from './alley_bins.js';
import * as yard_things from './yard_things.js';
import * as cafe_tables from './cafe_tables.js';
import * as plaza_seats from './plaza_seats.js';
import * as park_seats from './park_seats.js';
import * as scooters from './scooters.js';
import * as lawn_chairs from './lawn_chairs.js';
import * as marsh_benches from './marsh_benches.js';
import * as fingerposts from './fingerposts.js';

export const FURNITURE = [lawn_chairs, marsh_benches, campus_maps, bike_docks, hydrants, letter_boxes, compactors, litter_baskets, bench_iron, bench_others, rack_ring, rack_hoop, bollards, street_cabinets, alley_bins, yard_things, cafe_tables, plaza_seats, park_seats, scooters];
FURNITURE.push(fingerposts); // last: where they stand was worked out with everything else in its place
