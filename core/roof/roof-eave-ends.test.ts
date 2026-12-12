import { describe, expect, it } from 'vitest'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Roof } from '../model/roof'
import type { Point } from '../model/types'
import { roofBody, type RoofPoint } from './roof-body'
import { roofEaves, type RoofEaveEnd } from './roof-eaves'
import {
  GABLE_KINDS,
  HIP_KINDS,
  isSamePointSet,
  SAMPLE_RAKE_OVERHANG_MM,
  sampleRoof,
} from './roof-samples-test-support'

const FLOOR = { defaultCeilingHeight: 2438 }
/** The sample's plate height 2700, less pitch 0.5 times the 400 mm overhang, less the 200 mm roof thickness. */
const SOFFIT_MM = 2300
/** The roof surface on the plate line. */
const PLATE_LINE_SURFACE_MM = 2700
/** The roof surface on the eave line, 400 mm out from the plate line at pitch 0.5. */
const EAVE_LINE_SURFACE_MM = 2500
/** An eave of the 10 m by 6 m gable sample: its plate line and its eave line, 400 mm further out. */
interface SampleEave {
  edgeId: string
  plateY: number
  eaveY: number
}

/** A gable end of the sample: its wall line and its rake line, 300 mm further out. */
interface SampleRake {
  wallX: number
  rakeX: number
}

const SOUTH: SampleEave = { edgeId: 'south', plateY: 0, eaveY: -400 }
const NORTH: SampleEave = { edgeId: 'north', plateY: 6000, eaveY: 6400 }
const WEST: SampleRake = { wallX: 0, rakeX: -300 }
const EAST: SampleRake = { wallX: 10000, rakeX: 10300 }

type ExpectedEnd = Pick<RoofEaveEnd, 'edgeId' | 'kind'> & { corners: readonly RoofPoint[] }

function eaveEndsOf(roof: Roof): RoofEaveEnd[] {
  return roofEaves(roofBody(roof, FLOOR)).eaveEnds
}

/** The vertical end of an eave box on the rake line, from the soffit up to the roof surface. */
function endOnRakeLine({ edgeId, plateY, eaveY }: SampleEave, { rakeX }: SampleRake): ExpectedEnd {
  const corners: RoofPoint[] = [
    { x: rakeX, y: eaveY, height: SOFFIT_MM },
    { x: rakeX, y: plateY, height: SOFFIT_MM },
    { x: rakeX, y: plateY, height: PLATE_LINE_SURFACE_MM },
    { x: rakeX, y: eaveY, height: EAVE_LINE_SURFACE_MM },
  ]
  return { edgeId, kind: 'end', corners }
}

/** The vertical return along the plate line under a rake, from the wall corner out to the rake line. */
function returnOnPlateLine(
  { edgeId, plateY }: SampleEave,
  { wallX, rakeX }: SampleRake,
): ExpectedEnd {
  const corners: RoofPoint[] = [
    { x: wallX, y: plateY, height: SOFFIT_MM },
    { x: rakeX, y: plateY, height: SOFFIT_MM },
    { x: rakeX, y: plateY, height: PLATE_LINE_SURFACE_MM },
    { x: wallX, y: plateY, height: PLATE_LINE_SURFACE_MM },
  ]
  return { edgeId, kind: 'return', corners }
}

function expectSameEnds(actual: readonly RoofEaveEnd[], expected: readonly ExpectedEnd[]): void {
  expect(actual).toHaveLength(expected.length)
  for (const wanted of expected) {
    const matches = actual.filter(
      (end) =>
        end.edgeId === wanted.edgeId &&
        end.kind === wanted.kind &&
        isSamePointSet(end.corners, wanted.corners),
    )
    expect(
      matches,
      `${wanted.kind} on ${wanted.edgeId} at ${JSON.stringify(wanted.corners)}`,
    ).toHaveLength(1)
  }
}

interface Vector {
  x: number
  y: number
  z: number
}

/** The unit normal of a polygon whose corners run counterclockwise, by Newell's method. */
function unitNormalOf(corners: readonly RoofPoint[]): Vector {
  let sum: Vector = { x: 0, y: 0, z: 0 }
  corners.forEach((current, index) => {
    const next = corners[(index + 1) % corners.length] ?? current
    sum = {
      x: sum.x + (current.y - next.y) * (current.height + next.height),
      y: sum.y + (current.height - next.height) * (current.x + next.x),
      z: sum.z + (current.x - next.x) * (current.y + next.y),
    }
  })
  const length = Math.hypot(sum.x, sum.y, sum.z)
  return { x: sum.x / length, y: sum.y / length, z: sum.z / length }
}

function endsOfKind(ends: readonly RoofEaveEnd[], kind: RoofEaveEnd['kind']): RoofEaveEnd[] {
  return ends.filter((end) => end.kind === kind)
}

function endsOnRake(
  ends: readonly RoofEaveEnd[],
  { edgeId }: SampleEave,
  { rakeX }: SampleRake,
): RoofEaveEnd[] {
  return ends.filter(
    (end) =>
      end.edgeId === edgeId &&
      end.corners.some((corner) => Math.abs(corner.x - rakeX) <= LENGTH_TOLERANCE_MM),
  )
}

function expectNormalToPoint(end: RoofEaveEnd | undefined, expected: Vector): void {
  if (end === undefined) throw new Error('no such eave end')
  const normal = unitNormalOf(end.corners)
  expect(normal.x).toBeCloseTo(expected.x, 6)
  expect(normal.y).toBeCloseTo(expected.y, 6)
  expect(normal.z).toBeCloseTo(expected.z, 6)
}

/** Which way the end and the return of each eave-rake corner face, out of the eave box. */
const OUTWARD_FACINGS: ReadonlyArray<{
  name: string
  eave: SampleEave
  rake: SampleRake
  end: Vector
  returnFace: Vector
}> = [
  {
    name: 'a rake that follows the eave in the edge loop',
    eave: SOUTH,
    rake: EAST,
    end: { x: 1, y: 0, z: 0 },
    returnFace: { x: 0, y: 1, z: 0 },
  },
  {
    name: 'a rake that comes before the eave in the edge loop',
    eave: SOUTH,
    rake: WEST,
    end: { x: -1, y: 0, z: 0 },
    returnFace: { x: 0, y: 1, z: 0 },
  },
  {
    name: 'a rake that follows a north eave',
    eave: NORTH,
    rake: WEST,
    end: { x: -1, y: 0, z: 0 },
    returnFace: { x: 0, y: -1, z: 0 },
  },
  {
    name: 'a rake that comes before a north eave',
    eave: NORTH,
    rake: EAST,
    end: { x: 1, y: 0, z: 0 },
    returnFace: { x: 0, y: -1, z: 0 },
  },
]

describe('the winding of the ends of a boxed eave', () => {
  const gableEnds = eaveEndsOf(sampleRoof(GABLE_KINDS))

  it.each(OUTWARD_FACINGS)(
    'faces the end away from the building, past the rake, for $name',
    ({ eave, rake, end }) => {
      const [only, ...others] = endsOnRake(endsOfKind(gableEnds, 'end'), eave, rake)
      expect(others).toEqual([])
      expectNormalToPoint(only, end)
    },
  )

  it.each(OUTWARD_FACINGS)(
    'faces the return toward the open space under the rake, for $name',
    ({ eave, rake, returnFace }) => {
      const [only, ...others] = endsOnRake(endsOfKind(gableEnds, 'return'), eave, rake)
      expect(others).toEqual([])
      expectNormalToPoint(only, returnFace)
    },
  )
})

/** A 10 m by 6 m trapezoid whose east gable end slants in from (10000, 0) to (8000, 6000). */
const SLANTED_EAST_END = { start: { x: 10000, y: 0 }, end: { x: 8000, y: 6000 } }

/** The x on the slanted east rake's outset line at plan height `y`. */
function slantedRakeXAt(y: number): number {
  const { start, end } = SLANTED_EAST_END
  const length = Math.hypot(end.x - start.x, end.y - start.y)
  const outward = { x: (end.y - start.y) / length, y: (start.x - end.x) / length }
  const offset = start.x * outward.x + start.y * outward.y + SAMPLE_RAKE_OVERHANG_MM
  return (offset - y * outward.y) / outward.x
}

function slantedRoof(): Roof {
  const kinds = { south: 'eave', east: 'gable', north: 'eave', west: 'gable' } as const
  const base = sampleRoof(kinds)
  const starts: Record<string, Point> = {
    east: SLANTED_EAST_END.start,
    north: SLANTED_EAST_END.end,
  }
  return {
    ...base,
    outline: base.outline.map((edge) => ({ ...edge, start: starts[edge.id] ?? edge.start })),
  }
}

function endOnSlantedRake({ edgeId, plateY, eaveY }: SampleEave): ExpectedEnd {
  const corners: RoofPoint[] = [
    { x: slantedRakeXAt(eaveY), y: eaveY, height: SOFFIT_MM },
    { x: slantedRakeXAt(plateY), y: plateY, height: SOFFIT_MM },
    { x: slantedRakeXAt(plateY), y: plateY, height: PLATE_LINE_SURFACE_MM },
    { x: slantedRakeXAt(eaveY), y: eaveY, height: EAVE_LINE_SURFACE_MM },
  ]
  return { edgeId, kind: 'end', corners }
}

describe('the ends of a boxed eave at a rake that is not square to the eave', () => {
  const slantedEnds = eaveEndsOf(slantedRoof())

  it('puts each end on the rake outset line, at its crossings with the eave and plate lines', () => {
    const eastEnds = slantedEnds.filter(
      (end) => end.kind === 'end' && end.corners.every((corner) => corner.x > 5000),
    )
    expectSameEnds(eastEnds, [endOnSlantedRake(SOUTH), endOnSlantedRake(NORTH)])
  })
})

describe('the ends of a boxed eave at a rake', () => {
  const gableEnds = eaveEndsOf(sampleRoof(GABLE_KINDS))

  it('closes both ends of each eave box of a gable roof on the rake lines', () => {
    expectSameEnds(
      gableEnds.filter((end) => end.kind === 'end'),
      [
        endOnRakeLine(SOUTH, EAST),
        endOnRakeLine(SOUTH, WEST),
        endOnRakeLine(NORTH, EAST),
        endOnRakeLine(NORTH, WEST),
      ],
    )
  })

  it('closes the side of each eave box under a rake with a return along the plate line', () => {
    expectSameEnds(
      gableEnds.filter((end) => end.kind === 'return'),
      [
        returnOnPlateLine(SOUTH, EAST),
        returnOnPlateLine(SOUTH, WEST),
        returnOnPlateLine(NORTH, EAST),
        returnOnPlateLine(NORTH, WEST),
      ],
    )
  })

  it('gives each eave-rake corner of a gable roof one end and one return, named by the roof', () => {
    expect(gableEnds).toHaveLength(8)
    expect(gableEnds.every((end) => end.roofId === 'roof-sample')).toBe(true)
  })

  it('drops the return, which would have no width, where a rake has no overhang', () => {
    const flushEnds = eaveEndsOf(sampleRoof(GABLE_KINDS, { rakeOverhang: 0 }))
    expect(flushEnds.filter((end) => end.kind === 'end')).toHaveLength(4)
    expect(flushEnds.filter((end) => end.kind === 'return')).toEqual([])
  })

  it('gives a hip roof, which has no rake, no eave ends', () => {
    expect(eaveEndsOf(sampleRoof(HIP_KINDS))).toEqual([])
  })
})
