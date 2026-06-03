import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // Web deploy lives under adhsupport.de/app/; the Capacitor (iOS) build serves from
  // the bundle root, so CAP_BUILD switches the base to '/'.
  base: process.env.CAP_BUILD ? '/' : '/app/',
  // In the Capacitor build the PWA plugin is off, so stub its virtual register module.
  resolve: process.env.CAP_BUILD ? {
    alias: { 'virtual:pwa-register/react': fileURLToPath(new URL('./src/core/pwa-stub.js', import.meta.url)) },
  } : undefined,
  build: {
    sourcemap: false,
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/react-dom') || id.includes('node_modules/react/') || id.includes('node_modules/react-router')) {
            return 'vendor-react';
          }
          if (id.includes('node_modules/@supabase')) {
            return 'vendor-supabase';
          }
          if (id.includes('node_modules/zustand') || id.includes('node_modules/dexie')) {
            return 'vendor-state';
          }
        },
      },
    },
  },
  server: {
    proxy: {
      '/api/claude': {
        target: 'http://localhost:5070',
        changeOrigin: true,
      },
    },
  },
  plugins: [
    react(),
    // No service worker in the Capacitor (native) build — the app is bundled, and a SW
    // would reintroduce the stale-cache-on-update problem inside the webview.
    ...(process.env.CAP_BUILD ? [] : [VitePWA({
      registerType: 'prompt',
      includeAssets: [],
      manifest: {
        name: 'FLOW COCKPIT',
        short_name: 'FlowCockpit',
        description: 'Dein Gehirn. Dein Cockpit. Typ-adaptives ADHS-Management mit KI-Coach.',
        lang: 'de',
        theme_color: '#4A4A6A',
        background_color: '#0A0C11',
        display: 'standalone',
        start_url: '/app/',
        icons: [
          { src: 'icons/icon-192.svg', sizes: '192x192', type: 'image/svg+xml' },
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.svg', sizes: '512x512', type: 'image/svg+xml' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        globIgnores: ['**/pdf.worker*', '**/pdf-*'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: { cacheName: 'google-fonts-cache', expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 } },
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: 'CacheFirst',
            options: { cacheName: 'gstatic-fonts-cache', expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 } },
          },
        ],
      },
    })]),
  ],
})
