import { describe, expect, it } from 'vitest'
import { battensLineTest, type BattensMotif } from './battens-raster'
import { PATTERN_RASTER_SIZE, rasterPattern } from './pattern-raster'
import { motifUnitSize, patternTiling } from './pattern-tiling'
import {
  colorBytes,
  indices,
  lineColumnsInRow,
  pixelAt,
  FIELD,
  LINE,
} from './pattern-raster-test-support'

const SPACING = 256
const BATTEN_WIDTH = 64
const SHADOW_WIDTH = 8

const MOTIF: BattensMotif = {
  kind: 'battens',
  spacing: SPACING,
  battenWidth: BATTEN_WIDTH,
  shadowWidth: SHADOW_WIDTH,
}

// One pixel is 1 mm. A shadow falls on the board at each side of the batten: the first covers
// columns 0 to 7, the batten columns 8 to 71, and the second shadow columns 72 to 79.
function isShadowColumn(u: number): boolean {
  return u < 8 || (u >= 72 && u < 80)
}

describe('a battens motif', () => {
  it('has a square cell as wide as its spacing, which is also its unit size', () => {
    expect(motifUnitSize(MOTIF)).toBe(SPACING)
    expect(patternTiling(MOTIF, SPACING)).toEqual({ width: SPACING, height: SPACING })
  })

  it('doubles both sides of its cell at twice the unit size', () => {
    const doubled = 2 * SPACING

    expect(patternTiling(MOTIF, doubled)).toEqual({ width: doubled, height: doubled })
  })

  it('draws a shadow at each side of the batten, the same in every row', () => {
    const raster = rasterPattern(MOTIF, [FIELD, LINE])
    const line = colorBytes(LINE).join()
    const field = colorBytes(FIELD).join()
    const expected = (u: number) => (isShadowColumn(u) ? line : field)

    const mismatches = indices.flatMap((v) =>
      indices.filter((u) => pixelAt(raster, u, v).join() !== expected(u)).map((u) => [u, v]),
    )

    expect({ width: raster.width, height: raster.height }).toEqual({
      width: PATTERN_RASTER_SIZE,
      height: PATTERN_RASTER_SIZE,
    })
    expect(mismatches).toEqual([])
  })

  it('draws each shadow thinner than a pixel as one full column', () => {
    // One pixel is 4 mm across, even in the largest raster. The second shadow starts at 64.2 mm.
    const raster = rasterPattern(
      { kind: 'battens', spacing: 8192, battenWidth: BATTEN_WIDTH, shadowWidth: 0.2 },
      [FIELD, LINE],
    )

    for (const row of [0, raster.height / 2, raster.height - 1]) {
      expect(lineColumnsInRow(raster, row)).toEqual([0, 16])
    }
  })
})

describe('battensLineTest', () => {
  it('starts each shadow on its first edge and ends it just before its last', () => {
    const onLine = battensLineTest(MOTIF, { width: 0, height: 0 })
    const xs = [0, 8, 71.9, 72, 79.9, 80]

    expect(xs.map((x) => [x, onLine(x, 0)])).toEqual([
      [0, true],
      [8, false],
      [71.9, false],
      [72, true],
      [79.9, true],
      [80, false],
    ])
  })

  it('widens a shadow to the least width of a line that runs up', () => {
    const onLine = battensLineTest(MOTIF, { width: 40, height: 20 })

    expect(onLine(39.9, 0)).toBe(true)
    expect(onLine(40, 0)).toBe(false)
  })
})
