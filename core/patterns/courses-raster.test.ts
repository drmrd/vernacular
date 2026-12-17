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
