// What is still known of a shape once its arrays are let go (src/let-go.js). Plain node:  node tools/test_let_go.mjs
import * as THREE from 'three';
import { letGo, watchUploads } from '../src/let-go.js';
let failures = 0; const check = (ok, label) => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}`); if (!ok) failures++; };
watchUploads();
const flat = new THREE.PlaneGeometry(40, 60, 100, 100).rotateX(-Math.PI / 2), root = new THREE.Group(), mesh = new THREE.Mesh(flat), small = new THREE.Mesh(new THREE.BoxGeometry());
root.add(mesh, small);
flat.boundingBox = flat.boundingSphere = null;
check(letGo(root) > 100_000, 'a large fixed shape is let go');
for (const a of [...Object.values(flat.attributes), flat.index]) a.onUploadCallback(); // the graphics card has it
check(flat.attributes.position.array.length === 0 && flat.attributes.position.count > 0, 'its corners are gone, their number is not');
if (!flat.boundingBox) flat.computeBoundingBox(); // as src/daynight.js asks, to know whether it is too flat to throw a shadow
const b = flat.boundingBox; check(b.max.y - b.min.y < 0.35 && b.max.x - b.min.x === 40, 'its box is still right');
check(Math.abs(flat.boundingSphere?.radius - Math.hypot(20, 30)) < 0.01, 'so is its ball');
let again = true; try { for (const a of [...Object.values(flat.attributes), flat.index]) a.onUploadCallback(); } catch (e) { again = false; }
check(again, 'sent once more, by a picture between lost graphics and the new start of the page, it does no harm');
check(small.geometry.attributes.position.array.length > 0, 'a small one keeps its corners');
console.log(failures ? `${failures} failed` : 'let go: all good'); process.exit(failures ? 1 : 0);
