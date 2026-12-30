import { colorFromHex, type Color } from '../color/color'
import { PATTERN_RASTER_SIZE, type PatternRaster } from './pattern-raster'

/** Shared set-up of the tests of the pattern rasters: colors, pixel reads and the index range. */

/** Bytes of one RGBA pixel. */
export const BYTES_PER_PIXEL = 4

/** The alpha byte of a fully opaque pixel. */
export const OPAQUE = 255

/** The field color most pattern raster tests paint with. */
export const FIELD = colorFromHex('#8899aa')

/** The line color of the pattern raster tests. */
export const LINE = colorFromHex('#223344')

/** Every pixel index along one side of the raster, from 0 to the last. */
export const indices = Array.from({ length: PATTERN_RASTER_SIZE }, (_, index) => index)

const HEX_RADIX = 16
const HEX_DIGITS_PER_CHANNEL = 2
const RED_START = 0
const GREEN_START = 2
const BLUE_START = 4
const CHANNEL_STARTS = [RED_START, GREEN_START, BLUE_START]

/** The opaque RGBA bytes of `color`. */
export function colorBytes(color: Color): number[] {
  const hex = color.srgbHex.replace('#', '')
  const channels = CHANNEL_STARTS.map((start) =>
    parseInt(hex.slice(start, start + HEX_DIGITS_PER_CHANNEL), HEX_RADIX),
  )
  return [...channels, OPAQUE]
}

/** The RGBA bytes of the pixel at column `u` and row `v` of `raster`. */
export function pixelAt(raster: PatternRaster, u: number, v: number): number[] {
  const start = (v * raster.width + u) * BYTES_PER_PIXEL
  return Array.from(raster.pixels.slice(start, start + BYTES_PER_PIXEL))
}

function isLine(raster: PatternRaster, u: number, v: number): boolean {
  return pixelAt(raster, u, v).join() === colorBytes(LINE).join()
}

const upTo = (count: number): number[] => Array.from({ length: count }, (_, index) => index)

/** The rows whose pixel at `column` is in the `LINE` color. */
export function lineRowsInColumn(raster: PatternRaster, column: number): number[] {
  return upTo(raster.height).filter((row) => isLine(raster, column, row))
}

/** The columns whose pixel at `row` is in the `LINE` color. */
export function lineColumnsInRow(raster: PatternRaster, row: number): number[] {
  return upTo(raster.width).filter((column) => isLine(raster, column, row))
}
