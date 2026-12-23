import { defineConfig } from 'vite';
import world from './tools/vite-world.mjs';

export default defineConfig({ plugins: [world()], worker: { format: 'es' } });
