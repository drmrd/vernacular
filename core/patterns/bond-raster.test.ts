import { describe, expect, it } from 'vitest'
import type { BondCourse, BondStep, BondUnit } from '../index'
import { bondCellSize, bondCourseBricks, bondLineTest, type BondMotif } from './bond-raster'
import { rasterPattern } from './pattern-raster'
import {
  FIELD,
  LINE,
  OPAQUE,
  colorBytes,
  lineColumnsInRow,
  lineRowsInColumn,
  pixelAt,
} from './pattern-raster-test-support'
import { patternShape } from './pattern-shape'
import { rasterPatternSwatch } from './pattern-swatch'
import { motifUnitSize, patternTiling } from './pattern-tiling'

const S: BondUnit = 'stretcher'
const H: BondUnit = 'header'
const HALF_S: BondStep = 'half-stretcher'
const HALF_H: BondStep = 'half-header'
const THIRD_S: BondStep = 'third-stretcher'

const course = (units: BondUnit[], ...shift: BondStep[]): BondCourse => ({ units, shift })

/** A motif of the usual test size: module 400, course 100, joint 10, two headers to a stretcher. */
const bond = (...courses: BondCourse[]): BondMotif => ({
  kind: 'bond',
  stretcherModule: 400,
  headersPerStretcher: 2,
  courseHeight: 100,
  jointWidth: 10,
  courses,
})

const HALF: BondMotif = {
  ...bond(course([S]), course([S], HALF_S)),
  stretcherModule: 256,
  courseHeight: 64,
  jointWidth: 8,
}
const FLEMISH = bond(course([S, H]), course([S, H], HALF_S, HALF_H))
const ENGLISH = bond(course([S]), course([H], HALF_H))
const MIXED = bond(course([S, H]), course([S]))
const THIRD: BondMotif = { ...bond(course([S]), course([S], THIRD_S)), stretcherModule: 600 }
const LONG = { stretcherModule: 600, headersPerStretcher: 3 }
const LONG_FLEMISH: BondMotif = { ...FLEMISH, ...LONG }
const LONG_ENGLISH: BondMotif = { ...ENGLISH, ...LONG }
const THREE_COURSES = bond(course([S]), course([S], HALF_S), course([H], HALF_H))

const MOTIFS: [string, BondMotif][] = [
  ['HALF', HALF],
  ['FLEMISH', FLEMISH],
  ['ENGLISH', ENGLISH],
  ['MIXED', MIXED],
  ['THIRD', THIRD],
  ['LONG_FLEMISH', LONG_FLEMISH],
  ['LONG_ENGLISH', LONG_ENGLISH],
]

const stretcher = (start: number, length: number) => ({ kind: S, start, length })
const header = (start: number, length: number) => ({ kind: H, start, length })

const startsOf = (motif: BondMotif, courseIndex: number): number[] =>
  bondCourseBricks(motif, courseIndex).map(({ start }) => start)

/** A point in millimeters, and whether it lies on a joint. */
type Sample = readonly [xMm: number, yMm: number, isOnLine: boolean]

const TRUE_WIDTH = { width: 0, height: 0 }

const BED_SAMPLES: Sample[] = [
  ...[5, 250, 599].flatMap((x) => [0, 5, 9, 100, 105, 109].map((y): Sample => [x, y, true])),
  [200, 50, false],
  [250, 10, false],
  [250, 110, false],
]
const VERTICAL_SAMPLES: Sample[] = [
  ...[0, 9, 400, 409].map((x): Sample => [x, 50, true]),
  ...[10, 200, 399, 500].map((x): Sample => [x, 50, false]),
  ...[100, 109, 300, 309].map((x): Sample => [x, 150, true]),
  ...[0, 400].map((x): Sample => [x, 150, false]),
]
/** One header per cell, so the joint that starts at 50 passes the right edge at 100. */
const PASSING: BondMotif = {
  ...bond(course([H], HALF_H)),
  stretcherModule: 200,
  courseHeight: 200,
  jointWidth: 60,
}
const PASSING_SAMPLES: Sample[] = [
  ...[50, 109, 150, 199, 0, 9].map((x): Sample => [x, 100, true]),
  ...[11, 49, 111].map((x): Sample => [x, 100, false]),
]

const THREE_COURSE_SAMPLES: Sample[] = [
  [0, 50, true],
  ...[100, 200].map((x): Sample => [x, 50, false]),
  [200, 150, true],
  ...[0, 100].map((x): Sample => [x, 150, false]),
  ...[100, 300].map((x): Sample => [x, 250, true]),
  ...[0, 200].map((x): Sample => [x, 250, false]),
]

type Offset = readonly [dxMm: number, dyMm: number]

function answers(motif: BondMotif, samples: Sample[], [dx, dy]: Offset = [0, 0]): Sample[] {
  const onLine = patternShape(motif).lineTest(TRUE_WIDTH)
  return samples.map(([x, y]) => [x, y, onLine(x + dx, y + dy)])
}

describe('the cell of a bond', () => {
  it.each([
    ['HALF', HALF, { width: 256, height: 128 }],
    ['FLEMISH', FLEMISH, { width: 600, height: 200 }],
    ['ENGLISH', ENGLISH, { width: 400, height: 200 }],
    ['MIXED', MIXED, { width: 1200, height: 200 }],
    ['THIRD', THIRD, { width: 600, height: 200 }],
    ['LONG_FLEMISH', LONG_FLEMISH, { width: 800, height: 200 }],
    ['LONG_ENGLISH', LONG_ENGLISH, { width: 600, height: 200 }],
    ['THREE_COURSES', THREE_COURSES, { width: 400, height: 300 }],
  ])('holds a whole number of each course of %s', (_name, motif, cell) => {
    expect(bondCellSize(motif)).toEqual(cell)
    expect(patternShape(motif).cell).toEqual(bondCellSize(motif))
  })

  it('takes its unit size from the course height', () => {
    expect(motifUnitSize(HALF)).toBe(64)
    expect(patternTiling(HALF, 32)).toEqual({ width: 128, height: 64 })
  })
})

describe('the bricks of a bond course', () => {
  it('move half a stretcher in the second course of a half bond', () => {
    expect(bondCourseBricks(HALF, 0)).toEqual([stretcher(0, 256)])
    expect(bondCourseBricks(HALF, 1)).toEqual([stretcher(128, 256)])
  })

  it('alternate stretchers and headers, ordered by where they start', () => {
    expect(bondCourseBricks(FLEMISH, 0)).toEqual([stretcher(0, 400), header(400, 200)])
    expect(bondCourseBricks(FLEMISH, 1)).toEqual([header(100, 200), stretcher(300, 400)])
  })

  it('repeat the unit list across the cell', () => {
    expect(bondCourseBricks(ENGLISH, 1)).toEqual([header(100, 200), header(300, 200)])
    expect(bondCourseBricks(LONG_ENGLISH, 1)).toEqual([100, 300, 500].map((x) => header(x, 200)))
    expect(bondCourseBricks(LONG_FLEMISH, 1)).toEqual([header(200, 200), stretcher(400, 600)])
    expect(bondCourseBricks(MIXED, 0)).toEqual([
      stretcher(0, 400),
      header(400, 200),
      stretcher(600, 400),
      header(1000, 200),
    ])
  })

  it('move a third of a stretcher, however many headers fill it', () => {
    expect(bondCourseBricks(THIRD, 0)).toEqual([stretcher(0, 600)])
    expect(bondCourseBricks(THIRD, 1)).toEqual([stretcher(200, 600)])
    expect(startsOf({ ...THIRD, headersPerStretcher: 3 }, 1)).toEqual([200])
  })

  it('wrap a shift at the length of the course', () => {
    const shifted = (...shift: BondStep[]) =>
      bondCourseBricks({ ...THIRD, courses: [course([S], ...shift)] }, 0)

    expect(shifted(HALF_S)).toEqual([stretcher(300, 600)])
    expect(shifted(HALF_S, HALF_S, HALF_S)).toEqual(shifted(HALF_S))
    expect(shifted()).toEqual([stretcher(0, 600)])
    expect(shifted(HALF_S, HALF_S)).toEqual(shifted())
    expect(shifted(THIRD_S, THIRD_S, THIRD_S)).toEqual(shifted())
  })

  it('do not depend on the order of the steps in a shift', () => {
    const swapped = bond(course([S, H], HALF_H, HALF_S))

    expect(bondCourseBricks(swapped, 0)).toEqual(bondCourseBricks(FLEMISH, 1))
  })

  it.each(MOTIFS)('fill the cell from left to right in %s', (_name, motif) => {
    for (const courseIndex of motif.courses.keys()) {
      const bricks = bondCourseBricks(motif, courseIndex)
      const starts = startsOf(motif, courseIndex)
      const filled = bricks.reduce((sum, { length }) => sum + length, 0)

      expect(filled).toBe(bondCellSize(motif).width)
      expect(starts).toEqual([...new Set(starts)].sort((a, b) => a - b))
    }
  })
})

describe('the joints of a bond', () => {
  it('lay a bed joint at the bottom of every course', () => {
    expect(answers(FLEMISH, BED_SAMPLES)).toEqual(BED_SAMPLES)
  })

  it('lay a vertical joint at the start of every brick, up to the top of its course', () => {
    expect(answers(FLEMISH, VERTICAL_SAMPLES)).toEqual(VERTICAL_SAMPLES)
  })

  it('go on at the left edge of the cell when they pass the right one', () => {
    expect(bondCellSize(PASSING)).toEqual({ width: 100, height: 200 })
    expect(startsOf(PASSING, 0)).toEqual([50])
    expect(answers(PASSING, PASSING_SAMPLES)).toEqual(PASSING_SAMPLES)
  })

  it('take each course of a repeat of three from its own height', () => {
    expect(answers(THREE_COURSES, THREE_COURSE_SAMPLES)).toEqual(THREE_COURSE_SAMPLES)
  })

  it.each([
    ['bed joints', FLEMISH, BED_SAMPLES],
    ['vertical joints', FLEMISH, VERTICAL_SAMPLES],
    ['a joint past the edge', PASSING, PASSING_SAMPLES],
    ['a repeat of three courses', THREE_COURSES, THREE_COURSE_SAMPLES],
  ])('repeat with the cell in both directions: %s', (_name, motif, samples) => {
    const { width, height } = bondCellSize(motif)

    const offsets: Offset[] = [
      [width, height],
      [-width, -height],
      [width, 0],
      [0, height],
    ]

    for (const offset of offsets) {
      expect(answers(motif, samples, offset)).toEqual(samples)
    }
  })

  it('are widened to the least line, each measured from its start', () => {
    const onLine = bondLineTest({ ...FLEMISH, jointWidth: 1 }, { width: 4, height: 6 })

    expect([onLine(200, 5.9), onLine(200, 6)]).toEqual([true, false])
    expect([onLine(3.9, 50), onLine(4, 50)]).toEqual([true, false])
    expect([onLine(403.9, 50), onLine(404, 50)]).toEqual([true, false])
  })
})

const upFrom = (first: number, count: number): number[] =>
  Array.from({ length: count }, (_, index) => first + index)

describe('the raster of a bond', () => {
  it('draws the bed joints and the head joints of both courses, all opaque', () => {
    const raster = rasterPattern(HALF, [FIELD, LINE])

    expect([raster.width, raster.height]).toEqual([256, 256])
    expect(lineRowsInColumn(raster, 64)).toEqual([...upFrom(0, 16), ...upFrom(128, 16)])
    expect(lineColumnsInRow(raster, 64)).toEqual(upFrom(0, 8))
    expect(lineColumnsInRow(raster, 200)).toEqual(upFrom(128, 8))
    expect(raster.pixels.filter((_, index) => index % 4 === 3).every((a) => a === OPAQUE)).toBe(
      true,
    )
  })

  it('shows bricks and mortar in its swatch', () => {
    const size = { width: 192, height: 128 }
    const swatch = rasterPatternSwatch(FLEMISH, [FIELD, LINE], size)
    const seen = upFrom(0, size.height).flatMap((v) =>
      upFrom(0, size.width).map((u) => pixelAt(swatch, u, v).join()),
    )

    expect(new Set(seen)).toEqual(new Set([FIELD, LINE].map((color) => colorBytes(color).join())))
  })

  it('has as many pixels as a joint thinner than one of the smallest raster needs', () => {
    const raster = rasterPattern({ ...HALF, jointWidth: 0.4 }, [FIELD, LINE])

    expect([raster.width, raster.height]).toEqual([1024, 512])
    expect(lineRowsInColumn(raster, 256)).toEqual([0, 1, 256, 257])
    expect(lineColumnsInRow(raster, 128)).toEqual([0, 1])
    expect(lineColumnsInRow(raster, 384)).toEqual([512, 513])
  })

  it('draws a joint that the largest raster cannot hold as one column', () => {
    const wide = { ...HALF, stretcherModule: 8192, jointWidth: 2 }
    const raster = rasterPattern(wide, [FIELD, LINE])

    expect([raster.width, raster.height]).toEqual([2048, 256])
    expect(lineColumnsInRow(raster, 64)).toEqual([0])
    expect(lineColumnsInRow(raster, 192)).toEqual([1024])
    expect(lineRowsInColumn(raster, 64)).toEqual([...upFrom(0, 4), ...upFrom(128, 4)])
  })
})
