import { alphaTab } from '@coderline/alphatab-vite';
import react from '@vitejs/plugin-react';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import type { Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

/**
 * NOT-10: serves pdf.js's standard fonts at /pdfjs/standard_fonts/ (dev) and
 * copies them into the build, so PDFs that use the base 14 fonts without
 * embedding them still draw their text, offline too.
 */
function pdfjsStandardFonts(): Plugin {
  const require = createRequire(import.meta.url);
  const dir = join(dirname(require.resolve('pdfjs-dist/package.json')), 'standard_fonts');
  const prefix = '/pdfjs/standard_fonts/';
  const files = readdirSync(dir).filter((f) => /\.(pfb|ttf)$/.test(f));
  return {
    name: 'pdfjs-standard-fonts',
    configureServer(server) {
      server.middlewares.use(prefix, (req, res, next) => {
        const name = (req.url ?? '').replace(/^\//, '').split('?')[0] ?? '';
        if (!files.includes(name)) return next();
        res.setHeader('Content-Type', 'application/octet-stream');
        res.end(readFileSync(join(dir, name)));
      });
    },
    generateBundle() {
      for (const name of files) {
        this.emitFile({
          type: 'asset',
          fileName: `pdfjs/standard_fonts/${name}`,
          source: readFileSync(join(dir, name)),
        });
      }
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    // Copies alphaTab's fonts and sets up its workers; alphaTab itself is lazy-loaded.
    alphaTab(),
    pdfjsStandardFonts(),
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
        // mjs, pfb, ttf: pdf.js's worker and standard fonts, so PDFs open offline (NOT-10).
        globPatterns: ['**/*.{js,mjs,css,html,svg,png,woff,woff2,sf3,pfb,ttf}'],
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
