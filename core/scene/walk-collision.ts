import { WALK_CONTACT_MM, WALK_OVERLAP_MM } from '../geometry/tolerance'
import { pathEnd, pathLength, pathStart } from '../geometry/wall-path'
import type { Point } from '../model/types'
import { openingKindOfType, openingTypeHasFill } from '../registries/opening-kind'
import type { ChimneySceneNode } from './chimney-scene-node'
import { effectiveWallThickness } from './construction-profile'
import { openingPlanEnds } from './opening-span-ends'
import { planToWorld } from './plan-to-world'
import {
  WALL_NODE_PREFIX,
  type FurnitureSceneNode,
  type OpeningSceneNode,
  type WallSceneNode,
} from './scene-graph'

/** Clear height above the floor, in millimeters, that a piece's underside must reach for the walker to pass under it. */
const WALK_HEADROOM_MM = 2000

/** Highest top above the floor, in millimeters, that the walker steps over: about one stair riser. */
export const WALK_STEP_HEIGHT_MM = 200

/**
 * A point in the world horizontal plane (X, Z), in millimeters. Walk collision
 * runs entirely in this plane: the walker stands on the floor at a fixed eye
 * height, so only the horizontal axes can move into a wall.
 */
export interface PlanarPoint {
  x: number
  z: number
}

/** A wall as a collision segment in the world horizontal plane (X, Z). */
export interface WallSegment {
  start: PlanarPoint
  end: PlanarPoint
  /**
   * The solid width the segment stands for, in millimeters. The walker stands off
   * the centerline by `radius + thickness / 2`, so half the width widens the
   * standoff to clear the face. On a wall-derived segment this is the resolved
   * construction assembly total rather than the wall node's raw `thickness`
   * field, which is what the 3D wall builder extrudes and so what the walker
   * sees. Optional: a footprint-perimeter segment is the exact solid boundary and
   * omits it, keeping the plain `radius` standoff.
   */
  thickness?: number
  /** The wall is cut flat at this end, at the jamb of a door or a bay. Absent at the rounded end of the wall itself. */
  squareStart?: boolean
  /** The same as `squareStart`, at the other end. */
  squareEnd?: boolean
}

/** The walls a walker is blocked by and the walker's radius, passed to advanceWalk. */
export interface WalkCollisionWorld {
  segments: readonly WallSegment[]
  radius: number
}

/** The point on a finite segment nearest the given point, clamped to its ends. */
function closestPointOnSegment(point: PlanarPoint, segment: WallSegment): PlanarPoint {
  const spanX = segment.end.x - segment.start.x
  const spanZ = segment.end.z - segment.start.z
  const lengthSquared = spanX * spanX + spanZ * spanZ
  if (lengthSquared === 0) {
    return { x: segment.start.x, z: segment.start.z }
  }
  const projection =
    ((point.x - segment.start.x) * spanX + (point.z - segment.start.z) * spanZ) / lengthSquared
  const clamped = Math.max(0, Math.min(1, projection))
  return { x: segment.start.x + clamped * spanX, z: segment.start.z + clamped * spanZ }
}

/** The wall's unit normal in the horizontal plane, used when the walker is on it. */
function segmentNormal(segment: WallSegment): PlanarPoint {
  const spanX = segment.end.x - segment.start.x
  const spanZ = segment.end.z - segment.start.z
  const length = Math.hypot(spanX, spanZ)
  if (length === 0) {
    return { x: 1, z: 0 }
  }
  return { x: -spanZ / length, z: spanX / length }
}

function halfThickness(segment: WallSegment): number {
  return (segment.thickness ?? 0) / 2
}

/** Whether the point lies past an end at which the wall is cut flat. */
function isPastSquareEnd(point: PlanarPoint, segment: WallSegment): boolean {
  const along = wallParam(segment, point)
  return (along < 0 && segment.squareStart === true) || (along > 1 && segment.squareEnd === true)
}

/** The point nearest the given one on the rectangle that the wall piece covers on the floor. */
function closestPointOnPiece(point: PlanarPoint, segment: WallSegment): PlanarPoint {
  const closest = closestPointOnSegment(point, segment)
  const normal = segmentNormal(segment)
  const half = halfThickness(segment)
  const across = (point.x - closest.x) * normal.x + (point.z - closest.z) * normal.z
  const clamped = Math.max(-half, Math.min(half, across))
  return { x: closest.x + normal.x * clamped, z: closest.z + normal.z * clamped }
}

/** Where a point comes nearest to a wall piece, and how far the walker stays from there. */
interface Standoff {
  readonly closest: PlanarPoint
  readonly clearance: number
}

/**
 * The nearest point of a wall piece and the distance from it that the walker keeps. Past a flat end
 * that is the rectangle of the piece and the radius alone, so half the wall does not stand in the
 * doorway; elsewhere it is the centerline and the radius plus half the thickness.
 */
function standoffFrom(point: PlanarPoint, segment: WallSegment, radius: number): Standoff {
  return isPastSquareEnd(point, segment)
    ? { closest: closestPointOnPiece(point, segment), clearance: radius }
    : { closest: closestPointOnSegment(point, segment), clearance: radius + halfThickness(segment) }
}

/**
 * Pushes a single point out of one wall segment. The effective clearance is
 * `radius + thickness / 2`, so the walker clears the wall face rather than its
 * centerline; a segment without `thickness` keeps the plain `radius` standoff.
 * Past a flat end the clearance is that of `standoffFrom`.
 * If the point is within that clearance it is moved to exactly the clearance
 * distance along the outward direction; the along-wall component is left
 * untouched, so a glancing move slides instead of stopping. A point already
 * clear of the wall is returned unchanged.
 */
function pushOutOfSegment(point: PlanarPoint, segment: WallSegment, radius: number): PlanarPoint {
  const { closest, clearance } = standoffFrom(point, segment, radius)
  const outX = point.x - closest.x
  const outZ = point.z - closest.z
  const distance = Math.hypot(outX, outZ)
  if (distance >= clearance) {
    return point
  }
  const direction =
    distance > WALK_CONTACT_MM ? { x: outX / distance, z: outZ / distance } : segmentNormal(segment)
  return { x: closest.x + direction.x * clearance, z: closest.z + direction.z * clearance }
}

/**
 * Resolves a proposed walker position against every wall segment, modeling the
 * walker as a circle of the given radius (a capsule seen from above). Each
 * penetrating segment pushes the position out to the radius along that wall's
 * normal, which clamps a head-on move and lets an angled move slide along the
 * wall. Segments are resolved in sequence so a later wall corrects a position an
 * earlier wall left inside it.
 */
export function resolveWalkCollision(
  position: PlanarPoint,
  segments: readonly WallSegment[],
  radius: number,
): PlanarPoint {
  let resolved = position
  for (const segment of segments) {
    resolved = pushOutOfSegment(resolved, segment, radius)
  }
  return resolved
}

/** How far the point is inside the clearance of the segment it overlaps most, in millimeters; 0 when it is clear. */
function deepestOverlap(point: PlanarPoint, { segments, radius }: WalkCollisionWorld): number {
  return segments.reduce((deepest, segment) => {
    const { closest, clearance } = standoffFrom(point, segment, radius)
    const distance = Math.hypot(point.x - closest.x, point.z - closest.z)
    return Math.max(deepest, clearance - distance)
  }, 0)
}

/** Whether the walker stands past the flat end of a wall piece, as in a doorway, and nearer to it than its radius. */
function crowdsDoorway(point: PlanarPoint, { segments, radius }: WalkCollisionWorld): boolean {
  return segments.some((segment) => {
    if (!isPastSquareEnd(point, segment)) {
      return false
    }
    const closest = closestPointOnPiece(point, segment)
    const distance = Math.hypot(point.x - closest.x, point.z - closest.z)
    return distance < radius - WALK_CONTACT_MM
  })
}

/**
 * Moves the walker one sub-step. It takes the resolved position when that is clear. In a gap
 * too narrow for the walker the segments push it back and forth, and a step that stays
 * overlapped can carry it over the face of a solid. There the step is resolved again for a walker
 * thinner by the overlap that it stands in now, and taken when it leads no deeper, so a walker that
 * starts in such a gap slides along it and out. Otherwise it stays in place. A step that ends too
 * near a jamb is not taken either, or the push off one jamb of a narrow doorway would carry the
 * walker past the other; only a walker that is too near already may take it, or it could never leave
 * such a doorway. See the last update of ADR-0135.
 */
function takeSubStep(from: PlanarPoint, to: PlanarPoint, world: WalkCollisionWorld): PlanarPoint {
  const startedAtJamb = crowdsDoorway(from, world)
  const nearsJamb = (point: PlanarPoint): boolean => !startedAtJamb && crowdsDoorway(point, world)
  const resolved = resolveWalkCollision(to, world.segments, world.radius)
  if (deepestOverlap(resolved, world) <= WALK_OVERLAP_MM && !nearsJamb(resolved)) {
    return resolved
  }
  const startOverlap = deepestOverlap(from, world)
  const thinner = resolveWalkCollision(to, world.segments, world.radius - startOverlap)
  const leadsNoDeeper = deepestOverlap(thinner, world) <= startOverlap + WALK_CONTACT_MM
  return leadsNoDeeper && !nearsJamb(thinner) ? thinner : from
}

/**
 * Sweeps a walker from `from` to `to`, resolving collision along the whole path
 * so a large per-frame move can never tunnel through a wall. The straight move
 * is sub-stepped into increments no larger than the walker radius, and each
 * increment is resolved with resolveWalkCollision against the running position,
 * so a wall lying between the two endpoints always stops the walker on the near
 * side at the radius standoff. For an increment that the segments cannot clear,
 * see takeSubStep. Returns the final resolved position; never mutates its
 * inputs. See ADR-0135 for why the sweep sub-steps rather than solving the contact
 * analytically.
 */
export function sweepWalkCollision(
  from: PlanarPoint,
  to: PlanarPoint,
  world: WalkCollisionWorld,
): PlanarPoint {
  const { radius } = world
  const spanX = to.x - from.x
  const spanZ = to.z - from.z
  const distance = Math.hypot(spanX, spanZ)
  const steps = radius > 0 ? Math.max(1, Math.ceil(distance / radius)) : 1
  const incrementX = spanX / steps
  const incrementZ = spanZ / steps
  let resolved = from
  for (let step = 1; step <= steps; step += 1) {
    const advanced = { x: resolved.x + incrementX, z: resolved.z + incrementZ }
    resolved = takeSubStep(resolved, advanced, world)
  }
  return resolved
}

/**
 * A plan point as a point in the world horizontal plane, dropping the height the
 * walker cannot move along. This goes through `planToWorld` so collision reads the
 * same axis map the renderer draws with: plan x to world X, plan north (+y) to
 * world -Z. See ADR-0139; mapping plan y to +Z instead would put the collision
 * field at the building's reflection across world z = 0.
 */
export function planPointToPlanar(point: Point): PlanarPoint {
  const world = planToWorld(point, 0)
  return { x: world.x, z: world.z }
}

/**
 * The wall centerline as a world-plane segment: plan x to X, plan north to -Z. The
 * standoff thickness is the resolved assembly total, the same figure the 3D wall
 * builder extrudes its footprint from, so the walker clears the face it can see
 * rather than a thinner raw thickness the renderer never draws.
 */
function wallToSegment(wall: WallSceneNode): WallSegment {
  const path = wall.path
  return {
    start: planPointToPlanar(pathStart(path)),
    end: planPointToPlanar(pathEnd(path)),
    thickness: effectiveWallThickness(wall),
  }
}

/** A range of the parameter t in [0, 1] that walks a segment from start to end. */
interface SpanInterval {
  start: number
  end: number
}

function clampUnit(value: number): number {
  return Math.max(0, Math.min(1, value))
}

/** The position of a world point as a parameter t along the segment. */
function wallParam(segment: WallSegment, point: PlanarPoint): number {
  const spanX = segment.end.x - segment.start.x
  const spanZ = segment.end.z - segment.start.z
  const lengthSquared = spanX * spanX + spanZ * spanZ
  if (lengthSquared === 0) {
    return 0
  }
  return ((point.x - segment.start.x) * spanX + (point.z - segment.start.z) * spanZ) / lengthSquared
}

/** The world point at parameter t along the segment. */
function pointAtParam(segment: WallSegment, t: number): PlanarPoint {
  return {
    x: segment.start.x + (segment.end.x - segment.start.x) * t,
    z: segment.start.z + (segment.end.z - segment.start.z) * t,
  }
}

/** The span an opening covers on its host wall, as a t interval along the wall. */
function openingSpan(segment: WallSegment, opening: OpeningSceneNode): SpanInterval {
  const ends = openingPlanEnds(opening)
  const startParam = wallParam(segment, planPointToPlanar(ends.start))
  const endParam = wallParam(segment, planPointToPlanar(ends.end))
  return { start: Math.min(startParam, endParam), end: Math.max(startParam, endParam) }
}

/** The stretches where a bay opens the wall, as t intervals along it. */
function openStretchSpans({ path, openStretches = [] }: WallSceneNode): SpanInterval[] {
  const length = pathLength(path)
  return openStretches.map(({ from, to }) => ({ start: from / length, end: to / length }))
}

/** The solid stretch of a wall over the given interval, flat at each end that is not an end of the wall. */
function solidPiece(segment: WallSegment, { start, end }: SpanInterval): WallSegment {
  return {
    ...segment,
    start: pointAtParam(segment, start),
    end: pointAtParam(segment, end),
    ...(start > 0 && { squareStart: true }),
    ...(end < 1 && { squareEnd: true }),
  }
}

/** The solid stretches of a wall once the given gap spans are cut out of it. */
function solidSubsegments(segment: WallSegment, gaps: readonly SpanInterval[]): WallSegment[] {
  const ordered = [...gaps].sort((first, second) => first.start - second.start)
  const result: WallSegment[] = []
  let cursor = 0
  for (const gap of ordered) {
    const gapStart = clampUnit(gap.start)
    if (gapStart > cursor) {
      result.push(solidPiece(segment, { start: cursor, end: gapStart }))
    }
    cursor = Math.max(cursor, clampUnit(gap.end))
  }
  if (cursor < 1) {
    result.push(solidPiece(segment, { start: cursor, end: 1 }))
  }
  return result
}

/** Whether the wall hosts the opening, matching the wall node's prefixed id. */
function hostsOpening(wall: WallSceneNode, opening: OpeningSceneNode): boolean {
  return opening.hostWallId !== undefined && wall.id === `${WALL_NODE_PREFIX}${opening.hostWallId}`
}

function splitWall(
  wall: WallSceneNode,
  openings: readonly OpeningSceneNode[],
  passableOpeningIds: ReadonlySet<string>,
): WallSegment[] {
  const segment = wallToSegment(wall)
  const doorways = openings
    .filter((opening) => passableOpeningIds.has(opening.id) && hostsOpening(wall, opening))
    .map((opening) => openingSpan(segment, opening))
  const gaps = [...openStretchSpans(wall), ...doorways]
  return gaps.length === 0 ? [segment] : solidSubsegments(segment, gaps)
}

/**
 * Builds the collision segments a walker is blocked by on the active floor. Each
 * wall contributes its centerline, cut where a bay opens the wall. Only an opening
 * named in `passableOpeningIds` cuts a gap in its host wall; every other opening
 * leaves the wall solid, so the walker cannot pass through it. This function does
 * not decide which openings qualify. {@link passableDoorIds} builds that set, and
 * {@link isWalkableOpening} carries the rule, which is not a plain open-or-shut test.
 */
export function wallSegmentsForWalk(
  walls: readonly WallSceneNode[],
  openings: readonly OpeningSceneNode[],
  passableOpeningIds: ReadonlySet<string> = new Set(),
): WallSegment[] {
  return walls.flatMap((wall) => splitWall(wall, openings, passableOpeningIds))
}

/**
 * Whether the walker can step through this opening right now. Only a door is ever
 * walkable, since you cannot walk through a window, and an unknown or non-opening
 * type is not a door. The door check has to come first: it is what keeps a window
 * that happens to carry no fill body out of the leafless case below. A door with a
 * leaf hung in it has to be opened first, so it has to appear in `openIds`. A
 * leafless door, such as a cased opening, is a bare hole in the wall with nothing
 * to open, so it passes regardless of the open state.
 */
function isWalkableOpening(opening: OpeningSceneNode, openIds: ReadonlySet<string>): boolean {
  if (openingKindOfType(opening.type) !== 'door') {
    return false
  }
  return !openingTypeHasFill(opening.type) || openIds.has(opening.id)
}

/**
 * Narrows a set of openings to the ones the walker can pass through, given the ids
 * currently open. Open doors and leafless doorways qualify; shut doors with a leaf,
 * every window, and unknown types do not. See {@link isWalkableOpening} for the
 * per-opening rule. The result feeds `wallSegmentsForWalk` as its passable set.
 */
export function passableDoorIds(
  openings: readonly OpeningSceneNode[],
  openIds: ReadonlySet<string>,
): Set<string> {
  const passable = new Set<string>()
  for (const opening of openings) {
    if (isWalkableOpening(opening, openIds)) {
      passable.add(opening.id)
    }
  }
  return passable
}

/** Whether a body from `bottom` to `top`, in millimeters above the floor, stands in the walker's way. */
function blocksWalker(bottom: number, top: number): boolean {
  return bottom < WALK_HEADROOM_MM && top > WALK_STEP_HEIGHT_MM
}

/** The four perimeter segments of a footprint, traced as a closed loop. */
function footprintSegments(corners: readonly [Point, Point, Point, Point]): WallSegment[] {
  const [first, second, third, fourth] = corners
  return [
    { start: planPointToPlanar(first), end: planPointToPlanar(second) },
    { start: planPointToPlanar(second), end: planPointToPlanar(third) },
    { start: planPointToPlanar(third), end: planPointToPlanar(fourth) },
    { start: planPointToPlanar(fourth), end: planPointToPlanar(first) },
  ]
}

/**
 * Builds the collision segments a walker is blocked by from furniture footprints.
 * Each piece contributes the four perimeter segments of its footprint as a closed
 * loop, so the walker cannot step into a piece of furniture from any side. A piece
 * raised to the headroom or above contributes none, so the walker passes under it, and
 * neither does a piece no higher than a step, such as a rug. Plan x maps to world X and
 * plan north to world -Z, matching the wall mapping.
 */
export function furnitureSegmentsForWalk(furniture: readonly FurnitureSceneNode[]): WallSegment[] {
  return furniture
    .filter((node) => blocksWalker(node.elevationZ, node.elevationZ + node.height))
    .flatMap((node) => footprintSegments(node.footprintCorners))
}

/** The footprint perimeters of the chimney stacks in the walker's way, by the rule for furniture. */
export function chimneySegmentsForWalk(chimneys: readonly ChimneySceneNode[]): WallSegment[] {
  return chimneys
    .filter((node) => blocksWalker(node.bottom, node.top))
    .flatMap((node) => footprintSegments(node.corners))
}
