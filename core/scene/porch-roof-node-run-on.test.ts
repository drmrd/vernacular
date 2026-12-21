import { beforeEach, describe, expect, it } from 'vitest'
import { wrapAroundPorch } from '../porch/porch-inside-corner-samples-test-support'
import { between, hasLine, ofKind } from '../roof/joined-roof-lines-test-support'
import { mainRoof } from '../roof/joined-roof-samples-test-support'
import { withoutPlateHeight } from '../roof/porch-run-on-test-support'
import { GABLE_KINDS, sampleRoof } from '../roof/roof-samples-test-support'
import {
  expectAreaOf,
  expectPlaneEdges,
  planeAreaOf,
  roofOfPorchBeside,
} from './porch-roof-node-test-support'
import type { RoofSceneNode } from './roof-scene-node'

const OPEN_EDGES = ['south', 'east-end', 'north-end', 'west']
const NEAR_MM = 1

/**
 * The wrap-around porch has a plate of 2400 and a pitch of 0.25, so a point d from the eave line of
 * a side, in plan, stands at 2400 + 0.25 * d. The hips of the porch run at 45 degrees from the outer
 * corners of its eaves. At the wall they stand at 2400 + 0.25 * 2000 = 2900, and at the end of the
 * run-on, 800 further in at both walls, the point (800, 800) stands 2800 from both the south and
 * the west eave line, so at 2400 + 0.25 * 2800 = 3100, where the house slope 2700 + 0.5 * 800 is
 * as high. The east hip leaves the wall at (8000, 0) and meets the house at (7200, 800), 2800 from the
 * east eave line x = 10000. The north hip leaves the wall at (0, 4000), 2000 from the north eave line
 * y = 6000, and meets the house at (800, 3200).
 */
describe('the roof node of a wrap-around porch whose roof runs on over a hip house roof', () => {
  let roof: RoofSceneNode
  beforeEach(() => {
    roof = roofOfPorchBeside([mainRoof()], wrapAroundPorch())
  })

  it.each([
    ['from the south-west corner of the house', [0, 0, 2900], [800, 800, 3100]],
    ['from the south end of the south wall', [8000, 0, 2900], [7200, 800, 3100]],
    ['from the north end of the west wall', [0, 4000, 2900], [800, 3200, 3100]],
  ] as const)('carries a hip on %s up to the house roof', (_where, from, to) => {
    expect(hasLine(ofKind(roof.lines, 'hip'), between([...from], [...to]))).toBe(true)
  })

  it('has no abutment line, because both bodies run on over the house roof', () => {
    expect(ofKind(roof.lines, 'abutment')).toStrictEqual([])
  })

  it('has one plane for each open edge, and its top where the hips meet the house roof', () => {
    expectPlaneEdges(roof, OPEN_EDGES)
    expect(roof.top).toBeCloseTo(3100, 6)
  })

  /**
   * The south plane runs from its eave at y = -2300 to y = 800, 3100 deep. It is 12600 long at
   * the eave, -2300 to 10300, and each hip takes 3100 off either end, so 6400 long at y = 800:
   * (12600 + 6400) / 2 * 3100 = 29,450,000. The west plane runs from x = -2300 to x = 800, 3100
   * deep, and is 8600 long at its eave and 2400 long at x = 800: (8600 + 2400) / 2 * 3100 = 17,050,000.
   */
  it.each([
    ['south, from its eave to the line 800 mm past the wall', 'south', 29_450_000],
    ['west, from its eave to the line 800 mm past the wall', 'west', 17_050_000],
  ])('covers the plane %s', (_shape, edgeId, areaMm2) => {
    expectAreaOf(planeAreaOf(roof, [edgeId]), areaMm2)
  })
})

describe('the roof node of a wrap-around porch whose plate is the wall height', () => {
  it('carries the hips on 2000 mm to the house roof, which stands at 3700 there', () => {
    const roof = roofOfPorchBeside([mainRoof()], withoutPlateHeight(wrapAroundPorch()))

    const hips = ofKind(roof.lines, 'hip')

    expect(hasLine(hips, between([0, 0, 3200], [2000, 2000, 3700]))).toBe(true)
    expect(hasLine(hips, between([8000, 0, 3200], [6000, 2000, 3700]))).toBe(true)
    expect(hasLine(hips, between([0, 4000, 3200], [2000, 2000, 3700]))).toBe(true)
    expect(roof.top).toBeCloseTo(3700, 6)
  })
})

describe('the roof node of a wrap-around porch beside a house with a gable roof', () => {
  let roof: RoofSceneNode
  beforeEach(() => {
    roof = roofOfPorchBeside([sampleRoof(GABLE_KINDS)], wrapAroundPorch())
  })

  it('keeps the abutment lines of the west arm along the gable wall', () => {
    const abutments = ofKind(roof.lines, 'abutment')

    expect(hasLine(abutments, between([0, 0, 2900], [0, 4000, 2900]))).toBe(true)
    expect(hasLine(abutments, between([0, 4000, 2900], [0, 6000, 2400]))).toBe(true)
  })

  it('has no abutment line along the south wall, where the south body runs on', () => {
    const alongTheSouthWall = ofKind(roof.lines, 'abutment').filter(
      ({ from, to }) => Math.abs(from.y) <= NEAR_MM && Math.abs(to.y) <= NEAR_MM,
    )

    expect(alongTheSouthWall).toStrictEqual([])
  })
})
