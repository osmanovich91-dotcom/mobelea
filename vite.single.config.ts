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
    target: 'es2022',
    assetsInlineLimit: 100_000_000,
    cssCodeSplit: false,
    rolldownOptions: { output: { codeSplitting: false } },
  },
});
