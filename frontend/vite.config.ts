/// <reference types="vitest" />
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const launchSettingsPath = fileURLToPath(
  new URL('../backend/src/Properties/launchSettings.json', import.meta.url),
);

function readBackendOrigin(): string {
  if (!existsSync(launchSettingsPath)) return '';
  const { profiles } = JSON.parse(readFileSync(launchSettingsPath, 'utf8'));
  return new URL(profiles.Backend.applicationUrl).origin;
}

const backendOrigin = readBackendOrigin();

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
        target: backendOrigin,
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
      VITE_API_URL: `${backendOrigin}/api/v1/cv`,
    },
  },
});
