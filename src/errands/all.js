// The errands of the campus, in the order the passport lists them. What a file holds: docs/happenings.md, "Errands".
import coffee from './coffee.js';
import dog from './dog-lost.js';
import book from './book.js';
import trumpet from './trumpet.js';
import posters from './posters.js';
import sample from './sample.js';
import keys from './keys.js';
import firstDay from './first-day.js';

/** id, title and blurb are what the book shows; the rest is for src/errands/index.js. */
export const ERRANDS = [coffee, dog, book, trumpet, posters, sample, keys, firstDay];
