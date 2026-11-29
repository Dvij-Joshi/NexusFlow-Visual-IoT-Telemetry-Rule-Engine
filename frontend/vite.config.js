import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

// https://vitejs.dev/config/
export default defineConfig({
  resolve: { alias: { 'nexusflow-nodes': fileURLToPath(new URL('../nodes/index.js', import.meta.url)) } },
  optimizeDeps: { include: ['nexusflow-nodes'] },
  build: {
    commonjsOptions: { include: [/node_modules/, /[\\/]nodes[\\/]/] },
    rollupOptions: { input: ['index.html', 'studio/index.html'] },
  },
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/phone': 'http://localhost:5000',
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
      '/socket.io': {
        target: 'http://localhost:5000',
        ws: true,
      },
    },
  },
});
