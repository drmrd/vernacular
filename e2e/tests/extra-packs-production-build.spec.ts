import { test, expect } from '@playwright/test'

import { webFontsSettled } from './journeys/support'

// A tiny synthetic pack manifest in format 2, valid on its own, so that a build that did honor
// the parameter would list the model below.
const SAMPLE_EXTRA_FOLDER = 'sample-extra-1.0.0'
const SAMPLE_EXTRA_MODEL_NAME = 'Sample extra stool'
const SAMPLE_EXTRA_MANIFEST = {
  packId: 'sample-extra',
  version: '1.0.0',
  formatVersion: 2,
  license: 'CC-BY-4.0',
  attribution: 'Sample Authors',
  eras: ['unknown'],
  styles: [],
  categories: ['FFE.seating'],
  assets: [
    {
      contentHash: 'a'.repeat(64),
      byteLength: 18,
      name: SAMPLE_EXTRA_MODEL_NAME,
      kind: 'furniture',
      mediaType: 'model/gltf-binary',
      license: 'CC-BY-4.0',
      attribution: 'Sample Authors',
      copyright: 'Copyright 2026 Sample Authors',
      eras: ['unknown'],
      styles: [],
      categories: ['FFE.seating'],
      dimensions: { width: 800, depth: 400, height: 900 },
    },
  ],
}

test('a production build ignores the packs parameter', async ({ page }) => {
  const extraPackRequests: string[] = []
  await page.route(`**/packs/${SAMPLE_EXTRA_FOLDER}/**`, async (route) => {
    extraPackRequests.push(route.request().url())
    await route.fulfill({ json: SAMPLE_EXTRA_MANIFEST })
  })

  await page.goto(`/?packs=${SAMPLE_EXTRA_FOLDER}`)
  await webFontsSettled(page)
  await page.getByRole('button', { name: 'Library', exact: true }).click()

  // The registry resolves every source together, so the starter chair appearing means any
  // extra-pack request would already have been made.
  await expect(page.getByRole('button', { name: 'Example chair' })).toBeVisible()

  await expect(page.getByRole('button', { name: SAMPLE_EXTRA_MODEL_NAME })).toHaveCount(0)
  expect(extraPackRequests).toEqual([])
})
