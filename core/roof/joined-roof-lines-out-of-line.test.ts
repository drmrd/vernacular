import { describe, expect, it } from 'vitest'
import { midpoint } from '../geometry/point'
import { joinedLinesOf } from './joined-roof-lines-test-support'
import {
  legARoof,
  legBRoofWithWestWallOutOfLine,
  oneStory,
  VERTEX_TOLERANCE_MM,
} from './joined-roof-samples-test-support'
import type { RoofLine } from './roof-lines'

const LEG_A_ID = legARoof().id
const LEG_B_ID = legBRoofWithWestWallOutOfLine(0).id
const WALL_OFFSETS_MM = [0.5, 2, 20]
const CROSSING_MAX_X_MM = 1100
const CROSSING_Y_MM = 5000
const CROSSING_BAND_MM = 50
const WEST_STRIP_MIN_Y_MM = 4500

/** Whether both ends of the line lie in the band along the crossing of the two west planes. */
function isAlongWestCrossing(line: RoofLine): boolean {
  const isInBand = ({ x, y }: RoofLine['from']) =>
    x <= CROSSING_MAX_X_MM && Math.abs(y - CROSSING_Y_MM) <= CROSSING_BAND_MM
  return line.kind !== 'eave' && isInBand(line.from) && isInBand(line.to)
}

/** Whether the lines join the same two points in plan, either way round, to within a millimeter. */
function isSameSegmentInPlan(first: RoofLine, second: RoofLine): boolean {
  const near = (one: RoofLine['from'], other: RoofLine['from']) =>
    Math.hypot(one.x - other.x, one.y - other.y) <= VERTEX_TOLERANCE_MM
  return (
    (near(first.from, second.from) && near(first.to, second.to)) ||
    (near(first.from, second.to) && near(first.to, second.from))
  )
}

describe.each(WALL_OFFSETS_MM)(
  'joinedRoofLines of two legs whose west walls are %s mm out of line',
  (offset) => {
    const project = oneStory([legARoof(), legBRoofWithWestWallOutOfLine(offset)])
    const legALines = joinedLinesOf(project, LEG_A_ID)
    const legBLines = joinedLinesOf(project, LEG_B_ID)

    it('lists no line along the crossing of the two west planes', () => {
      expect([...legALines, ...legBLines].filter(isAlongWestCrossing)).toEqual([])
    })

    it('lists no line north of the crossing from both legs', () => {
      const northOfCrossing = (line: RoofLine) =>
        midpoint(line.from, line.to).y > WEST_STRIP_MIN_Y_MM

      for (const line of legALines.filter(northOfCrossing)) {
        expect(
          legBLines.filter(northOfCrossing).some((other) => isSameSegmentInPlan(line, other)),
        ).toBe(false)
      }
    })
  },
)
