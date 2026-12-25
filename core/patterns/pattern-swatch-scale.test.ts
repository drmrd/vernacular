import { describe, expect, it } from 'vitest'
import type { PatternMotif } from './pattern-motif'
import { FIELD, LINE } from './pattern-raster-test-support'
import {
  rasterPatternSwatch,
  type PatternSwatchRaster,
  type PatternSwatchSize,
} from './pattern-swatch'
import { lineColumnsInRow, lineRowsInColumn } from './pattern-swatch-test-support'

const SIZE: PatternSwatchSize = { width: 96, height: 64 }
const DOUBLE_SIZE: PatternSwatchSize = { width: 192, height: 128 }
const SQUARE_SIZE: PatternSwatchSize = { width: 64, height: 64 }

// The cell is 300 mm wide and 960 mm high.
const TALL_CELL: PatternMotif = {
  kind: 'courses',
  unitWidth: 300,
  courseHeight: 480,
  stagger: 0.5,
  jointWidth: 20,
}

// The cell is 1200 mm wide and 300 mm high.
const WIDE_CELL: PatternMotif = {
  kind: 'courses',
  unitWidth: 1200,
  courseHeight: 150,
  stagger: 0.5,
  jointWidth: 2,
}

const LONG_REPEAT: PatternMotif = {
  kind: 'courses',
  unitWidth: 6000,
  courseHeight: 40,
  stagger: 0.5,
  jointWidth: 2,
}

const SMALL_PATTERN: PatternMotif = {
  kind: 'courses',
  unitWidth: 10,
  courseHeight: 10,
  stagger: 0,
  jointWidth: 1,
}

// The joint under each of twelve courses, one pixel high, in a picture 64 rows high.
const TWELVE_COURSE_ROWS = [4, 10, 15, 20, 26, 31, 36, 42, 47, 52, 58, 63]

function draw(motif: PatternMotif, size = SIZE): PatternSwatchRaster {
  return rasterPatternSwatch(motif, [FIELD, LINE], size)
}

describe('rasterPatternSwatch of a large repeat', () => {
  it('makes the picture high enough to hold a tall cell', () => {
    expect(lineRowsInColumn(draw(TALL_CELL), 5)).toEqual([31, 63])
  })

  it('makes the picture high enough to hold a wide cell across', () => {
    const picture = draw(WIDE_CELL)

    expect(lineRowsInColumn(picture, 20)).toEqual([3, 15, 27, 39, 51, 63])
    expect(lineColumnsInRow(picture, 57)).toEqual([0])
    expect(lineColumnsInRow(picture, 45)).toEqual([48])
  })

  it('takes the height that a wide cell needs from the shape of the picture', () => {
    const rows = [7, 15, 23, 31, 39, 47, 55, 63]

    expect(lineRowsInColumn(draw(WIDE_CELL, SQUARE_SIZE), 20)).toEqual(rows)
  })

  it('keeps the scale of a wide cell when the picture has more pixels', () => {
    const rows = [6, 7, 30, 31, 54, 55, 78, 79, 102, 103, 126, 127]

    expect(lineRowsInColumn(draw(WIDE_CELL, DOUBLE_SIZE), 40)).toEqual(rows)
  })
})

describe('rasterPatternSwatch at its limit of twelve units', () => {
  it('cuts off a very long repeat, so that its courses stay apart', () => {
    expect(lineRowsInColumn(draw(LONG_REPEAT), 48)).toEqual(TWELVE_COURSE_ROWS)
  })

  it('enlarges a small pattern until twelve courses fill the picture', () => {
    expect(lineRowsInColumn(draw(SMALL_PATTERN), 3)).toEqual(TWELVE_COURSE_ROWS)
  })
})
