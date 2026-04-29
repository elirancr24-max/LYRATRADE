import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      strategies: 'generateSW',
      manifest: false,
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/api/chat/history'),
            handler: 'CacheFirst' as const,
            options: { cacheName: 'chat-history', expiration: { maxEntries: 10, maxAgeSeconds: 86400 } },
          },
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/api/'),
            handler: 'NetworkFirst' as const,
            options: { cacheName: 'api-cache', networkTimeoutSeconds: 5 },
          },
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/assets/'),
            handler: 'CacheFirst' as const,
            options: { cacheName: 'assets', expiration: { maxEntries: 100, maxAgeSeconds: 604800 } },
          },
        ],
      },
    }),
  ],
  // Dev server on port 5173 with API proxy to the backend (port 3002).
  // Use this during development for hot reload. See README for details.
  server: {
    port: Number(process.env.PORT) || 54660,
    strictPort: false,
    proxy: {
      '/api': 'http://localhost:3002',
    },
  },
  build: {
    outDir: '../dist/ui',
    emptyOutDir: true,
  },
})
