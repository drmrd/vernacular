import { describe, expect, it } from 'vitest'
import type { Point, Project } from '../model/types'
import { eavesAlone, joinedEavesOf } from './joined-roof-eaves-test-support'
import { bothOrders, turned } from './joined-roof-gutter-runs-test-support'
import { oneStory, roofOfCorners } from './joined-roof-samples-test-support'
import { expectEaveEnds, turnedBack } from './roof-eave-ends-test-support'
import type { RoofEaveEnd, RoofEaves } from './roof-eaves'

/** A roof with gables to the east and west and eaves to the south and north. */
function gableEndedRoof(id: string, southWest: Point, northEast: Point) {
  return roofOfCorners(id, [
    { point: southWest, kind: 'eave' },
    { point: { x: northEast.x, y: southWest.y }, kind: 'gable' },
    { point: northEast, kind: 'eave' },
    { point: { x: southWest.x, y: northEast.y }, kind: 'gable' },
  ])
}

const big = gableEndedRoof('roof-big', { x: 0, y: 0 }, { x: 10000, y: 8000 })
const small = gableEndedRoof('roof-small', { x: 5000, y: 2000 }, { x: 10000, y: 6000 })

describe('joinedRoofEaves a smaller gable roof that shares the east gable line of a bigger one', () => {
  it.each([0, 17])(
    'leaves no end of the smaller roof in front of the bigger gable, turned by %i degrees',
    (degrees) => {
      const project = oneStory([turned(big, degrees), turned(small, degrees)])

      const ends = joinedEavesOf(project, small.id).eaveEnds

      expect(joinedEavesOf(project, big.id).eaveEnds).toHaveLength(
        eavesAlone(project, big.id).eaveEnds.length,
      )
      expect(ends, JSON.stringify(ends)).toEqual([])
    },
  )
})

const EAST_RAKE_LINE_X_MM = 10300

/** The open ends of the south eave box on the east rake line, turned back by `degrees`. */
function southEndsOnEastRake({ eaveEnds }: RoofEaves, degrees: number): RoofEaveEnd[] {
  return turnedBack(eaveEnds, degrees).filter(
    ({ edgeId, kind, corners }) =>
      edgeId === 'south' &&
      kind === 'end' &&
      corners.every(({ x }) => Math.abs(x - EAST_RAKE_LINE_X_MM) < 1),
  )
}

function expectOwnSouthEnd(
  project: Pick<Project, 'floors'>,
  roofId: string,
  degrees: number,
): void {
  const own = southEndsOnEastRake(eavesAlone(project, roofId), degrees)

  expect(own).toHaveLength(1)
  expectEaveEnds(southEndsOnEastRake(joinedEavesOf(project, roofId), degrees), own)
}

const sharingGable = gableEndedRoof('roof-sharing', { x: 5000, y: 0 }, { x: 10000, y: 4000 })

const SLIGHTLY_DIFFERENT_EAVES = [
  { eave: 'a shallower pitch', other: { ...sharingGable, pitch: 0.4 } },
  { eave: 'a plate 50 mm higher', other: { ...sharingGable, plateHeight: 2750 } },
].flatMap((variant) => [0, 17].map((degrees) => ({ ...variant, degrees })))

describe('joinedRoofEaves two gable roofs whose eave boxes end on one rake line at different heights', () => {
  it.each(SLIGHTLY_DIFFERENT_EAVES)(
    'keeps the south end of each, the other roof having $eave, turned by $degrees degrees',
    ({ other, degrees }) => {
      for (const project of bothOrders(turned(big, degrees), turned(other, degrees))) {
        expectOwnSouthEnd(project, big.id, degrees)
        expectOwnSouthEnd(project, other.id, degrees)
      }
    },
  )
})
