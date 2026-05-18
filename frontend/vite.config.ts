import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: '/CartCompare/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Cart Compare',
        short_name: 'CartCompare',
        description: 'Compare grocery prices across quick commerce apps',
        theme_color: '#10b981',
        background_color: '#111827',
        display: 'standalone',
        start_url: '/CartCompare/',
        icons: [
          { src: '/CartCompare/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/CartCompare/icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      workbox: {
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/.*\.onrender\.com\/.*/,
            handler: 'NetworkFirst',
            options: { cacheName: 'api-cache', networkTimeoutSeconds: 25 },
          },
        ],
      },
    }),
  ],
})
