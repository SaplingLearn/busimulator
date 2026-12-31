// The finest parts of the walls (src/buildings-close.js) and of the street (src/streets.js): 14 of the 55 MB of a first visit, and
// drawn a few tens of metres far. Nobody waits for them. What stops a player, and what is seen from afar, is not among them.
//
//   const fine = createCloseLater({ buildings, systems, culling, camera, setReach })
//   fine.ask()            all that is needed has come or is on its way: now these two, at the lowest priority
//   await fine.inTime()   before the pictures behind the loading screen: what has come by now is taken in, and the player finds
//                         everything there from the first moment
//   fine.goOn()           after them: the rest is taken in as it comes, whether the player still reads the menu or walks already.
//                         It comes out of the walls and the ground around the player, the nearest first, as it does when walking on
//
// A part: { ask(): Promise, what it needs has come; arrive(): Promise<CloseTier | null>, it is in the scene }.
// A file that never comes is no fault: walls and streets stay as they look from afar.
import { setBreath } from './baked.js';

const RUSH = 5; // ms a picture, once somebody plays, for what a jump brings near (CLOSE.rushMs)
const picture = () => new Promise((ok) => { requestAnimationFrame(() => setTimeout(ok)); });

export function createCloseLater({ buildings, systems, culling, camera, setReach }) {
  const jobs = [];
  async function takeIn(job, late) {
    job.taken = true;
    const tier = await job.part.arrive(); if (!tier) return;
    culling.manage(tier); setReach(); // (how far it is drawn)
    if (job.part === systems.streets) systems.streetFurniture?.connect(systems.streets);
    if (late) { tier.last.setFromMatrixPosition(camera.matrixWorld); tier.tune.rushMs = RUSH; } // no jump: a little at each picture
  }
  return {
    ask() {
      for (const part of [buildings.fine, systems.streets]) if (part) {
        const job = { part, here: false, taken: false }; jobs.push(job);
        job.file = part.ask().catch(() => null).then(() => { job.here = true; });
      }
    },
    async inTime() { for (const job of jobs) if (job.here) await takeIn(job, false); },
    async goOn() {
      const left = jobs.filter((job) => !job.taken); if (!left.length) return;
      setBreath(picture); // (where a browser has no worker for it the page reads the file, in small pieces between the pictures)
      await Promise.allSettled(left.map(async (job) => { await job.file; await takeIn(job, true); }));
      setBreath(null);
    },
  };
}
