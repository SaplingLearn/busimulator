// Sends only the entries in use of a per-instance attribute to the graphics card, not its whole room. No allocation.
const ranges = new WeakMap(); // one range object an attribute, used again and again
/** The first n entries of the attribute have changed. */
export function send(attribute, n) {
  if (!n) return;
  let r = ranges.get(attribute);
  if (!r) ranges.set(attribute, (r = { start: 0, count: 0 }));
  r.count = n * attribute.itemSize;
  attribute.clearUpdateRanges();
  attribute.updateRanges.push(r);
  attribute.needsUpdate = true;
}
