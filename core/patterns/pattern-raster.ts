import type { Color } from '../color/color'
import type { PatternMotif } from './pattern-motif'
import { patternPixels } from './pattern-pixels'
import { patternShape } from './pattern-shape'

/** The smallest side of a pattern raster, in pixels. */
export const PATTERN_RASTER_SIZE = 256
/** The largest side of a pattern raster, in pixels, however thin the lines are. */
export const PATTERN_RASTER_MAX_SIZE = 2048

/** One repeat cell as RGBA bytes, row-major, row 0 at the bottom of the cell. */
export interface PatternRaster {
  readonly width: number
  readonly height: number
  readonly pixels: Uint8ClampedArray
}

/** The smallest power of two, within the limits, whose pixels are no wider than the line. */
function sideInPixels(cellLength: number, lineWidth: number): number {
  let side = PATTERN_RASTER_SIZE
  while (side < PATTERN_RASTER_MAX_SIZE && cellLength / side > lineWidth) side *= 2
  return side
}

/** Draws exactly one repeat cell of a motif. A line thinner than a pixel is drawn one pixel wide. */
export function rasterPattern(motif: PatternMotif, colors: readonly Color[]): PatternRaster {
  const { cell, lineTest, lineWidth } = patternShape(motif)
  const width = sideInPixels(cell.width, lineWidth)
  const height = sideInPixels(cell.height, lineWidth)
  const isLine = lineTest({ width: cell.width / width, height: cell.height / height })
  const pixels = patternPixels({ width, height }, colors, (x, y) =>
    isLine((x * cell.width) / width, (y * cell.height) / height),
  )
  return { width, height, pixels }
}
