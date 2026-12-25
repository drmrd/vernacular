import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { eavesAlone, joinedEavesOf } from './joined-roof-eaves-test-support'
import { turned } from './joined-roof-gutter-runs-test-support'
import { oneStory, roofOfCorners } from './joined-roof-samples-test-support'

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
