import type { Color } from '../color/color'
import { BYTES_PER_PIXEL, colorBytes, LINE } from './pattern-raster-test-support'
import type { PatternSwatchRaster } from './pattern-swatch'

/** Shared pixel reads of the tests of the pattern swatches. Row 0 is the top of the picture. */

/** The RGBA bytes of one pixel of `raster`, joined, so that pixels compare by value. */
export function pixelAt(raster: PatternSwatchRaster, column: number, row: number): string {
  const start = (row * raster.width + column) * BYTES_PER_PIXEL
  return raster.pixels.slice(start, start + BYTES_PER_PIXEL).join()
}

function rowsOf(raster: PatternSwatchRaster): number[] {
  return Array.from({ length: raster.height }, (_, row) => row)
}

function pixelsInRow(raster: PatternSwatchRaster, row: number): string[] {
  return Array.from({ length: raster.width }, (_, column) => pixelAt(raster, column, row))
}

/** The rows whose pixel at `column` is in the `line` color. */
export function lineRowsInColumn(
  raster: PatternSwatchRaster,
  column: number,
  line: Color = LINE,
): number[] {
  const wanted = colorBytes(line).join()
  return rowsOf(raster).filter((row) => pixelAt(raster, column, row) === wanted)
}

/** The columns whose pixel at `row` is in the `line` color. */
export function lineColumnsInRow(
  raster: PatternSwatchRaster,
  row: number,
  line: Color = LINE,
): number[] {
  const wanted = colorBytes(line).join()
  return pixelsInRow(raster, row).flatMap((pixel, column) => (pixel === wanted ? [column] : []))
}

/** Every different pixel of `raster`. */
export function allPixels(raster: PatternSwatchRaster): Set<string> {
  return new Set(rowsOf(raster).flatMap((row) => pixelsInRow(raster, row)))
}
