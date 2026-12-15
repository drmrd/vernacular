import { midpoint } from '../geometry/point'
import { describe, expect, it } from 'vitest'
import {
  between,
  expectLinesAmongOthersAsAlone,
  hasLineThrough,
  joinedLinesOf,
  LENGTH_DIGITS,
  ofKind,
  planLength,
} from './joined-roof-lines-test-support'
import {
  joinedSamplePorch,
  mainRoof,
  oneStory,
  shallowBayRoof,
  underMain,
  VERTEX_TOLERANCE_MM,
  wingThroughWallRoof,
} from './joined-roof-samples-test-support'
import { distanceToSegment } from './roof-face-test-support'
import { isSameLineSet } from './roof-samples-test-support'

const MAIN_ID = mainRoof().id
const PORCH_ID = joinedSamplePorch().id
const SHALLOW_BAY_HIP_PLAN_LENGTH_MM = 649.435
const WING_ABUTMENT_LENGTH_MM = 2400

describe('joinedRoofLines of a bay whose hips lie under the main eave', () => {
  const project = underMain([shallowBayRoof()])
  const lines = joinedLinesOf(project, shallowBayRoof().id)

  it('lists the two hips, though the middle of each lies inside the footprint of main', () => {
    const hips = ofKind(lines, 'hip')

    expect(
      isSameLineSet(hips, [
        between([600, -600, 2700], [848.528, 0, 3000]),
        between([2400, -600, 2700], [2151.472, 0, 3000]),
      ]),
    ).toBe(true)
    for (const hip of hips) {
      expect(planLength(hip)).toBeCloseTo(SHALLOW_BAY_HIP_PLAN_LENGTH_MM, LENGTH_DIGITS)
    }
  })

  it('lists no ridge and no valley', () => {
    expect(ofKind(lines, 'ridge')).toEqual([])
    expect(ofKind(lines, 'valley')).toEqual([])
  })

  it('keeps the eaves and the abutments against the wall of the bay', () => {
    expect(
      isSameLineSet(ofKind(lines, 'eave'), [
        between([0, 0, 2700], [600, -600, 2700]),
        between([600, -600, 2700], [2400, -600, 2700]),
        between([2400, -600, 2700], [3000, 0, 2700]),
      ]),
    ).toBe(true)
    expect(
      isSameLineSet(ofKind(lines, 'abutment'), [
        between([0, 0, 2700], [848.528, 0, 3000]),
        between([848.528, 0, 3000], [2151.472, 0, 3000]),
        between([2151.472, 0, 3000], [3000, 0, 2700]),
      ]),
    ).toBe(true)
  })

  it('gives the main roof, over the bay, the lines it has alone', () => {
    expectLinesAmongOthersAsAlone(project, MAIN_ID)
  })
})

describe('joinedRoofLines of a wing that runs through the main wall', () => {
  const lines = joinedLinesOf(underMain([wingThroughWallRoof()]), wingThroughWallRoof().id)

  it('lists the two abutments where main cuts the wing, on y = 6000', () => {
    const abutments = ofKind(lines, 'abutment')

    expect(
      isSameLineSet(abutments, [
        between([2600, 6000, 2500], [5000, 6000, 3700]),
        between([7400, 6000, 2500], [5000, 6000, 3700]),
      ]),
    ).toBe(true)
    for (const abutment of abutments) {
      expect(planLength(abutment)).toBeCloseTo(WING_ABUTMENT_LENGTH_MM, LENGTH_DIGITS)
    }
  })

  it('lists the ridge from the cut to the gable end, and only the two rakes of the gable end', () => {
    expect(
      isSameLineSet(ofKind(lines, 'ridge'), [between([5000, 6000, 3700], [5000, 10300, 3700])]),
    ).toBe(true)
    expect(
      isSameLineSet(ofKind(lines, 'rake'), [
        between([7400, 10300, 2500], [5000, 10300, 3700]),
        between([2600, 10300, 2500], [5000, 10300, 3700]),
      ]),
    ).toBe(true)
  })
})

describe('joinedRoofLines of a porch roof that passes under the house eave', () => {
  const project = oneStory([mainRoof()], [joinedSamplePorch()])
  const lines = joinedLinesOf(project, PORCH_ID)

  it('lists exactly six abutments, against the fascia, the soffit, and the house wall', () => {
    expect(
      isSameLineSet(ofKind(lines, 'abutment'), [
        between([7400, -400, 2300], [6600, -400, 2500]),
        between([2600, -400, 2300], [3400, -400, 2500]),
        between([7400, -400, 2300], [7400, 0, 2300]),
        between([2600, -400, 2300], [2600, 0, 2300]),
        between([8300, 0, 2075], [7400, 0, 2300]),
        between([1700, 0, 2075], [2600, 0, 2300]),
      ]),
    ).toBe(true)
  })

  it('lists no line along the eave where the porch plane carries on under it', () => {
    const carriedOn = [
      [
        { x: 7400, y: -400 },
        { x: 8300, y: -400 },
      ],
      [
        { x: 1700, y: -400 },
        { x: 2600, y: -400 },
      ],
    ] as const

    for (const [start, end] of carriedOn) {
      for (const { from, to } of lines) {
        expect(distanceToSegment(midpoint(from, to), start, end)).toBeGreaterThan(
          VERTEX_TOLERANCE_MM,
        )
      }
    }
  })

  it('lists the two hips of the porch and no valley', () => {
    expect(
      isSameLineSet(ofKind(lines, 'hip'), [
        between([8300, -2300, 2075], [6200, -200, 2600]),
        between([1700, -2300, 2075], [3800, -200, 2600]),
      ]),
    ).toBe(true)
    expect(ofKind(lines, 'valley')).toEqual([])
  })

  it('lists an abutment where the porch plane stops against the fascia, at x = 7000', () => {
    expect(hasLineThrough(lines, 'abutment', { x: 7000, y: -400 })).toBe(true)
  })
})
