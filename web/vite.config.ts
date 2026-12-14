import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:4000' }
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const moduleId = id.replace(/\\/g, '/');
          if (!moduleId.includes('/node_modules/')) return;

          // React and routing runtime.
          if (
            moduleId.includes('/node_modules/react/') ||
            moduleId.includes('/node_modules/react-dom/') ||
            moduleId.includes('/node_modules/scheduler/') ||
            moduleId.includes('/node_modules/react-router/') ||
            moduleId.includes('/node_modules/react-router-dom/') ||
            moduleId.includes('/node_modules/@remix-run/router/')
          ) {
            return 'react-vendor';
          }

          // Recharts and its charting dependencies.
          if (
            moduleId.includes('/node_modules/recharts/') ||
            moduleId.includes('/node_modules/victory-vendor/') ||
            /\/node_modules\/d3-[^/]+\//.test(moduleId)
          ) {
            return 'charts-vendor';
          }

          // Framer Motion and its runtime dependencies.
          if (
            moduleId.includes('/node_modules/framer-motion/') ||
            moduleId.includes('/node_modules/motion-dom/') ||
            moduleId.includes('/node_modules/motion-utils/')
          ) {
            return 'motion-vendor';
          }
        }
      }
    }
  }
});
