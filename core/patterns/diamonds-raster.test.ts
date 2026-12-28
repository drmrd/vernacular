import { describe, expect, it } from 'vitest'
import type { DiamondsMotif } from './diamonds-raster'
import { PATTERN_RASTER_MAX_SIZE, PATTERN_RASTER_SIZE, rasterPattern } from './pattern-raster'
import {
  colorBytes,
  indices,
  lineColumnsInRow,
  lineRowsInColumn,
  pixelAt,
  FIELD,
  LINE,
} from './pattern-raster-test-support'
import { patternShape } from './pattern-shape'
import { motifUnitSize, patternTiling } from './pattern-tiling'

// One pixel is 2560 / 256 = 10 mm, so the figure is 40 pixels wide and 80 high.
const REPEAT = 2560
const MOTIF: DiamondsMotif = {
  kind: 'diamonds',
  repeatWidth: REPEAT,
  repeatHeight: REPEAT,
  figureWidth: 400,
  figureHeight: 800,
}

const span = (first: number, last: number): number[] =>
  Array.from({ length: last - first + 1 }, (_, index) => first + index)

describe('rasterPattern for a diamonds motif', () => {
  const drawn = () => rasterPattern(MOTIF, [FIELD, LINE])
  const middle = PATTERN_RASTER_SIZE / 2
  const last = PATTERN_RASTER_SIZE - 1

  it('draws one figure in the middle of the cell, taller than it is wide', () => {
    const raster = drawn()

    expect([raster.width, raster.height]).toEqual([PATTERN_RASTER_SIZE, PATTERN_RASTER_SIZE])
    expect(lineColumnsInRow(raster, middle)).toEqual(span(108, 147))
    expect(lineRowsInColumn(raster, middle)).toEqual(span(89, 166))
  })

  it('draws a part of one more figure on each corner of the cell', () => {
    expect(lineColumnsInRow(drawn(), 0)).toEqual([...span(0, 19), ...span(236, last)])
  })

  it('draws both figures in place in a repeat taller than it is wide', () => {
    const tall: DiamondsMotif = { ...MOTIF, repeatHeight: 2 * REPEAT, figureHeight: 1000 }
    const raster = rasterPattern(tall, [FIELD, LINE])

    expect(lineColumnsInRow(raster, middle)).toEqual(span(108, 147))
    expect(lineRowsInColumn(raster, middle)).toEqual(span(104, 151))
    expect(lineColumnsInRow(raster, 0)).toEqual([...span(0, 19), ...span(236, last)])
    expect(lineRowsInColumn(raster, 0)).toEqual([...span(0, 23), ...span(232, last)])
  })

  it('leaves the field between the figures', () => {
    expect(lineColumnsInRow(drawn(), PATTERN_RASTER_SIZE / 4)).toEqual([])
  })

  it('repeats with no seam from one cell to the next', () => {
    const raster = drawn()
    const rowPixels = (row: number) => indices.map((column) => pixelAt(raster, column, row))
    const columnPixels = (column: number) => indices.map((row) => pixelAt(raster, column, row))

    expect(rowPixels(0)).toEqual(rowPixels(last))
    expect(columnPixels(0)).toEqual(columnPixels(last))
  })

  it('still shows a figure smaller than a pixel', () => {
    const speck = rasterPattern({ ...MOTIF, figureWidth: 1, figureHeight: 1 }, [FIELD, LINE])
    const center = PATTERN_RASTER_MAX_SIZE / 2
    const aroundCenter = [center - 1, center].flatMap((column) =>
      [center - 1, center].map((row) => pixelAt(speck, column, row).join()),
    )

    expect([speck.width, speck.height]).toEqual([PATTERN_RASTER_MAX_SIZE, PATTERN_RASTER_MAX_SIZE])
    expect(aroundCenter).toContain(colorBytes(LINE).join())
  })
})

describe('the size of a diamonds motif', () => {
  const paper: DiamondsMotif = {
    kind: 'diamonds',
    repeatWidth: 50,
    repeatHeight: 100,
    figureWidth: 18,
    figureHeight: 25,
  }

  it('takes the height of its repeat as its unit size', () => {
    expect(motifUnitSize(paper)).toBe(100)
  })

  it('scales both sides of its repeat with the unit size', () => {
    expect(patternTiling(paper, 200)).toEqual({ width: 100, height: 200 })
  })

  it.each([
    { figureWidth: 18, figureHeight: 25, lineWidth: 18 },
    { figureWidth: 30, figureHeight: 12, lineWidth: 12 },
  ])(
    'has the repeat as its cell and $lineWidth as the line width of a figure $figureWidth by $figureHeight',
    ({ figureWidth, figureHeight, lineWidth }) => {
      const shape = patternShape({ ...paper, figureWidth, figureHeight })

      expect(shape.cell).toEqual({ width: 50, height: 100 })
      expect(shape.lineWidth).toBe(lineWidth)
    },
  )
})
