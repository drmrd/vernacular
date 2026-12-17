import type { Color } from '../color/color'
import { parseHex } from '../color/hex'
import { blocksCellSize, isBlocksLine } from './blocks-raster'
import { coursesCellSize, isCoursesLine } from './courses-raster'
import type { PatternMotif } from './pattern-motif'
import { isSeamsLine, seamsCellSize } from './seams-raster'

export const PATTERN_RASTER_SIZE = 256

const BYTES_PER_PIXEL = 4
const MAX_CHANNEL = 255
const HALF_PIXEL = 0.5

type Rgba = readonly [number, number, number, number]

/** One repeat cell as RGBA bytes, row-major, row 0 at the bottom of the cell. */
export interface PatternRaster {
  readonly size: number
  readonly pixels: Uint8ClampedArray
}

function toByte(channel: number): number {
  return Math.round(channel * MAX_CHANNEL)
}

function rgbaOf(color: Color): Rgba {
  const { r, g, b } = parseHex(color.srgbHex)
  return [toByte(r), toByte(g), toByte(b), MAX_CHANNEL]
}

/**
 * Samples each pixel center of a cell sized in millimeters. `colors[0]` is the
 * field color; `colors[1]` (falling back to `colors[0]`) is the line color.
 */
function fillCell(
  cell: { width: number; height: number },
  isLine: (xMm: number, yMm: number) => boolean,
  colors: readonly Color[],
): PatternRaster {
  const [fieldColor, lineColor] = colors
  if (fieldColor === undefined) {
    throw new Error('A pattern raster needs at least one color')
  }
  const fieldRgba = rgbaOf(fieldColor)
  const lineRgba = rgbaOf(lineColor ?? fieldColor)
  const size = PATTERN_RASTER_SIZE
  const pixels = new Uint8ClampedArray(size * size * BYTES_PER_PIXEL)
  for (let row = 0; row < size; row++) {
    const yMm = ((row + HALF_PIXEL) * cell.height) / size
    for (let column = 0; column < size; column++) {
      const xMm = ((column + HALF_PIXEL) * cell.width) / size
      pixels.set(isLine(xMm, yMm) ? lineRgba : fieldRgba, (row * size + column) * BYTES_PER_PIXEL)
    }
  }
  return { size, pixels }
}

/** Draws exactly one repeat cell of a motif. */
export function rasterPattern(motif: PatternMotif, colors: readonly Color[]): PatternRaster {
  switch (motif.kind) {
    case 'courses':
      return fillCell(coursesCellSize(motif), isCoursesLine(motif), colors)
    case 'blocks':
      return fillCell(blocksCellSize(motif), isBlocksLine(motif), colors)
    case 'seams':
      return fillCell(seamsCellSize(motif), isSeamsLine(motif), colors)
  }
}
