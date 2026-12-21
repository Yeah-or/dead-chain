import { defineConfig } from 'vite';
import { linkCards } from './tools/link-cards.mjs';

// Relative base so the build works from any host or sub-path.
export default defineConfig({
  base: './',
  plugins: [linkCards()],
  build: { chunkSizeWarningLimit: 900 },
});
