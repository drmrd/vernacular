import { clipToHalfPlanes, type HalfPlane } from '../geometry/convex-clip'
import { nextOf } from '../geometry/convex-loop-rules'
import { subtractConvexPolygon, subtractConvexPolygons } from '../geometry/convex-subtract'
import type { Stretch } from '../geometry/stretch'
import { onOneLine, snapToDerivedGrid } from '../geometry/tolerance'
import { dot, leftNormal, subtract } from '../geometry/vector'
import type { Point, Wall } from '../model/types'
import type { SurfaceFrame } from '../scene/surface-frame'
import { wallUnderEdge } from '../scene/wall-under-edge'
import { atHeight, type RoofPoint } from './roof-body'
import type { RoofGutterParts } from './roof-gutters'

/** Convex pieces of either winding, heights in millimeters above the host floor. */
export type WallCover = readonly (readonly RoofPoint[])[]

interface DrawnRoof {
  planes: readonly { readonly pieces: WallCover; readonly frame: SurfaceFrame }[]
  gutters: Pick<RoofGutterParts, 'floors'>
}

/** The ground on the roof's side of the walls that hold the footprint side in their body or on a face. */
function groundBeforeWalls(from: Point, to: Point, walls: readonly Wall[]): HalfPlane {
  const inward = leftNormal(from, to)
  const nearFaces = walls.flatMap((wall) => {
    const under = wallUnderEdge([wall], from, to)
    return under === undefined ? [] : [under.centerOffset + under.thickness / 2]
  })
  return { normal: inward, offset: dot(from, inward) + Math.max(0, ...nearFaces) }
}

/**
 * Where the cover of a roof ends (ADR-0297, decision 6): one half-plane for each side of its eave
 * footprint along an abutting side, at the nearest face of the walls the roof ends against there.
 * The footprint runs counterclockwise; the abutting sides can run either way.
 */
export function wallCoverLimits(
  abutting: readonly Stretch[],
  footprint: readonly Point[],
  walls: readonly Wall[],
): HalfPlane[] {
  return footprint.flatMap((from, index) => {
    const to = nextOf(footprint, index, from)
    const isAbutting = abutting.some(({ start, end }) => onOneLine(start, end, from, to))
    return isAbutting ? [groundBeforeWalls(from, to, walls)] : []
  })
}

function heightOnFrame({ origin, vAxis }: SurfaceFrame, point: Point): number {
  const run = dot(subtract(point, origin), vAxis) / dot(vAxis, vAxis)
  return snapToDerivedGrid(origin.height + run * vAxis.height)
}

/**
 * The convex parts of the piece within the limits or on one of the other grounds. They do not
 * overlap, and each corner of the piece that stays comes back as the same object.
 */
function partsOnGround(
  piece: readonly Point[],
  limits: readonly HalfPlane[],
  otherGrounds: readonly (readonly Point[])[],
): Point[][] {
  const beyondLimits = subtractConvexPolygon(piece, clipToHalfPlanes(piece, limits))
  const offGround = beyondLimits.flatMap((part) => subtractConvexPolygons(part, otherGrounds))
  return subtractConvexPolygons(piece, offGround)
}

/** The part of the piece with heights; a corner that stays keeps the height the roof draws it at. */
function atDrawnHeights(
  part: readonly Point[],
  piece: readonly RoofPoint[],
  frame: SurfaceFrame,
): RoofPoint[] {
  return part.map(
    (point) =>
      piece.find((corner) => corner === point) ?? atHeight(point, heightOnFrame(frame, point)),
  )
}

/**
 * The surface a roof puts over walls (ADR-0297): what it draws facing up, which is its roofing and
 * the floors of its box gutters, within the limits. Beyond them it stays only on the other grounds,
 * where another body of the same roof carries it on. Two pieces can lie over one point, and the
 * lower one counts there.
 */
export function wallCoverOf(
  { planes, gutters }: DrawnRoof,
  limits: readonly HalfPlane[],
  otherGrounds: readonly (readonly Point[])[] = [],
): WallCover {
  return [
    ...planes.flatMap(({ frame, pieces }) =>
      pieces.flatMap((piece) =>
        partsOnGround(piece, limits, otherGrounds).map((part) =>
          atDrawnHeights(part, piece, frame),
        ),
      ),
    ),
    ...gutters.floors.flatMap(({ corners, height }) =>
      partsOnGround(corners, limits, otherGrounds).map((part) =>
        part.map((corner) => atHeight(corner, height)),
      ),
    ),
  ]
}
