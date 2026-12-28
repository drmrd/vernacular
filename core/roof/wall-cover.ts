import {
  clipConvexPolygon,
  clipToHalfPlanes,
  insideHalfPlanes,
  reversed,
  signedDistance,
  type HalfPlane,
} from '../geometry/convex-clip'
import { nextOf } from '../geometry/convex-loop-rules'
import { subtractConvexPolygon, subtractConvexPolygons } from '../geometry/convex-subtract'
import type { Stretch } from '../geometry/stretch'
import { LENGTH_TOLERANCE_MM, onOneLine, snapToDerivedGrid } from '../geometry/tolerance'
import { dot, leftNormal, shift, subtract } from '../geometry/vector'
import type { Point, Wall } from '../model/types'
import type { SurfaceFrame } from '../scene/surface-frame'
import { wallUnderEdge } from '../scene/wall-under-edge'
import type { PlacedRoofBody } from './placed-roof-bodies'
import { atHeight, roofBodyPlanes, roofFootprint, type RoofPoint } from './roof-body'
import type { RoofGutterParts } from './roof-gutters'
import { clipBelow, eaveHeightPlane, type HeightPlane } from './roof-hidden-regions'

/** Convex pieces of either winding, heights in millimeters above the host floor. */
export type WallCover = readonly (readonly RoofPoint[])[]

/** The cover with each of its heights raised by `rise` millimeters; a negative rise lowers it. */
export function raisedCover(cover: WallCover, rise: number): WallCover {
  return cover.map((piece) => piece.map((corner) => atHeight(corner, corner.height + rise)))
}

/** The ground on the roof's side of the walls that it ends against along one side. */
export interface WallCoverLimit extends HalfPlane {
  /** The offset of the line of the side, which can lie inside those walls. */
  sideOffset: number
}

/** A placed roof body with where the walls of its floor end the surface that it puts over walls. */
export interface LimitedRoofBody {
  placed: PlacedRoofBody
  limits: readonly WallCoverLimit[]
}

interface DrawnPlane {
  readonly edgeId?: string
  readonly pieces: WallCover
  readonly frame: SurfaceFrame
}

interface DrawnRoof {
  planes: readonly DrawnPlane[]
  gutters: Pick<RoofGutterParts, 'floors'>
}

interface PlaneGround {
  frame: SurfaceFrame
  pieces: readonly (readonly Point[])[]
}

/** The ground of each plane: its roofing and the troughs that are set into it. */
function groundOfPlanes({ planes, gutters }: DrawnRoof): PlaneGround[] {
  return planes.map(({ edgeId, frame, pieces }) => {
    const troughs = gutters.floors.filter((floor) => floor.edgeId === edgeId)
    return { frame, pieces: [...pieces, ...troughs.map(({ corners }) => corners)] }
  })
}

/** The ground on the roof's side of the walls that hold the footprint side in their body or on a face. */
function groundBeforeWalls(from: Point, to: Point, walls: readonly Wall[]): WallCoverLimit {
  const inward = leftNormal(from, to)
  const nearFaces = walls.flatMap((wall) => {
    const under = wallUnderEdge([wall], from, to)
    return under === undefined ? [] : [under.centerOffset + under.thickness / 2]
  })
  const sideOffset = dot(from, inward)
  return { normal: inward, offset: sideOffset + Math.max(0, ...nearFaces), sideOffset }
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
): WallCoverLimit[] {
  return footprint.flatMap((from, index) => {
    const to = nextOf(footprint, index, from)
    const isAbutting = abutting.some(({ start, end }) => onOneLine(start, end, from, to))
    return isAbutting ? [groundBeforeWalls(from, to, walls)] : []
  })
}

/**
 * The ground beyond the limit that the drawn roof passes over, its troughs included: what is drawn
 * past the line of the side, and the strip from the limit to the line wherever the roof leaves the
 * line.
 */
export function groundPassedOver(
  roof: DrawnRoof,
  { normal, offset, sideOffset }: WallCoverLimit,
): Point[][] {
  const pastLine = reversed({ normal, offset: sideOffset })
  return groundOfPlanes(roof)
    .flatMap(({ pieces }) => pieces)
    .flatMap((piece) => {
      const drawnPast = clipConvexPolygon(piece, pastLine)
      const onLine = drawnPast.filter(
        (corner) => signedDistance(corner, pastLine) <= LENGTH_TOLERANCE_MM,
      )
      const atLimit = onLine.map((corner) => shift(corner, normal, offset - sideOffset))
      return [drawnPast, [...onLine, ...atLimit]]
    })
}

function heightOnFrame({ origin, vAxis }: SurfaceFrame, point: Point): number {
  const run = dot(subtract(point, origin), vAxis) / dot(vAxis, vAxis)
  return snapToDerivedGrid(origin.height + run * vAxis.height)
}

/** The world plane of the frame, on a floor at the elevation. */
function heightPlaneOf(frame: SurfaceFrame, elevation: number): HeightPlane {
  const { vAxis } = frame
  const slope = vAxis.height / dot(vAxis, vAxis)
  return {
    base: elevation + heightOnFrame(frame, { x: 0, y: 0 }),
    gradient: { x: vAxis.x * slope, y: vAxis.y * slope },
  }
}

/**
 * The ground beyond the limit where a plane of the drawn roof lies above another roof of its floor,
 * short of the walls that roof ends against. A trough lies lower than its plane and hides the other
 * roof all the same. That roof is hidden there, so it puts no surface over the walls. It is the
 * lowest of its planes, so the parts that lie above one plane each are together the ground above it.
 */
export function groundAboveRoof(
  drawn: DrawnRoof,
  limit: HalfPlane,
  { placed: other, limits: otherLimits }: LimitedRoofBody,
): Point[][] {
  const { roof } = other.body
  const underOther = [reversed(limit), ...insideHalfPlanes(roofFootprint(roof)), ...otherLimits]
  const otherPlanes = roofBodyPlanes(roof).map((plane) => eaveHeightPlane(other, plane))
  return groundOfPlanes(drawn).flatMap(({ frame, pieces }) => {
    const ceiling = heightPlaneOf(frame, other.elevation)
    return pieces.flatMap((piece) => {
      const overOther = clipToHalfPlanes(piece, underOther)
      return otherPlanes.map((surface) =>
        clipBelow(overOther, { surface, ceiling, sharedIsBelow: true }),
      )
    })
  })
}

/**
 * The convex parts of the piece within the limits or on one of the grounds. They do not
 * overlap, and each corner of the piece that stays comes back as the same object.
 */
function partsOnGround(
  piece: readonly Point[],
  limits: readonly HalfPlane[],
  grounds: readonly (readonly Point[])[],
): Point[][] {
  const beyondLimits = subtractConvexPolygon(piece, clipToHalfPlanes(piece, limits))
  const offGround = beyondLimits.flatMap((part) => subtractConvexPolygons(part, grounds))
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
 * the floors of its box gutters, within the limits. Beyond them it stays only on the grounds, where
 * a body of the same roof carries it on or it hides another roof. Two pieces can lie over one
 * point, and the lower one counts there.
 */
export function wallCoverOf(
  { planes, gutters }: DrawnRoof,
  limits: readonly HalfPlane[],
  grounds: readonly (readonly Point[])[] = [],
): WallCover {
  return [
    ...planes.flatMap(({ frame, pieces }) =>
      pieces.flatMap((piece) =>
        partsOnGround(piece, limits, grounds).map((part) => atDrawnHeights(part, piece, frame)),
      ),
    ),
    ...gutters.floors.flatMap(({ corners, height }) =>
      partsOnGround(corners, limits, grounds).map((part) =>
        part.map((corner) => atHeight(corner, height)),
      ),
    ),
  ]
}
