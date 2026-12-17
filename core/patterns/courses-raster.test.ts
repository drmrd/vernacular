import { describe, expect, it } from 'vitest'
import { colorFromHex, type Color } from '../color/color'
import type { PatternMotif } from './pattern-motif'
import { PATTERN_RASTER_SIZE, rasterPattern, type PatternRaster } from './pattern-raster'

const UNIT_WIDTH = 256
const COURSE_HEIGHT = 128
const JOINT_WIDTH = 8
const BYTES_PER_PIXEL = 4
const OPAQUE = 255
const FIELD = colorFromHex('#aa5533')
const LINE = colorFromHex('#223344')

const MOTIF: PatternMotif = {
  kind: 'courses',
  unitWidth: UNIT_WIDTH,
  courseHeight: COURSE_HEIGHT,
  stagger: 0.5,
  jointWidth: JOINT_WIDTH,
}

function colorBytes(color: Color): number[] {
  const hex = color.srgbHex.replace('#', '')
  const channels = [0, 2, 4].map((start) => parseInt(hex.slice(start, start + 2), 16))
  return [...channels, OPAQUE]
}

function pixelAt(raster: PatternRaster, u: number, v: number): number[] {
  const start = (v * raster.size + u) * BYTES_PER_PIXEL
  return Array.from(raster.pixels.slice(start, start + BYTES_PER_PIXEL))
}

function countLinePixels(raster: PatternRaster, positions: [number, number][]): number {
  const line = colorBytes(LINE)
  return positions.filter(([u, v]) => pixelAt(raster, u, v).join() === line.join()).length
}

const indices = Array.from({ length: PATTERN_RASTER_SIZE }, (_, index) => index)

describe('rasterPattern for a courses motif', () => {
  const raster = rasterPattern(MOTIF, [FIELD, LINE])
  const firstCourseMiddle = COURSE_HEIGHT / 2
  const secondCourseMiddle = COURSE_HEIGHT + COURSE_HEIGHT / 2

  it('covers one repeat cell with opaque RGBA pixels', () => {
    expect(raster.size).toBe(PATTERN_RASTER_SIZE)
    expect(raster.pixels).toHaveLength(PATTERN_RASTER_SIZE * PATTERN_RASTER_SIZE * BYTES_PER_PIXEL)
    const alphas = indices.map((u) => pixelAt(raster, u, firstCourseMiddle)[3])
    expect(new Set(alphas)).toEqual(new Set([OPAQUE]))
  })

  it('paints the middle of a unit in the field color', () => {
    const quarter = UNIT_WIDTH / 4
    expect(pixelAt(raster, quarter, firstCourseMiddle)).toEqual(colorBytes(FIELD))
    expect(pixelAt(raster, quarter, secondCourseMiddle)).toEqual(colorBytes(FIELD))
  })

  it('draws the horizontal joint along the bottom of each course', () => {
    const quarter = UNIT_WIDTH / 4
    const lowRow = 1
    expect(pixelAt(raster, quarter, lowRow)).toEqual(colorBytes(LINE))
    expect(pixelAt(raster, quarter, COURSE_HEIGHT + lowRow)).toEqual(colorBytes(LINE))
  })

  it('shifts the second course vertical joint by the stagger times the unit width', () => {
    const halfUnit = UNIT_WIDTH / 2
    expect(pixelAt(raster, 1, firstCourseMiddle)).toEqual(colorBytes(LINE))
    expect(pixelAt(raster, halfUnit + 1, firstCourseMiddle)).toEqual(colorBytes(FIELD))
    expect(pixelAt(raster, halfUnit + 1, secondCourseMiddle)).toEqual(colorBytes(LINE))
    expect(pixelAt(raster, 1, secondCourseMiddle)).toEqual(colorBytes(FIELD))
  })

  it('keeps full joint thickness across the cell edges so the pattern repeats', () => {
    const rowsAcrossCell = (u: number): [number, number][] => indices.map((v) => [u, v])
    const columnsAcrossCell = (v: number): [number, number][] => indices.map((u) => [u, v])
    expect(countLinePixels(raster, columnsAcrossCell(firstCourseMiddle))).toBe(JOINT_WIDTH)
    expect(countLinePixels(raster, columnsAcrossCell(secondCourseMiddle))).toBe(JOINT_WIDTH)
    expect(countLinePixels(raster, rowsAcrossCell(UNIT_WIDTH / 4))).toBe(2 * JOINT_WIDTH)
  })

  it('produces identical bytes on every call', () => {
    expect(rasterPattern(MOTIF, [FIELD, LINE]).pixels).toEqual(raster.pixels)
  })

  it('draws the joints in the field color when the motif has only one color', () => {
    const single = rasterPattern(MOTIF, [FIELD])
    expect(pixelAt(single, UNIT_WIDTH / 4, 1)).toEqual(colorBytes(FIELD))
    expect(pixelAt(single, 1, firstCourseMiddle)).toEqual(colorBytes(FIELD))
  })
})

describe('rasterPattern for a courses motif whose cell is not square', () => {
  const WIDE_UNIT_WIDTH = 400
  const WIDE_COURSE_HEIGHT = 100
  const WIDE_JOINT_WIDTH = 20
  const WIDE_STAGGER = 0.25
  const wide: PatternMotif = {
    kind: 'courses',
    unitWidth: WIDE_UNIT_WIDTH,
    courseHeight: WIDE_COURSE_HEIGHT,
    stagger: WIDE_STAGGER,
    jointWidth: WIDE_JOINT_WIDTH,
  }
  const raster = rasterPattern(wide, [FIELD, LINE])

  // Pixel centers: column c samples x = (c + 0.5) * 400 / 256 mm, row r samples
  // y = (r + 0.5) * 200 / 256 mm.
  // Horizontal joints cover y in [0, 20) and [100, 120):
  //   row 25 samples 19.92 mm (joint) and row 26 samples 20.70 mm (field);
  //   row 127 samples 99.61 mm (field) and row 128 samples 100.39 mm (joint);
  //   row 153 samples 119.92 mm (joint) and row 154 samples 120.70 mm (field).
  const FIRST_JOINT_ROWS = span(0, 25)
  const SECOND_JOINT_ROWS = span(128, 153)
  // First course vertical joint covers x in [0, 20):
  //   column 12 samples 19.53 mm (joint) and column 13 samples 21.09 mm (field).
  // Second course joint covers x in [100, 120) because 0.25 * 400 = 100:
  //   column 63 samples 99.22 mm (field) and column 64 samples 100.78 mm (joint);
  //   column 76 samples 119.53 mm (joint) and column 77 samples 121.09 mm (field).
  const FIRST_COURSE_JOINT_COLUMNS = span(0, 12)
  const SECOND_COURSE_JOINT_COLUMNS = span(64, 76)
  // Row 64 samples y = 50.39 mm and row 192 samples y = 150.39 mm, the course middles.
  const FIRST_COURSE_MIDDLE_ROW = 64
  const SECOND_COURSE_MIDDLE_ROW = 192
  // Column 128 samples x = 200.78 mm, clear of every vertical joint.
  const UNIT_MIDDLE_COLUMN = 128

  function span(first: number, last: number): number[] {
    return Array.from({ length: last - first + 1 }, (_, offset) => first + offset)
  }

  function lineRowsInColumn(column: number): number[] {
    const line = colorBytes(LINE).join()
    return indices.filter((row) => pixelAt(raster, column, row).join() === line)
  }

  function lineColumnsInRow(row: number): number[] {
    const line = colorBytes(LINE).join()
    return indices.filter((column) => pixelAt(raster, column, row).join() === line)
  }

  it('places each horizontal joint using the vertical scale of the cell', () => {
    expect(lineRowsInColumn(UNIT_MIDDLE_COLUMN)).toEqual([
      ...FIRST_JOINT_ROWS,
      ...SECOND_JOINT_ROWS,
    ])
  })

  it('places each vertical joint using the horizontal scale of the cell', () => {
    expect(lineColumnsInRow(FIRST_COURSE_MIDDLE_ROW)).toEqual(FIRST_COURSE_JOINT_COLUMNS)
    expect(lineColumnsInRow(SECOND_COURSE_MIDDLE_ROW)).toEqual(SECOND_COURSE_JOINT_COLUMNS)
  })
})
