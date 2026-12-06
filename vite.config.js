import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const port = Number(process.env.APP_PORT) || 5173;

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port, host: true },
  preview: { port, host: true },
});
