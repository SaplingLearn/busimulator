import { defineConfig } from 'vite';
import world from './tools/vite-world.mjs';
import share from './tools/vite-share.mjs';

export default defineConfig({
  plugins: [world(), share()], worker: { format: 'es' },
  optimizeDeps: { include: ['three/src/extras/lib/earcut.js'] }, // (only a worker asks for it: found late, the page would load twice)
  build: { rollupOptions: { input: { index: 'index.html', about: 'about.html', play: 'play.html' } } }, // the front page, and the game at /play
});
