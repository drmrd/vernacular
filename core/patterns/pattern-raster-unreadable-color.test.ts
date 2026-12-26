import { describe, expect, it } from 'vitest'
import type { Color } from '../color/color'
import type { PatternMotif } from './pattern-motif'
import { rasterPattern } from './pattern-raster'
import { colorBytes, FIELD, LINE, pixelAt } from './pattern-raster-test-support'

const PLANK: PatternMotif = {
  kind: 'courses',
  unitWidth: 256,
  courseHeight: 128,
  stagger: 0.5,
  jointWidth: 8,
}

/** A column and two rows of the raster: inside a plank, and on the joint under it. */
const COLUMN = 64
const PLANK_ROW = 64
const JOINT_ROW = 0

const unreadable = (color: Color): Color => ({ ...color, srgbHex: 'tan' })

describe('a pattern raster with a color that cannot be read', () => {
  it.each([
    ['field', [unreadable(FIELD), LINE]],
    ['line', [FIELD, unreadable(LINE)]],
  ])('draws an unreadable %s color from its stored value', (_which, colors) => {
    const raster = rasterPattern(PLANK, colors)

    expect(pixelAt(raster, COLUMN, PLANK_ROW)).toEqual(colorBytes(FIELD))
    expect(pixelAt(raster, COLUMN, JOINT_ROW)).toEqual(colorBytes(LINE))
    expect(raster.pixels).toEqual(rasterPattern(PLANK, [FIELD, LINE]).pixels)
  })
})
