import { test } from '@playwright/test'

import { importCubeFurniture, placeInPlanCenter, waitForLoadedModel } from './furniture-model-steps'
import { settledSceneCanvas } from './scene-helpers'
import { webFontsSettled } from './journeys/support'

// Proves a placed furniture piece swaps its massing box for the real GLB mesh in the live 3D
// preview. Runs only in the GPU `scene-webgl` Playwright project (the config routes
// `scene-*.spec.ts` there, and CI's chromium e2e job ignores that pattern), and self-skips
// without WebGPU, because the live pane renders through the WebGPU backend.

test('a placed user-imported model swaps its box for the real mesh in 3D', async ({ page }) => {
  await page.goto('/?e2e=1')
  await webFontsSettled(page)
  const hasWebGpu = await page.evaluate(() => 'gpu' in navigator)
  test.skip(!hasWebGpu, 'The live 3D preview requires WebGPU; self-skips without navigator.gpu.')

  await placeInPlanCenter(page, await importCubeFurniture(page))

  // Enter the live 3D preview, where the model loads behind the content-hash cache and the
  // reconciler swaps the now-ready piece's massing box for its mesh.
  await settledSceneCanvas(page)
  await waitForLoadedModel(page)
})
