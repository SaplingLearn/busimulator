// A turn for the page between the modules before this one in src/main.js and those after it: what stands at their top level (tables,
// colours, the shape of the land) takes 50 ms together, 200 on a slow machine, and the menu is on the screen already.
await new Promise((ok) => setTimeout(ok));
