import type { Color } from '../color/color'
import type { PatternMotif } from './pattern-motif'
import { patternPixels } from './pattern-pixels'
import { patternShape, type PatternShape } from './pattern-shape'

/** High enough to show several courses of a common board, shingle, or brick. */
const BASE_HEIGHT_MM = 320

/** Few enough that the units of a very long repeat stay readable at the size of a picker. */
const MAX_UNITS_IN_HEIGHT = 12

/** A fraction of the height, not a pixel, so a denser screen does not draw thinner lines. */
const HEIGHT_IN_LEAST_LINES = 64

export interface PatternSwatchSize {
  /** Pixels. */
  readonly width: number
  readonly height: number
}

/** RGBA bytes, row-major, row 0 at the top, as a canvas takes them. */
export interface PatternSwatchRaster extends PatternSwatchSize {
  readonly pixels: Uint8ClampedArray
}

/** Shows at least one whole repeat, unless that takes more units than stay readable. */
function swatchHeightMm({ cell, unitSize }: PatternShape, size: PatternSwatchSize): number {
  const heightForCellWidth = (cell.width * size.height) / size.width
  const heightForRepeat = Math.max(BASE_HEIGHT_MM, cell.height, heightForCellWidth)
  return Math.min(heightForRepeat, MAX_UNITS_IN_HEIGHT * unitSize)
}

/** Draws a motif with its repeats, from the bottom-left corner of its cell. */
export function rasterPatternSwatch(
  motif: PatternMotif,
  colors: readonly Color[],
  size: PatternSwatchSize,
): PatternSwatchRaster {
  const { width, height } = size
  const shape = patternShape(motif)
  const { cell, lineTest } = shape
  const heightMm = swatchHeightMm(shape, size)
  const leastLine = heightMm / HEIGHT_IN_LEAST_LINES
  const isLine = lineTest({ width: leastLine, height: leastLine })
  const pixels = patternPixels(size, colors, (x, y) => {
    const xMm = (x * heightMm) / height
    const yMm = ((height - y) * heightMm) / height
    return isLine(xMm % cell.width, yMm % cell.height)
  })
  return { width, height, pixels }
}
