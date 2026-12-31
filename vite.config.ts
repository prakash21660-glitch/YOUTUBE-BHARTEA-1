import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'manifest.webmanifest',
          'favicon.ico',
          'favicon-48x48.png',
          'favicon-96x96.png',
          'icon.svg',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
          'og-image.png',
        ],
        manifest: false,
        workbox: {
          mode: 'production',
          globPatterns: ['**/*.{js,css,html,ico,png,svg,webp,json,webmanifest}'],
          globIgnores: [
            '**/pdfjs/**',
            '**/pdf.worker*',
            '**/vendor-pdfjs*',
            '**/AdminPanel-*',
            '**/PopupAdminManager-*',
            '**/BharteaAdminManager-*',
            '**/AdminAccessModal-*',
          ],
          maximumFileSizeToCacheInBytes: 2 * 1024 * 1024,
          clientsClaim: true,
          skipWaiting: true,
          cleanupOutdatedCaches: true,
          navigateFallback: 'index.html',
          navigateFallbackDenylist: [/^\/api\//],
          runtimeCaching: [
            {
              urlPattern: ({ url }) =>
                url.origin === self.location.origin &&
                (url.pathname.startsWith('/pdfjs/') ||
                  /\/assets\/(?:pdf\.worker|vendor-pdfjs)/i.test(url.pathname)),
              handler: 'CacheFirst',
              options: {
                cacheName: 'bhartea-pdfjs-cache',
                expiration: {
                  maxEntries: 40,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: ({ url }) =>
                url.origin === self.location.origin &&
                /\/assets\/(?:AdminPanel|PopupAdminManager|BharteaAdminManager|AdminAccessModal)-/i.test(
                  url.pathname
                ),
              handler: 'CacheFirst',
              options: {
                cacheName: 'bhartea-admin-cache',
                expiration: {
                  maxEntries: 12,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/(?:img\.youtube\.com|i\.ytimg\.com)\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'bhartea-thumbnails-cache',
                expiration: {
                  maxEntries: 600,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: ({ request, url }) =>
                request.destination === 'image' &&
                /^https?:$/i.test(url.protocol) &&
                url.origin !== self.location.origin,
              handler: 'CacheFirst',
              options: {
                cacheName: 'bhartea-ext-images-cache',
                expiration: {
                  maxEntries: 600,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: ({ url }) => {
                if (!/^https?:$/i.test(url.protocol) || url.origin === self.location.origin) {
                  return false;
                }
                const host = url.hostname.toLowerCase();
                if (
                  host.includes('youtube.com') ||
                  host.includes('youtube-nocookie.com') ||
                  host.includes('youtu.be') ||
                  host.includes('vimeo.com') ||
                  host.includes('dailymotion.com') ||
                  host.includes('firestore.googleapis.com') ||
                  host.includes('firebase')
                ) {
                  return false;
                }
                return /\.(?:pdf|mp4|webm|mov|m4v|gif|avif|webp|svg|png|jpe?g)(?:$|\?)/i.test(
                  url.pathname + url.search
                );
              },
              handler: 'CacheFirst',
              options: {
                cacheName: 'bhartea-ext-media-cache',
                expiration: {
                  maxEntries: 250,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.(?:googleapis|gstatic)\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'bhartea-fonts-cache',
                expiration: {
                  maxEntries: 30,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/(?:www\.)?(?:youtube\.com|youtube-nocookie\.com)\/.*/i,
              handler: 'NetworkOnly',
            },
          ],
        },
        devOptions: {
          enabled: false,
        },
      }),
    ],
    build: {
      target: 'es2020',
      minify: true,
      cssMinify: true,
      sourcemap: false,
      assetsInlineLimit: 4096,
      reportCompressedSize: true,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (id.includes('firebase')) return 'vendor-firebase';
            if (id.includes('pdfjs-dist')) return 'vendor-pdfjs';
            if (id.includes('motion')) return 'vendor-motion';
            if (id.includes('lucide-react')) return 'vendor-icons';
            if (id.includes('react-dom') || id.includes('/react/')) return 'vendor-react';
            return undefined;
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
