import { describe, expect, it } from 'vitest'
import type { PatternMotif } from './pattern-motif'
import { PATTERN_RASTER_SIZE, rasterPattern, type PatternRaster } from './pattern-raster'
import { seamsLineTest } from './seams-raster'
import {
  BYTES_PER_PIXEL,
  OPAQUE,
  colorBytes,
  indices,
  pixelAt,
  FIELD,
  LINE,
} from './pattern-raster-test-support'

const SEAM_SPACING = 400
const SEAM_WIDTH = 25

// One pixel covers 400 / 256 = 1.5625 mm. Column c samples x = (c + 0.5) * 1.5625 mm.
// The seam covers x in [0, 25) mm, so a column is seam while c + 0.5 < 25 / 1.5625 = 16,
// that is c <= 15: column 15 samples x = 24.21875 mm, column 16 samples x = 25.78125 mm.
const LAST_SEAM_COLUMN = 15
const FIRST_FIELD_COLUMN = 16

const MOTIF: PatternMotif = { kind: 'seams', seamSpacing: SEAM_SPACING, seamWidth: SEAM_WIDTH }

function rowColors(raster: PatternRaster, v: number): string[] {
  return indices.map((u) => pixelAt(raster, u, v).join())
}

describe('rasterPattern for a seams motif', () => {
  const raster = rasterPattern(MOTIF, [FIELD, LINE])
  const line = colorBytes(LINE).join()
  const field = colorBytes(FIELD).join()
  const expectedRow = indices.map((u) => (u <= LAST_SEAM_COLUMN ? line : field))

  it('covers one repeat cell with opaque RGBA pixels', () => {
    expect(raster.width).toBe(PATTERN_RASTER_SIZE)
    expect(raster.height).toBe(PATTERN_RASTER_SIZE)
    expect(raster.pixels).toHaveLength(PATTERN_RASTER_SIZE * PATTERN_RASTER_SIZE * BYTES_PER_PIXEL)
    const alphas = indices.map((v) => pixelAt(raster, 0, v)[3])
    expect(new Set(alphas)).toEqual(new Set([OPAQUE]))
  })

  it('draws the seam in the line color over the leftmost columns of every row', () => {
    for (const v of indices) {
      expect(rowColors(raster, v)).toEqual(expectedRow)
    }
  })

  it('switches from the line color to the field color at the seam edge', () => {
    const middleRow = PATTERN_RASTER_SIZE / 2
    expect(pixelAt(raster, LAST_SEAM_COLUMN, middleRow)).toEqual(colorBytes(LINE))
    expect(pixelAt(raster, FIRST_FIELD_COLUMN, middleRow)).toEqual(colorBytes(FIELD))
    expect(pixelAt(raster, PATTERN_RASTER_SIZE - 1, middleRow)).toEqual(colorBytes(FIELD))
  })

  it('rasters the same pixels every time', () => {
    expect(rasterPattern(MOTIF, [FIELD, LINE]).pixels).toEqual(raster.pixels)
  })
})

describe('seamsLineTest', () => {
  it('ends the seam just before its width', () => {
    const onLine = seamsLineTest(
      { kind: 'seams', seamSpacing: SEAM_SPACING, seamWidth: SEAM_WIDTH },
      { width: 0, height: 0 },
    )

    expect(onLine(SEAM_WIDTH - 1, 0)).toBe(true)
    expect(onLine(SEAM_WIDTH, 0)).toBe(false)
  })
})
