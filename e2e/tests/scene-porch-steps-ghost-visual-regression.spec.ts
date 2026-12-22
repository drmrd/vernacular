import { test, expect } from '@playwright/test'
import { settledHarnessCanvas } from './scene-helpers'

// The ghost of a new flight of porch steps, drawn by the scene harness in a fixed ghost color on
// the wide porch of the porch fixtures. The baselines are hardware-WebGL renders, named with a
// `-webgl` suffix, and as pixel-approximate as those of the other harness scenes: the shape and
// place of the ghost are pinned by the unit tests of the placement.
const GHOST_THRESHOLD = 0.35
const GHOST_MAX_DIFF_PIXEL_RATIO = 0.05

async function captureGhost(page: Parameters<typeof settledHarnessCanvas>[0], scene: string) {
  const canvas = await settledHarnessCanvas(page, `&scene=${scene}`, 'scene harness')
  await expect(canvas).toHaveScreenshot(`scene-${scene}-webgl.png`, {
    threshold: GHOST_THRESHOLD,
    maxDiffPixelRatio: GHOST_MAX_DIFF_PIXEL_RATIO,
  })
}

test.describe('Three-dimensional porch steps ghost baseline', () => {
  // The ghost snapped to an open side shows a solid tint against the porch.
  test('renders the ghost of a flight snapped to an open side of a porch to a stable canvas', async ({
    page,
  }) => {
    await captureGhost(page, 'porch-steps-ghost')
  })

  // The ghost floating off the porch shows where the flight would go with no side in reach.
  test('renders the ghost of a flight floating off a porch to a stable canvas', async ({
    page,
  }) => {
    await captureGhost(page, 'porch-steps-ghost-floating')
  })

  // Under realistic light the ambient occlusion pass runs over the scene, and the ghost must stay
  // a flat tint with no occlusion on it or under it.
  test('renders the ghost of a flight under realistic light to a stable canvas', async ({
    page,
  }) => {
    await captureGhost(page, 'porch-steps-ghost-realistic')
  })
})
