import { describe, expect, it } from 'vitest'
import type { PatternMotif } from './pattern-motif'
import { PATTERN_RASTER_SIZE, rasterPattern } from './pattern-raster'
import { motifUnitSize, patternTiling } from './pattern-tiling'
import {
  colorBytes,
  indices,
  lineRowsInColumn,
  pixelAt,
  FIELD,
  LINE,
} from './pattern-raster-test-support'

const EXPOSURE = 128
const SHADOW_WIDTH = 8

const MOTIF: PatternMotif = { kind: 'laps', exposure: EXPOSURE, shadowWidth: SHADOW_WIDTH }

// One pixel is 128 / 256 = 0.5 mm, so the 8 mm shadow at the bottom of the board is rows 0 to 15.
const LAST_SHADOW_ROW = 15

describe('a laps motif', () => {
  it('has a square cell as wide as its exposure, which is also its unit size', () => {
    expect(motifUnitSize(MOTIF)).toBe(EXPOSURE)
    expect(patternTiling(MOTIF, EXPOSURE)).toEqual({ width: EXPOSURE, height: EXPOSURE })
  })

  it('doubles both sides of its cell at twice the unit size', () => {
    const doubled = 2 * EXPOSURE

    expect(patternTiling(MOTIF, doubled)).toEqual({ width: doubled, height: doubled })
  })

  it('draws the shadow along the bottom of the board, the same in every column', () => {
    const raster = rasterPattern(MOTIF, [FIELD, LINE])
    const line = colorBytes(LINE).join()
    const field = colorBytes(FIELD).join()
    const expected = (v: number) => (v <= LAST_SHADOW_ROW ? line : field)

    const mismatches = indices.flatMap((v) =>
      indices.filter((u) => pixelAt(raster, u, v).join() !== expected(v)).map((u) => [u, v]),
    )

    expect({ width: raster.width, height: raster.height }).toEqual({
      width: PATTERN_RASTER_SIZE,
      height: PATTERN_RASTER_SIZE,
    })
    expect(mismatches).toEqual([])
  })

  it('draws a shadow thinner than a pixel as one full row', () => {
    // One pixel is 4 mm up, even in the largest raster.
    const raster = rasterPattern({ kind: 'laps', exposure: 8192, shadowWidth: 0.2 }, [FIELD, LINE])

    for (const column of [0, raster.width / 2, raster.width - 1]) {
      expect(lineRowsInColumn(raster, column)).toEqual([0])
    }
  })
})
