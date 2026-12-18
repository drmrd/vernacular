import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import type { Project } from '../model/types'
import { joinedBodiesArbitrary } from './joined-roof-arbitraries-test-support'
import { deriveJoinedRoofGeometry } from './joined-roof-geometry'
import {
  between,
  joinedLinesOf,
  LENGTH_DIGITS,
  ofKind,
  planLength,
} from './joined-roof-lines-test-support'
import {
  crossGableRoof,
  joinedSamplePorch,
  legARoof,
  legBRoof,
  mainRoof,
  oneStory,
  shortGableRoof,
  wallHeightPorch,
} from './joined-roof-samples-test-support'
import { placedRoofBodies } from './placed-roof-bodies'
import { SLOW_PROPERTY_TIMEOUT_MS } from './roof-arbitraries-test-support'
import type { RoofLine } from './roof-lines'
import { isSameLineSet } from './roof-samples-test-support'
import { othersOf } from './visible-roof-faces-test-support'

const RUNS = 150
const CUT_RUNS = 200
const ORDER_SEED = 2026121501
const CUT_SEED = 2026121502
const SHORT_GABLE_VALLEY_LENGTH_MM = 2404.163

type Plan = Pick<Project, 'floors'>

/** The valleys that every body of the project lists, with heights from the ground up. */
function allValleys(project: Plan): RoofLine[] {
  return placedRoofBodies(project).flatMap(({ body, elevation }) =>
    ofKind(joinedLinesOf(project, body.roof.id), 'valley').map(({ from, to, kind }) => ({
      kind,
      from: { ...from, height: from.height + elevation },
      to: { ...to, height: to.height + elevation },
    })),
  )
}

/** The project with its floors and the roofs of each floor in the opposite order. */
function reversedBodies(project: Plan): Plan {
  return {
    floors: [...project.floors].reverse().map((floor) => ({
      ...floor,
      ...(floor.roofs ? { roofs: [...floor.roofs].reverse() } : {}),
    })),
  }
}

/** Whether two lists hold the same valleys, in any order or direction, within the tolerance. */
function sameValleys(first: readonly RoofLine[], second: readonly RoofLine[]): boolean {
  return first.length === second.length && isSameLineSet(first, second)
}

/** Whether some valley is listed twice. */
function hasRepeatedValley(valleys: readonly RoofLine[]): boolean {
  return valleys.some((valley, index) =>
    valleys.slice(index + 1).some((other) => isSameLineSet([valley], [other])),
  )
}

const SHORT_GABLE_VALLEYS = [
  between([2600, -400, 2500], [4300, 1300, 3350]),
  between([7400, -400, 2500], [5700, 1300, 3350]),
]

describe.each([
  { name: 'main roof first', roofs: [mainRoof(), shortGableRoof()] },
  { name: 'short gable first', roofs: [shortGableRoof(), mainRoof()] },
])('the valleys of a short gable on a hip roof, $name', ({ roofs }) => {
  const valleys = allValleys(oneStory(roofs))

  it('run from the eave to the crease under the rake overhang, at full length', () => {
    expect(isSameLineSet(valleys, SHORT_GABLE_VALLEYS)).toBe(true)
    for (const valley of valleys) {
      expect(planLength(valley)).toBeCloseTo(SHORT_GABLE_VALLEY_LENGTH_MM, LENGTH_DIGITS)
    }
  })

  it('are the same valleys in the opposite order', () => {
    const opposite = allValleys(reversedBodies(oneStory(roofs)))

    expect(sameValleys(valleys, opposite)).toBe(true)
  })
})

describe('the valleys between random roof bodies', () => {
  it(
    'are the same set in the opposite body order, and no valley is listed by two bodies',
    () => {
      fc.assert(
        fc.property(joinedBodiesArbitrary, (project) => {
          const forward = allValleys(project)

          expect(sameValleys(allValleys(reversedBodies(project)), forward)).toBe(true)
          expect(hasRepeatedValley(forward)).toBe(false)
        }),
        { numRuns: RUNS, seed: ORDER_SEED },
      )
    },
    SLOW_PROPERTY_TIMEOUT_MS,
  )
})

describe('the lines of random roof bodies that share a decomposed plane', () => {
  it(
    'never list the edge between two pieces of one plane, so the valleys do not depend on body order',
    () => {
      fc.assert(
        fc.property(joinedBodiesArbitrary, (project) => {
          const forward = allValleys(project)

          expect(sameValleys(allValleys(reversedBodies(project)), forward)).toBe(true)
        }),
        // Shrinking a failure derives whole projects again and takes minutes.
        { numRuns: CUT_RUNS, seed: CUT_SEED, endOnFailure: true },
      )
    },
    SLOW_PROPERTY_TIMEOUT_MS,
  )
})

/** The valleys that the joined geometry of each body lists, with heights from the ground up. */
function allGeometryValleys(project: Plan): RoofLine[] {
  const placed = placedRoofBodies(project)
  return placed.flatMap((owner) =>
    ofKind(deriveJoinedRoofGeometry(owner, othersOf(placed, owner)).lines, 'valley').map(
      ({ from, to, kind }) => ({
        kind,
        from: { ...from, height: from.height + owner.elevation },
        to: { ...to, height: to.height + owner.elevation },
      }),
    ),
  )
}

const ORDERED_SAMPLES: { name: string; project: Plan }[] = [
  { name: 'cross gable', project: oneStory([mainRoof(), crossGableRoof()]) },
  { name: 'L-shaped story', project: oneStory([legARoof(), legBRoof()]) },
  { name: 'porch against the main roof', project: oneStory([mainRoof()], [joinedSamplePorch()]) },
  {
    name: 'wall-height porch run on into the main roof',
    project: oneStory([mainRoof()], [wallHeightPorch()]),
  },
]

describe.each(ORDERED_SAMPLES)('the valleys of the $name', ({ project }) => {
  it('are the same set when the bodies come in the opposite order', () => {
    expect(sameValleys(allValleys(reversedBodies(project)), allValleys(project))).toBe(true)
  })

  it('are the same set in the joined geometry when the bodies come in the opposite order', () => {
    const forward = allGeometryValleys(project)

    expect(sameValleys(allGeometryValleys(reversedBodies(project)), forward)).toBe(true)
  })
})
