import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages project site (repo "BenchBake") — served under /BenchBake/.
// Change `base` here (one line) if the host or repo name ever changes.
export default defineConfig({
  base: '/BenchBake/',
  plugins: [react()],
});
