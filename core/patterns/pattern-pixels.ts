import type { Color } from '../color/color'
import { parseHex } from '../color/hex'
import { shownColor } from '../color/shown-color'

const BYTES_PER_PIXEL = 4
const MAX_CHANNEL = 255
const HALF_PIXEL = 0.5

type Rgba = readonly [number, number, number, number]

interface PixelSize {
  readonly width: number
  readonly height: number
}

function toByte(channel: number): number {
  return Math.round(channel * MAX_CHANNEL)
}

function rgbaOf(color: Color): Rgba {
  const { r, g, b } = parseHex(shownColor(color).srgbHex)
  return [toByte(r), toByte(g), toByte(b), MAX_CHANNEL]
}

/**
 * RGBA bytes, row-major. `isLineAt` takes a pixel center in pixels from the start of the
 * first row. `colors[0]` is the field color; `colors[1]` (falling back to `colors[0]`) is
 * the line color.
 */
export function patternPixels(
  size: PixelSize,
  colors: readonly Color[],
  isLineAt: (x: number, y: number) => boolean,
): Uint8ClampedArray {
  const [fieldColor, lineColor] = colors
  if (fieldColor === undefined) {
    throw new Error('A pattern raster needs at least one color')
  }
  const fieldRgba = rgbaOf(fieldColor)
  const lineRgba = rgbaOf(lineColor ?? fieldColor)
  const pixels = new Uint8ClampedArray(size.width * size.height * BYTES_PER_PIXEL)
  for (let row = 0; row < size.height; row++) {
    for (let column = 0; column < size.width; column++) {
      const rgba = isLineAt(column + HALF_PIXEL, row + HALF_PIXEL) ? lineRgba : fieldRgba
      pixels.set(rgba, (row * size.width + column) * BYTES_PER_PIXEL)
    }
  }
  return pixels
}
