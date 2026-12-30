import { describe, expect, it } from 'vitest'
import { builtinCladdingPatterns } from '../registries/claddings'
import { builtinFloorPatterns } from '../registries/floor-patterns'
import { builtinInteriorWallCoverings } from '../registries/interior-wall-coverings'
import { builtinRoofingPatterns } from '../registries/roofing'
import { builtinSurfacePatterns, type SurfacePattern } from '../registries/surface-patterns'
import { FIELD, LINE } from './pattern-raster-test-support'
import { rasterPatternSwatch, type PatternSwatchSize } from './pattern-swatch'
import { lineColumnsInRow } from './pattern-swatch-test-support'

const SIZE: PatternSwatchSize = { width: 192, height: 128 }

// Outside this share of line pixels, a swatch reads as a plain color or as noise.
const LEAST_LINE_SHARE = 0.02
const MOST_LINE_SHARE = 0.4

const TWO_COLOR_PATTERNS = Object.values(builtinSurfacePatterns.entries).filter(
  (entry) => entry.colors.length > 1,
)

function lineShare({ motif, colors }: SurfacePattern): number {
  const picture = rasterPatternSwatch(motif, colors, SIZE)
  const linePixels = Array.from(
    { length: picture.height },
    (_, row) => lineColumnsInRow(picture, row, colors[1]).length,
  ).reduce((sum, count) => sum + count, 0)
  return linePixels / (picture.width * picture.height)
}

describe('rasterPatternSwatch of each built-in pattern', () => {
  it.each(TWO_COLOR_PATTERNS.map((entry) => [entry.id, entry] as const))(
    'draws %s with enough line to be seen and enough field to be told apart',
    (_, entry) => {
      const share = lineShare(entry)

      expect(share).toBeGreaterThanOrEqual(LEAST_LINE_SHARE)
      expect(share).toBeLessThanOrEqual(MOST_LINE_SHARE)
    },
  )

  it.each([
    ['floor', builtinFloorPatterns],
    ['roofing', builtinRoofingPatterns],
    ['cladding', builtinCladdingPatterns],
    ['interior wall', builtinInteriorWallCoverings],
  ])('draws no two %s patterns alike in the same two colors', (_, family) => {
    const entries = Object.values(family.entries)
    const pictures = entries.map((entry) =>
      rasterPatternSwatch(entry.motif, [FIELD, LINE], SIZE).pixels.join(),
    )

    expect(new Set(pictures).size).toBe(entries.length)
  })
})
