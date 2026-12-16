import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Dev server configuration for multi-laptop LAN testing.
 *
 *   host: true   -> listen on 0.0.0.0, so http://<LAN-IP>:5173 works from any
 *                   other laptop on the same Wi-Fi.
 *   proxy        -> /api and /ws are forwarded to the backend on this machine,
 *                   which keeps the browser on a single origin (no CORS, and
 *                   the WebSocket URL is derived from the page's own host).
 *
 * No IP address is hard-coded anywhere: the browser talks to whatever host the
 * user typed, and Vite forwards it locally to port 8000.
 */
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    strictPort: true,
    open: false,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/ws': {
        target: 'ws://127.0.0.1:8000',
        ws: true,
        changeOrigin: true,
      },
    },
  },
  preview: {
    host: true,
    port: 5173,
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
  },
});
