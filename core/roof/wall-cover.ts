import { clipToHalfPlanes, type HalfPlane } from '../geometry/convex-clip'
import { nextOf } from '../geometry/convex-loop-rules'
import { onOneLine, snapToDerivedGrid } from '../geometry/tolerance'
import { dot, leftNormal, subtract } from '../geometry/vector'
import type { Roof } from '../model/roof'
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
 * footprint along an abutting edge, at the nearest face of the walls the roof ends against there.
 * The footprint runs counterclockwise; the outline can have either winding.
 */
export function wallCoverLimits(
  { outline }: Roof,
  footprint: readonly Point[],
  walls: readonly Wall[],
): HalfPlane[] {
  return footprint.flatMap((from, index) => {
    const to = nextOf(footprint, index, from)
    const isAbutting = outline.some(
      (edge, edgeIndex) =>
        edge.kind === 'abutting' &&
        onOneLine(edge.start, nextOf(outline, edgeIndex, edge).start, from, to),
    )
    return isAbutting ? [groundBeforeWalls(from, to, walls)] : []
  })
}

function heightOnFrame({ origin, vAxis }: SurfaceFrame, point: Point): number {
  const run = dot(subtract(point, origin), vAxis) / dot(vAxis, vAxis)
  return snapToDerivedGrid(origin.height + run * vAxis.height)
}

/** The piece within the limits; a corner that stays keeps the height that the roof draws it at. */
function pieceWithin(
  piece: readonly RoofPoint[],
  frame: SurfaceFrame,
  limits: readonly HalfPlane[],
): RoofPoint[] {
  return clipToHalfPlanes(piece, limits).map(
    (point) =>
      piece.find((corner) => corner === point) ?? atHeight(point, heightOnFrame(frame, point)),
  )
}

/**
 * The surface a roof puts over walls (ADR-0297): what it draws facing up, which is its roofing and
 * the floors of its box gutters, within the limits. Two pieces can lie over one point, and the
 * lower one counts there.
 */
export function wallCoverOf(
  { planes, gutters }: DrawnRoof,
  limits: readonly HalfPlane[],
): WallCover {
  return [
    ...planes.flatMap(({ frame, pieces }) =>
      pieces.map((piece) => pieceWithin(piece, frame, limits)),
    ),
    ...gutters.floors.map(({ corners, height }) =>
      clipToHalfPlanes(corners, limits).map((corner) => atHeight(corner, height)),
    ),
  ].filter((piece) => piece.length > 0)
}
