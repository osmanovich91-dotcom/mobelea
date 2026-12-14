import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    // Wide browser support (older phones in Egypt): Safari 14+, Chrome 87+.
    target: ['es2020', 'safari14', 'chrome87', 'firefox78', 'edge88'],
    rolldownOptions: {
      output: {
        // Long-lived vendor chunks so app deploys don't invalidate cached libraries.
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/ },
            { name: 'supabase', test: /node_modules[\\/]@supabase[\\/]/ },
            { name: 'icons', test: /node_modules[\\/]lucide-react[\\/]/ },
          ],
        },
      },
    },
  },
});
