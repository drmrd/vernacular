import { cornersOf } from '../geometry/convex-loop-rules'
import { pointInPolygon } from '../geometry/polygon'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { dot, leftNormal, subtract } from '../geometry/vector'
import type { Point } from '../model/types'
import { gableEndWalls, type GableEndWall, type GableWallPiece } from './gable-end-walls'
import type { PlacedRoofBody } from './placed-roof-bodies'
import { eavePlanes } from './roof-body'
import { eaveHeightPlane } from './roof-hidden-regions'

/** A height or a signed distance along the wall's edge: start + rise * fraction, fraction 0 to 1. */
interface AlongEdge {
  start: number
  rise: number
}

/** Another body seen along the wall: its plate outline, its eave planes, and its outline sides. */
interface OtherAlongEdge {
  outline: Point[]
  planes: AlongEdge[]
  sides: AlongEdge[]
}

/** What can form the bottom of one wall: the host plate, and the surface of every other body. */
interface WallBottoms {
  wall: GableEndWall
  length: number
  plate: AlongEdge
  others: OtherAlongEdge[]
}

/** A piece of a wall with the line that forms its bottom. */
interface RaisedPiece {
  piece: GableWallPiece
  bottom: AlongEdge
}

const LEVEL_ZERO: AlongEdge = { start: 0, rise: 0 }

function valueAt(line: AlongEdge, fraction: number): number {
  return line.start + line.rise * fraction
}

function pointAt(wall: GableEndWall, fraction: number): Point {
  return {
    x: wall.from.x + (wall.to.x - wall.from.x) * fraction,
    y: wall.from.y + (wall.to.y - wall.from.y) * fraction,
  }
}

function alongEdge(wall: GableEndWall, valueOf: (point: Point) => number): AlongEdge {
  const start = valueOf(wall.from)
  return { start, rise: valueOf(wall.to) - start }
}

/** The fraction where two lines meet; not finite, or outside 0 to 1, when they do not. */
function crossing(first: AlongEdge, second: AlongEdge): number {
  return (second.start - first.start) / (first.rise - second.rise)
}

/** The other body along the wall, its heights relative to the host floor. */
function otherAlongEdge(
  wall: GableEndWall,
  host: PlacedRoofBody,
  other: PlacedRoofBody,
): OtherAlongEdge {
  const outline = cornersOf(other.body.roof.outline)
  const planes = eavePlanes(other.body.roof).map((plane) => {
    const world = eaveHeightPlane(other, plane)
    return alongEdge(wall, (point) => world.base + dot(point, world.gradient) - host.elevation)
  })
  const sides = outline.map((corner, index) => {
    const normal = leftNormal(corner, outline[(index + 1) % outline.length] ?? corner)
    return alongEdge(wall, (point) => dot(subtract(point, corner), normal))
  })
  return { outline, planes, sides }
}

function lowestAt(lines: readonly AlongEdge[], fraction: number): AlongEdge {
  return lines.reduce((best, next) =>
    valueAt(next, fraction) < valueAt(best, fraction) ? next : best,
  )
}

/** The line that forms the bottom at the fraction: the plate, or the highest other surface there. */
function bottomLineAt(bottoms: WallBottoms, fraction: number): AlongEdge {
  const point = pointAt(bottoms.wall, fraction)
  const surfaces = bottoms.others
    .filter((other) => pointInPolygon(point, other.outline))
    .map((other) => lowestAt(other.planes, fraction))
  return [bottoms.plate, ...surfaces].reduce((best, next) =>
    valueAt(next, fraction) > valueAt(best, fraction) ? next : best,
  )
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
      },
    }
  })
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
    if (previous?.bottom === part.bottom && previous.piece.toMm === part.piece.fromMm) {
      const { topAtTo, bottomAtTo, toMm } = part.piece
      previous.piece = { ...previous.piece, toMm, topAtTo, bottomAtTo }
    } else {
      merged.push(part)
    }
  }
  return merged.map(({ piece: raised }) => raised)
}

function wallBottoms(
  wall: GableEndWall,
  placed: PlacedRoofBody,
  others: readonly PlacedRoofBody[],
): WallBottoms {
  return {
    wall,
    length: Math.hypot(wall.to.x - wall.from.x, wall.to.y - wall.from.y),
    plate: { start: placed.body.plateHeight, rise: 0 },
    others: others.map((other) => otherAlongEdge(wall, placed, other)),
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
