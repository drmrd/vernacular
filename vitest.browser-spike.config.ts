import { defineConfig } from 'vitest/config'
import { playwright } from '@vitest/browser-playwright'

// Throwaway config for the #502 spike's real-browser corroboration run only.
// Not part of the committed test config; run manually and discard.
export default defineConfig({
  test: {
    include: ['editor/plan/live-readout-performance-browser.spike.test.ts'],
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      instances: [{ browser: 'chromium' }],
    },
  },
})
