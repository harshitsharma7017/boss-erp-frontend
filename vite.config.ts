import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';
import { preloadPlugin } from './scripts/preloadPlugin.ts';
import { pureContractPlugin } from './scripts/pureContractPlugin.ts';

// API_PROXY_TARGET points the dev proxy at another API (e.g. a separate e2e stack on its own database).
const apiTarget = process.env.API_PROXY_TARGET ?? 'http://localhost:4000';
// The Capacitor build (npm run build:native) ships its files inside the app: no service worker, no manifest.
const native = process.env.VITE_NATIVE === '1';

export default defineConfig({
  resolve: {
    alias: { '@contract': fileURLToPath(new URL('./src/contract/index.ts', import.meta.url)) },
  },
  plugins: [
    react(),
    preloadPlugin(native),
    pureContractPlugin(),
    !native &&
      VitePWA({
        // The service worker is our own (src/sw.ts) so it can handle push.
        strategies: 'injectManifest',
        srcDir: 'src',
        filename: 'sw.ts',
        registerType: 'autoUpdate',
        includeAssets: [
          'favicon.ico',
          'apple-touch-icon-180x180.png',
          'logo.svg',
          'login-hero.webp',
        ],
        manifest: {
          name: 'BOSS Fitness',
          short_name: 'BOSS Fitness',
          description: 'BOSS Fitness gym app for owners, trainers and members.',
          theme_color: '#0B0A09',
          background_color: '#12100E',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          icons: [
            { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
            { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
            {
              src: 'maskable-icon-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        injectManifest: {
          globPatterns: ['**/*.{js,css,html,svg,png,ico,woff,woff2}'],
        },
      }),
  ],
  server: {
    port: 5173,
    proxy: {
      '/api': apiTarget,
      '/media': apiTarget,
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.mjs'],
    exclude: ['e2e/**', 'node_modules/**'],
    css: { modules: { classNameStrategy: 'non-scoped' } },
  },
});
