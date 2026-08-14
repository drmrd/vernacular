import { defineConfig, devices } from '@playwright/test'

// Minimal Playwright config for the chord-deliverability audit (Phase 1,
// Spike 4 of docs/plans/2026-07-08-arris-migration.md, issue #498). Kept
// separate from the repo's root playwright.config.ts (whose testDir is
// e2e/tests) so this one-off audit never runs as part of the default `pnpm
// e2e` suite. Run it with:
//
//   pnpm exec playwright test --config=spikes/keyboard-chord-deliverability/playwright.config.ts
//
// It reuses the same preview server the main config uses (build once with
// `pnpm build`, then this config starts or reuses `pnpm preview` on 4173).

const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:4173'

export default defineConfig({
  testDir: '.',
  fullyParallel: false,
  timeout: 60_000,
  reporter: 'list',
  use: {
    baseURL,
    trace: 'off',
    screenshot: 'off',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  webServer: {
    command: 'pnpm preview --port 4173 --strictPort',
    url: baseURL,
    reuseExistingServer: true,
    timeout: 60_000,
    cwd: '../..',
  },
})
