// Build config for a single self-contained index.html that opens straight from disk
// (double-click). Used by `npm run build:single`; the normal deploy uses vite.config.ts.
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  base: './',
  define: { 'import.meta.env.VITE_HASH_ROUTER': JSON.stringify('true') },
  build: {
    outDir: 'dist-single',
    // Wide browser support (older phones in Egypt): Safari 14+, Chrome 87+.
    target: ['es2020', 'safari14', 'chrome87', 'firefox78', 'edge88'],
    assetsInlineLimit: 100_000_000,
    cssCodeSplit: false,
    rolldownOptions: { output: { codeSplitting: false } },
  },
});
