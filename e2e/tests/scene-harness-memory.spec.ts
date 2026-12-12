import { test, expect } from '@playwright/test'
import { logReading, settledHarnessCanvas } from './scene-helpers'

// A harness run that revisits its first scene reads the renderer's geometry and texture counts
// at the first scene's ready frame and again after the other scene and the first scene have been
// drawn. Disposing the scene view between the draws must leave both counts where they were, so
// the two readings are equal.

const REVISITS = [
  { name: 'the shell after the furniture', query: '&scene=shell&revisit=furniture' },
  {
    name: 'the image-textures scene after the shell',
    query: '&scene=image-textures&revisit=shell',
  },
]

test.describe('Scene harness revisit memory', () => {
  for (const { name, query } of REVISITS) {
    test(`a revisit of ${name} holds the memory of its first draw`, async ({ page }) => {
      await settledHarnessCanvas(page, query, 'the revisit memory check')
      const harness = page.getByTestId('scene-harness')

      const first = await harness.getAttribute('data-harness-memory-first')
      const after = await harness.getAttribute('data-harness-memory-after')
      logReading(`memory of '${query}' (geometries/textures, first / after)`, `${first} / ${after}`)

      expect(first).not.toBeNull()
      expect(after).toBe(first)
    })
  }
})
