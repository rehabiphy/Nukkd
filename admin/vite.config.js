import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Served at https://admin.nukkd.rehabiphy.com/, where nginx also forwards /api/
// to the backend, so the panel calls the API on its own host.
// `npm run dev` forwards /api to a local backend; set API_TARGET to use the
// live server instead, e.g. API_TARGET=https://api.nukkd.rehabiphy.com npm run dev
export default defineConfig({
  base: '/',
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: process.env.API_TARGET || 'http://localhost:5000', changeOrigin: true },
    },
  },
});
