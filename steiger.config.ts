import { defineConfig } from 'steiger'
import fsd from '@feature-sliced/steiger-plugin'

// Controlla le regole di Feature-Sliced Design su src/ (npm run lint:fsd).
export default defineConfig([
  ...fsd.configs.recommended,
  {
    // I test possono entrare negli interni di una slice: helper condivisi e vi.mock del file preciso.
    ignores: ['**/__tests__/**'],
  },
])
