import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// base relativo: funziona sia su GitHub Pages (/bmad-ui/) sia in locale
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { chunkSizeWarningLimit: 800 },
  test: { environment: 'node' },
})
