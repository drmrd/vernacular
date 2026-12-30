import { outsetEdges } from '../geometry/polygon'
import { type PlanEdge, ringEdges } from '../geometry/ring-edges'
import { lineIntersection, pointOnSegment } from '../geometry/segment'
import { LENGTH_TOLERANCE_MM, pointsCoincide, snapPointToDerivedGrid } from '../geometry/tolerance'
import { dot, leftPerp, shift, subtract } from '../geometry/vector'
import type { Point, WallSide } from '../model/types'
import type { JunctionFans } from './junction-fans'
import { projectOntoLine } from './overlapping-endpoints'
import type { OutlineWall, Room } from './rooms'
import { isPointFootprint, type WallFootprint } from './wall-footprint'
import type { GraphEdge } from './wall-graph'

/** How the walls of a graph are drawn: the order at each junction and the footprint of each edge. */
export interface DrawnWalls {
  readonly fans: JunctionFans
  readonly footprints: readonly WallFootprint[]
  readonly edges: readonly GraphEdge[]
}

/** The piece of a wall behind one side of a room's centerline polygon, in the direction of the walk. */
export interface OutlinePiece extends Omit<OutlineWall, 'outerSide'> {
  readonly edgeIndex: number
  /** The index of the junction that the side leaves. */
  readonly from: number
  /** Where that junction lies. */
  readonly start: Point
  /** How far inside the side the face of the wall toward the room lies, in mm. */
  readonly insetMm: number
}

/** One side of a wall that leaves a corner: its drawn face, and the end of that face at the corner. */
interface WallSideAtCorner {
  readonly face: PlanEdge
  readonly nearEnd: Point
}

/** Both sides of a wall that leaves a corner. */
type WallAtCorner = readonly [WallSideAtCorner, WallSideAtCorner]

/** A corner between two sides, which is open where no other wall leaves it between the two. */
interface OutlineCorner {
  /** The index of the piece that leaves the corner. */
  readonly index: number
  readonly at: Point
  /** The walls at the corner that are no side of the outline there and that draw something. */
  readonly others: readonly WallAtCorner[]
  readonly isOpenInside: boolean
  readonly isOpenOutside: boolean
}

/** One side of an outline: how far out it lies, and the wall face there if it follows one. */
interface OffsetSide {
  readonly offsetMm: number
  readonly face: PlanEdge | null
}

interface OffsetOutline {
  readonly polygon: Point[]
  readonly sides: readonly OffsetSide[]
  /** For each corner of `polygon`: the other walls there if it is open on this side, else null. */
  readonly othersIfOpen: readonly (readonly WallAtCorner[] | null)[]
}

/** Where a side of an outline meets the next: its drawn face, and its direction. */
interface FaceAtCorner {
  readonly face: PlanEdge
  readonly along: Point
}

/** The drawn face of an outline side that leaves the walls at a corner, and its end there. */
interface FaceOffWalls extends FaceAtCorner {
  readonly nearEnd: Point
}

/**
 * The clear and the outer outline of a room through the corners that its walls draw (ADR-0331,
 * decision 6): one point where two walls share a corner, two points where they step. The outer
 * outline stays on the center line of a wall between two rooms.
 */
export function drawnOutlines(
  pieces: readonly OutlinePiece[],
  drawn: DrawnWalls,
): Required<Pick<Room, 'clearPolygon' | 'outerPolygon' | 'outlineWalls'>> {
  const { standing, corners } = sidesWithoutBuriedPieces(pieces, drawn)
  const polygon = corners.map(({ at }) => at)
  const clear = cornersOf({
    polygon,
    sides: standing.map((piece) => ({
      offsetMm: -piece.insetMm,
      face: faceOf(piece, piece.outwardSide === 'negative' ? 'positive' : 'negative', drawn),
    })),
    othersIfOpen: corners.map(({ isOpenInside, others }) => (isOpenInside ? others : null)),
  })
  const outer = cornersOf({
    polygon,
    sides: standing.map((piece) => ({
      offsetMm: piece.outsetMm,
      face: piece.outsetMm === 0 ? null : faceOf(piece, piece.outwardSide, drawn),
    })),
    othersIfOpen: corners.map(({ isOpenOutside, others }) => (isOpenOutside ? others : null)),
  })
  return {
    clearPolygon: clear.flat(),
    outerPolygon: outer.flat(),
    outlineWalls: pieces.map((piece) => outlineWallOf(piece, standing.indexOf(piece), outer)),
  }
}

/**
 * The corners of an outline, and for each the piece that `standing` puts on the side that leaves it.
 * A buried piece ends where its wall goes on in line, at a junction of those two only. The outline
 * has no corner there, so one side holds both, and the piece that draws something stands for it. If
 * every piece of a side is buried, the first one stands for it.
 */
function sidesWithoutBuriedPieces(
  pieces: readonly OutlinePiece[],
  drawn: DrawnWalls,
): { standing: readonly OutlinePiece[]; corners: OutlineCorner[] } {
  const isBuried = ({ edgeIndex }: OutlinePiece): boolean => drawsNothing(edgeIndex, drawn)
  const corners = pieces.flatMap((leaving, index) => {
    const arriving = pieces.at(index - 1) as OutlinePiece
    const { fan, others } = drawnWallsAt([arriving, leaving], drawn)
    if (fan.length === 2 && (isBuried(arriving) || isBuried(leaving))) return []
    return {
      index,
      at: leaving.start,
      others: others.map((edgeIndex) => wallAtCorner(leaving.from, edgeIndex, drawn)),
      isOpenInside: isNextInFan(fan, leaving, arriving),
      isOpenOutside: isNextInFan(fan, arriving, leaving),
    }
  })
  if (corners.length === pieces.length) return { standing: pieces, corners }
  const twoLaps = [...pieces, ...pieces]
  const standing = corners.map(({ index }, place) => {
    const afterLast = pieces.length + (corners[0] as OutlineCorner).index
    const run = twoLaps.slice(index, corners[place + 1]?.index ?? afterLast)
    return run.find((piece) => !isBuried(piece)) ?? (run[0] as OutlinePiece)
  })
  return { standing, corners }
}

/** Whether an edge is buried in other walls, so that it draws no face. */
function drawsNothing(edgeIndex: number, { footprints }: DrawnWalls): boolean {
  return isPointFootprint(footprints[edgeIndex] as WallFootprint)
}

/**
 * The edges at the corner between two pieces, counterclockwise, and those of them that belong to
 * neither piece (`others`). Another wall that draws nothing there is left out, so it cannot close
 * the corner.
 */
function drawnWallsAt(
  [arriving, leaving]: readonly [OutlinePiece, OutlinePiece],
  drawn: DrawnWalls,
): { fan: readonly number[]; others: readonly number[] } {
  const isOther = (edgeIndex: number): boolean =>
    edgeIndex !== arriving.edgeIndex && edgeIndex !== leaving.edgeIndex
  const fan = (drawn.fans.get(leaving.from) as readonly number[]).filter(
    (edgeIndex) => !isOther(edgeIndex) || !drawsNothing(edgeIndex, drawn),
  )
  return { fan, others: fan.filter(isOther) }
}

/** Whether `next` is the first wall counterclockwise from `piece` at a junction. */
function isNextInFan(fan: readonly number[], piece: OutlinePiece, next: OutlinePiece): boolean {
  return fan[(fan.indexOf(piece.edgeIndex) + 1) % fan.length] === next.edgeIndex
}

/** Both sides of an edge that leaves `junction`. */
function wallAtCorner(
  junction: number,
  edgeIndex: number,
  { edges, footprints }: DrawnWalls,
): WallAtCorner {
  const { aPlus, aMinus, bPlus, bMinus } = footprints[edgeIndex] as WallFootprint
  const isAtA = (edges[edgeIndex] as GraphEdge).a === junction
  return [
    { face: { from: aPlus, to: bPlus }, nearEnd: isAtA ? aPlus : bPlus },
    { face: { from: aMinus, to: bMinus }, nearEnd: isAtA ? aMinus : bMinus },
  ]
}

/** The drawn face on one side of a piece, in the direction of the walk. */
function faceOf(
  { edgeIndex, outwardSide }: OutlinePiece,
  side: WallSide,
  { footprints }: DrawnWalls,
): PlanEdge {
  const { aPlus, aMinus, bPlus, bMinus } = footprints[edgeIndex] as WallFootprint
  const [atA, atB] = side === 'positive' ? [aPlus, bPlus] : [aMinus, bMinus]
  return outwardSide === 'negative' ? { from: atA, to: atB } : { from: atB, to: atA }
}

/**
 * The points of an outline at each corner of its polygon: those that the walls draw, if any. A face
 * without length draws none.
 */
function cornersOf({ polygon, sides, othersIfOpen }: OffsetOutline): Point[][] {
  const directions = ringEdges(polygon).map(({ from, to }) => subtract(to, from))
  const offsetSides = outsetEdges(
    polygon,
    sides.map(({ offsetMm }) => offsetMm),
  )
  const faces = sides.map(({ face }, index) =>
    face !== null && !pointsCoincide(face.from, face.to)
      ? { face, along: directions[index] as Point }
      : null,
  )
  return faces.map((leaving, index) => {
    const arriving = faces.at(index - 1)
    const others = othersIfOpen[index] ?? null
    const drawn = arriving && leaving && drawnCorner(arriving, leaving, others)
    if (drawn) return drawn.map(snapPointToDerivedGrid)
    const [before, after] = [offsetSides.at(index - 1), offsetSides[index]] as [PlanEdge, PlanEdge]
    return pointsCoincide(before.to, after.from) ? [after.from] : [before.to, after.from]
  })
}

/**
 * The points between two drawn faces: the one that they share, or the end of one and the start of
 * the next where the walls step. If both ends lie on faces of other walls, or one lies on a face and
 * the other drawn face, or the face line that it starts on, crosses the square end of the same wall,
 * the outline follows those walls, whatever the turn. Null where it turns back in any other place,
 * and where another wall stands between the two. `others` are the other walls at an open corner, and
 * null at a closed one.
 */
function drawnCorner(
  arriving: FaceAtCorner,
  leaving: FaceAtCorner,
  others: readonly WallAtCorner[] | null,
): Point[] | null {
  const [end, start] = [arriving.face.to, leaving.face.from]
  if (pointsCoincide(end, start)) return [end]
  const crossing = lineIntersection(end, arriving.along, start, leaving.along)
  const isOnBoth = [arriving, leaving].every(
    ({ face }) =>
      crossing !== null && pointOnSegment(crossing, face.from, face.to, LENGTH_TOLERANCE_MM),
  )
  if (crossing !== null && isOnBoth) return [crossing]
  if (others === null) return null
  const cornerAlongOthers = cornerAlongWalls(arriving, leaving, others)
  if (cornerAlongOthers) return withoutRepeats(cornerAlongOthers)
  return dot(arriving.along, leaving.along) > 0 ? [end, start] : null
}

/**
 * The points of an outline that follows other walls from the end of `arriving` to the start of
 * `leaving`, if each of the two lies on a face of such a wall. It passes no corner where one face
 * holds both, also where the faces of two walls overlap there. Two faces give the end of each at the
 * corner, which is the same point where two walls share it. If only one of the two lies on a face,
 * and the other drawn face or the face line that it starts on crosses the square end of the same
 * wall, the outline passes the end of the face on the wall and follows the square end from there.
 */
function cornerAlongWalls(
  arriving: FaceAtCorner,
  leaving: FaceAtCorner,
  walls: readonly WallAtCorner[],
): Point[] | undefined {
  const [end, start] = [arriving.face.to, leaving.face.from]
  const sidesUnder = (point: Point): WallSideAtCorner[] =>
    walls
      .flat()
      .filter(({ face }) => pointOnSegment(point, face.from, face.to, LENGTH_TOLERANCE_MM))
  const [underEnd, underStart] = [sidesUnder(end), sidesUnder(start)]
  if (underEnd.some((side) => underStart.includes(side))) return [end, start]
  const [atEnd, atStart] = [underEnd[0], underStart[0]]
  if (atEnd && atStart) return [end, atEnd.nearEnd, atStart.nearEnd, start]
  const [sides, off] = atEnd
    ? [underEnd, { ...leaving, nearEnd: start }]
    : [underStart, { ...arriving, nearEnd: end }]
  const alongSquareEnd = walls
    .flatMap<WallAtCorner>(([one, other]) => [
      [one, other],
      [other, one],
    ])
    .filter(([side]) => sides.includes(side))
    .map((wall) => squareEndTo(off, wall, walls))
    .find((points) => points !== null)
  if (!alongSquareEnd) return undefined
  return atEnd ? [end, ...alongSquareEnd] : [start, ...alongSquareEnd].reverse()
}

/**
 * The points along the square end of a wall, from the end of the face of `side` to the drawn face
 * `off`, or null where the square end does not lead there. The square end is the line square to the
 * face of `side`, across the thickness of the wall: a wall on the far side can move the end of the
 * `other` face along the wall, so the line between the two ends can slant. The points end where `off`
 * crosses it: past the near end of `off` where a thin wall leaves the square end at a slant, and
 * before it where the thin wall starts a little beyond the square end, with a fill in the gap. A face
 * parallel to the square end has no crossing, and its own end stands for it. Where `off` starts
 * beyond the square end on the face line of one of the `walls`, the other walls at the corner, the
 * outline steps to that line and follows it to the near end of `off`.
 */
function squareEndTo(
  off: FaceOffWalls,
  [side, other]: WallAtCorner,
  walls: readonly WallAtCorner[],
): Point[] | null {
  const { face, nearEnd } = side
  const squareToFace = leftPerp(subtract(face.to, face.from))
  const farCorner = projectOntoLine(other.nearEnd, {
    start: nearEnd,
    end: shift(nearEnd, squareToFace, 1),
  })
  const crossingAlong = (direction: Point): Point | null =>
    lineIntersection(off.nearEnd, direction, nearEnd, squareToFace)
  const isOnSquareEnd = (point: Point): boolean =>
    pointOnSegment(point, nearEnd, farCorner, LENGTH_TOLERANCE_MM)
  const crossing = crossingAlong(off.along) ?? off.nearEnd
  if (!pointOnSegment(crossing, off.face.from, off.face.to, LENGTH_TOLERANCE_MM)) {
    const step = faceLineDirectionsAt(off.nearEnd, walls)
      .map(crossingAlong)
      .find((point) => point !== null && isOnSquareEnd(point))
    if (step) return [nearEnd, step, off.nearEnd]
  }
  return isOnSquareEnd(crossing) ? [nearEnd, crossing] : null
}

/** The directions of the wall faces whose lines go through a point. */
function faceLineDirectionsAt(point: Point, walls: readonly WallAtCorner[]): Point[] {
  return walls
    .flat()
    .filter(({ face: { from, to } }) =>
      pointsCoincide(point, projectOntoLine(point, { start: from, end: to })),
    )
    .map(({ face }) => subtract(face.to, face.from))
}

/** The points without each one that repeats the point before it. The first and the last differ. */
function withoutRepeats(points: readonly Point[]): Point[] {
  return points.filter((point, index) => !pointsCoincide(point, points.at(index - 1) as Point))
}

/** The wall of a piece, with its side of the outer outline where it stands outside the room. */
function outlineWallOf(
  { wallId, outwardSide, outsetMm }: OutlinePiece,
  place: number,
  outer: readonly Point[][],
): OutlineWall {
  const wall = { wallId, outwardSide, outsetMm }
  if (outsetMm === 0 || place === -1) return wall
  const [atStart, atEnd] = [outer[place], outer[(place + 1) % outer.length]] as [Point[], Point[]]
  return { ...wall, outerSide: { from: atStart.at(-1) as Point, to: atEnd[0] as Point } }
}
