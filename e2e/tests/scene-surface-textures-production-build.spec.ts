import { test, expect } from '@playwright/test'

import { GROUND_GRASS_REFERENCE } from '../../core'
import { webFontsSettled } from './journeys/support'
import { waitForLiveViewReady } from './live-pane'

// A production build never reads the surfaceTextures address parameter. Given a real lawn tile,
// the live view reports that it holds no image textures and says nothing about the parameter.
//
// Like the neighboring live-view specs, it runs in the scene-webgl project (the scene- name
// prefix routes it there) and self-skips in a browser with no navigator.gpu. Where the browser has
// no WebGPU adapter, three draws the pane through its WebGL 2 fallback, which the linux scene job
// exercises.
const LAWN_TILE_ENTRY = `floor:pack:vernacular-starter@1.1.1%23${GROUND_GRASS_REFERENCE.contentHash}`

test('a production build ignores the surfaceTextures parameter', async ({ page }) => {
  const consoleMessages: string[] = []
  page.on('console', (message) => consoleMessages.push(message.text()))

  await page.goto(`/?surfaceTextures=${LAWN_TILE_ENTRY}`)
  await webFontsSettled(page)
  const hasWebGpu = await page.evaluate(() => 'gpu' in navigator)
  test.skip(!hasWebGpu, 'The live 3D preview requires WebGPU; self-skips without navigator.gpu.')

  await page.getByRole('button', { name: '3D view' }).click()
  await waitForLiveViewReady(page)

  await expect(page.locator('[data-surface-textures]')).toHaveAttribute(
    'data-surface-textures',
    'none',
  )
  expect(consoleMessages.filter((text) => text.includes('surfaceTextures'))).toEqual([])
})
