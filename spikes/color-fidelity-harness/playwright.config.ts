import { defineConfig, devices } from '@playwright/test'

// Playwright config for the color-fidelity comparison harness (Phase 1,
// Spike 5 of docs/plans/2026-07-08-arris-migration.md, issue #504). Kept
// separate from the repo's root playwright.config.ts (testDir e2e/tests) so
// this harness never runs as part of the default `pnpm e2e` suite; it is a
// tool the owner re-runs on demand, not a CI gate.
//
// Mirrors the root config's scene-webgl project: on the development Mac,
// selects the Apple Metal ANGLE backend so WebGL 2 renders on the real GPU,
// matching the fidelity a person actually sees, rather than the SwiftShader
// software rasterizer CI falls back to. See playwright.config.ts for the
// platform rationale; duplicated here rather than imported because this
// config's testDir and webServer cwd differ from the root config's.
const SCENE_WEBGL_LAUNCH_ARGS =
  process.platform === 'darwin'
    ? [
        '--enable-unsafe-webgpu',
        '--use-angle=metal',
        '--use-gpu-in-tests',
        '--ignore-gpu-blocklist',
      ]
    : []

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
    {
      name: 'scene-webgl',
      use: {
        ...devices['Desktop Chrome'],
        channel: 'chromium',
        launchOptions: { args: SCENE_WEBGL_LAUNCH_ARGS },
      },
    },
  ],
  webServer: {
    command: 'pnpm preview --port 4173 --strictPort',
    url: baseURL,
    reuseExistingServer: true,
    timeout: 60_000,
    cwd: '../..',
  },
})
