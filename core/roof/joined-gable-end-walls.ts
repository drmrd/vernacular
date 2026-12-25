import { cornersOf, nextOf } from '../geometry/convex-loop-rules'
import { hitNearPolygon } from '../geometry/plan-hit'
import { pointBetween } from '../geometry/point'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { dot, leftNormal, subtract } from '../geometry/vector'
import { isPorch } from '../model/porch'
import type { Point } from '../model/types'
import { alongEdge, valueAt, type AlongEdge } from './along-edge'
import { gableEndWalls, type GableEndWall, type GableWallPiece } from './gable-end-walls'
import type { PlacedRoofBody } from './placed-roof-bodies'
import { roofBodyPlanes } from './roof-body'
import { eaveHeightPlane, heightPlaneAt } from './roof-hidden-regions'
import { gableSides, shareLine } from './shared-gable-line'

/** Another body seen along the wall: its plate outline, its roof planes, and its outline sides. */
interface OtherAlongEdge {
  sharesGableLine: boolean
  outline: Point[]
  planes: AlongEdge[]
  sides: AlongEdge[]
}

/** A line that forms the bottom of a wall, and whether only bodies with a gable on that wall's line do. */
interface BottomLine extends AlongEdge {
  ofSharedGable: boolean
}

/** What can form the bottom of one wall: the host plate, and the surface of every other body. */
interface WallBottoms {
  wall: GableEndWall
  length: number
  plate: BottomLine
  others: OtherAlongEdge[]
}

/** A piece of a wall with the line that forms its bottom. */
interface RaisedPiece {
  piece: GableWallPiece
  bottom: BottomLine
}

const LEVEL_ZERO: AlongEdge = { start: 0, rise: 0 }

/** The fraction where two lines meet; not finite, or outside 0 to 1, when they do not. */
function crossing(first: AlongEdge, second: AlongEdge): number {
  return (second.start - first.start) / (first.rise - second.rise)
}

/** Whether the other body, on the same floor, has a gable side on the wall's line, facing its way. */
function sharesGableLine(
  wall: GableEndWall,
  placed: PlacedRoofBody,
  other: PlacedRoofBody,
): boolean {
  const ownSide = { start: wall.from, end: wall.to }
  return (
    other.floorId === placed.floorId && gableSides(other).some((side) => shareLine(ownSide, side))
  )
}

/** The other body along the wall, its heights relative to the host floor. */
function otherAlongEdge(
  wall: GableEndWall,
  host: PlacedRoofBody,
  other: PlacedRoofBody,
): OtherAlongEdge {
  const outline = cornersOf(other.body.roof.outline)
  const planes = roofBodyPlanes(other.body.roof).map((plane) => {
    const world = eaveHeightPlane(other, plane)
    return alongEdge(wall.from, wall.to, (point) => heightPlaneAt(world, point) - host.elevation)
  })
  const sides = outline.map((corner, index) => {
    const normal = leftNormal(corner, nextOf(outline, index, corner))
    return alongEdge(wall.from, wall.to, (point) => dot(subtract(point, corner), normal))
  })
  return { sharesGableLine: sharesGableLine(wall, host, other), outline, planes, sides }
}

function lowestAt(lines: readonly AlongEdge[], fraction: number): AlongEdge {
  return lines.reduce((best, next) =>
    valueAt(next, fraction) < valueAt(best, fraction) ? next : best,
  )
}

/** Whether the outline holds the point: inside it, or within the length tolerance of its edge. */
function holds(outline: readonly Point[], point: Point): boolean {
  return hitNearPolygon(point, outline, LENGTH_TOLERANCE_MM) !== null
}

/**
 * The line that forms the bottom at the fraction: the plate, or the highest other surface there.
 * Of surfaces at one height, one without a shared gable decides, whatever the order of the bodies.
 */
function bottomLineAt(bottoms: WallBottoms, fraction: number): BottomLine {
  const point = pointBetween(bottoms.wall.from, bottoms.wall.to, fraction)
  const surfaces = bottoms.others
    .filter((other) => holds(other.outline, point))
    .map((other) => ({
      ...lowestAt(other.planes, fraction),
      ofSharedGable: other.sharesGableLine,
    }))
  const lines = [bottoms.plate, ...surfaces]
  const highest = lines.reduce((best, next) =>
    valueAt(next, fraction) > valueAt(best, fraction) ? next : best,
  )
  const lowestTie = valueAt(highest, fraction) - LENGTH_TOLERANCE_MM
  const ofSharedGable = lines
    .filter((line) => valueAt(line, fraction) >= lowestTie)
    .every((line) => line.ofSharedGable)
  return { ...highest, ofSharedGable }
}

/** Every distance where the top or the bottom can change its line or meet the other. */
function breakDistances(bottoms: WallBottoms, top: AlongEdge): number[] {
  const heights = [top, bottoms.plate, ...bottoms.others.flatMap((other) => other.planes)]
  const meetings = heights.flatMap((first, index) =>
    heights.slice(index + 1).map((second) => crossing(first, second)),
  )
  const sides = bottoms.others.flatMap((other) =>
    other.sides.map((side) => crossing(side, LEVEL_ZERO)),
  )
  return [...meetings, ...sides].map((fraction) => fraction * bottoms.length)
}

/** The piece's ends and the breaks inside it, no two closer than the length tolerance. */
function pieceEnds(bottoms: WallBottoms, piece: GableWallPiece, top: AlongEdge): number[] {
  const inner = breakDistances(bottoms, top)
    .filter(
      (mm) => mm > piece.fromMm + LENGTH_TOLERANCE_MM && mm < piece.toMm - LENGTH_TOLERANCE_MM,
    )
    .sort((first, second) => first - second)
  const ends = [piece.fromMm]
  for (const mm of inner) {
    if (mm - (ends.at(-1) ?? mm) > LENGTH_TOLERANCE_MM) ends.push(mm)
  }
  return [...ends, piece.toMm]
}

/** The piece's top as a line over the whole edge. */
function topLine(piece: GableWallPiece, length: number): AlongEdge {
  const rise = ((piece.topAtTo - piece.topAtFrom) * length) / (piece.toMm - piece.fromMm)
  return { start: piece.topAtFrom - (rise * piece.fromMm) / length, rise }
}

/** The piece cut at every break, each part with its bottom line; the piece's own ends keep their tops. */
function splitPiece(bottoms: WallBottoms, piece: GableWallPiece): RaisedPiece[] {
  const top = topLine(piece, bottoms.length)
  const ends = pieceEnds(bottoms, piece, top)
  const tops = ends.map((mm) => valueAt(top, mm / bottoms.length))
  tops[0] = piece.topAtFrom
  tops[tops.length - 1] = piece.topAtTo
  return ends.slice(1).map((toMm, index) => {
    const fromMm = ends[index] ?? toMm
    const bottom = bottomLineAt(bottoms, (fromMm + toMm) / 2 / bottoms.length)
    return {
      bottom,
      piece: {
        fromMm,
        toMm,
        topAtFrom: tops[index] ?? piece.topAtFrom,
        topAtTo: tops[index + 1] ?? piece.topAtTo,
        bottomAtFrom: valueAt(bottom, fromMm / bottoms.length),
        bottomAtTo: valueAt(bottom, toMm / bottoms.length),
        ...(bottom.ofSharedGable && { aboveSharedGable: true }),
      },
    }
  })
}

/** Whether two bottom lines are one: the same mark, and ends that agree within the tolerance. */
function sameLine(first: BottomLine, second: BottomLine): boolean {
  return (
    first.ofSharedGable === second.ofSharedGable &&
    Math.abs(first.start - second.start) <= LENGTH_TOLERANCE_MM &&
    Math.abs(valueAt(first, 1) - valueAt(second, 1)) <= LENGTH_TOLERANCE_MM
  )
}

function showsAboveBottom({ piece }: RaisedPiece): boolean {
  const gap = Math.max(piece.topAtFrom - piece.bottomAtFrom, piece.topAtTo - piece.bottomAtTo)
  return gap > LENGTH_TOLERANCE_MM
}

/** The parts of the piece above its bottom; touching parts on one bottom line stay one piece. */
function raisedPieces(bottoms: WallBottoms, piece: GableWallPiece): GableWallPiece[] {
  const merged: RaisedPiece[] = []
  for (const part of splitPiece(bottoms, piece).filter(showsAboveBottom)) {
    const previous = merged.at(-1)
    if (
      previous !== undefined &&
      sameLine(previous.bottom, part.bottom) &&
      previous.piece.toMm === part.piece.fromMm
    ) {
      const { topAtTo, bottomAtTo, toMm } = part.piece
      previous.piece = { ...previous.piece, toMm, topAtTo, bottomAtTo }
    } else {
      merged.push(part)
    }
  }
  return merged.map(({ piece: raised }) => raised)
}

/**
 * Whether this body draws a wall that it shares with the other. Of two house roofs or two porch
 * bodies the one with the lower plate does, so no part between the plates stays open. Beside a
 * porch the house roof, which comes first, does, because the wall of the house reaches its plate.
 */
function drawsSharedWall(placed: PlacedRoofBody, other: PlacedRoofBody): boolean {
  const plateDifference = other.body.plateHeight - placed.body.plateHeight
  const goesByOrder = plateDifference === 0 || isPorch(placed.source) !== isPorch(other.source)
  return goesByOrder ? placed.order < other.order : plateDifference > 0
}

/**
 * Whether the other body leaves the wall to this one: both stand on one floor and have a gable side
 * on the line of the wall, facing one way. The other body draws only what rises above it.
 */
export function leavesWallTo(
  placed: PlacedRoofBody,
  other: PlacedRoofBody,
  wall: GableEndWall,
): boolean {
  return drawsSharedWall(placed, other) && sharesGableLine(wall, placed, other)
}

function wallBottoms(
  wall: GableEndWall,
  placed: PlacedRoofBody,
  others: readonly PlacedRoofBody[],
): WallBottoms {
  return {
    wall,
    length: Math.hypot(wall.to.x - wall.from.x, wall.to.y - wall.from.y),
    plate: { start: placed.body.plateHeight, rise: 0, ofSharedGable: false },
    others: others
      .filter((other) => !leavesWallTo(placed, other, wall))
      .map((other) => otherAlongEdge(wall, placed, other)),
  }
}

/** The gable-end walls of the body, each bottom raised to any other body under it (section 6.4). */
export function joinedGableEndWalls(
  placed: PlacedRoofBody,
  others: readonly PlacedRoofBody[],
): GableEndWall[] {
  return gableEndWalls(placed.body).flatMap((wall) => {
    const bottoms = wallBottoms(wall, placed, others)
    const pieces = wall.pieces.flatMap((piece) => raisedPieces(bottoms, piece))
    return pieces.length === 0 ? [] : [{ ...wall, pieces }]
  })
}
