import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { deriveRoofGeometry, type RoofFace, type RoofPoint } from '../index'
import { SLOW_PROPERTY_TIMEOUT_MS, twoPlaneRoofArbitrary } from './roof-arbitraries-test-support'
import { isSameLineSet, sampleRoof } from './roof-samples-test-support'
import { between, hasLine, joinedLinesOf, ofKind } from './joined-roof-lines-test-support'
import { oneStory } from './joined-roof-samples-test-support'
import { gambrelRoof, mansardRoof } from './two-plane-roof-samples-test-support'

const FLOOR = { defaultCeilingHeight: 2438 }
const PROPERTY_RUNS = 200
const TWO_PLANE_SEED = 20261218

const MANSARD_EAVES = [
  between([0, 0, 3000], [10000, 0, 3000]),
  between([10000, 0, 3000], [10000, 8000, 3000]),
  between([10000, 8000, 3000], [0, 8000, 3000]),
  between([0, 8000, 3000], [0, 0, 3000]),
]
const MANSARD_LOWER_HIPS = [
  between([0, 0, 3000], [1000, 1000, 5000]),
  between([10000, 0, 3000], [9000, 1000, 5000]),
  between([10000, 8000, 3000], [9000, 7000, 5000]),
  between([0, 8000, 3000], [1000, 7000, 5000]),
]
const MANSARD_BREAKS = [
  between([1000, 1000, 5000], [9000, 1000, 5000]),
  between([9000, 1000, 5000], [9000, 7000, 5000]),
  between([9000, 7000, 5000], [1000, 7000, 5000]),
  between([1000, 7000, 5000], [1000, 1000, 5000]),
]
const MANSARD_UPPER_HIPS = [
  between([1000, 1000, 5000], [4000, 4000, 6500]),
  between([9000, 1000, 5000], [6000, 4000, 6500]),
  between([9000, 7000, 5000], [6000, 4000, 6500]),
  between([1000, 7000, 5000], [4000, 4000, 6500]),
]
const MANSARD_RIDGES = [between([4000, 4000, 6500], [6000, 4000, 6500])]

const GAMBREL_EAVES = [
  between([0, 0, 3000], [10000, 0, 3000]),
  between([10000, 8000, 3000], [0, 8000, 3000]),
]
/** Each gable end is topped by four rakes: two up the lower slope and two up the upper slope. */
const GAMBREL_RAKES = [
  between([10000, 0, 3000], [10000, 1000, 5000]),
  between([10000, 1000, 5000], [10000, 4000, 6500]),
  between([10000, 4000, 6500], [10000, 7000, 5000]),
  between([10000, 7000, 5000], [10000, 8000, 3000]),
  between([0, 0, 3000], [0, 1000, 5000]),
  between([0, 1000, 5000], [0, 4000, 6500]),
  between([0, 4000, 6500], [0, 7000, 5000]),
  between([0, 7000, 5000], [0, 8000, 3000]),
]
const GAMBREL_BREAKS = [
  between([0, 1000, 5000], [10000, 1000, 5000]),
  between([0, 7000, 5000], [10000, 7000, 5000]),
]
const GAMBREL_RIDGES = [between([0, 4000, 6500], [10000, 4000, 6500])]

describe('the lines of a mansard', () => {
  const lines = deriveRoofGeometry(mansardRoof(), FLOOR).lines

  it('are four eaves, four lower hips, four breaks, four upper hips, and one ridge', () => {
    expect(isSameLineSet(ofKind(lines, 'eave'), MANSARD_EAVES)).toBe(true)
    expect(
      isSameLineSet(ofKind(lines, 'hip'), [...MANSARD_LOWER_HIPS, ...MANSARD_UPPER_HIPS]),
    ).toBe(true)
    expect(isSameLineSet(ofKind(lines, 'break'), MANSARD_BREAKS)).toBe(true)
    expect(isSameLineSet(ofKind(lines, 'ridge'), MANSARD_RIDGES)).toBe(true)
    expect(lines).toHaveLength(
      MANSARD_EAVES.length +
        MANSARD_LOWER_HIPS.length +
        MANSARD_BREAKS.length +
        MANSARD_UPPER_HIPS.length +
        MANSARD_RIDGES.length,
    )
  })

  it('keep the break lines when the roof is joined with no other roof', () => {
    const joined = joinedLinesOf(oneStory([mansardRoof()]), mansardRoof().id)

    expect(isSameLineSet(ofKind(joined, 'break'), MANSARD_BREAKS)).toBe(true)
  })
})

describe('the lines of a gambrel', () => {
  const lines = deriveRoofGeometry(gambrelRoof(), FLOOR).lines

  it('are two eaves, eight rakes, two breaks, and one ridge', () => {
    expect(isSameLineSet(ofKind(lines, 'eave'), GAMBREL_EAVES)).toBe(true)
    expect(isSameLineSet(ofKind(lines, 'rake'), GAMBREL_RAKES)).toBe(true)
    expect(isSameLineSet(ofKind(lines, 'break'), GAMBREL_BREAKS)).toBe(true)
    expect(isSameLineSet(ofKind(lines, 'ridge'), GAMBREL_RIDGES)).toBe(true)
    expect(lines).toHaveLength(
      GAMBREL_EAVES.length + GAMBREL_RAKES.length + GAMBREL_BREAKS.length + GAMBREL_RIDGES.length,
    )
  })

  it('keep the break lines when the roof is joined with no other roof', () => {
    const joined = joinedLinesOf(oneStory([gambrelRoof()]), gambrelRoof().id)

    expect(isSameLineSet(ofKind(joined, 'break'), GAMBREL_BREAKS)).toBe(true)
  })
})

describe('the lines of a plain hip roof without a profile', () => {
  const plainHip = sampleRoof()
  const lines = deriveRoofGeometry(plainHip, FLOOR).lines

  it('have no break lines and keep the horizontal ridge as a ridge', () => {
    expect(ofKind(lines, 'break')).toEqual([])
    expect(
      isSameLineSet(ofKind(lines, 'ridge'), [between([3000, 3000, 4200], [7000, 3000, 4200])]),
    ).toBe(true)
  })

  it('have no break lines when the roof is joined with no other roof', () => {
    const joined = joinedLinesOf(oneStory([plainHip]), plainHip.id)

    expect(ofKind(joined, 'break')).toEqual([])
  })
})

interface FaceEdge {
  from: RoofPoint
  to: RoofPoint
}

function edgesOf(face: RoofFace): FaceEdge[] {
  return face.corners.map((from, index) => ({
    from,
    to: face.corners[(index + 1) % face.corners.length] ?? from,
  }))
}

function isLevel({ from, to }: FaceEdge): boolean {
  return Math.abs(from.height - to.height) <= LENGTH_TOLERANCE_MM
}

function sharedEdges(first: RoofFace, second: RoofFace): FaceEdge[] {
  const secondEdges = edgesOf(second)
  return edgesOf(first).filter((edge) =>
    secondEdges.some((other) => isSameLineSet([edge], [other])),
  )
}

function horizontalBreakCreases(faces: readonly RoofFace[]): FaceEdge[] {
  const lowerFaces = faces.filter((face) => face.tier === undefined)
  const upperFaces = faces.filter((face) => face.tier !== undefined)

  return lowerFaces.flatMap((lower) =>
    upperFaces
      .filter((upper) => upper.edgeId === lower.edgeId)
      .flatMap((upper) => sharedEdges(lower, upper).filter(isLevel)),
  )
}

function sameTierCreases(faces: readonly RoofFace[]): FaceEdge[] {
  return faces.flatMap((first, index) =>
    faces
      .slice(index + 1)
      .filter((second) => second.tier === first.tier)
      .flatMap((second) => sharedEdges(first, second)),
  )
}

describe('the lines of random two-plane roofs', () => {
  const options = { numRuns: PROPERTY_RUNS, seed: TWO_PLANE_SEED }

  it(
    'name every horizontal crease between the lower and upper face of an edge a break, never a ridge',
    () => {
      let checkedCreases = 0

      fc.assert(
        fc.property(twoPlaneRoofArbitrary, (roof) => {
          const { faces, lines } = deriveRoofGeometry(roof, FLOOR)
          const breaks = ofKind(lines, 'break')
          const ridges = ofKind(lines, 'ridge')
          const expectedBreaks = horizontalBreakCreases(faces)
          checkedCreases += expectedBreaks.length

          expect(isSameLineSet(breaks, expectedBreaks)).toBe(true)
          for (const crease of expectedBreaks) {
            expect(hasLine(ridges, crease)).toBe(false)
          }
        }),
        options,
      )
      expect(checkedCreases).toBeGreaterThan(0)
    },
    SLOW_PROPERTY_TIMEOUT_MS,
  )

  it(
    'never name a crease between two faces on the same tier a break',
    () => {
      let checkedCreases = 0

      fc.assert(
        fc.property(twoPlaneRoofArbitrary, (roof) => {
          const { faces, lines } = deriveRoofGeometry(roof, FLOOR)
          const breaks = ofKind(lines, 'break')
          const creases = sameTierCreases(faces)
          checkedCreases += creases.length

          for (const crease of creases) {
            expect(hasLine(breaks, crease)).toBe(false)
          }
        }),
        options,
      )
      expect(checkedCreases).toBeGreaterThan(0)
    },
    SLOW_PROPERTY_TIMEOUT_MS,
  )
})
