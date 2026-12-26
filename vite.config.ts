import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

/** The published page may only talk to its own address, so photos have nowhere to go. */
const csp: Plugin = {
  name: 'csp',
  apply: 'build',
  transformIndexHtml: () => [{
    tag: 'meta',
    injectTo: 'head-prepend',
    attrs: {
      'http-equiv': 'Content-Security-Policy',
      content: [
        "default-src 'self'", "script-src 'self' 'wasm-unsafe-eval'", "style-src 'self' 'unsafe-inline'",
        "img-src 'self' blob: data:", "connect-src 'self'", "worker-src 'self' blob:", "form-action 'none'", "base-uri 'self'",
      ].join('; '),
    },
  }],
};

export default defineConfig({
  base: './',
  worker: { format: 'es' },
  build: { target: 'safari16.4', chunkSizeWarningLimit: 900 },
  test: { include: ['tests/**/*.test.ts'] },
  plugins: [
    react(),
    csp,
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icons/*'],
      workbox: {
        globPatterns: ['**/*.{js,mjs,css,html,woff2,wasm,onnx,svg,png}'],
        maximumFileSizeToCacheInBytes: 20 * 1024 * 1024,
        cleanupOutdatedCaches: true,
      },
      manifest: {
        id: './',
        name: 'Flatlay',
        short_name: 'Flatlay',
        description: 'Plan outfits by laying your clothes out on screen.',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#e4e7e6',
        theme_color: '#e4e7e6',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
} as Parameters<typeof defineConfig>[0]);
