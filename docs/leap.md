# Jumping, and over what is low

Space, on foot: a small hop, or over the bench, the railing, the hedge that is ahead. A button for thumbs (`src/touch.js`), the left one of the four on a pad (`src/gamepad.js`).
`src/leap.js` has all of it, `HOP` and `VAULT` the numbers; the poses are `poseHop` and `poseVault` in `src/character.js`.

**The hop** (44 cm, 0.56 s; 24 cm in rooms) is only drawn. Walls, kerbs and floors meet him where his feet would stand, so it opens no way that was shut, and a run goes on at its speed.

**The vault** is one movement along a line that is looked at as a whole when Space is pressed:

- something 0.28 to 1.15 m high is at most 0.75 m ahead (1.7 m for who runs), 1.5 m from front to back at the most; if the straight way does not go, up to 35 degrees beside it;
- nothing stands over it, nobody is in the way or behind it; who runs comes down up to 2.4 m on, and goes on as fast as he came;
- the ground behind it is as high as here (45 cm lower, 30 higher at most), and there is room to walk on: 40 squares of half a metre. A bed between a hedge and a house is no place to land.

Never over what is there to keep people out (`never` in `src/leap.js`): the fences of the trolley line, the river, the parkway's rails, the banks before the College of Communication, whose depth
`src/land.js` does not know. Something new of that kind goes in there. What is taller than 1.15 m stops him by itself.

Not out of a seat, in a car, on a bike, in the air, or where the line at the foot of the screen gives Space another meaning. Who can fly still takes off with Space twice. In rooms he only hops.
Nobody but the player jumps.

Test: `node tools/test_leap.mjs` (`-v`: names what goes wrong).
