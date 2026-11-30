import { alphaTab } from '@coderline/alphatab-vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [
    react(),
    // Copies alphaTab's fonts and sets up its workers; alphaTab itself is lazy-loaded.
    alphaTab(),
    // Installable and offline (FND-4). A new version waits until the app is on
    // Home outside a session (see src/app/updates.ts), so it never reloads mid-session.
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Practice Brain',
        short_name: 'Practice',
        description: 'A practice notebook for guitar: library, sessions and progress.',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#eef0ea',
        theme_color: '#eef0ea',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
      },
      workbox: {
        // sf3: alphaTab's sound font, so playback works offline too.
        globPatterns: ['**/*.{js,css,html,svg,png,woff,woff2,sf3}'],
        navigateFallback: 'index.html',
      },
    }),
  ],
  test: {
    name: 'web',
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['./src/test/setup.ts'],
  },
});
