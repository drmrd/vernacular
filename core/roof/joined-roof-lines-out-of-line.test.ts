import { describe, expect, it } from 'vitest'
import { midpoint } from '../geometry/point'
import { joinedLinesOf, ofKind } from './joined-roof-lines-test-support'
import {
  legARoof,
  legBRoofWithWestWallOutOfLine,
  oneStory,
  VERTEX_TOLERANCE_MM,
} from './joined-roof-samples-test-support'
import type { RoofLine } from './roof-lines'

type SolidPoint = Pick<RoofLine['from'], 'x' | 'y' | 'height'>

const LEG_A_ID = legARoof().id
const LEG_B_ID = legBRoofWithWestWallOutOfLine(0).id
const CROSSING_MAX_X_MM = 1100
const CROSSING_Y_MM = 5000
const CROSSING_BAND_MM = 50
const DOUBLED_LINE_MIN_Y_MM = 4500
const WEST_WINDOW_MAX_Y_MM = 6500
const NORTH_EAVE_Y_MM = 6400
const EAVE_HEIGHT_MM = 2500
const LEG_A_NORTHWEST_EAVE_CORNER: SolidPoint = {
  x: -400,
  y: NORTH_EAVE_Y_MM,
  height: EAVE_HEIGHT_MM,
}
const END_TOLERANCE_MM = 0.01

/**
 * Where the hip of the first leg ends and the valley with the second leg starts, and where that
 * valley meets the north eave of the first leg, for a west wall out of line by `offset`.
 */
interface Sliver {
  offset: number
  crossing: SolidPoint
  valleyEaveEnd: SolidPoint
}

const SLIVERS: readonly Sliver[] = [
  {
    offset: 0.5,
    crossing: { x: 1000.055, y: 4999.945, height: 3200.028 },
    valleyEaveEnd: { x: -399.86, y: NORTH_EAVE_Y_MM, height: EAVE_HEIGHT_MM },
  },
  {
    offset: 2,
    crossing: { x: 1000.2, y: 4999.8, height: 3200.1 },
    valleyEaveEnd: { x: -399.44, y: NORTH_EAVE_Y_MM, height: EAVE_HEIGHT_MM },
  },
  {
    offset: 20,
    crossing: { x: 1002.004, y: 4997.996, height: 3201.002 },
    valleyEaveEnd: { x: -394.403, y: NORTH_EAVE_Y_MM, height: EAVE_HEIGHT_MM },
  },
]

/** Whether both ends of the line lie in the band along the crossing of the two west planes. */
function isAlongWestCrossing(line: RoofLine): boolean {
  const isInBand = ({ x, y }: RoofLine['from']) =>
    x <= CROSSING_MAX_X_MM && Math.abs(y - CROSSING_Y_MM) <= CROSSING_BAND_MM
  return line.kind !== 'eave' && isInBand(line.from) && isInBand(line.to)
}

/** Whether the line is no eave and its middle lies west of the legs' crossing, around the sliver. */
function isInWestWindow(line: RoofLine): boolean {
  const { x, y } = midpoint(line.from, line.to)
  return (
    line.kind !== 'eave' &&
    x < CROSSING_MAX_X_MM &&
    y > DOUBLED_LINE_MIN_Y_MM &&
    y < WEST_WINDOW_MAX_Y_MM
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

function isAtPoint(point: RoofLine['from'], expected: SolidPoint): boolean {
  return (
    Math.hypot(point.x - expected.x, point.y - expected.y, point.height - expected.height) <=
    END_TOLERANCE_MM
  )
}

/** Whether the line runs between the two points, either way round, to within a hundredth of a mm. */
function runsBetween(line: RoofLine, first: SolidPoint, second: SolidPoint): boolean {
  return (
    (isAtPoint(line.from, first) && isAtPoint(line.to, second)) ||
    (isAtPoint(line.from, second) && isAtPoint(line.to, first))
  )
}

describe.each(SLIVERS)(
  'joinedRoofLines of two legs whose west walls are $offset mm out of line',
  ({ offset, crossing, valleyEaveEnd }) => {
    const project = oneStory([legARoof(), legBRoofWithWestWallOutOfLine(offset)])
    const legALines = joinedLinesOf(project, LEG_A_ID)
    const legBLines = joinedLinesOf(project, LEG_B_ID)

    it('lists no line along the crossing of the two west planes', () => {
      expect([...legALines, ...legBLines].filter(isAlongWestCrossing)).toEqual([])
    })

    it('lists no line that both legs list from y = 4500 northward', () => {
      const fromBoundNorthward = (line: RoofLine) =>
        midpoint(line.from, line.to).y > DOUBLED_LINE_MIN_Y_MM
      const northLinesOfLegB = legBLines.filter(fromBoundNorthward)

      const doubled = legALines
        .filter(fromBoundNorthward)
        .filter((line) => northLinesOfLegB.some((other) => isSameSegmentInPlan(line, other)))

      expect(doubled).toEqual([])
    })

    it('lists the hip and the valley of the sliver between the legs on the first leg', () => {
      const lines = legALines.filter(isInWestWindow)

      expect(lines).toHaveLength(2)
      expect(
        lines.some(
          (line) => line.kind === 'hip' && runsBetween(line, LEG_A_NORTHWEST_EAVE_CORNER, crossing),
        ),
      ).toBe(true)
      expect(
        lines.some((line) => line.kind === 'valley' && runsBetween(line, crossing, valleyEaveEnd)),
      ).toBe(true)
    })

    it('lists no line of the second leg around the sliver', () => {
      expect(legBLines.filter(isInWestWindow)).toEqual([])
    })

    it('lists no abutment on either leg, since the legs have no step between them', () => {
      expect(ofKind(legALines, 'abutment')).toEqual([])
      expect(ofKind(legBLines, 'abutment')).toEqual([])
    })

    it('lists one ridge, five hips, and three valleys on the first leg', () => {
      expect(ofKind(legALines, 'ridge')).toHaveLength(1)
      expect(ofKind(legALines, 'hip')).toHaveLength(5)
      expect(ofKind(legALines, 'valley')).toHaveLength(3)
    })

    it('lists five hips and no ridge or valley on the second leg', () => {
      expect(ofKind(legBLines, 'ridge')).toEqual([])
      expect(ofKind(legBLines, 'hip')).toHaveLength(5)
      expect(ofKind(legBLines, 'valley')).toEqual([])
    })
  },
)
