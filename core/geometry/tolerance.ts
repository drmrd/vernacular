import type { Point } from '../model/types'
import { MM_PER_INCH } from '../units/length-units'
import { distance, pointBetween } from './point'
import { dot, leftPerp, subtract } from './vector'

/** Two lengths closer than this are the same length. */
export const LENGTH_TOLERANCE_MM = 0.001

/**
 * The fewest whole steps of `step` that cover `length`. The length tolerance is subtracted first,
 * so a length that is an exact multiple of the step, but carries floating-point noise (for
 * example from a rotated plan), does not round up to one step too many.
 */
export function countToCover(length: number, step: number): number {
  return Math.ceil((length - LENGTH_TOLERANCE_MM) / step)
}

/**
 * Two directions closer than this are the same direction; over 100 m it equals one length
 * tolerance.
 */
export const ANGLE_TOLERANCE_RAD = 1e-8

const GRID_STEPS_PER_LENGTH_TOLERANCE = 1000

/** Spacing of the grid that derived coordinates round to: a thousandth of the length tolerance. */
export const DERIVED_COORDINATE_GRID_MM = LENGTH_TOLERANCE_MM / GRID_STEPS_PER_LENGTH_TOLERANCE

/**
 * Snap-grid resolution, in units per millimeter, that offset corners round to:
 * the reciprocal of DERIVED_COORDINATE_GRID_MM. Each coordinate is snapped to
 * the nearest 1/SNAP_UNITS_PER_MM of a millimeter.
 * A corner that mixes a zero and a nonzero edge offset comes from a shifted-line
 * intersection that carries IEEE-754 rounding noise far below the junction
 * tolerance, so it can land a fraction of a nanometer off its exact coordinate.
 * Snapping to this sub-micrometer grid clears that noise so abutting geometry
 * meets on exact coordinates, without disturbing any real geometry (ADR-0134).
 */
export const SNAP_UNITS_PER_MM = 1 / DERIVED_COORDINATE_GRID_MM

/** Rounds a coordinate to the derived-coordinate grid; see `SNAP_UNITS_PER_MM`. */
export function snapToDerivedGrid(value: number): number {
  return Math.round(value * SNAP_UNITS_PER_MM) / SNAP_UNITS_PER_MM
}

/** Rounds both coordinates of a point to the derived-coordinate grid. */
export function snapPointToDerivedGrid(point: Point): Point {
  return { x: snapToDerivedGrid(point.x), y: snapToDerivedGrid(point.y) }
}

const GRID_STEPS_BESIDE_AN_EDGE = 2

/**
 * A point at most this far from an edge of a polygon is on that edge (core/geometry/polygon.ts).
 * Rounding to the derived-coordinate grid moves a point, and each end of an edge, by up to 0.71 of
 * a grid step, so the two can end 1.42 steps apart. The limit covers rounding only: with the
 * length tolerance in its place, a stack a hair off a wall would count as touching it.
 */
export const POINT_ON_EDGE_LIMIT_MM = GRID_STEPS_BESIDE_AN_EDGE * DERIVED_COORDINATE_GRID_MM

/** The point `fraction` of the way from `from` to `to`, rounded to the derived-coordinate grid. */
export function snappedPointBetween(from: Point, to: Point, fraction: number): Point {
  return snapPointToDerivedGrid(pointBetween(from, to, fraction))
}

/**
 * Largest coordinate magnitude the plan supports: there, 10,000 roundings stay
 * a hundred times below the length tolerance.
 */
export const SUPPORTED_EXTENT_MM = 1_000_000

export function withinSupportedExtent(point: Point): boolean {
  return Math.abs(point.x) <= SUPPORTED_EXTENT_MM && Math.abs(point.y) <= SUPPORTED_EXTENT_MM
}

const FINEST_INCH_DENOMINATOR = 256

/** Smallest step an imperial length display shows: a 256th of an inch. */
export const SMALLEST_IMPERIAL_DISPLAY_STEP_MM = MM_PER_INCH / FINEST_INCH_DENOMINATOR

/** Smallest step a metric length display shows. */
export const SMALLEST_METRIC_DISPLAY_STEP_MM = 0.1

/**
 * The input rule's join distance for two plan points. The join step of the wall graph
 * (core/topology/join.ts) reads it; the derivation compares with the length tolerance.
 */
export const JOIN_DISTANCE_MM = 1

/** The distance the wall graph merges nearby endpoints at (core/topology/wall-graph.ts). */
export const DEFAULT_JUNCTION_TOLERANCE_MM = LENGTH_TOLERANCE_MM

/** The length the derivation compares with. */
export const DERIVATION_LENGTH_TOLERANCE_MM = LENGTH_TOLERANCE_MM

/** The old wall graph's endpoint merge distance: migration to version 18, never changes. */
export const LEGACY_JUNCTION_MERGE_MM = 1

/**
 * The old wall graph's cross product limit for parallel segments: migration to version 18, never
 * changes.
 */
export const LEGACY_PARALLEL_CROSS_LIMIT = 1e-9

/**
 * A pass of tee moves with no step longer than this has settled: migration to version 18, never
 * changes.
 */
export const LEGACY_TEE_SETTLED_MM = 1e-6

export function pointsCoincide(a: Point, b: Point): boolean {
  return distance(a, b) <= DERIVATION_LENGTH_TOLERANCE_MM
}

/**
 * Whether two segments are parallel: the shorter one, laid along the other's direction, ends
 * within the length tolerance of it, so the answer is the same for a short wall and a long one.
 */
// eslint-disable-next-line max-params -- a pair of endpoints specifies each segment
export function areParallel(a1: Point, a2: Point, b1: Point, b2: Point): boolean {
  const directionA = subtract(a2, a1)
  const directionB = subtract(b2, b1)
  const [shorter, longer] =
    dot(directionA, directionA) < dot(directionB, directionB)
      ? [directionA, directionB]
      : [directionB, directionA]
  return (
    Math.abs(dot(shorter, leftPerp(longer))) <= LENGTH_TOLERANCE_MM * Math.hypot(longer.x, longer.y)
  )
}

/** Whether a face is degenerate: its mean width, area over perimeter, is within the tolerance. */
export function isDegenerateFace(
  area: number,
  perimeter: number,
  tolerance = LENGTH_TOLERANCE_MM,
): boolean {
  return area <= tolerance * perimeter
}

/** Whether both ends of the shorter segment lie within tolerance of the other's line. */
// eslint-disable-next-line max-params -- a pair of endpoints specifies each segment
export function onOneLine(
  a1: Point,
  a2: Point,
  b1: Point,
  b2: Point,
  tolerance = DERIVATION_LENGTH_TOLERANCE_MM,
): boolean {
  const directionA = subtract(a2, a1)
  const directionB = subtract(b2, b1)
  const squaredLengthA = dot(directionA, directionA)
  const squaredLengthB = dot(directionB, directionB)
  function containsBoth(start: Point, direction: Point, other: readonly Point[]): boolean {
    const normal = leftPerp(direction)
    const squaredLimit = tolerance ** 2 * dot(direction, direction)
    return other.every((point) => dot(subtract(point, start), normal) ** 2 <= squaredLimit)
  }
  return (
    (squaredLengthA < squaredLengthB || containsBoth(a1, directionA, [b1, b2])) &&
    (squaredLengthB < squaredLengthA || containsBoth(b1, directionB, [a1, a2]))
  )
}

/**
 * How closely a room ring follows its walls (core/scene/wall-room-sides.ts); room corners are exact
 * points on the walls they were traced from, so the length tolerance.
 */
export const ROOM_RING_TOLERANCE_MM = LENGTH_TOLERANCE_MM

/**
 * How far the near-wall fade widens each exterior run at both ends when it looks for the run that
 * holds the middle of a wall mesh's span (engine/scene/near-wall-run-owner.ts); owned by the
 * near-wall fade work.
 */
export const FADE_RUN_REACH_MM = 1

/**
 * How far a point may lie from a daylight room outline and still count as on it. Its readers
 * are the daylight work (core/daylight/room-validation.ts) and the cover-story roof code, which
 * uses it for how far a room side may lie from a roof hull side and still cover it
 * (core/roof/cover-story.ts). It exists for the floating-point error of plan
 * coordinates: a point interpolated along a wall that is not parallel to an axis is off the exact
 * line by rounding error. The value is far below any real dimension, so it still refuses an end
 * point that is a few millimeters off the wall. The side test in room-geometry.ts probes twice
 * this distance from a span, so a span that the check accepts keeps both of its probes off the
 * outline.
 */
export const OUTLINE_TOLERANCE_MM = 1

/**
 * A ray direction dotted with a plane normal below this means the ray runs along the plane
 * (core/scene/opening-reach.ts).
 */
export const REACH_RAY_PARALLEL_LIMIT = 1e-9

/**
 * Two lines whose angle has a sine below this are parallel (core/roof/keyed-region-clip.ts): over
 * 1 km they move apart by less than a length tolerance, so the point where they meet is noise.
 */
export const PARALLEL_LINES_SINE_LIMIT = 1e-10

/**
 * A squared length below this is a degenerate segment or edge (core/geometry/segment.ts,
 * polygon.ts).
 */
export const DEGENERATE_SQUARED_LENGTH_MM2 = 1e-9

/**
 * Two junction fill corners closer than this are the same corner
 * (core/topology/junction-fill.ts).
 */
export const FILL_CORNER_MATCH_MM = 1e-6

/** Two opening void points closer than this are the same point (core/scene/opening-void.ts). */
export const VOID_SAME_POINT_MM = 1e-9

/**
 * At or below this distance from a wall, the walker is pushed out along the wall's normal. A
 * walk step may also end this much deeper than it began, so that rounding beside a slanted wall
 * does not refuse it (core/scene/walk-collision.ts).
 */
export const WALK_CONTACT_MM = 1e-6

/**
 * A walk step may leave the walker this far inside the clearance of a wall or a solid; a step
 * that ends deeper, and deeper than it began, is refused (core/scene/walk-collision.ts).
 */
export const WALK_OVERLAP_MM = 1

/**
 * Two front-direction scores, or an outwardness and zero, within this of each other tie; owned
 * by the view-from-the-front work (core/scene/front-direction.ts). Outward normals are computed
 * from wall endpoints, so mirror-image walls can differ in the last bits; this is far below any
 * difference a drawn plan can mean.
 */
export const FRONT_DIRECTION_TIE = 1e-9

/**
 * Two cosines of a side of the front with the direction toward the sun, within this of each
 * other, tie (core/scene/entry-pose.ts). Both come from unit vectors, so a gap this small is
 * rounding noise rather than a difference in how the two sides are lit.
 */
export const SIDE_COSINE_TIE = 1e-9

/**
 * A hole point within this of the wall outline's top or an end, or of a jamb of an earlier hole,
 * is moved exactly onto it (engine/scene/wall-opening-outline.ts). A void edge whose two ends
 * both lie within this of the outline's base, top, or an end counts as on that outline and gets
 * no reveal face (engine/scene/wall-builder.ts). An opening must pass an end of a stretch by more
 * than this to be cut from the next stretch too (engine/scene/wall-opening-runs.ts).
 */
export const WALL_BOUNDARY_MATCH_MM = 1e-6

/**
 * A wall cap smaller than this area is dropped (engine/scene/wall-prism.ts). A real wall footprint
 * spans many orders of magnitude more area, so this only catches a footprint collapsed to a point
 * or self-intersecting with zero net area, where a cap would draw backward or as a zero-area
 * triangle.
 */
export const CAP_AREA_LIMIT_MM2 = 1e-6

/**
 * A wall face length at or below this is degenerate (core/geometry/wall-face.ts). A run this
 * short has no usable direction, and a stretch this short is a sliver left behind by a gap that
 * lands on an end or on its neighbor rather than a piece of standing wall.
 */
export const WALL_FACE_DEGENERATE_LENGTH_MM = 1e-9

/**
 * A dot product of unit normals within this of -1, 0, or 1 counts as exact; owned by the
 * daylight work (core/daylight/upright-form-factor.ts).
 */
export const UNIT_NORMAL_DOT_LIMIT = 1e-9

/**
 * A ray hit at most this far behind the ground still beats it, so a floor slab coplanar with
 * the lawn wins; owned by the picking work (engine/scene/pick-scene.ts).
 */
export const GROUND_PICK_TIE_MM = 1

/**
 * The share of the distance from the camera to its pivot that rounding can change
 * (engine/scene/orbit-controls.ts). A larger change is a zoom: the slowest scroll changes the
 * distance by far more.
 */
export const CAMERA_DISTANCE_ROUNDING_SHARE = 1e-9

/** The summed turning angle of a roof outline matches one full turn within this many radians. */
export const FULL_TURN_TOLERANCE_RAD = 1e-6

/**
 * Two planes of one roof body whose gradients (unitless rise per run) differ by less than this
 * coincide, so the gap between them stays within the length tolerance for 100 m from the edge. A
 * looser limit would drop the shallow crease where an out-of-square eave bends by a few
 * millimeters (core/roof/joined-roof-lines.ts).
 */
export const COINCIDENT_GRADIENT_TOLERANCE = ANGLE_TOLERANCE_RAD

/**
 * Two roof planes whose gradients (unitless rise per run) differ by less than this count as one
 * surface (core/roof/roof-hidden-regions.ts). A 1/4-in-12 roof against a level soffit (about
 * 0.021) stays above it.
 */
export const SHARED_SURFACE_SLOPE_TOLERANCE = 0.01

/**
 * Two chimney turn stops closer than this are the same stop, and a rotation this close to a stop
 * counts as on it (core/chimney/chimney-turn.ts). The angle field commits two decimals of a
 * degree, an error of up to 8.7e-5 rad, so a stop must absorb that or the next turn would return
 * the stop it started on.
 */
export const TURN_STOP_TOLERANCE_RAD = 1e-4

/**
 * Two wall pieces whose angle has a sine at most this, about 1 degree, count as one straight wall
 * (core/chimney/chimney-corner-pose.ts), so a joint drawn slightly crooked is not taken for a
 * corner.
 */
export const STRAIGHT_WALL_SINE = 0.0175
