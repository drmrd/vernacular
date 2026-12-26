import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import { playwright } from '@vitest/browser-playwright'
import { storybookTest } from '@storybook/addon-vitest/vitest-plugin'
import viteConfig from './vite.config'

const rootDir = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig({
  test: {
    // Vitest reads coverage only from the root config, so reuse the block from vite.config.ts.
    coverage: viteConfig.test?.coverage ?? {},
    projects: [
      {
        extends: './vite.config.ts',
        // Vitest appends this to the exclude list of vite.config.ts. The files need a real
        // browser, and the storage-browser project runs them.
        test: {
          name: 'unit',
          exclude: ['**/*.browser.test.ts'],
          // Coverage and a busy machine slow a test that mounts the whole plan past the default of
          // 5 seconds. The green proof gives its tests the same time.
          testTimeout: 30_000,
        },
      },
      {
        extends: './vite.config.ts',
        test: {
          name: 'storage-browser',
          include: ['**/*.browser.test.ts'],
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [{ browser: 'chromium' }],
          },
        },
      },
      {
        extends: './vite.config.ts',
        plugins: [storybookTest({ configDir: join(rootDir, '.storybook') })],
        test: {
          name: 'storybook',
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [{ browser: 'chromium' }],
          },
          // Storybook 10.3+ (@storybook/addon-vitest) auto-applies the preview and
          // a11y annotations to the browser project, so no setupFiles entry is needed.
        },
      },
    ],
  },
})
