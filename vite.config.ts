import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { readFileSync } from 'fs'

const pkg = JSON.parse(readFileSync('./package.json', 'utf8'));

export default defineConfig({
  base: '/app/',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  // Use the same CPU-only runtime for Kokoro and our worker. The WebGPU
  // backend produced corrupt audio on RDNA 4. Keep the runtime opt-in.
  resolve: {
    alias: [{ find: /^onnxruntime-web$/, replacement: 'onnxruntime-web/wasm' }],
  },
  worker: {
    format: 'es',
  },
  optimizeDeps: {
    exclude: ['kokoro-js'],
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webp,woff2}', 'characters/manifest.json'],
        // Do NOT precache the character art (~148MB of emotion PNGs + sprite
        // sheets). Precaching forced every device to download all of it on
        // first load. It's now fetched on demand and kept via the CacheFirst
        // runtime rule below.
        globIgnores: [
          // A missing trial file must never block offline installation of the board.
          '**/symbols/pilot-v1/**',
          '**/tts.worker-*.js',
          '**/kokoroWorker-*.js',
          '**/*.wasm',
          '**/*.onnx',
          '**/characters/**/*.{png,webp,jpg,jpeg,svg}',
        ],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        runtimeCaching: [
          {
            // verifyPilot also writes and checks this cache if the first page
            // hasn't yet been claimed by the worker. Bump the path with the art.
            urlPattern: /\/symbols\/pilot-v1\/[^/]+\.(webp|md)$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'freevoice-pictures-pilot-v1',
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // Install the optional speech engine only after a device requests
            // it. Model data stays under kokoro-js cache management.
            urlPattern: /\/assets\/(tts\.worker-.*\.js|ort-wasm-.*\.wasm)$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'voice-engine',
              expiration: { maxEntries: 4 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // Character art: downloaded only when shown, then cached for offline.
            urlPattern: /\/characters\/.*\.(?:png|webp|jpe?g)$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'character-art',
              expiration: { maxEntries: 800, maxAgeSeconds: 60 * 60 * 24 * 90 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'google-fonts-cache',
              expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'gstatic-fonts-cache',
              expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: /^https:\/\/static\.arasaac\.org\/pictograms\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'arasaac-symbols',
              expiration: { maxEntries: 2000, maxAgeSeconds: 60 * 60 * 24 * 90 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: /^https:\/\/api\.arasaac\.org\/.*/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'arasaac-api',
              expiration: { maxEntries: 500, maxAgeSeconds: 60 * 60 * 24 },
              cacheableResponse: { statuses: [0, 200] },
              networkTimeoutSeconds: 5,
            },
          },
          // Kokoro model files — DO NOT cache with Workbox.
          // kokoro-js uses its own Cache API / IndexedDB internally.
          // Workbox CacheFirst was intercepting downloads and breaking
          // progress reporting (stuck at 0%).
        ],
        navigateFallback: '/app/index.html',
        navigateFallbackDenylist: [/^\/api\//, /^\/admin\//, /^\/terms/],
        skipWaiting: false,
        clientsClaim: true,
      },
      manifest: false,
      devOptions: {
        enabled: false,
      },
    }),
  ],
  build: {
    sourcemap: false,
    target: ['es2020', 'safari15', 'chrome110'],
    outDir: 'dist/app',
  },
  server: {
    port: 5174,
  },
})
