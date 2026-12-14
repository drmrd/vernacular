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
const WEST_STRIP_MAX_X_MM = 1100
const WEST_STRIP_MIN_Y_MM = 4500
const WEST_STRIP_MAX_Y_MM = 6500

/** Whether the line lies in the part of the west slope that the two legs share, around y = 5000. */
function isOnSharedWestSlope(line: RoofLine): boolean {
  const { x, y } = midpoint(line.from, line.to)
  return (
    line.kind !== 'eave' &&
    line.kind !== 'rake' &&
    x < WEST_STRIP_MAX_X_MM &&
    y > WEST_STRIP_MIN_Y_MM &&
    y < WEST_STRIP_MAX_Y_MM
  )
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

    it('lists no valley, abutment, or hip on the west slope the legs share', () => {
      expect([...legALines, ...legBLines].filter(isOnSharedWestSlope)).toEqual([])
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
