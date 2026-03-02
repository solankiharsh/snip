import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Development proxy target - HTTP is only used for local development
// In production, the frontend is served by the Go backend (same origin)
const DEV_PROXY_TARGET = 'http://localhost:8085';

export default defineConfig({
  plugins: [react()],
  base: '/', // Base path for production builds
  server: {
    port: 3000,
    // Proxy configuration is ONLY used during local development (npm run dev)
    // In production builds, the frontend uses relative URLs (same origin)
    proxy: {
      '/api': {
        target: DEV_PROXY_TARGET,
        changeOrigin: true
      }
    }
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    // Ensure assets are referenced correctly
    rollupOptions: {
      output: {
        assetFileNames: 'assets/[name].[hash][extname]',
        chunkFileNames: 'assets/[name].[hash].js',
        entryFileNames: 'assets/[name].[hash].js',
      }
    }
  }
})

