import { describe, expect, it } from 'vitest'
import { colorFromHex, type Color } from '../color/color'
import type { PatternMotif } from './pattern-motif'
import { PATTERN_RASTER_SIZE, rasterPattern, type PatternRaster } from './pattern-raster'

const BLOCK_SIZE = 160
const SLATS_PER_BLOCK = 4
const LINE_WIDTH = 5
const BYTES_PER_PIXEL = 4
const OPAQUE = 255
const FIELD = colorFromHex('#8899aa')
const LINE = colorFromHex('#223344')

// The cell is 2 * 160 = 320 mm, so one pixel covers 320 / 256 = 1.25 mm and pixel c samples
// (c + 0.5) * 1.25 mm. The block boundary at 160 mm is pixel 128. The pitch is 160 / 4 = 40 mm,
// which is 32 pixels. A line covers [40k, 40k + 5) mm within the block, and a pixel is line
// while 32k <= c + 0.5 < 32k + 4, that is c from 32k to 32k + 3 (four pixels per line).
const BLOCK_PIXELS = 128
const SLAT_PITCH_PIXELS = 32
const LINE_PIXELS = 4
const MM_PER_PIXEL = (2 * BLOCK_SIZE) / PATTERN_RASTER_SIZE

const MOTIF: PatternMotif = {
  kind: 'blocks',
  blockSize: BLOCK_SIZE,
  slatsPerBlock: SLATS_PER_BLOCK,
  lineWidth: LINE_WIDTH,
}

const indices = Array.from({ length: PATTERN_RASTER_SIZE }, (_, index) => index)

function colorBytes(color: Color): number[] {
  const hex = color.srgbHex.replace('#', '')
  const channels = [0, 2, 4].map((start) => parseInt(hex.slice(start, start + 2), 16))
  return [...channels, OPAQUE]
}

function pixelAt(raster: PatternRaster, u: number, v: number): number[] {
  const start = (v * raster.size + u) * BYTES_PER_PIXEL
  return Array.from(raster.pixels.slice(start, start + BYTES_PER_PIXEL))
}

const lineKey = colorBytes(LINE).join()
const fieldKey = colorBytes(FIELD).join()

function keyAt(raster: PatternRaster, u: number, v: number): string {
  return pixelAt(raster, u, v).join()
}

function onSlatLine(offsetPixels: number): boolean {
  return offsetPixels % SLAT_PITCH_PIXELS < LINE_PIXELS
}

function expectedSlatKeys(): string[] {
  return indices.slice(0, BLOCK_PIXELS).map((p) => (onSlatLine(p) ? lineKey : fieldKey))
}

function referenceKey(u: number, v: number): string {
  const x = (u + 0.5) * MM_PER_PIXEL
  const y = (v + 0.5) * MM_PER_PIXEL
  const bottom = y < BLOCK_SIZE
  const left = x < BLOCK_SIZE
  const horizontal = bottom === left
  const withinBlock = (horizontal ? y : x) % BLOCK_SIZE
  const pitch = BLOCK_SIZE / SLATS_PER_BLOCK
  return withinBlock % pitch < LINE_WIDTH ? lineKey : fieldKey
}

describe('rasterPattern for a blocks motif', () => {
  const raster = rasterPattern(MOTIF, [FIELD, LINE])
  const slatKeys = expectedSlatKeys()
  const blockRange = indices.slice(0, BLOCK_PIXELS)
  const upperRange = indices.slice(BLOCK_PIXELS)

  it('covers one repeat cell with opaque RGBA pixels', () => {
    expect(raster.size).toBe(PATTERN_RASTER_SIZE)
    expect(raster.pixels).toHaveLength(PATTERN_RASTER_SIZE * PATTERN_RASTER_SIZE * BYTES_PER_PIXEL)
    const alphas = indices.map((v) => pixelAt(raster, 0, v)[3])
    expect(new Set(alphas)).toEqual(new Set([OPAQUE]))
  })

  it('draws horizontal slat lines in the bottom-left block, the same at every column', () => {
    for (const u of [0, 1, BLOCK_PIXELS / 2, BLOCK_PIXELS - 1]) {
      expect(blockRange.map((v) => keyAt(raster, u, v))).toEqual(slatKeys)
    }
  })

  it('draws vertical slat lines in the bottom-right block, the same at every row', () => {
    for (const v of [0, 1, BLOCK_PIXELS / 2, BLOCK_PIXELS - 1]) {
      expect(upperRange.map((u) => keyAt(raster, u, v))).toEqual(slatKeys)
    }
  })

  it('draws vertical slat lines in the top-left block and horizontal ones in the top-right', () => {
    const topRow = PATTERN_RASTER_SIZE - 1
    expect(blockRange.map((u) => keyAt(raster, u, topRow))).toEqual(slatKeys)
    expect(upperRange.map((v) => keyAt(raster, topRow, v))).toEqual(slatKeys)
  })

  it('switches between line and field color at exact slat line edges', () => {
    const lastLine = SLAT_PITCH_PIXELS + LINE_PIXELS - 1
    const firstField = SLAT_PITCH_PIXELS + LINE_PIXELS
    expect(pixelAt(raster, 0, lastLine)).toEqual(colorBytes(LINE))
    expect(pixelAt(raster, 0, firstField)).toEqual(colorBytes(FIELD))
    expect(pixelAt(raster, BLOCK_PIXELS + lastLine, 0)).toEqual(colorBytes(LINE))
    expect(pixelAt(raster, BLOCK_PIXELS + firstField, 0)).toEqual(colorBytes(FIELD))
  })

  it('matches an independent reference at every pixel', () => {
    const mismatches = indices.flatMap((v) =>
      indices.filter((u) => keyAt(raster, u, v) !== referenceKey(u, v)).map((u) => [u, v]),
    )
    expect(mismatches).toEqual([])
  })
})
