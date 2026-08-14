import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test, expect, type Page, type Locator } from '@playwright/test'
import {
  COLOR_ACCURACY_SWATCHES,
  colorFromHex,
  contrastRatio,
  formatHex,
  relativeLuminance,
  type NamedColor,
  type Srgb,
} from '../../core'
import { sampleCanvasColor } from './scene-helpers'

/*
 * Phase-1 feasibility spike for the Arris migration epic (#500), issue #503: does
 * one luminance-adaptive "cased mark" token (a thin keyline in the opposing tone,
 * design language section 5) hold a 3:1 contrast ratio over any ground it might be
 * drawn across?
 *
 * Throwaway per docs/plans/2026-07-08-arris-migration.md (Phase 1 spikes run
 * outside the red-green-blue cycle) and not wired into the shipped app. Arris has
 * no shipped components yet (Phase 1 precedes Phase 2's token set), so there is no
 * real cursor badge, snap glyph, walk reticle, or projected 3D mark to drive. This
 * spike instead prototypes the CASING ALGORITHM the design language describes and
 * measures it against real rendered/sampled grounds representative of what each of
 * those four consumers actually crosses:
 *   - the cursor badge and snap glyphs cross the 2D plan canvas: user finish
 *     colors and a raster underlay (ground sets A and C below).
 *   - the walk reticle and projected 3D marks cross rendered, lit 3D surfaces
 *     (ground sets A and B: a painted, lit floor, and real varied-luminance
 *     patches from a real daylit render).
 *
 * The two casing candidates per appearance are the language's own named palette
 * (spec section 5); the algorithm invents no new colors (refusal 1 in section 14):
 *   light appearance: Rag Vellum #F7F6F2 (light-mode canvas) vs Japanned Iron
 *     #23272B (light-mode ink)
 *   dark appearance: bone-white #E9E7E1 (dark-mode derived text) vs Blued Steel
 *     #16202C (dark-mode canvas)
 * For a given ground, the adaptive algorithm picks whichever of the two casing
 * tones contrasts more against that ground (measured via the same WCAG
 * contrastRatio function palette-contrast.test.ts already gates the shipped
 * chrome with), and this spike asserts that choice clears 3:1.
 */

const REFERENCE_SCENE = 'color-accuracy'
const FLOOR_SAMPLE_CENTER = { x: 0.5, y: 0.5 }
const CASED_MARK_CONTRAST_FLOOR = 3

interface CasingPair {
  appearance: 'light' | 'dark'
  light: string
  dark: string
}

const CASING_PAIRS: readonly CasingPair[] = [
  { appearance: 'light', light: '#F7F6F2', dark: '#23272B' }, // Rag Vellum / Japanned Iron
  { appearance: 'dark', light: '#E9E7E1', dark: '#16202C' }, // bone-white / Blued Steel
]

/** The luminance-adaptive choice: whichever casing tone contrasts more against the ground. */
function casingFor(groundHex: string, pair: CasingPair): { hex: string; ratio: number } {
  const lightRatio = contrastRatio(pair.light, groundHex)
  const darkRatio = contrastRatio(pair.dark, groundHex)
  return lightRatio >= darkRatio
    ? { hex: pair.light, ratio: lightRatio }
    : { hex: pair.dark, ratio: darkRatio }
}

interface Ground {
  label: string
  hex: string
}

const results: { ground: string; appearance: string; casing: string; ratio: number }[] = []

function recordAndAssert(ground: Ground, pair: CasingPair): void {
  const { hex: casingHex, ratio } = casingFor(ground.hex, pair)
  results.push({ ground: ground.label, appearance: pair.appearance, casing: casingHex, ratio })
  expect(
    ratio,
    `${ground.label} (${ground.hex}) under ${pair.appearance} appearance: casing ${casingHex} measured ${ratio.toFixed(2)}:1, below the ${CASED_MARK_CONTRAST_FLOOR}:1 floor`,
  ).toBeGreaterThanOrEqual(CASED_MARK_CONTRAST_FLOOR)
}

async function gotoHarnessScene(page: Page, params: string): Promise<Locator> {
  await page.goto(`/?fixture=scene-harness&${params}`)
  const harness = page.getByTestId('scene-harness')
  const canvas = harness.locator('canvas')
  await expect(canvas).toBeVisible()
  const hasWebGl2 = await page.evaluate(() => {
    const probe = document.createElement('canvas')
    return probe.getContext('webgl2') !== null
  })
  test.skip(!hasWebGl2, 'No WebGL 2 context on this runner; the cased-mark spike self-skips here.')
  await expect(harness).toHaveAttribute('data-harness-ready', 'true')
  return canvas
}

/** Samples a 3x3 grid of fractional points across the canvas, returning the srgb at each. */
async function sampleGrid(page: Page, canvas: Locator): Promise<Srgb[]> {
  const fractions = [0.2, 0.5, 0.8]
  const samples: Srgb[] = []
  for (const y of fractions) {
    for (const x of fractions) {
      samples.push(await sampleCanvasColor(page, canvas, { x, y }))
    }
  }
  return samples
}

function brightestAndDimmest(samples: Srgb[]): { bright: Srgb; dim: Srgb } {
  const withLuminance = samples.map((srgb) => ({ srgb, luminance: relativeLuminance(srgb) }))
  withLuminance.sort((a, b) => a.luminance - b.luminance)
  const dim = withLuminance[0]!.srgb
  const bright = withLuminance[withLuminance.length - 1]!.srgb
  return { bright, dim }
}

// A modest corpus scan (76KB) used as a real "busy" raster-underlay ground: real
// paper tone and real ink linework in one image, the hard case a cased mark drawn
// over a traced underlay has to hold against.
const UNDERLAY_IMAGE_PATH = join(
  process.cwd(),
  'resources/floor-plans/11-us-grant-house-italianate-first-floor-plan/us-grant-house-italianate-first-floor-plan.jpg',
)

async function sampleUnderlayGrid(page: Page): Promise<Srgb[]> {
  const buffer = readFileSync(UNDERLAY_IMAGE_PATH)
  const dataUrl = `data:image/jpeg;base64,${buffer.toString('base64')}`
  return page.evaluate(async (url) => {
    const image = new Image()
    image.src = url
    await image.decode()
    const surface = document.createElement('canvas')
    surface.width = image.width
    surface.height = image.height
    const context = surface.getContext('2d')
    if (context === null) throw new Error('no 2d context for the underlay sample surface')
    context.drawImage(image, 0, 0)
    const fractions = [0.2, 0.5, 0.8]
    const patch = 24
    const out: { r: number; g: number; b: number }[] = []
    for (const fy of fractions) {
      for (const fx of fractions) {
        const originX = Math.round(image.width * fx - patch / 2)
        const originY = Math.round(image.height * fy - patch / 2)
        const { data } = context.getImageData(originX, originY, patch, patch)
        let r = 0
        let g = 0
        let b = 0
        for (let i = 0; i < data.length; i += 4) {
          r += data[i]
          g += data[i + 1]
          b += data[i + 2]
        }
        const pixels = data.length / 4
        out.push({ r: r / pixels / 255, g: g / pixels / 255, b: b / pixels / 255 })
      }
    }
    return out
  }, dataUrl)
}

test.describe('Spike 3 (issue #503): the luminance-adaptive cased mark over real grounds', () => {
  test('holds 3:1 against a spread of user finish colors (painted, lit floor)', async ({
    page,
  }) => {
    const extraSwatches: readonly NamedColor[] = [
      { name: 'Near-white finish', color: colorFromHex('#f5f4ef') },
      { name: 'Near-black finish', color: colorFromHex('#141414') },
    ]
    const swatches = [...COLOR_ACCURACY_SWATCHES, ...extraSwatches]

    for (const swatch of swatches) {
      const hex = swatch.color.srgbHex.slice(1)
      const canvas = await gotoHarnessScene(page, `scene=${REFERENCE_SCENE}&paint=${hex}`)
      const sampled = await sampleCanvasColor(page, canvas, FLOOR_SAMPLE_CENTER)
      const ground: Ground = { label: `finish: ${swatch.name}`, hex: formatHex(sampled) }
      for (const pair of CASING_PAIRS) recordAndAssert(ground, pair)
    }
  })

  test('holds 3:1 against real varied-luminance patches from a daylit render', async ({ page }) => {
    const canvas = await gotoHarnessScene(page, 'scene=window-light')
    const samples = await sampleGrid(page, canvas)
    const { bright, dim } = brightestAndDimmest(samples)
    const grounds: Ground[] = [
      { label: 'lit surface: brightest sampled patch (window-light)', hex: formatHex(bright) },
      { label: 'lit surface: dimmest sampled patch (window-light)', hex: formatHex(dim) },
    ]
    for (const ground of grounds) {
      for (const pair of CASING_PAIRS) recordAndAssert(ground, pair)
    }
  })

  test('holds 3:1 against a real raster underlay (paper and ink linework)', async ({ page }) => {
    // No app needed for this ground: sampling a real scanned image directly.
    await page.goto('about:blank')
    const samples = await sampleUnderlayGrid(page)
    const { bright, dim } = brightestAndDimmest(samples)
    const grounds: Ground[] = [
      { label: 'underlay: paper (brightest sampled patch)', hex: formatHex(bright) },
      { label: 'underlay: ink linework (darkest sampled patch)', hex: formatHex(dim) },
    ]
    for (const ground of grounds) {
      for (const pair of CASING_PAIRS) recordAndAssert(ground, pair)
    }
  })

  test('holds 3:1 across an exhaustive sweep of ground luminance (proof, not sampling)', () => {
    // contrastRatio depends only on relativeLuminance, which is hue-blind: for this
    // algorithm, a ground's color matters only through its luminance, so a fine
    // sweep of neutral grays across the full 0..1 range is exhaustive over every
    // possible ground BY LUMINANCE, not just a spot sample. Any real color sharing
    // a swept gray's luminance would score identically. This closes the gap the
    // sampled grounds above cannot: proof that no ground luminance anywhere falls
    // below the floor, not just that the sampled points did not.
    const STEPS = 2000
    for (const pair of CASING_PAIRS) {
      let worst = { channel: 0, ratio: Number.POSITIVE_INFINITY }
      for (let i = 0; i <= STEPS; i += 1) {
        const channel = i / STEPS
        const groundHex = formatHex({ r: channel, g: channel, b: channel })
        const { ratio } = casingFor(groundHex, pair)
        if (ratio < worst.ratio) worst = { channel, ratio }
      }
      results.push({
        ground: `analytical worst case (gray sweep, ${STEPS + 1} steps)`,
        appearance: pair.appearance,
        casing: '(crossover point)',
        ratio: worst.ratio,
      })
      expect(
        worst.ratio,
        `${pair.appearance} appearance: worst-case gray ground at channel ${worst.channel.toFixed(4)} measures ${worst.ratio.toFixed(3)}:1, below the ${CASED_MARK_CONTRAST_FLOOR}:1 floor`,
      ).toBeGreaterThanOrEqual(CASED_MARK_CONTRAST_FLOOR)
    }
  })

  test.afterAll(() => {
    const rows = results
      .map(
        (r) =>
          `  ${r.ground.padEnd(48)} ${r.appearance.padEnd(6)} casing=${r.casing} ratio=${r.ratio.toFixed(2)}:1`,
      )
      .join('\n')
    // eslint-disable-next-line no-console -- the spike's evidence is this printed report
    console.log(`\n=== Spike 3 (#503): cased mark contrast over sampled grounds ===\n${rows}\n`)
  })
})
