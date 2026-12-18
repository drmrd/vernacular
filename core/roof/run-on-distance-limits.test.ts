import { describe, expect, it } from 'vitest'
import { roofOfCorners, sampleFloor } from './joined-roof-samples-test-support'
import { SAMPLE_RAKE_OVERHANG_MM } from './roof-samples-test-support'
import { roofBody, type RoofBody } from './roof-body'
import { runOnDistance } from './run-on-distance'
import type { RoofEdgeKind } from '../model/roof'

const FLOOR = sampleFloor('ground', 0)
const TOLERANCE_DIGITS = 6
const BODY_WIDTH_MM = 4000
const BODY_DEPTH_MM = 3000
const OTHER_LEFT_MM = -2000
const OTHER_RIGHT_MM = 8000
const EAST_SIDE_LIMIT_MM = BODY_WIDTH_MM + SAMPLE_RAKE_OVERHANG_MM

/**
 * A body from (0, 0) to (4000, 3000) whose only eave is its west side, so its surface rises
 * toward the east. The run-on is measured across its south edge, toward negative y.
 */
function risingEastBody(): RoofBody {
  return roofBody(
    roofOfCorners('roof-rising-east', [
      { point: { x: 0, y: 0 }, kind: 'gable' },
      { point: { x: BODY_WIDTH_MM, y: 0 }, kind: 'gable' },
      { point: { x: BODY_WIDTH_MM, y: BODY_DEPTH_MM }, kind: 'gable' },
      { point: { x: 0, y: BODY_DEPTH_MM }, kind: 'eave' },
    ]),
    FLOOR,
  )
}

/**
 * A roof south of the body, 10000 wide, whose north eave sits on y = 0 and whose surface rises
 * southward from it. Its south edge is an eave too, rising northward, when `southKind` says so.
 */
function roofSouthOfBody(depth: number, southKind: RoofEdgeKind): RoofBody {
  return roofBody(
    roofOfCorners('roof-south', [
      { point: { x: OTHER_LEFT_MM, y: -depth }, kind: southKind },
      { point: { x: OTHER_RIGHT_MM, y: -depth }, kind: 'gable' },
      { point: { x: OTHER_RIGHT_MM, y: 0 }, kind: 'eave' },
      { point: { x: OTHER_LEFT_MM, y: 0 }, kind: 'gable' },
    ]),
    FLOOR,
  )
}

// Every plane has pitch 0.5 and the plate at 2700. With d the distance south of y = 0, the body
// stands at 2700 + 0.5 x, the north plane of the other roof at 2700 + 0.5 d, and its south plane,
// with the south eave on y = -D, at 2700 + 0.5 (D - d). The body is above the north plane where
// x > d and above the south plane where x > D - d. The east limit of the body is x = 4300.
describe('runOnDistance beyond the sides of the body', () => {
  const body = risingEastBody()

  it('stops where the body ends at its side limit, 4000 + 300 mm from the west', () => {
    // The body is above the north plane where d < x <= 4300, a triangle whose farthest corner,
    // (x, d) = (4300, 4300), sits on the east limit; the other roof reaches 6300 south.
    const other = roofSouthOfBody(6000, 'gable')

    expect(runOnDistance(body, 'south', other)).toBeCloseTo(EAST_SIDE_LIMIT_MM, TOLERANCE_DIGITS)
  })

  it('does not run on across a gap of 1400 mm where the body is above nothing', () => {
    // South plane with D = 10000: above it where d > 10000 - x, so from d = 5700 at x = 4300 on,
    // 1400 beyond the 4300 that the north plane carries from the line of the edge.
    const other = roofSouthOfBody(10000, 'eave')

    expect(runOnDistance(body, 'south', other)).toBeCloseTo(EAST_SIDE_LIMIT_MM, TOLERANCE_DIGITS)
  })

  it('does not run on to a part that only touches the end of the stretch', () => {
    // South plane with D = 8600: above it from d = 8600 - 4300 = 4300, exactly where the north
    // plane's part ends.
    const other = roofSouthOfBody(8600, 'eave')

    expect(runOnDistance(body, 'south', other)).toBeCloseTo(EAST_SIDE_LIMIT_MM, TOLERANCE_DIGITS)
  })

  it('is not extended by a part that begins in the stretch and ends where it ends', () => {
    // South plane with D = 3900 and its 400 overhang: its part reaches d = 4300, the same end.
    const other = roofSouthOfBody(3900, 'eave')

    expect(runOnDistance(body, 'south', other)).toBeCloseTo(EAST_SIDE_LIMIT_MM, TOLERANCE_DIGITS)
  })
})
