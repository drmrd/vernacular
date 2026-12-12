import { describe, expect, it } from 'vitest'
import type { Roof } from '../model/roof'
import { roofBody, type RoofPoint } from './roof-body'
import { roofEaves, type RoofEaveEnd } from './roof-eaves'
import { GABLE_KINDS, HIP_KINDS, isSamePointSet, sampleRoof } from './roof-samples-test-support'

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

type ExpectedEnd = Pick<RoofEaveEnd, 'edgeId' | 'kind' | 'corners'>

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

  it('gives a hip roof, which has no rake, no eave ends', () => {
    expect(eaveEndsOf(sampleRoof(HIP_KINDS))).toEqual([])
  })
})
