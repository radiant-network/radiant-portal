import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';

// https://vite.dev/config/
export default defineConfig({
  resolve: {
    alias: {
      '@assets': path.resolve(import.meta.dirname, `../themes/${process.env.THEME}/assets`),
      '@styles/tailwind.css': path.resolve(import.meta.dirname, `../themes/tailwind.base.css`),
      '@styles': path.resolve(import.meta.dirname, `../themes/${process.env.THEME}`),
      '@translations': path.resolve(import.meta.dirname, '../translations'),
    },
  },
  plugins: [react(), tailwindcss()],
});
