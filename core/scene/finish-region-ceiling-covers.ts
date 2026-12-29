import {
  clipToHalfPlanes,
  halfPlaneLeftOf,
  insideHalfPlanes,
  reversed,
  type HalfPlane,
} from '../geometry/convex-clip'
import { convexParts } from '../geometry/convex-parts'
import { subtractConvexPolygons } from '../geometry/convex-subtract'
import { midpoint, translatePoint } from '../geometry/point'
import { ringEdges, splitEdgesAlongRing } from '../geometry/ring-edges'
import { lineIntersection } from '../geometry/segment'
import { LENGTH_TOLERANCE_MM, pointsCoincide } from '../geometry/tolerance'
import { dot, leftPerp, negate, shift } from '../geometry/vector'
import { normalAlong, pointAlong, tangentAlong } from '../geometry/wall-path'
import {
  finishRegionRef,
  type CeilingPoint,
  type FaceRun,
  type FinishRegion,
  type FinishRegionPart,
  type FinishRegionScope,
  type WallFaceId,
} from '../model/finish-regions'
import type { SurfaceRef } from '../model/paint'
import type { Point } from '../model/types'
import type { NetworkWall, PlanRoom } from '../topology/floor-plan-geometry'
import { clearHolesOf } from '../topology/room-holes'
import { alongAt, spanAlong } from './finish-region-anchors'
import {
  isSameFace,
  outlineParts,
  paintedRegions,
  roomOfScope,
  sidesOfScope,
  spansOnFace,
  type FinishRegionInput,
  type ScopeSide,
} from './finish-region-covers'
import { stretchesInWalk, type StretchInWalk } from './scope-faces'
import type { WallSideStretch } from './visible-wall-stretches'

export interface CeilingCovers {
  /** The id of the room in the plan geometry. */
  roomId: string
  /** Topmost first. Convex pieces in plan millimeters, clipped to the room. */
  covers: readonly { surface: SurfaceRef; pieces: readonly (readonly Point[])[] }[]
}

/** The wall sides that the points on the ceiling of a scope are measured from. */
interface CeilingSides {
  walls: readonly NetworkWall[]
  sides: readonly ScopeSide[]
}

/** The ceiling of the room of one region. */
interface RegionCeiling extends CeilingSides {
  stretches: readonly StretchInWalk[]
  /** Convex parts of the clear room, less the rings of walls inside it. */
  roomParts: readonly Point[][]
}

/** One end of a stretch, as a person passes it who goes around with the walls on the right. */
type StretchEnd = 'start' | 'end'

/** A point on a wall face and the direction in which a person passes it. */
interface FacePassing {
  point: Point
  direction: Point
}

/** What a band covers of one visible stretch. */
interface BandStretch {
  walked: StretchInWalk
  covered: WallSideStretch
}

/** Deep enough into the room to tell the pieces that touch a stretch from those that do not. */
const TOUCHING_DEPTH_MM = 1

export function isOnCeiling({ kind }: FinishRegionPart): boolean {
  return kind === 'ceiling-band' || kind === 'ceiling-side' || kind === 'ceiling-outline'
}

function clearParts(room: PlanRoom): Point[][] {
  const holeParts = clearHolesOf(room).flatMap(convexParts)
  return convexParts(room.clearPolygon).flatMap((part) => subtractConvexPolygons(part, holeParts))
}

function clippedToRoom({ roomParts }: RegionCeiling, halfPlanes: readonly HalfPlane[]): Point[][] {
  return roomParts
    .map((part) => clipToHalfPlanes(part, halfPlanes))
    .filter((piece) => piece.length > 0)
}

function wallOf({ walls }: CeilingSides, { wallId }: WallFaceId): NetworkWall {
  return walls.find(({ id }) => id === wallId) as NetworkWall
}

/** The point at a distance along a wall side and, from its face, into the room. */
function pointBesideFace(
  ceiling: CeilingSides,
  face: WallFaceId,
  { alongMm, inMm = 0 }: { alongMm: number; inMm?: number | undefined },
): Point {
  const { path, thickness } = wallOf(ceiling, face)
  const fromPath = thickness / 2 + inMm
  return shift(
    pointAlong(path, alongMm),
    normalAlong(path, alongMm),
    face.side === 'left' ? fromPath : -fromPath,
  )
}

/** The points on the ceiling, less those measured from a wall side that does not face the room. */
function pointsOnCeiling(ceiling: CeilingSides, points: readonly CeilingPoint[]): Point[] {
  return points.flatMap((point) => {
    const side = ceiling.sides.find((candidate) => isSameFace(candidate, point))
    if (side === undefined) return []
    const alongMm = alongAt(side.extent, point.along)
    return [pointBesideFace(ceiling, point, { alongMm, inMm: point.inMm })]
  })
}

function sidesOfCeiling(input: FinishRegionInput, scope: FinishRegionScope): CeilingSides {
  return { walls: input.geometry.network.walls, sides: sidesOfScope(input, scope) }
}

/** The corners of an outline on the ceiling of the scope, less those measured from a wall side that does not face it. */
export function cornersOnCeiling(
  input: FinishRegionInput,
  scope: FinishRegionScope,
  corners: readonly CeilingPoint[],
): Point[] {
  return pointsOnCeiling(sidesOfCeiling(input, scope), corners)
}

function passingAt(ceiling: RegionCeiling, stretch: WallSideStretch, end: StretchEnd): FacePassing {
  const isLeft = stretch.side === 'left'
  const alongMm = isLeft === (end === 'start') ? stretch.fromMm : stretch.toMm
  const tangent = tangentAlong(wallOf(ceiling, stretch).path, alongMm)
  return {
    point: pointBesideFace(ceiling, stretch, { alongMm }),
    direction: isLeft ? tangent : negate(tangent),
  }
}

/** The half-plane from the point on, in the direction. */
function halfPlaneFrom(point: Point, direction: Point): HalfPlane {
  return { normal: direction, offset: dot(point, direction) }
}

/**
 * The half-plane past the line that halves the corner of two faces. Walls of two thicknesses need
 * not end in one point there: faces that turn back meet where their lines cross, and faces that
 * go on with a step between them are halved in the middle of the step.
 */
function pastCorner(one: FacePassing, other: FacePassing): HalfPlane {
  const turnsBack = dot(one.direction, other.direction) <= 0
  const crossing =
    turnsBack && lineIntersection(one.point, one.direction, other.point, other.direction)
  return halfPlaneFrom(
    crossing || midpoint(one.point, other.point),
    translatePoint(one.direction, other.direction),
  )
}

/** What the run covers of each visible stretch. */
function bandStretches({ sides, stretches }: RegionCeiling, run: FaceRun): BandStretch[] {
  return stretches.flatMap((walked) => {
    const { stretch } = walked
    const side = sides.find((candidate) => isSameFace(candidate, stretch)) as ScopeSide
    return spansOnFace(run, side)
      .map((span) => spanAlong(side.extent, span))
      .map(({ fromMm, toMm }) => ({
        walked,
        covered: {
          ...stretch,
          fromMm: Math.max(stretch.fromMm, fromMm),
          toMm: Math.min(stretch.toMm, toMm),
        },
      }))
      .filter(({ covered }) => covered.toMm - covered.fromMm > LENGTH_TOLERANCE_MM)
  })
}

/** The half-plane past one end of a strip: halved with the strip that it meets there, or square. */
function pastEnd(
  ceiling: RegionCeiling,
  band: readonly BandStretch[],
  { strip, end }: { strip: BandStretch; end: StretchEnd },
): HalfPlane {
  const reaches = ({ walked, covered }: BandStretch, at: StretchEnd): boolean =>
    pointsCoincide(
      passingAt(ceiling, covered, at).point,
      passingAt(ceiling, walked.stretch, at).point,
    )
  const { before, after } = strip.walked
  const [beside, facingEnd] = end === 'end' ? [after, 'start' as const] : [before, 'end' as const]
  const own = passingAt(ceiling, strip.covered, end)
  const meets =
    reaches(strip, end) &&
    band.some((other) => other.walked.stretch === beside && reaches(other, facingEnd))
  return beside !== undefined && meets
    ? pastCorner(own, passingAt(ceiling, beside, facingEnd))
    : halfPlaneFrom(own.point, own.direction)
}

/** The pieces that hang together with one of the first ones, side by side. */
function hangingTogether(pieces: readonly Point[][], first: readonly Point[][]): Point[][] {
  const joined = new Set(first)
  // A set also visits what is added to it on the way.
  for (const piece of joined) {
    pieces
      .filter((other) => splitEdgesAlongRing(ringEdges(piece), other).along.length > 0)
      .forEach((other) => joined.add(other))
  }
  return [...joined]
}

/** The strip along one stretch, less what a deep strip has in another arm of the room. */
function stripPieces(
  ceiling: RegionCeiling,
  strip: BandStretch,
  { band, depthMm }: { band: readonly BandStretch[]; depthMm: number },
): Point[][] {
  const { point, direction } = passingAt(ceiling, strip.covered, 'start')
  const intoRoom = leftPerp(direction)
  const ends = [
    pastEnd(ceiling, band, { strip, end: 'start' }),
    reversed(pastEnd(ceiling, band, { strip, end: 'end' })),
  ]
  const withinDepth = (depth: number): HalfPlane[] => [
    halfPlaneFrom(point, intoRoom),
    reversed(halfPlaneFrom(shift(point, intoRoom, depth), intoRoom)),
    ...ends,
  ]
  const pieces = clippedToRoom(ceiling, withinDepth(depthMm))
  const touching = pieces.filter(
    (piece) => clipToHalfPlanes(piece, withinDepth(TOUCHING_DEPTH_MM)).length > 0,
  )
  return hangingTogether(pieces, touching)
}

function piecesOfPart(ceiling: RegionCeiling, part: FinishRegionPart): Point[][] {
  if (part.kind === 'ceiling-band') {
    const band = bandStretches(ceiling, part.run)
    return band.flatMap((strip) => stripPieces(ceiling, strip, { band, depthMm: part.depthMm }))
  }
  if (part.kind === 'ceiling-side') {
    const halfPlanes = part.lines.flatMap((line) => {
      const [from, to] = pointsOnCeiling(ceiling, [line.from, line.to])
      return from && to && !pointsCoincide(from, to) ? [halfPlaneLeftOf(from, to)] : []
    })
    return halfPlanes.length === part.lines.length ? clippedToRoom(ceiling, halfPlanes) : []
  }
  if (part.kind !== 'ceiling-outline') return []
  const corners = pointsOnCeiling(ceiling, part.corners)
  if (corners.length < part.corners.length) return []
  return outlineParts(corners).flatMap((piece) => clippedToRoom(ceiling, insideHalfPlanes(piece)))
}

function piecesOnCeiling(
  input: FinishRegionInput,
  room: PlanRoom,
  { scope, parts }: FinishRegion,
): Point[][] {
  const ceilingParts = parts.filter(isOnCeiling)
  if (ceilingParts.length === 0) return []
  const ceiling: RegionCeiling = {
    ...sidesOfCeiling(input, scope),
    stretches: stretchesInWalk(input.geometry, scope),
    roomParts: clearParts(room),
  }
  return ceilingParts.flatMap((part) => piecesOfPart(ceiling, part))
}

/** The pieces of one region on the ceiling of its room, with a paint entry or without one. */
export function finishRegionCeiling(input: FinishRegionInput, regionId: string): Point[][] {
  return (input.regions ?? [])
    .filter(({ id }) => id === regionId)
    .flatMap((region) => {
      const room = roomOfScope(input.geometry, region.scope)
      return room ? piecesOnCeiling(input, room, region) : []
    })
}

/** What the painted regions cover of the ceiling of each room. A room with no cover is left out. */
export function ceilingCovers(input: FinishRegionInput): CeilingCovers[] {
  const { geometry } = input
  const topmostFirst = paintedRegions(input)
  return geometry.rooms
    .map((room) => ({
      roomId: room.id,
      covers: topmostFirst
        .filter(({ scope }) => roomOfScope(geometry, scope) === room)
        .map((region) => ({
          surface: finishRegionRef(region),
          pieces: piecesOnCeiling(input, room, region),
        }))
        .filter(({ pieces }) => pieces.length > 0),
    }))
    .filter(({ covers }) => covers.length > 0)
}
