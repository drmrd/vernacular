import { describe, expect, it } from 'vitest'
import { dot, subtract } from '../geometry/vector'
import type { Point } from '../model/types'
import { eavePlanes, roofBody, roofBodyPlanes } from '../index'
import { eavePlaneHeightAt } from './roof-body'
import { sampleRoof } from './roof-samples-test-support'
import type { Roof } from '../model/roof'
import {
  gambrelRoof,
  MANSARD_BREAK_HEIGHT_MM,
  MANSARD_BREAK_RUN_MM,
  MANSARD_LOWER_PITCH,
  MANSARD_PLATE_HEIGHT_MM,
  MANSARD_UPPER_PITCH,
  mansardRoof,
  SIDES,
} from './two-plane-roof-samples-test-support'

const FLOOR = { defaultCeilingHeight: 2438 }
const LOWER_PLANE_COUNT = 4
const FASCIA_OVERHANG_MM = 500

/** How far in from its edge's plate line a plane's origin lies, along the plane's `inward`. */
/** A plane as `roofBodyPlanes` types it: a deck has no edge, so reading its run is an error. */
interface PlaneOfAnEdge {
  edgeId?: string | undefined
  origin: Point
  inward: Point
}

function runInFromPlateLine(roof: Roof, plane: PlaneOfAnEdge) {
  const edge = roof.outline.find((candidate) => candidate.id === plane.edgeId)
  if (edge === undefined) throw new Error(`no edge ${plane.edgeId}`)
  return dot(subtract(plane.origin, edge.start), plane.inward)
}

describe('roofBodyPlanes', () => {
  it('is the eave planes for a roof without a profile', () => {
    const roof = sampleRoof()

    expect(roofBodyPlanes(roof)).toStrictEqual(eavePlanes(roof))
  })

  it('starts with the eave planes in outline order for a roof with a profile', () => {
    const roof = mansardRoof()

    expect(roofBodyPlanes(roof).slice(0, LOWER_PLANE_COUNT)).toStrictEqual(eavePlanes(roof))
  })

  it('follows the lower planes with one upper plane per eave edge in outline order', () => {
    const planes = roofBodyPlanes(mansardRoof())

    expect(planes.map((plane) => plane.edgeId)).toStrictEqual([...SIDES, ...SIDES])
  })

  it('gives the lower planes the roof pitch, no rise, and no tier', () => {
    const lower = roofBodyPlanes(mansardRoof()).slice(0, LOWER_PLANE_COUNT)

    expect(lower.map((plane) => [plane.pitch, plane.rise, 'tier' in plane])).toStrictEqual(
      SIDES.map(() => [MANSARD_LOWER_PITCH, 0, false]),
    )
  })

  it('gives the upper planes the pitch above the break, the break height as rise, and tier 1', () => {
    const upper = roofBodyPlanes(mansardRoof()).slice(LOWER_PLANE_COUNT)

    expect(upper.map((plane) => [plane.pitch, plane.rise, plane.tier])).toStrictEqual(
      SIDES.map(() => [MANSARD_UPPER_PITCH, MANSARD_BREAK_HEIGHT_MM, 1]),
    )
  })

  it('puts each upper plane origin on the break line, the break run in from its eave', () => {
    const roof = mansardRoof()
    const upper = roofBodyPlanes(roof).slice(LOWER_PLANE_COUNT)

    const runs = upper.map((plane) => runInFromPlateLine(roof, plane))

    expect(runs).toStrictEqual(SIDES.map(() => MANSARD_BREAK_RUN_MM))
  })

  it('has each upper plane at the plate height plus the break height over its origin', () => {
    const roof = mansardRoof()
    const body = roofBody(roof, FLOOR)
    const upper = roofBodyPlanes(roof).slice(LOWER_PLANE_COUNT)

    const heights = upper.map((plane) => eavePlaneHeightAt(body, plane, plane.origin))

    expect(heights).toStrictEqual(
      SIDES.map(() => MANSARD_PLATE_HEIGHT_MM + MANSARD_BREAK_HEIGHT_MM),
    )
  })

  it('gives a gable edge no upper plane, so a gambrel has two lower and two upper planes', () => {
    const planes = roofBodyPlanes(gambrelRoof())

    expect(planes.map((plane) => [plane.edgeId, plane.tier])).toStrictEqual([
      ['south', undefined],
      ['north', undefined],
      ['south', 1],
      ['north', 1],
    ])
  })

  it('measures the break run from the plate line, not from the overhanging fascia', () => {
    const roof = mansardRoof({ overhang: FASCIA_OVERHANG_MM })
    const upper = roofBodyPlanes(roof).slice(LOWER_PLANE_COUNT)

    expect(upper.map((plane) => runInFromPlateLine(roof, plane))).toStrictEqual(
      SIDES.map(() => MANSARD_BREAK_RUN_MM),
    )
  })

  it('sums the run across two breaks and carries each break rise into the next', () => {
    const roof = {
      ...mansardRoof(),
      profile: {
        breaks: [
          { height: 2000, pitchAbove: 1 },
          { height: 3000, pitchAbove: 0.5 },
        ],
      },
    }
    const secondTier = roofBodyPlanes(roof).slice(2 * LOWER_PLANE_COUNT)

    const runs = secondTier.map((plane) => runInFromPlateLine(roof, plane))

    expect(secondTier.map((plane) => [plane.pitch, plane.rise, plane.tier])).toStrictEqual(
      SIDES.map(() => [0.5, 3000, 2]),
    )
    expect(runs).toStrictEqual(SIDES.map(() => 2000))
  })
})
