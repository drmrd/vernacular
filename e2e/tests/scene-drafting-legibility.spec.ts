import { test, expect, type Locator, type Page } from '@playwright/test'
import { srgbToOkLab, type Srgb } from '../../core'
import { CODE_RANGE, samplePatchPixels, type SamplePatch } from './canvas-patch'
import {
  DEFAULT_VIEW_EAST_WALL,
  DEFAULT_VIEW_SOUTH_WALL,
  logReading,
  settledHarnessCanvas,
  squareRegion,
} from './scene-helpers'

// The drafting legibility gate (spec 6.9, row "Drafting legibility"). In drafting the key light
// is what tells one wall face from the next: the south exterior face takes it and the east
// exterior face does not, so the east face, in the same frame, is the probe with the key off.
// The gate reads both faces in OKLab lightness in two harness states with no realistic
// environment, which render the drafting look with the edge overlay drawn: the shell painted the
// matte daylight white, and the shell painted Charcoal, the darkest shipped paint. Both bounds
// are absolute.
//
// Every pixel of each region is read, never a patch mean: a mean can hide one darker triple by
// the corner. A code triple counts once it holds at least 1 percent of its region.
//
// It renders through the deterministic scene harness on the WebGL 2 backend, so it runs on darwin
// Metal and on the linux SwiftShader lane and self-skips only where no WebGL 2 context can be
// created. It commits no screenshot, so no baseline moves with it.

// The canonical harness states this gate renders, each with no realistic environment.
const WHITE_QUERY = '&paint=daylight-white'
const CHARCOAL_QUERY = '&paint=drafting-charcoal'

// The side of each square of the strip beside the south-east corner, in frame pixels.
const CORNER_STRIP_SQUARE_PX = 8

/**
 * The strip of the south exterior face beside the south-east corner: x 167..174, y 145..168, as
 * three 8 px squares stacked down the face. When the key light runs short the face turns darkest
 * here first. Measured on the drafting frame with the edge overlay drawn: the corner line runs
 * from x 182 at y 140 to x 178 at y 172, so the strip keeps at least 4 px from it.
 * `DEFAULT_VIEW_SOUTH_WALL` stops at x 166, 12 px short of the corner, so the strip is named here.
 */
const SOUTH_CORNER_STRIP = [145, 153, 161].map((y) => squareRegion(167, y, CORNER_STRIP_SQUARE_PX))

// The south face the Charcoal state reads: the shared square and the strip beside the corner.
const CHARCOAL_SOUTH_FACE = [DEFAULT_VIEW_SOUTH_WALL, ...SOUTH_CORNER_STRIP]

// The share of a region's pixels a code triple must hold to count.
const MIN_TRIPLE_SHARE = 0.01

/**
 * The least OKLab lightness the darkest triple of the lit south face may read above the
 * brightest triple of the unlit east face. Half the OKLab just-noticeable difference of 0.02,
 * because the two faces share an edge and the eye compares them side by side.
 *
 * Measured on 2026-12-05 on the development Mac (macOS, Apple Metal, WebGL 2 harness, 320x240
 * frame) at key light level 0.75, with the edge overlay drawn:
 *
 *   white: south (239,239,239) L 0.9521, east (231,231,231) L 0.9280, step 0.0242
 *   Charcoal: south (31,27,20) L 0.22431 on the shared square and the corner strip, east
 *   (27,23,16) L 0.20691, step 0.01739; with every channel of the south triple one code
 *   darker, 0.01308
 *   Linux: not yet read
 *
 * Five captures came back identical, each region one triple, so the noise band is 0. The margin
 * is 0.0142 on white and 0.00739 on Charcoal, which keeps 0.00308 with one code taken off. At
 * level 0.70 the Charcoal strip read (31,26,19) and the step with one code off 0.00999, which is
 * why the key light sits at 0.75.
 */
const MIN_CORNER_LIGHTNESS_STEP = 0.01

/**
 * The least OKLab lightness either white face may read: one just-noticeable difference (0.02)
 * under the white east face, which the key light does not reach (0.9280).
 *
 * Measured on 2026-12-05 on the development Mac (macOS, Apple Metal, WebGL 2 harness, 320x240
 * frame) at key light level 0.75, with the edge overlay drawn:
 *
 *   south (239,239,239) L 0.9521, margin 0.0441
 *   east (231,231,231) L 0.9280, margin 0.0200
 *   Linux: not yet read
 *
 * Five captures came back identical, so the noise band is 0.
 */
const MIN_WHITE_FACE_LIGHTNESS = 0.908

// The code triples of a region that each hold at least MIN_TRIPLE_SHARE of its pixels.
async function regionTriples(
  page: Page,
  canvas: Locator,
  squares: readonly SamplePatch[],
): Promise<Srgb[]> {
  const pixels: Srgb[] = []
  for (const square of squares) pixels.push(...(await samplePatchPixels(page, canvas, square)))
  const counts = new Map<string, { color: Srgb; count: number }>()
  for (const color of pixels) {
    const key = `${color.r},${color.g},${color.b}`
    const entry = counts.get(key) ?? { color, count: 0 }
    entry.count += 1
    counts.set(key, entry)
  }
  return [...counts.values()]
    .filter(({ count }) => count / pixels.length >= MIN_TRIPLE_SHARE)
    .map(({ color }) => color)
}

function lightness(color: Srgb): number {
  return srgbToOkLab(color).L
}

function darkestLightness(triples: readonly Srgb[]): number {
  return Math.min(...triples.map(lightness))
}

function brightestLightness(triples: readonly Srgb[]): number {
  return Math.max(...triples.map(lightness))
}

// A list of code triples as display codes, such as "(31,27,20) (27,23,16)", for the readings.
function tripleCodes(triples: readonly Srgb[]): string {
  const code = (channel: number): number => Math.round(channel * CODE_RANGE)
  return triples.map(({ r, g, b }) => `(${code(r)},${code(g)},${code(b)})`).join(' ')
}

// The color one display code darker on every channel, to read how much room a step has left.
function oneCodeDarker(color: Srgb): Srgb {
  const step = 1 / CODE_RANGE
  return {
    r: Math.max(0, color.r - step),
    g: Math.max(0, color.g - step),
    b: Math.max(0, color.b - step),
  }
}

test.describe('Drafting legibility gate', () => {
  test('the white face the key light reaches reads lighter than the one it misses, and both read white', async ({
    page,
  }) => {
    const canvas = await settledHarnessCanvas(page, WHITE_QUERY)

    const south = await regionTriples(page, canvas, [DEFAULT_VIEW_SOUTH_WALL])
    const east = await regionTriples(page, canvas, [DEFAULT_VIEW_EAST_WALL])
    const southL = darkestLightness(south)
    const eastL = brightestLightness(east)
    const faintestL = Math.min(southL, darkestLightness(east))
    const step = southL - eastL
    logReading('white south face triples', tripleCodes(south))
    logReading('white east face triples', tripleCodes(east))
    logReading('white south face L', southL.toFixed(4))
    logReading('white east face L', eastL.toFixed(4))
    logReading('white corner step', step.toFixed(4))

    expect(
      step,
      `white south face L ${southL.toFixed(4)} against east face L ${eastL.toFixed(4)}: step ` +
        `${step.toFixed(4)} is under ${MIN_CORNER_LIGHTNESS_STEP}, so the key light no longer ` +
        `separates the two faces at their corner`,
    ).toBeGreaterThanOrEqual(MIN_CORNER_LIGHTNESS_STEP)
    expect(
      faintestL,
      `a white face reads L ${faintestL.toFixed(4)}, under ${MIN_WHITE_FACE_LIGHTNESS}, so ` +
        `white paint reads grey in drafting`,
    ).toBeGreaterThanOrEqual(MIN_WHITE_FACE_LIGHTNESS)
  })

  test('the darkest paint keeps a visible step between the lit and unlit faces at the corner', async ({
    page,
  }) => {
    const canvas = await settledHarnessCanvas(page, CHARCOAL_QUERY)

    const south = await regionTriples(page, canvas, CHARCOAL_SOUTH_FACE)
    const east = await regionTriples(page, canvas, [DEFAULT_VIEW_EAST_WALL])
    const southL = darkestLightness(south)
    const eastL = brightestLightness(east)
    const step = southL - eastL
    const spareStep = darkestLightness(south.map(oneCodeDarker)) - eastL
    logReading('charcoal south face triples', tripleCodes(south))
    logReading('charcoal east face triples', tripleCodes(east))
    logReading('charcoal south face darkest L', southL.toFixed(5))
    logReading('charcoal east face brightest L', eastL.toFixed(5))
    logReading('charcoal corner step', step.toFixed(5))
    logReading('charcoal corner step one code darker', spareStep.toFixed(5))

    expect(
      step,
      `Charcoal south face darkest L ${southL.toFixed(5)} against east face brightest L ` +
        `${eastL.toFixed(5)}: step ${step.toFixed(5)} is under ${MIN_CORNER_LIGHTNESS_STEP}, so ` +
        `the darkest paint loses its corner in drafting`,
    ).toBeGreaterThanOrEqual(MIN_CORNER_LIGHTNESS_STEP)
  })
})
