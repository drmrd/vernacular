import { describe, expect, it } from 'vitest'
import { rasterPatternSwatch, type PatternSwatchRaster, type PatternSwatchSize } from '../index'
import type { PatternMotif } from './pattern-motif'
import { BYTES_PER_PIXEL, colorBytes, indices, FIELD, LINE } from './pattern-raster-test-support'

// The cell is 100 mm wide and 160 mm high: two courses, the second shifted by 25 mm.
const MOTIF: PatternMotif = {
  kind: 'courses',
  unitWidth: 100,
  courseHeight: 80,
  stagger: 0.25,
  jointWidth: 10,
}

const THIN_JOINTS: PatternMotif = { ...MOTIF, jointWidth: 1 }

// The picture is 320 mm high, so a pixel is 5 mm at this size and 2.5 mm at twice this size.
const SIZE: PatternSwatchSize = { width: 96, height: 64 }
const DOUBLE_SIZE: PatternSwatchSize = { width: 192, height: 128 }

// A column clear of every end joint, and one row inside each course, counted from the top.
const CLEAR_COLUMN = 12
const FIRST_COURSE_ROW = 55
const SECOND_COURSE_ROW = 39
const THIRD_COURSE_ROW = 23
const FOURTH_COURSE_ROW = 7

function draw(motif = MOTIF, size = SIZE): PatternSwatchRaster {
  return rasterPatternSwatch(motif, [FIELD, LINE], size)
}

function pixelAt(raster: PatternSwatchRaster, column: number, row: number): string {
  const start = (row * raster.width + column) * BYTES_PER_PIXEL
  return raster.pixels.slice(start, start + BYTES_PER_PIXEL).join()
}

function pixelsInRow(raster: PatternSwatchRaster, row: number): string[] {
  return Array.from({ length: raster.width }, (_, column) => pixelAt(raster, column, row))
}

function lineRowsInColumn(raster: PatternSwatchRaster, column: number): number[] {
  const line = colorBytes(LINE).join()
  return indices.slice(0, raster.height).filter((row) => pixelAt(raster, column, row) === line)
}

function lineColumnsInRow(raster: PatternSwatchRaster, row: number): number[] {
  const line = colorBytes(LINE).join()
  return pixelsInRow(raster, row).flatMap((pixel, column) => (pixel === line ? [column] : []))
}

function allPixels(raster: PatternSwatchRaster): Set<string> {
  return new Set(indices.slice(0, raster.height).flatMap((row) => pixelsInRow(raster, row)))
}

describe('rasterPatternSwatch', () => {
  it('gives opaque RGBA pixels at the asked size in the field and line colors', () => {
    const picture = draw()

    expect({ width: picture.width, height: picture.height }).toEqual(SIZE)
    expect(picture.pixels).toHaveLength(SIZE.width * SIZE.height * BYTES_PER_PIXEL)
    expect(allPixels(picture)).toEqual(new Set([colorBytes(FIELD).join(), colorBytes(LINE).join()]))
  })

  it('puts the bottom of the cell in the last row, with each joint under its course', () => {
    expect(lineRowsInColumn(draw(), CLEAR_COLUMN)).toEqual([14, 15, 30, 31, 46, 47, 62, 63])
  })

  it('repeats the whole cell, so the third course has the joints of the first', () => {
    const first = [0, 1, 20, 21, 40, 41, 60, 61, 80, 81]
    const second = [5, 6, 25, 26, 45, 46, 65, 66, 85, 86]
    const picture = draw()

    expect(lineColumnsInRow(picture, FIRST_COURSE_ROW)).toEqual(first)
    expect(lineColumnsInRow(picture, SECOND_COURSE_ROW)).toEqual(second)
    expect(lineColumnsInRow(picture, THIRD_COURSE_ROW)).toEqual(first)
    expect(lineColumnsInRow(picture, FOURTH_COURSE_ROW)).toEqual(second)
  })

  it('draws a joint thinner than a pixel one pixel wide, across and up', () => {
    const picture = draw(THIN_JOINTS)

    expect(lineRowsInColumn(picture, CLEAR_COLUMN)).toEqual([15, 31, 47, 63])
    expect(lineColumnsInRow(picture, FIRST_COURSE_ROW)).toEqual([0, 20, 40, 60, 80])
  })

  it('keeps the least line the same share of the picture when it has more pixels', () => {
    const picture = draw(THIN_JOINTS, DOUBLE_SIZE)

    expect(lineRowsInColumn(picture, 2 * CLEAR_COLUMN)).toEqual([30, 31, 62, 63, 94, 95, 126, 127])
    expect(lineColumnsInRow(picture, 2 * FIRST_COURSE_ROW)).toEqual([
      0, 1, 40, 41, 80, 81, 120, 121, 160, 161,
    ])
  })

  it('draws a plain picture when there is only one color', () => {
    const plain = rasterPatternSwatch(MOTIF, [FIELD], SIZE)

    expect(allPixels(plain)).toEqual(new Set([colorBytes(FIELD).join()]))
  })

  it('refuses a swatch with no colors', () => {
    expect(() => rasterPatternSwatch(MOTIF, [], SIZE)).toThrow(/at least one color/)
  })
})
