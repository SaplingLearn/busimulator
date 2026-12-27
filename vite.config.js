import { defineConfig } from 'vite';
import world from './tools/vite-world.mjs';

export default defineConfig({ plugins: [world()], worker: { format: 'es' }, optimizeDeps: { include: ['three/src/extras/lib/earcut.js'] } }); // (only a worker asks for it: found late, the page would load twice)
