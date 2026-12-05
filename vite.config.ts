import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// base relativo: funziona sia su GitHub Pages (/bmad-ui/) sia in locale
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { chunkSizeWarningLimit: 800 },
  // Nel devcontainer DEV_HOST=0.0.0.0, così la porta pubblicata arriva al dev server
  server: { host: process.env.DEV_HOST || 'localhost' },
  test: { environment: 'node' },
})
