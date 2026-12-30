import { clipToHalfPlanes, insideHalfPlanes } from '../geometry/convex-clip'
import { withoutCornersOnSides } from '../geometry/convex-hull'
import { nextOf } from '../geometry/convex-loop-rules'
import { convexParts } from '../geometry/convex-parts'
import { crossesItself } from '../geometry/ring-edges'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import {
  finishRegionRef,
  type FaceRun,
  type FaceSpan,
  type FinishRegion,
  type FinishRegionPart,
  type FinishRegionScope,
  type OutlineCorner,
  type WallFaceId,
} from '../model/finish-regions'
import { surfaceKey, type SurfaceRef } from '../model/paint'
import type { Point, Project } from '../model/types'
import type { FloorPlanGeometry, PlanRoom } from '../topology/floor-plan-geometry'
import { getOrCreate } from '../topology/get-or-create'
import { alongAt, heightAt, spanAlong, type FaceExtent } from './finish-region-anchors'
import { indoorFaces, type IndoorFace } from './indoor-faces'
import { outdoorFaces, type OutdoorFace } from './outdoor-faces'
import { visibleStretches, type AlongRange, type WallSideStretch } from './visible-wall-stretches'

/**
 * A polygon in face millimeters: x along the wall from its start, y above the floor level of the
 * story. At an outer corner x runs a little below 0 or past the length of the wall.
 */
export type FacePolygon = readonly Point[]

export interface FaceCover {
  /** The `finish-region` ref whose entry the cover draws. */
  surface: SurfaceRef
  /** Convex pieces, clipped to the visible stretches of the face in the scope. */
  pieces: readonly FacePolygon[]
}

export interface WallFaceCovers {
  wallId: string
  side: 'left' | 'right'
  /** Topmost first. Only regions that have a paint entry. */
  covers: readonly FaceCover[]
}

export interface FinishRegionInput {
  /** Its rooms name their record and, when they override it, their ceiling height. */
  geometry: FloorPlanGeometry
  /** The height of the walls of the story, before a roof cuts them. */
  wallTopMm: number
  regions: readonly FinishRegion[] | undefined
  paint: Project['paint']
}

/** The pieces of one region on one wall side. */
interface FacePieces {
  wallId: string
  side: 'left' | 'right'
  pieces: readonly FacePolygon[]
}

interface StoryStretches {
  indoor: readonly IndoorFace[]
  outdoor: readonly OutdoorFace[]
}

/** The height above the floor at which the plan shows the finish of a wall face. */
export const PLAN_FINISH_HEIGHT_MM = 1200

const stretchesByGeometry = new WeakMap<FloorPlanGeometry, StoryStretches>()

/** Kept for each plan geometry, because each region of a story reads them. */
function stretchesOfStory(geometry: FloorPlanGeometry): StoryStretches {
  return getOrCreate(stretchesByGeometry, geometry, () => ({
    indoor: visibleStretches(geometry, indoorFaces(geometry)),
    outdoor: visibleStretches(geometry, outdoorFaces(geometry)),
  }))
}

export function roomOfScope(
  geometry: FloorPlanGeometry,
  scope: FinishRegionScope,
): PlanRoom | undefined {
  return scope.kind === 'room'
    ? geometry.rooms.find(({ recordId }) => recordId === scope.roomRecordId)
    : undefined
}

export function isScopeOnStory(geometry: FloorPlanGeometry, scope: FinishRegionScope): boolean {
  return scope.kind === 'room'
    ? roomOfScope(geometry, scope) !== undefined
    : scope.floorId === geometry.floorId
}

function stretchesOfScope(
  geometry: FloorPlanGeometry,
  scope: FinishRegionScope,
): readonly WallSideStretch[] {
  const { indoor, outdoor } = stretchesOfStory(geometry)
  if (scope.kind === 'room') {
    return indoor.filter(({ room }) => room.recordId === scope.roomRecordId)
  }
  return scope.floorId === geometry.floorId ? outdoor : []
}

export function isSameFace(one: WallFaceId, other: WallFaceId): boolean {
  return one.wallId === other.wallId && one.side === other.side
}

/** The ceiling of the room or the top of the walls, whichever is lower; outdoors the top of the walls. */
function topOfScope({ geometry, wallTopMm }: FinishRegionInput, scope: FinishRegionScope): number {
  const room = roomOfScope(geometry, scope)
  return Math.min(room?.ceilingHeight ?? wallTopMm, wallTopMm)
}

/** One wall side of a scope, with the stretches of it that a person sees. */
export interface ScopeSide extends WallFaceId {
  stretches: readonly AlongRange[]
  extent: FaceExtent
}

/** Each wall side that faces the scope, once, in wall order with left before right. */
export function sidesOfScope(input: FinishRegionInput, scope: FinishRegionScope): ScopeSide[] {
  const inScope = stretchesOfScope(input.geometry, scope)
  const topMm = topOfScope(input, scope)
  return inScope
    .filter((stretch, index) => inScope.findIndex((one) => isSameFace(one, stretch)) === index)
    .map(({ wallId, side }) => {
      const stretches = inScope.filter((stretch) => isSameFace(stretch, { wallId, side }))
      const fromMm = Math.min(...stretches.map((stretch) => stretch.fromMm))
      const toMm = Math.max(...stretches.map((stretch) => stretch.toMm))
      return { wallId, side, stretches, extent: { fromMm, toMm, bottomMm: 0, topMm } }
    })
}

/** The visible extent of a wall side in a scope, or undefined when the side does not face it. */
export function faceExtent(
  input: FinishRegionInput,
  scope: FinishRegionScope,
  face: WallFaceId,
): FaceExtent | undefined {
  return sidesOfScope(input, scope).find((side) => isSameFace(side, face))?.extent
}

/** The spans of the run on one wall side. The run `all` spans the whole side. */
export function spansOnFace(run: FaceRun, face: WallFaceId): Pick<FaceSpan, 'from' | 'to'>[] {
  if (run.kind === 'faces') return run.spans.filter((span) => isSameFace(span, face))
  const isLeftOut = (run.except ?? []).some((except) => isSameFace(except, face))
  return isLeftOut ? [] : [{}]
}

/** The rectangle between two corners, or nothing when it has no width or no height. */
function rectangle(low: Point, high: Point): FacePolygon[] {
  const isEmpty = high.x - low.x <= LENGTH_TOLERANCE_MM || high.y - low.y <= LENGTH_TOLERANCE_MM
  return isEmpty ? [] : [[low, { x: high.x, y: low.y }, high, { x: low.x, y: high.y }]]
}

function bandPieces(
  { run, bottom, top }: Extract<FinishRegionPart, { kind: 'band' }>,
  side: ScopeSide,
): FacePolygon[] {
  const { extent, stretches } = side
  const lowMm = Math.max(extent.bottomMm, heightAt(extent, bottom))
  const highMm = Math.min(extent.topMm, heightAt(extent, top))
  return spansOnFace(run, side).flatMap((span) => {
    const { fromMm, toMm } = spanAlong(extent, span)
    return stretches.flatMap((stretch) =>
      rectangle(
        { x: Math.max(stretch.fromMm, fromMm), y: lowMm },
        { x: Math.min(stretch.toMm, toMm), y: highMm },
      ),
    )
  })
}

export const MINIMUM_CORNERS = 3

/** Why the corners of an outline bound no polygon, or undefined when they bound one. */
export function outlineProblem(
  corners: readonly Point[],
): 'too-few-corners' | 'outline-crosses-itself' | undefined {
  if (corners.length < MINIMUM_CORNERS) return 'too-few-corners'
  const ring = withoutCornersOnSides(corners, LENGTH_TOLERANCE_MM)
  return ring.length < MINIMUM_CORNERS || crossesItself(ring) ? 'outline-crosses-itself' : undefined
}

/** Convex parts of the polygon that the corners of an outline bound. None when they bound none. */
export function outlineParts(corners: readonly Point[]): Point[][] {
  return outlineProblem(corners) === undefined
    ? convexParts(withoutCornersOnSides(corners, LENGTH_TOLERANCE_MM))
    : []
}

/** The corners of an outline on a face of that extent. */
export function cornersOnFace(extent: FaceExtent, corners: readonly OutlineCorner[]): Point[] {
  return corners.map(({ along, up }) => ({ x: alongAt(extent, along), y: heightAt(extent, up) }))
}

function outlinePieces(
  { corners }: Extract<FinishRegionPart, { kind: 'outline' }>,
  { extent, stretches }: ScopeSide,
): FacePolygon[] {
  const parts = outlineParts(cornersOnFace(extent, corners))
  return stretches
    .flatMap(({ fromMm, toMm }) =>
      rectangle({ x: fromMm, y: extent.bottomMm }, { x: toMm, y: extent.topMm }),
    )
    .flatMap((visible) => parts.map((part) => clipToHalfPlanes(part, insideHalfPlanes(visible))))
    .filter((piece) => piece.length > 0)
}

function piecesOfPart(part: FinishRegionPart, side: ScopeSide): FacePolygon[] {
  if (part.kind === 'band') return bandPieces(part, side)
  return part.kind === 'outline' && isSameFace(part, side) ? outlinePieces(part, side) : []
}

function facesOfRegion(input: FinishRegionInput, { scope, parts }: FinishRegion): FacePieces[] {
  return sidesOfScope(input, scope)
    .map((side) => ({
      wallId: side.wallId,
      side: side.side,
      pieces: parts.flatMap((part) => piecesOfPart(part, side)),
    }))
    .filter(({ pieces }) => pieces.length > 0)
}

/** The pieces of one region on each wall side, with a paint entry or without one. */
export function finishRegionFaces(input: FinishRegionInput, regionId: string): FacePieces[] {
  return (input.regions ?? [])
    .filter(({ id }) => id === regionId)
    .flatMap((region) => facesOfRegion(input, region))
}

/** The regions that have a paint entry, topmost first. */
export function paintedRegions({ regions = [], paint = {} }: FinishRegionInput): FinishRegion[] {
  return regions
    .filter((region) => Object.hasOwn(paint, surfaceKey(finishRegionRef(region))))
    .reverse()
}

export function wallFaceCovers(input: FinishRegionInput): WallFaceCovers[] {
  const topmostFirst = paintedRegions(input).map((region) => ({
    surface: finishRegionRef(region),
    faces: facesOfRegion(input, region),
  }))
  return input.geometry.network.walls
    .flatMap(({ id }) => [
      { wallId: id, side: 'left' as const },
      { wallId: id, side: 'right' as const },
    ])
    .map((face) => ({
      ...face,
      covers: topmostFirst.flatMap(({ surface, faces }) =>
        faces
          .filter((covered) => isSameFace(covered, face))
          .map(({ pieces }) => ({ surface, pieces })),
      ),
    }))
    .filter(({ covers }) => covers.length > 0)
}

/**
 * The two distances along the wall at which the outline of a convex piece passes a height, or none
 * when it does not reach it. A piece reaches the height of its lowest edge but not of its highest,
 * so of two pieces that meet at a height only the upper one reaches it.
 */
export function crossingsAtHeight(piece: FacePolygon, heightMm: number): number[] {
  return piece.flatMap((from, index) => {
    const to = nextOf(piece, index, from)
    if (from.y <= heightMm === to.y <= heightMm) return []
    return [from.x + ((heightMm - from.y) / (to.y - from.y)) * (to.x - from.x)]
  })
}

/** The topmost cover that holds a place on a wall side, or undefined. */
export function faceCoverAt(
  covers: readonly WallFaceCovers[],
  place: WallFaceId & { alongMm: number; heightMm: number },
): FaceCover | undefined {
  const holdsPlace = (piece: FacePolygon): boolean => {
    const crossings = crossingsAtHeight(piece, place.heightMm)
    return Math.min(...crossings) <= place.alongMm && place.alongMm <= Math.max(...crossings)
  }
  return covers
    .find((face) => isSameFace(face, place))
    ?.covers.find(({ pieces }) => pieces.some(holdsPlace))
}
