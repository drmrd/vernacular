import type { Color } from '../color/color'
import type { PatternMotif } from './pattern-motif'
import { patternPixels } from './pattern-pixels'
import { patternShape } from './pattern-shape'

/** Millimeters: high enough to show several courses of a common board, shingle, or brick. */
const SWATCH_HEIGHT = 320

/** A fraction of the height, not a pixel, so a denser screen does not draw thinner lines. */
const LEAST_LINES_PER_HEIGHT = 64

export interface PatternSwatchSize {
  /** Pixels. */
  readonly width: number
  readonly height: number
}

/** RGBA bytes, row-major, row 0 at the top, as a canvas takes them. */
export interface PatternSwatchRaster extends PatternSwatchSize {
  readonly pixels: Uint8ClampedArray
}

/** Draws a motif with its repeats, from the bottom-left corner of its cell. */
export function rasterPatternSwatch(
  motif: PatternMotif,
  colors: readonly Color[],
  size: PatternSwatchSize,
): PatternSwatchRaster {
  const { width, height } = size
  const { cell, lineTest } = patternShape(motif)
  const leastLine = SWATCH_HEIGHT / LEAST_LINES_PER_HEIGHT
  const isLine = lineTest({ width: leastLine, height: leastLine })
  const pixels = patternPixels(size, colors, (x, y) => {
    const xMm = (x * SWATCH_HEIGHT) / height
    const yMm = ((height - y) * SWATCH_HEIGHT) / height
    return isLine(xMm % cell.width, yMm % cell.height)
  })
  return { width, height, pixels }
}
