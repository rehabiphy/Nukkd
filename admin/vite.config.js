import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Served at https://nukkd.rehabiphy.com/admin/ next to the API at /api/.
// `npm run dev` forwards /api to a local backend; set API_TARGET to use the
// live server instead, e.g. API_TARGET=https://nukkd.rehabiphy.com npm run dev
export default defineConfig({
  base: '/admin/',
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: process.env.API_TARGET || 'http://localhost:5000', changeOrigin: true },
    },
  },
});
