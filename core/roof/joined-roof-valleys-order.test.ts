import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import type { Project } from '../model/types'
import { joinedBodiesArbitrary } from './joined-roof-arbitraries-test-support'
import {
  between,
  joinedLinesOf,
  LENGTH_DIGITS,
  ofKind,
  planLength,
} from './joined-roof-lines-test-support'
import { mainRoof, oneStory, shortGableRoof } from './joined-roof-samples-test-support'
import { placedRoofBodies } from './placed-roof-bodies'
import { SLOW_PROPERTY_TIMEOUT_MS } from './roof-arbitraries-test-support'
import type { RoofLine } from './roof-lines'
import { isSameLineSet } from './roof-samples-test-support'

const RUNS = 150
const ORDER_SEED = 2026121501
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
