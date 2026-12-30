import { test, expect, type Page } from '@playwright/test'
import { settledHarnessCanvas } from './scene-helpers'

// The materials of a porch deck and of its flights of steps, in the scene harness. The deck, the
// steps, and their walls cover few pixels of the frame, and the standing tolerance of the harness
// passes a house with a piece of this size gone, so these captures take the strict tolerance that
// the pieces of a house have.
const PORCH_PIECE_TOLERANCE = { threshold: 0.1, maxDiffPixels: 20 }

async function capturePorch(page: Page, scene: string): Promise<void> {
  const canvas = await settledHarnessCanvas(page, `&scene=${scene}`, 'scene harness')
  await expect(canvas).toHaveScreenshot(`scene-${scene}-webgl.png`, PORCH_PIECE_TOLERANCE)
}

test.describe('Three-dimensional porch materials baseline', () => {
  // The stoop of `porch-stoop` with a masonry deck, a masonry flight, and a wood flight on the side
  // that the camera sees.
  test('renders a masonry stoop with a masonry flight and a wood flight to a stable canvas', async ({
    page,
  }) => {
    await capturePorch(page, 'porch-mixed-materials')
  })

  // A stone deck with a flight between sloped cheek walls on its front and one between level cheek
  // walls on the side that the camera sees.
  test('renders a stone deck with two stone flights and their cheek walls to a stable canvas', async ({
    page,
  }) => {
    await capturePorch(page, 'porch-stone-steps')
  })
})
