import {
  clipConvexPolygon,
  halfPlaneLeftOf,
  leftNormal,
  LENGTH_TOLERANCE_MM,
  lineIntersection,
  midpoint,
  pointOnSegment,
  pointsCoincide,
  shift,
  subtract,
  type Point,
  type RoofGutterEnd,
  type RoofGutterFloor,
  type RoofGutterParts,
  type RoofGutterSide,
} from '../../core'

/**
 * How far the front and the ends of a lining stand inside the trough, in millimeters. In their own
 * planes, those of the fascia, the eave end, or a wall, edge lines of the lining would show on the
 * fascia, and its faces would fight with the wall. `SLAB_SIDE_FACE_INSET_MM` is too small here: a
 * 20 m house seen from 30 m has a depth step of about 0.27 mm.
 */
const LINING_INSET_MM = 1

/** A plan line along the border of a trough's floor, with the trough on its right. */
interface BorderLine {
  edgeId: string
  from: Point
  to: Point
  /** How far the lining on the line moves into the trough. */
  inset: number
}

function sideLine({ edgeId, kind, from, to }: RoofGutterSide): BorderLine {
  return { edgeId, from, to, inset: kind === 'front' ? LINING_INSET_MM : 0 }
}

function endLine({ edgeId, corners: [from, to] }: RoofGutterEnd): BorderLine {
  return { edgeId, from, to, inset: LINING_INSET_MM }
}

/** The edges of the floor. */
export function floorLines({ edgeId, corners }: RoofGutterFloor): BorderLine[] {
  return corners.map((corner, index) => ({
    edgeId,
    from: corners[(index + 1) % corners.length]!,
    to: corner,
    inset: 0,
  }))
}

export function liesOn(point: Point, { from, to }: Pick<BorderLine, 'from' | 'to'>): boolean {
  return pointOnSegment(point, from, to, LENGTH_TOLERANCE_MM)
}

/** The edges of the floors, without the cuts between two pieces of one trough's floor. */
function outerFloorLines(floors: readonly RoofGutterFloor[]): BorderLine[] {
  const lines = floors.flatMap(floorLines)
  const isCut = (line: BorderLine): boolean =>
    lines.some(
      (other) =>
        other !== line &&
        other.edgeId === line.edgeId &&
        liesOn(midpoint(line.from, line.to), other),
    )
  return lines.filter((line) => !isCut(line))
}

function movedIn(line: BorderLine): BorderLine {
  const inward = leftNormal(line.to, line.from)
  const { inset } = line
  return { ...line, from: shift(line.from, inward, inset), to: shift(line.to, inward, inset) }
}

/** Where the two lines cross after both have moved in, or null for lines in one direction. */
function crossingMovedIn(first: BorderLine, second: BorderLine): Point | null {
  const [one, other] = [movedIn(first), movedIn(second)]
  return lineIntersection(
    one.from,
    subtract(one.to, one.from),
    other.from,
    subtract(other.to, other.from),
  )
}

/**
 * The line moved in and cut to length, so it still meets its neighbors in the border. At an open
 * miter no side or end follows, and the line runs to the edge where the floor stops.
 */
function fittedLine(line: BorderLine, border: readonly BorderLine[]): BorderLine {
  const moved = movedIn(line)
  const meetingPoint = (corner: Point): Point | undefined =>
    border
      .filter(({ edgeId }) => edgeId === line.edgeId)
      .filter(({ from, to }) => pointsCoincide(from, corner) || pointsCoincide(to, corner))
      .map((neighbor) => crossingMovedIn(line, neighbor))
      .find((crossing) => crossing !== null)
  return {
    ...moved,
    from: meetingPoint(line.from) ?? moved.from,
    to: meetingPoint(line.to) ?? moved.to,
  }
}

/** Whether the lining on the line stands on a whole edge of the floor. */
function carriesEdgeOf(floor: RoofGutterFloor, line: BorderLine): boolean {
  return (
    floor.edgeId === line.edgeId &&
    floorLines(floor).some(({ from, to }) => liesOn(from, line) && liesOn(to, line))
  )
}

/** The floor cut at every line on its edges, once that line has moved in. */
function cutFloor(floor: RoofGutterFloor, lines: readonly BorderLine[]): RoofGutterFloor {
  const corners = lines
    .filter((line) => carriesEdgeOf(floor, line))
    .map(movedIn)
    .reduce(
      (rest, { from, to }) => clipConvexPolygon(rest, halfPlaneLeftOf(to, from)),
      [...floor.corners],
    )
  return { ...floor, corners }
}

function fittedEnd(end: RoofGutterEnd, border: readonly BorderLine[]): RoofGutterEnd {
  const [first, second, third, fourth] = end.corners
  const { from, to } = fittedLine(endLine(end), border)
  return {
    ...end,
    corners: [
      { ...from, height: first.height },
      { ...to, height: second.height },
      { ...to, height: third.height },
      { ...from, height: fourth.height },
    ],
  }
}

/**
 * The gutter parts as their lining draws them: a little smaller than the troughs at the front and
 * at the ends, and closed where the parts meet. The back sides stay in their plane, where the face
 * of the roof ends.
 */
export function insetGutterParts({ floors, sides, ends }: RoofGutterParts): RoofGutterParts {
  const lines = [...sides.map(sideLine), ...ends.map(endLine)]
  const border = [...lines, ...outerFloorLines(floors)]
  return {
    floors: floors.map((floor) => cutFloor(floor, lines)),
    sides: sides.map((side) => {
      const { from, to } = fittedLine(sideLine(side), border)
      return { ...side, from, to }
    }),
    ends: ends.map((end) => fittedEnd(end, border)),
  }
}
