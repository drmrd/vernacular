import type { Color } from '../color/color'
import { parseHex } from '../color/hex'
import type { PatternMotif } from './pattern-motif'
import { patternShape, type PatternShape } from './pattern-shape'

/** The smallest side of a pattern raster, in pixels. */
export const PATTERN_RASTER_SIZE = 256
/** The largest side of a pattern raster, in pixels, however thin the lines are. */
export const PATTERN_RASTER_MAX_SIZE = 2048

const BYTES_PER_PIXEL = 4
const MAX_CHANNEL = 255
const HALF_PIXEL = 0.5

type Rgba = readonly [number, number, number, number]

/** One repeat cell as RGBA bytes, row-major, row 0 at the bottom of the cell. */
export interface PatternRaster {
  readonly width: number
  readonly height: number
  readonly pixels: Uint8ClampedArray
}

function toByte(channel: number): number {
  return Math.round(channel * MAX_CHANNEL)
}

function rgbaOf(color: Color): Rgba {
  const { r, g, b } = parseHex(color.srgbHex)
  return [toByte(r), toByte(g), toByte(b), MAX_CHANNEL]
}

/** The smallest power of two, within the limits, whose pixels are no wider than the line. */
function sideInPixels(cellLength: number, lineWidth: number): number {
  let side = PATTERN_RASTER_SIZE
  while (side < PATTERN_RASTER_MAX_SIZE && cellLength / side > lineWidth) side *= 2
  return side
}

/**
 * Samples each pixel center of a cell sized in millimeters. `colors[0]` is the
 * field color; `colors[1]` (falling back to `colors[0]`) is the line color.
 */
function fillCell(
  { cell, lineTest, lineWidth }: PatternShape,
  colors: readonly Color[],
): PatternRaster {
  const [fieldColor, lineColor] = colors
  if (fieldColor === undefined) {
    throw new Error('A pattern raster needs at least one color')
  }
  const fieldRgba = rgbaOf(fieldColor)
  const lineRgba = rgbaOf(lineColor ?? fieldColor)
  const width = sideInPixels(cell.width, lineWidth)
  const height = sideInPixels(cell.height, lineWidth)
  const isLine = lineTest({ width: cell.width / width, height: cell.height / height })
  const pixels = new Uint8ClampedArray(width * height * BYTES_PER_PIXEL)
  for (let row = 0; row < height; row++) {
    const yMm = ((row + HALF_PIXEL) * cell.height) / height
    for (let column = 0; column < width; column++) {
      const xMm = ((column + HALF_PIXEL) * cell.width) / width
      pixels.set(isLine(xMm, yMm) ? lineRgba : fieldRgba, (row * width + column) * BYTES_PER_PIXEL)
    }
  }
  return { width, height, pixels }
}

/** Draws exactly one repeat cell of a motif. A line thinner than a pixel is drawn one pixel wide. */
export function rasterPattern(motif: PatternMotif, colors: readonly Color[]): PatternRaster {
  return fillCell(patternShape(motif), colors)
}
