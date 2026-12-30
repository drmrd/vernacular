import { describe, expect, it } from 'vitest'
import { getEntry } from '../registries/registry'
import { builtinSurfacePatterns, type SurfacePattern } from '../registries/surface-patterns'
import type { PatternMotif } from './pattern-motif'
import { PATTERN_RASTER_MAX_SIZE, rasterPattern, type PatternRaster } from './pattern-raster'
import { BYTES_PER_PIXEL, FIELD, LINE, colorBytes, pixelAt } from './pattern-raster-test-support'
import { patternShape, type PatternShape } from './pattern-shape'

const SMALLEST_SIDE = 256
const LARGEST_SIDE = 2048
const ALLOWED_SIDES = [SMALLEST_SIDE, 512, 1024, LARGEST_SIDE]
const HALF = 0.5
/** The middles of the two courses, blocks, or pans that a repeat cell holds along one axis. */
const MIDDLES = [1 / 4, 3 / 4]
/** How finely a line is measured, in millimeters. */
const STEP_MM = 0.05

/** Asks a line test for the true width of each line. */
const TRUE_WIDTH = { width: 0, height: 0 }

const lineKey = colorBytes(LINE).join()
const patterns = Object.values(builtinSurfacePatterns.entries)
// A cell of diamonds holds only the tips of its figures where the lines are read; the
// diamonds raster tests hold the figure in place.
const linedPatterns = patterns.filter(
  ({ motif }) => motif.kind !== 'plain' && motif.kind !== 'diamonds',
)

/** One row or column of a raster, beside the line test of the motif along the same path. */
interface Scan {
  readonly lengthMm: number
  readonly pixelCount: number
  readonly isLineAt: (mm: number) => boolean
  readonly isLinePixel: (index: number) => boolean
}

interface Stretch {
  readonly from: number
  readonly to: number
}

const upTo = (count: number): number[] => Array.from({ length: count }, (_, index) => index)

const isLineColor = (raster: PatternRaster, u: number, v: number): boolean =>
  pixelAt(raster, u, v).join() === lineKey

function rowScan(shape: PatternShape, raster: PatternRaster, fraction: number): Scan {
  const row = Math.floor(raster.height * fraction)
  const yMm = ((row + HALF) * shape.cell.height) / raster.height
  const isLine = shape.lineTest(TRUE_WIDTH)
  return {
    lengthMm: shape.cell.width,
    pixelCount: raster.width,
    isLineAt: (xMm) => isLine(xMm, yMm),
    isLinePixel: (column) => isLineColor(raster, column, row),
  }
}

function columnScan(shape: PatternShape, raster: PatternRaster, fraction: number): Scan {
  const column = Math.floor(raster.width * fraction)
  const xMm = ((column + HALF) * shape.cell.width) / raster.width
  const isLine = shape.lineTest(TRUE_WIDTH)
  return {
    lengthMm: shape.cell.height,
    pixelCount: raster.height,
    isLineAt: (yMm) => isLine(xMm, yMm),
    isLinePixel: (row) => isLineColor(raster, column, row),
  }
}

function lineStretches(scan: Scan): Stretch[] {
  const count = Math.round(scan.lengthMm / STEP_MM)
  const isOn = (step: number): boolean =>
    step >= 0 && step < count && scan.isLineAt((step + HALF) * STEP_MM)
  const steps = upTo(count + 1)
  const ends = steps.filter((step) => !isOn(step) && isOn(step - 1))
  return steps
    .filter((step) => isOn(step) && !isOn(step - 1))
    .map((start, index) => ({ from: start * STEP_MM, to: ends[index]! * STEP_MM }))
}

/** The lines of the motif that the pixels miss or widen, and the line pixels on no line. */
function lineFaults(scan: Scan): string[] {
  const pixelMm = scan.lengthMm / scan.pixelCount
  const centers = upTo(scan.pixelCount)
    .filter(scan.isLinePixel)
    .map((index) => (index + HALF) * pixelMm)
  const stretches = lineStretches(scan)
  const isNear = (center: number, { from, to }: Stretch): boolean =>
    center >= from - pixelMm && center <= to + pixelMm
  const isMissedOrWide = (stretch: Stretch): boolean => {
    const pixels = centers.filter((center) => isNear(center, stretch)).length
    return pixels === 0 || pixels * pixelMm > stretch.to - stretch.from + pixelMm + STEP_MM
  }
  const stray = centers.filter((center) => !stretches.some((stretch) => isNear(center, stretch)))
  return [
    ...stretches.filter(isMissedOrWide).map(({ from }) => `line at ${from.toFixed(2)} mm`),
    ...stray.map((center) => `stray line pixel at ${center.toFixed(2)} mm`),
  ]
}

function plank(): SurfacePattern {
  const pattern = getEntry(builtinSurfacePatterns, 'plank')
  if (pattern === undefined) throw new Error('missing builtin pattern plank')
  return pattern
}

describe('the raster of the registry plank', () => {
  const PLANK_WIDTH = 1024
  const raster = rasterPattern(plank().motif, [FIELD, LINE])

  const lineColumns = (fraction: number): number[] => {
    const row = Math.floor(raster.height * fraction)
    return upTo(raster.width).filter((column) => isLineColor(raster, column, row))
  }

  it('has more pixels along its boards than across them', () => {
    expect([raster.width, raster.height]).toEqual([PLANK_WIDTH, SMALLEST_SIDE])
    expect(raster.pixels).toHaveLength(PLANK_WIDTH * SMALLEST_SIDE * BYTES_PER_PIXEL)
  })

  it('draws an end joint in each of the two rows of boards, half a board apart', () => {
    const [lower, upper] = MIDDLES.map(lineColumns)

    expect(lower).not.toEqual([])
    expect(upper).not.toEqual([])
    expect(Math.abs(upper![0]! - lower![0]!)).toBe(raster.width / 2)
  })
})

describe.each(linedPatterns)('the lines of the registry pattern $id', ({ motif }) => {
  const shape = patternShape(motif)
  const raster = rasterPattern(motif, [FIELD, LINE])

  it('shows each line of the motif in its place and no wider than one pixel more', () => {
    const scans = MIDDLES.flatMap((middle) => [
      rowScan(shape, raster, middle),
      columnScan(shape, raster, middle),
    ])

    expect(scans.flatMap(lineStretches)).not.toEqual([])
    expect(scans.flatMap(lineFaults)).toEqual([])
  })
})

describe.each(patterns)('the raster of the registry pattern $id', ({ motif }) => {
  const shape = patternShape(motif)
  const raster = rasterPattern(motif, [FIELD, LINE])

  it('has on each axis the fewest pixels that give its line one of them', () => {
    const axes = [
      { lengthMm: shape.cell.width, side: raster.width },
      { lengthMm: shape.cell.height, side: raster.height },
    ]

    for (const { lengthMm, side } of axes) {
      expect(ALLOWED_SIDES).toContain(side)
      expect(lengthMm / side).toBeLessThanOrEqual(shape.lineWidth)
      expect(side === SMALLEST_SIDE || (2 * lengthMm) / side > shape.lineWidth).toBe(true)
    }
  })
})

describe('the raster of a motif with a very thin line', () => {
  const hairline: PatternMotif = {
    kind: 'courses',
    unitWidth: 4096,
    courseHeight: 128,
    stagger: 0.5,
    jointWidth: 1,
  }

  it('stops at the largest side on the axis that would need more', () => {
    const raster = rasterPattern(hairline, [FIELD, LINE])

    expect(PATTERN_RASTER_MAX_SIZE).toBe(LARGEST_SIDE)
    expect([raster.width, raster.height]).toEqual([LARGEST_SIDE, SMALLEST_SIDE])
  })
})

describe('patternShape line width', () => {
  const motifs: [PatternMotif, number][] = [
    [{ kind: 'courses', unitWidth: 300, courseHeight: 100, stagger: 0.5, jointWidth: 4 }, 4],
    [{ kind: 'seams', seamSpacing: 400, seamWidth: 10 }, 10],
    [{ kind: 'blocks', blockSize: 120, slatsPerBlock: 3, lineWidth: 2 }, 2],
    [{ kind: 'laps', exposure: 128, shadowWidth: 8 }, 8],
    [{ kind: 'battens', spacing: 256, battenWidth: 64, shadowWidth: 8 }, 8],
    [
      {
        kind: 'diamonds',
        repeatWidth: 256,
        repeatHeight: 256,
        figureWidth: 40,
        figureHeight: 64,
      },
      40,
    ],
    [
      {
        kind: 'bond',
        stretcherModule: 400,
        headersPerStretcher: 2,
        courseHeight: 100,
        jointWidth: 10,
        courses: [
          { units: ['stretcher', 'header'], shift: [] },
          { units: ['stretcher', 'header'], shift: ['half-stretcher', 'half-header'] },
        ],
      },
      10,
    ],
  ]

  it.each(motifs)(
    'is the joint, seam, slat, shadow line, or small figure of %o',
    (motif, lineWidth) => {
      expect(patternShape(motif).lineWidth).toBe(lineWidth)
    },
  )
})
