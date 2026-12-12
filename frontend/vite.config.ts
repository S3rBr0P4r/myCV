/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import launchSettings from '../backend/src/Properties/launchSettings.json';

const backendUrl = new URL(launchSettings.profiles.Backend.applicationUrl).origin;

export default defineConfig({
  root: 'src',
  envDir: '..',
  plugins: [react()],
  build: {
    outDir: '../dist',
    sourcemap: false,
    emptyOutDir: true,
  },
  server: {
    proxy: {
      '/api': {
        target: backendUrl,
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: 'happy-dom',
    globals: true,
    include: ['../tests/**/*.{test,spec}.?(c|m)[jt]s?(x)'],
    setupFiles: ['../tests/test-setup.ts'],
    css: true,
    env: {
      VITE_API_URL: `${backendUrl}/api/v1/cv`,
    },
  },
});
