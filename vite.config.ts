/// <reference types="vitest" />
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const rootDir = fileURLToPath(new URL('.', import.meta.url))

// Mirrors excludeGlobs in scripts/coverage/coverage-policy.mjs, which this composite
// TypeScript project cannot import.
const coveragePolicy = JSON.parse(
  readFileSync(resolve(rootDir, 'coverage-policy.json'), 'utf8'),
) as {
  testHelperPatterns: string[]
  exclusions: { file: string }[]
}
const coverageExclude = [
  '**/*.test.{ts,tsx}',
  '**/*.stories.tsx',
  ...coveragePolicy.testHelperPatterns,
  ...coveragePolicy.exclusions.map((entry) => entry.file),
]

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(rootDir, 'index.html'),
        serviceWorker: resolve(rootDir, 'src/service-worker.ts'),
      },
      output: {
        // Emit the worker at a stable root path (/service-worker.js) so its scope
        // covers the whole app; hash every other entry as usual.
        entryFileNames: (chunk) =>
          chunk.name === 'serviceWorker' ? 'service-worker.js' : 'assets/[name]-[hash].js',
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/setupTests.ts'],
    exclude: ['node_modules', 'dist', '.idea', '.git', '.cache', 'e2e/**', '.claude/**'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      include: [
        'src/**/*.{ts,tsx}',
        'core/**/*.{ts,tsx}',
        'storage/**/*.{ts,tsx}',
        'session/**/*.{ts,tsx}',
        'engine/**/*.{ts,tsx}',
        'bridge/**/*.{ts,tsx}',
        'editor/**/*.{ts,tsx}',
        'app/**/*.{ts,tsx}',
      ],
      exclude: coverageExclude,
    },
  },
})
