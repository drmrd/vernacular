import { test, expect, type Locator, type Page } from '@playwright/test'
import { HARNESS_TILED_IMAGE_TINT_HEX } from '../../app/harness-paint'
import {
  colorFromOkLab,
  srgbToOkLab,
  withinColorTolerance,
  perceptualDistance,
  type Color,
} from '../../core'
import { sampleCanvasColor } from './canvas-patch'
import { sampleTextureEntry, serveSampleTextures } from './image-texture-samples'
import { logReading, settledHarnessCanvas, squareRegion } from './scene-helpers'

// Image textures in the scene harness. The harness paints tiled-image finishes from its `paint`
// query parameter (`tiled-image:<role>:<asset reference>,...`), and the specs answer the starter
// pack's manifest and asset requests with sample textures (see image-texture-samples.ts), so a
// production build draws them without anything added to public/.
//
// The screenshots are pixel-approximate, but tighter than the other harness baselines: at their
// threshold of 0.35 a red brick passes for a blue one, so this spec allows a per-pixel threshold
// of 0.1 and 1 percent of differing pixels. The close exterior shot makes each brick course
// about 27 px high, so a wrong tile size moves every joint.

const EXTERIOR_SCENE = '&scene=image-textures'
const EXTERIOR_CLOSE_SCENE = '&scene=image-textures-exterior-close'
const INTERIOR_SCENE = '&scene=image-textures-interior'
const paintQuery = (scene: string, ...entries: string[]): string =>
  `${scene}&paint=tiled-image:${entries.join(',')}`
// The exterior side of the four walls painted a solid matte of the given six hex digits.
const solidExteriorQuery = (scene: string, hexDigits: string): string =>
  `${scene}&paint=exterior:${hexDigits}`

// The color the course sample shows from afar: the mean, in linear light as a minified texture
// is, of its bricks (#a8553c) and their dark joints (#2e2a28). It is written out rather than
// computed from the sample, so a change to the sample's colors fails the gate.
const COURSE_MEAN_HEX_DIGITS = 'a1523a'

const SCREENSHOT_THRESHOLD = 0.1
const SCREENSHOT_MAX_DIFF_PIXEL_RATIO = 0.01
const HARNESS_GATE = 'the image textures gate'

// The surface textures settle after the first lit frame; under several local workers on one GPU
// that takes longer than the default 5 s expect limit.
const TEXTURES_SETTLED_TIMEOUT_MS = 20_000

// How far, in OKLab, the wall of a texture that cannot load may sit from a matte solid of its
// tint. The fallback draws with the matte finish, so the two read the same to within noise.
const FAILED_TEXTURE_TOLERANCE = 0.01

/**
 * The east exterior face of the `image-textures` scene seen from the harness's default camera,
 * clear of the face's edges: x 216..227, y 146..157. The face spans about y 134..170 at x 222,
 * so the square keeps at least 12 px from the top and bottom edges.
 */
const EXTERIOR_WALL_PATCH = squareRegion(216, 146, 12)

async function wallPatchColor(page: Page, canvas: Locator): Promise<Color> {
  return colorFromOkLab(srgbToOkLab(await sampleCanvasColor(page, canvas, EXTERIOR_WALL_PATCH)))
}

// The OKLab distance of a wall patch from a reference, printed as a reading.
function distanceReading(label: string, sample: Color, reference: Color): string {
  const distance = perceptualDistance(sample, reference).toFixed(4)
  logReading(label, distance)
  return distance
}

async function settledTextureCanvas(
  page: Page,
  query: string,
  status: 'ready' | 'failed',
): Promise<Locator> {
  const canvas = await settledHarnessCanvas(page, query, HARNESS_GATE)
  await expect(page.getByTestId('scene-harness')).toHaveAttribute('data-surface-textures', status, {
    timeout: TEXTURES_SETTLED_TIMEOUT_MS,
  })
  return canvas
}

test.describe('Image textures in the scene harness', () => {
  test('an exterior face draws its bricks in their lit color', async ({ page }) => {
    await serveSampleTextures(page)
    const texturedCanvas = await settledTextureCanvas(
      page,
      paintQuery(EXTERIOR_SCENE, sampleTextureEntry('exterior', 'course')),
      'ready',
    )
    await expect(texturedCanvas).toHaveScreenshot('image-textures-exterior.png', {
      threshold: SCREENSHOT_THRESHOLD,
      maxDiffPixelRatio: SCREENSHOT_MAX_DIFF_PIXEL_RATIO,
    })
    const textured = await wallPatchColor(page, texturedCanvas)
    const unpainted = await wallPatchColor(
      page,
      await settledHarnessCanvas(page, EXTERIOR_SCENE, HARNESS_GATE),
    )
    const brickQuery = solidExteriorQuery(EXTERIOR_SCENE, COURSE_MEAN_HEX_DIGITS)
    const brick = await wallPatchColor(
      page,
      await settledHarnessCanvas(page, brickQuery, HARNESS_GATE),
    )

    const fromUnpainted = distanceReading(
      'textured wall from the unpainted wall',
      textured,
      unpainted,
    )
    const fromBrick = distanceReading(
      'textured wall from a solid of the brick color',
      textured,
      brick,
    )
    expect(
      withinColorTolerance(textured, unpainted),
      `the textured wall patch is ${fromUnpainted} from the unpainted wall in OKLab`,
    ).toBe(false)
    expect(
      withinColorTolerance(textured, brick),
      `the textured wall patch is ${fromBrick} from a solid of the bricks' mean color in OKLab`,
    ).toBe(true)
  })

  test('an exterior face draws courses at tile size', async ({ page }) => {
    await serveSampleTextures(page)
    const canvas = await settledTextureCanvas(
      page,
      paintQuery(EXTERIOR_CLOSE_SCENE, sampleTextureEntry('exterior', 'course')),
      'ready',
    )

    await expect(canvas).toHaveScreenshot('image-textures-exterior-close.png', {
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
    const failed = await wallPatchColor(page, failedCanvas)
    const unpainted = await wallPatchColor(
      page,
      await settledHarnessCanvas(page, EXTERIOR_SCENE, HARNESS_GATE),
    )
    const tintQuery = solidExteriorQuery(EXTERIOR_SCENE, HARNESS_TILED_IMAGE_TINT_HEX.slice(1))
    const tint = await wallPatchColor(
      page,
      await settledHarnessCanvas(page, tintQuery, HARNESS_GATE),
    )

    const fromTint = distanceReading('failed texture wall from a solid of the tint', failed, tint)
    const fromUnpainted = distanceReading(
      'failed texture wall from the unpainted wall',
      failed,
      unpainted,
    )
    expect(
      withinColorTolerance(failed, tint, FAILED_TEXTURE_TOLERANCE),
      `the wall patch of a texture that cannot load is ${fromTint} from a solid of the tint in OKLab`,
    ).toBe(true)
    expect(
      withinColorTolerance(failed, unpainted),
      `the wall patch of a texture that cannot load is ${fromUnpainted} from the unpainted wall ` +
        'in OKLab, so the finish looks ignored',
    ).toBe(false)
  })
})
