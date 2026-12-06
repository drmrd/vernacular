import { test, expect, type Locator, type Page } from '@playwright/test'
import { colorFromOkLab, srgbToOkLab, withinColorTolerance, perceptualDistance } from '../../core'
import { sampleCanvasColor } from './canvas-patch'
import { sampleTextureEntry, serveSampleTextures } from './image-texture-samples'
import { logReading, settledHarnessCanvas, squareRegion } from './scene-helpers'

// Image textures in the scene harness. The harness paints tiled-image finishes from its `paint`
// query parameter (`tiled-image:<role>:<asset reference>,...`), and the specs answer the starter
// pack's manifest and asset requests with sample textures (see image-texture-samples.ts), so a
// production build draws them without anything added to public/.
//
// Like the other harness baselines, the screenshots are pixel-approximate: the threshold and the
// different-pixel ratio absorb graphics-driver variation (see scene-visual-regression.spec.ts).

const EXTERIOR_SCENE = '&scene=image-textures'
const INTERIOR_SCENE = '&scene=image-textures-interior'
const paintQuery = (scene: string, ...entries: string[]): string =>
  `${scene}&paint=tiled-image:${entries.join(',')}`

const SCREENSHOT_THRESHOLD = 0.35
const SCREENSHOT_MAX_DIFF_PIXEL_RATIO = 0.05

// The surface textures settle after the first lit frame; under several local workers on one GPU
// that takes longer than the default 5 s expect limit.
const TEXTURES_SETTLED_TIMEOUT_MS = 20_000

/**
 * The east exterior face of the `image-textures` scene seen from the harness's default camera,
 * clear of the face's edges: x 216..227, y 146..157. The face spans about y 134..170 at x 222,
 * so the square keeps at least 12 px from the top and bottom edges.
 */
const EXTERIOR_WALL_PATCH = squareRegion(216, 146, 12)

async function settledTextureCanvas(
  page: Page,
  query: string,
  status: 'ready' | 'failed',
): Promise<Locator> {
  const canvas = await settledHarnessCanvas(page, query, 'the image textures gate')
  await expect(page.getByTestId('scene-harness')).toHaveAttribute('data-surface-textures', status, {
    timeout: TEXTURES_SETTLED_TIMEOUT_MS,
  })
  return canvas
}

test.describe('Image textures in the scene harness', () => {
  test('an exterior face draws courses at tile size', async ({ page }) => {
    await serveSampleTextures(page)
    const canvas = await settledTextureCanvas(
      page,
      paintQuery(EXTERIOR_SCENE, sampleTextureEntry('exterior', 'course')),
      'ready',
    )

    await expect(canvas).toHaveScreenshot('image-textures-exterior.png', {
      threshold: SCREENSHOT_THRESHOLD,
      maxDiffPixelRatio: SCREENSHOT_MAX_DIFF_PIXEL_RATIO,
    })
  })

  test('a floor and a ceiling draw their tiles', async ({ page }) => {
    await serveSampleTextures(page)
    const canvas = await settledTextureCanvas(
      page,
      paintQuery(
        INTERIOR_SCENE,
        sampleTextureEntry('floor', 'strip'),
        sampleTextureEntry('ceiling', 'plain'),
      ),
      'ready',
    )

    await expect(canvas).toHaveScreenshot('image-textures-interior.png', {
      threshold: SCREENSHOT_THRESHOLD,
      maxDiffPixelRatio: SCREENSHOT_MAX_DIFF_PIXEL_RATIO,
    })
  })

  test('a texture that cannot load shows the tint', async ({ page }) => {
    await serveSampleTextures(page, ['course'])
    const failedCanvas = await settledTextureCanvas(
      page,
      paintQuery(EXTERIOR_SCENE, sampleTextureEntry('exterior', 'course')),
      'failed',
    )
    const failed = await sampleCanvasColor(page, failedCanvas, EXTERIOR_WALL_PATCH)

    const unpaintedCanvas = await settledHarnessCanvas(
      page,
      EXTERIOR_SCENE,
      'the image textures gate',
    )
    const unpainted = await sampleCanvasColor(page, unpaintedCanvas, EXTERIOR_WALL_PATCH)

    const failedColor = colorFromOkLab(srgbToOkLab(failed))
    const unpaintedColor = colorFromOkLab(srgbToOkLab(unpainted))
    const distance = perceptualDistance(failedColor, unpaintedColor)
    logReading('failed texture wall patch distance from the unpainted wall', distance.toFixed(4))
    expect(
      withinColorTolerance(failedColor, unpaintedColor),
      `the wall patch of a texture that cannot load is ${distance.toFixed(4)} from the unpainted ` +
        'wall in OKLab, so the face does not show the tint',
    ).toBe(true)
  })
})
