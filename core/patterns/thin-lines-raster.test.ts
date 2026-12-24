import { describe, expect, it } from 'vitest'
import { builtinFloorPatterns } from '../registries/floor-patterns'
import { getEntry } from '../registries/registry'
import type { PatternMotif } from './pattern-motif'
import { rasterPattern, type PatternRaster } from './pattern-raster'
import { colorBytes, pixelAt, FIELD, LINE } from './pattern-raster-test-support'

function isLine(raster: PatternRaster, u: number, v: number): boolean {
  return pixelAt(raster, u, v).join() === colorBytes(LINE).join()
}

const upTo = (count: number): number[] => Array.from({ length: count }, (_, index) => index)

function lineRowsInColumn(raster: PatternRaster, column: number): number[] {
  return upTo(raster.height).filter((row) => isLine(raster, column, row))
}

function lineColumnsInRow(raster: PatternRaster, row: number): number[] {
  return upTo(raster.width).filter((column) => isLine(raster, column, row))
}

function draw(motif: PatternMotif): PatternRaster {
  return rasterPattern(motif, [FIELD, LINE])
}

// A raster has at most 2048 pixels on each axis. The motifs here need more than that.

// The middle row of a course in a raster of 256 rows, and a column clear of every end joint.
const FIRST_COURSE_ROW = 64
const SECOND_COURSE_ROW = 192
const CLEAR_COLUMN = 64

describe('rasterPattern for long boards whose end joint is thinner than a pixel across', () => {
  // One pixel is 4 mm across and 1.2 mm up.
  const raster = draw({
    kind: 'courses',
    unitWidth: 8192,
    courseHeight: 150,
    stagger: 0.5,
    jointWidth: 2,
  })

  it('draws the end joint one column wide', () => {
    expect(lineColumnsInRow(raster, FIRST_COURSE_ROW)).toEqual([0])
    expect(lineColumnsInRow(raster, SECOND_COURSE_ROW)).toEqual([1024])
  })

  it('keeps the width of the long joint, which is thicker than a pixel up', () => {
    expect(lineRowsInColumn(raster, CLEAR_COLUMN)).toEqual([0, 1, 128, 129])
  })
})

describe('rasterPattern for tall courses whose course joint is thinner than a pixel up', () => {
  // One pixel is 1 mm across and 8 mm up.
  const raster = draw({
    kind: 'courses',
    unitWidth: 256,
    courseHeight: 8192,
    stagger: 0.5,
    jointWidth: 2,
  })

  it('draws the course joint one row high', () => {
    expect(lineRowsInColumn(raster, CLEAR_COLUMN)).toEqual([0, 1024])
  })

  it('keeps the width of the end joint, which is thicker than a pixel across', () => {
    expect(lineColumnsInRow(raster, 512)).toEqual([0, 1])
    expect(lineColumnsInRow(raster, 1536)).toEqual([128, 129])
  })
})

describe('rasterPattern for seams thinner than a pixel', () => {
  it('draws each seam one column wide', () => {
    const raster = draw({ kind: 'seams', seamSpacing: 20480, seamWidth: 5 })

    for (const row of [0, 1024, raster.height - 1]) {
      expect(lineColumnsInRow(raster, row)).toEqual([0])
    }
  })
})

describe('rasterPattern for blocks whose slat lines are thinner than a pixel', () => {
  // One pixel is 10 mm both ways, and each block is 1024 pixels with two slats.
  const raster = draw({ kind: 'blocks', blockSize: 10240, slatsPerBlock: 2, lineWidth: 2 })

  it('draws a slat line that runs across one row high', () => {
    expect(lineRowsInColumn(raster, 0).filter((row) => row < 1024)).toEqual([0, 512])
  })

  it('draws a slat line that runs up one column wide', () => {
    expect(lineColumnsInRow(raster, 0).filter((column) => column >= 1024)).toEqual([1024, 1536])
  })
})

describe('rasterPattern for the built-in wood plank', () => {
  it('draws an end joint in each of the two courses', () => {
    const plank = getEntry(builtinFloorPatterns, 'plank')!
    const raster = draw(plank.motif)

    expect(lineColumnsInRow(raster, FIRST_COURSE_ROW)).toHaveLength(2)
    expect(lineColumnsInRow(raster, SECOND_COURSE_ROW)).toHaveLength(2)
  })
})
