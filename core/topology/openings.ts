import { distance } from '../geometry/point'
import { pathLength, wallPath } from '../geometry/wall-path'
import type { Opening, Point, Wall } from '../model/types'

// The narrowest an opening may be dragged before its jambs would cross. A drag floor,
// not a building code: it keeps a jamb-resize from collapsing the opening to zero width.
export const MIN_OPENING_WIDTH_MM = 50

/**
 * The narrowest that an opening may become: the smallest width of an opening, or the width it has
 * when a stored one is narrower still. A new opening has no width yet.
 */
export function narrowestOpeningWidth(currentWidth = Infinity): number {
  return Math.min(MIN_OPENING_WIDTH_MM, currentWidth)
}

/** Resolved plan geometry of an opening against its host wall. */
export interface OpeningGeometry {
  /** Center point of the opening, on the host wall centerline. */
  center: Point
  /** Unit vector along the host wall, from start to end. */
  along: Point
  /** Unit left-hand normal of `along`. */
  normal: Point
  /** The effective (clamped) width, in millimeters. */
  width: number
  /** Jamb point at `center - along * width / 2`. */
  jambStart: Point
  /** Jamb point at `center + along * width / 2`. */
  jambEnd: Point
}

/** Add two points componentwise. */
function add(a: Point, b: Point): Point {
  return { x: a.x + b.x, y: a.y + b.y }
}

/** Scale a point by a scalar factor. */
function scale(point: Point, factor: number): Point {
  return { x: point.x * factor, y: point.y * factor }
}

/** Where an opening sits along its host wall once it is kept on the wall, in millimeters. */
export interface OpeningOnWall {
  /** The center's distance from the wall start, clamped so both jambs stay on the wall. */
  readonly position: number
  /** The width, clamped to the wall length. */
  readonly width: number
}

/**
 * Clamp an opening's width to the wall length and its center so both jambs stay on the wall. The
 * opening nodes and the plan geometry both place an opening through this one rule.
 */
export function clampedOpeningPlacement(
  position: number,
  width: number,
  wallLength: number,
): OpeningOnWall {
  const clampedWidth = Math.min(width, wallLength)
  const half = clampedWidth / 2
  return { position: Math.max(half, Math.min(position, wallLength - half)), width: clampedWidth }
}

/** The stretch that an opening takes of its host wall. */
type OpeningStretch = Pick<Opening, 'hostWallId' | 'position' | 'width'>

/**
 * The opening moved along its host wall, and narrowed if the wall is shorter, so that both jambs
 * stay on the wall. As it is when the wall is not among those given.
 */
export function keptOnHostWall<Stretch extends OpeningStretch>(
  opening: Stretch,
  walls: readonly Wall[],
): Stretch {
  const hostWall = walls.find((wall) => wall.id === opening.hostWallId)
  if (hostWall === undefined) return opening
  const wallLength = pathLength(wallPath(hostWall))
  return { ...opening, ...clampedOpeningPlacement(opening.position, opening.width, wallLength) }
}

/** How far the opening reaches past an end of its host wall, or 0 when it lies within the wall. */
export function reachPastHostWall(opening: OpeningStretch, walls: readonly Wall[]): number {
  const kept = keptOnHostWall(opening, walls)
  return Math.abs(kept.position - opening.position) + (opening.width - kept.width) / 2
}

/**
 * The widest the opening can become around the center where the wall holds it, and never less than
 * its width. Unbounded when the wall is not among those given.
 */
export function widestOnHostWall(opening: OpeningStretch, walls: readonly Wall[]): number {
  const hostWall = walls.find((wall) => wall.id === opening.hostWallId)
  if (hostWall === undefined) return Infinity
  const { position } = keptOnHostWall(opening, walls)
  const toNearestEnd = Math.min(position, pathLength(wallPath(hostWall)) - position)
  return Math.max(opening.width, toNearestEnd * 2)
}

/**
 * Resolve the opening's plan geometry against its host wall, clamping the center
 * so the opening stays on the wall. A zero-length host wall yields a degenerate
 * geometry at the wall start rather than NaN coordinates.
 */
export function deriveOpeningGeometry(opening: Opening, hostWall: Wall): OpeningGeometry {
  const length = distance(hostWall.start, hostWall.end)
  if (length === 0) {
    return {
      center: hostWall.start,
      along: { x: 1, y: 0 },
      normal: { x: 0, y: 1 },
      width: 0,
      jambStart: hostWall.start,
      jambEnd: hostWall.start,
    }
  }

  const along: Point = {
    x: (hostWall.end.x - hostWall.start.x) / length,
    y: (hostWall.end.y - hostWall.start.y) / length,
  }
  // Adding zero normalizes negative zero to positive zero so structural equality
  // checks on axis-aligned normals hold.
  const normal: Point = { x: -along.y + 0, y: along.x }

  const placement = clampedOpeningPlacement(opening.position, opening.width, length)
  const half = placement.width / 2

  const center = add(hostWall.start, scale(along, placement.position))
  const jambStart = add(center, scale(along, -half))
  const jambEnd = add(center, scale(along, half))

  return { center, along, normal, width: placement.width, jambStart, jambEnd }
}

/**
 * The four footprint corners (width along the wall by `thickness` across), centered on `center`.
 *
 * The five parameters (center, along and normal axes, width and thickness extents) are the
 * natural signature for a wall-aligned planar rectangle and are kept rather than bundled.
 */
// eslint-disable-next-line max-params -- center plus the along/normal axes plus the width and thickness extents is the natural signature for a wall-aligned rectangle footprint
export function openingFootprint(
  center: Point,
  along: Point,
  normal: Point,
  width: number,
  thickness: number,
): [Point, Point, Point, Point] {
  const halfWidth = width / 2
  const halfThickness = thickness / 2
  return [
    add(add(center, scale(along, -halfWidth)), scale(normal, -halfThickness)),
    add(add(center, scale(along, halfWidth)), scale(normal, -halfThickness)),
    add(add(center, scale(along, halfWidth)), scale(normal, halfThickness)),
    add(add(center, scale(along, -halfWidth)), scale(normal, halfThickness)),
  ]
}
