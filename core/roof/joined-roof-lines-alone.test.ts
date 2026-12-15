import { describe, expect, it } from 'vitest'
import {
  between,
  expectLinesOfAlone,
  hasLine,
  joinedLinesOf,
  ofKind,
} from './joined-roof-lines-test-support'
import { bentEaveRoof, crossGableRoof, oneStory } from './joined-roof-samples-test-support'

const BEND_OF_ONE_AND_A_HALF_DEGREES_MM = 140
const BEND_OF_A_FEW_MILLIMETERS_MM = 4

describe('joinedRoofLines of a gable body with no others', () => {
  it('gives the lines that roofLines gives, the rakes staying two segments at the ridge end', () => {
    const project = oneStory([crossGableRoof()])

    expectLinesOfAlone(project, crossGableRoof().id)
    expect(ofKind(joinedLinesOf(project, crossGableRoof().id), 'rake')).toHaveLength(4)
  })
})

describe('joinedRoofLines of a body alone whose south eave bends at its middle', () => {
  const bentRoofId = bentEaveRoof(0).id
  const southEaves = (drop: number) =>
    ofKind(joinedLinesOf(oneStory([bentEaveRoof(drop)]), bentRoofId), 'eave').filter(
      ({ from, to }) => Math.max(from.y, to.y) <= drop,
    )

  it('keeps the eaves apart when the eave bends by about a degree and a half', () => {
    const drop = BEND_OF_ONE_AND_A_HALF_DEGREES_MM

    expectLinesOfAlone(oneStory([bentEaveRoof(drop)]), bentRoofId)
    expect(hasLine(southEaves(drop), between([0, 0, 2700], [5000, 0, 2700]))).toBe(true)
    expect(hasLine(southEaves(drop), between([5000, 0, 2700], [10000, drop, 2700]))).toBe(true)
  })

  it('keeps the eaves apart when the corner is a few millimeters off the straight line', () => {
    const drop = BEND_OF_A_FEW_MILLIMETERS_MM

    expectLinesOfAlone(oneStory([bentEaveRoof(drop)]), bentRoofId)
    expect(southEaves(drop)).toHaveLength(2)
  })
})
