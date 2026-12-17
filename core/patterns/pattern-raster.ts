import type { Color } from '../color/color'
import { rasterCourses } from './courses-raster'
import type { PatternMotif } from './pattern-motif'

export const PATTERN_RASTER_SIZE = 256

/** One repeat cell as RGBA bytes, row-major, row 0 at the bottom of the cell. */
export interface PatternRaster {
  readonly size: number
  readonly pixels: Uint8ClampedArray
}

/**
 * Draws exactly one repeat cell of a motif. `colors[0]` is the field color;
 * `colors[1]` (falling back to `colors[0]`) is the line color.
 */
export function rasterPattern(motif: PatternMotif, colors: readonly Color[]): PatternRaster {
  return rasterCourses(motif, colors)
}
