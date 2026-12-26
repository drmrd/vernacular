import { describe, expect, it } from 'vitest'
import type { PatternMotif } from './pattern-motif'
import { PATTERN_RASTER_SIZE, rasterPattern, type PatternRaster } from './pattern-raster'
import { rasterPatternSwatch, type PatternSwatchSize } from './pattern-swatch'
import { allPixels } from './pattern-swatch-test-support'
import { motifUnitSize, patternTiling } from './pattern-tiling'
import { colorBytes, indices, pixelAt, FIELD, LINE } from './pattern-raster-test-support'

const MOTIF: PatternMotif = { kind: 'plain' }
const CELL_SIDE = 1000
const SWATCH_SIZE: PatternSwatchSize = { width: 192, height: 128 }

const field = colorBytes(FIELD).join()

function everyPixel(raster: PatternRaster): Set<string> {
  return new Set(indices.flatMap((v) => indices.map((u) => pixelAt(raster, u, v).join())))
}

describe('a plain motif', () => {
  it('has a square cell of one meter, which is also its unit size', () => {
    expect(motifUnitSize(MOTIF)).toBe(CELL_SIDE)
    expect(patternTiling(MOTIF, CELL_SIDE)).toEqual({ width: CELL_SIDE, height: CELL_SIDE })
  })

  it('doubles both sides of its cell at twice the unit size', () => {
    const doubled = 2 * CELL_SIDE

    expect(patternTiling(MOTIF, doubled)).toEqual({ width: doubled, height: doubled })
  })

  it.each([
    ['one color', [FIELD]],
    ['two colors', [FIELD, LINE]],
  ])('rasters every pixel in the first color when it is given %s', (_given, colors) => {
    const raster = rasterPattern(MOTIF, colors)

    expect({ width: raster.width, height: raster.height }).toEqual({
      width: PATTERN_RASTER_SIZE,
      height: PATTERN_RASTER_SIZE,
    })
    expect(everyPixel(raster)).toEqual(new Set([field]))
  })

  it('draws a swatch in one flat color, the first of two', () => {
    const picture = rasterPatternSwatch(MOTIF, [FIELD, LINE], SWATCH_SIZE)

    expect(allPixels(picture)).toEqual(new Set([field]))
  })
})
