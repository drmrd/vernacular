import { beforeEach, describe, expect, it } from 'vitest'
import { teePorch } from '../porch/porch-inside-corner-samples-test-support'
import { between, hasLine, hasLineThrough, ofKind } from '../roof/joined-roof-lines-test-support'
import { expectPlaneEdges, planeHolds, roofOfAlonePorch } from './porch-roof-node-test-support'
import type { RoofSceneNode } from './roof-scene-node'
import type { Point } from '../model/types'

const EAVE_HEIGHT_MM = 2325
const RIDGE_HEIGHT_MM = 2650
const SLOPE_IDS = ['front', 'east-end', 'rear-open', 'side-open', 'side-end', 'west-end']

function sameSegment(
  fascia: { from: Point; to: Point },
  one: [number, number],
  other: [number, number],
): boolean {
  const matches = (a: Point, b: [number, number]) => a.x === b[0] && a.y === b[1]
  return (
    (matches(fascia.from, one) && matches(fascia.to, other)) ||
    (matches(fascia.from, other) && matches(fascia.to, one))
  )
}

/**
 * The T of the samples: the plate stands at 2400, the pitch is 0.25, the overhang 300, so the eaves
 * stand at 2325 and the ridge of the open piece, 2000 deep, at 2650 on y = -1000. The back of the
 * open piece stands on y = 0 from x = 5000 to the east end, and its eave on y = 300.
 */
describe.each([7000, 8000, 12000])(
  'the roof node of a T porch with its east end at %i',
  (eastEnd) => {
    let roof: RoofSceneNode
    beforeEach(() => {
      roof = roofOfAlonePorch(teePorch(eastEnd))
    })

    it('runs one valley from the ridge of the open piece through the inside corner of the deck to the eave', () => {
      const valleys = ofKind(roof.lines, 'valley')

      expect(valleys).toHaveLength(1)
      expect(
        hasLine(valleys, between([4000, -1000, RIDGE_HEIGHT_MM], [5300, 300, EAVE_HEIGHT_MM])),
      ).toBe(true)
    })

    it('runs a hip from there to the house corner', () => {
      expect(
        hasLine(
          ofKind(roof.lines, 'hip'),
          between([4000, -1000, RIDGE_HEIGHT_MM], [3000, 0, 2900]),
        ),
      ).toBe(true)
    })

    it('runs the ridge of the open piece from x = 4000 to a thousand short of the east end', () => {
      expect(
        hasLine(
          ofKind(roof.lines, 'ridge'),
          between([4000, -1000, RIDGE_HEIGHT_MM], [eastEnd - 1000, -1000, RIDGE_HEIGHT_MM]),
        ),
      ).toBe(true)
    })

    it('hips the east end of the open piece to both ends of its eave', () => {
      const hips = ofKind(roof.lines, 'hip')

      expect(
        hasLine(
          hips,
          between([eastEnd - 1000, -1000, RIDGE_HEIGHT_MM], [eastEnd + 300, -2300, EAVE_HEIGHT_MM]),
        ),
      ).toBe(true)
      expect(
        hasLine(
          hips,
          between([eastEnd - 1000, -1000, RIDGE_HEIGHT_MM], [eastEnd + 300, 300, EAVE_HEIGHT_MM]),
        ),
      ).toBe(true)
    })

    it('turns the eave of the back into the eave of the side arm with a valley at the inside corner', () => {
      expect(
        hasLine(
          ofKind(roof.lines, 'valley'),
          between([4000, -1000, RIDGE_HEIGHT_MM], [5300, 300, EAVE_HEIGHT_MM]),
        ),
      ).toBe(true)
      expect(
        hasLine(
          ofKind(roof.lines, 'eave'),
          between([eastEnd + 300, 300, EAVE_HEIGHT_MM], [5300, 300, EAVE_HEIGHT_MM]),
        ),
      ).toBe(true)
    })
  },
)

describe('the roof node of a T porch with its east end at 8000', () => {
  let roof: RoofSceneNode
  beforeEach(() => {
    roof = roofOfAlonePorch(teePorch(8000))
  })

  it('has one fascia along the open back, from the east end to the side arm', () => {
    const backs = roof.fascias.filter((fascia) => fascia.edgeId === 'rear-open')

    expect(backs).toHaveLength(1)
    expect(sameSegment(backs[0]!, [8300, 300], [5300, 300])).toBe(true)
  })

  it('has one fascia along the east side of the side arm, which starts at the back eave', () => {
    const sides = roof.fascias.filter((fascia) => fascia.edgeId === 'side-open')

    expect(sides).toHaveLength(1)
    expect(sameSegment(sides[0]!, [5300, 300], [5300, 4300])).toBe(true)
  })

  it('has one plane for each slope, under the id of its first edge', () => {
    expectPlaneEdges(roof, SLOPE_IDS)
  })

  it('has the triangle between the inside corner, the house corner, and the valley in the plane of the side arm', () => {
    expect(planeHolds(roof, 'side-open', { x: 4000, y: -333 })).toBe(true)
  })

  it('abuts the house only along the wall, not across the mouth of the side arm', () => {
    expect(hasLineThrough(roof.lines, 'abutment', { x: 1500, y: 0 })).toBe(true)
    expect(hasLineThrough(roof.lines, 'abutment', { x: 3500, y: 0 })).toBe(false)
    expect(hasLineThrough(roof.lines, 'abutment', { x: 4500, y: 0 })).toBe(false)
  })
})
