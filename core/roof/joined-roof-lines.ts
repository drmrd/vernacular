import { midpoint } from '../geometry/point'
import { ANGLE_TOLERANCE_RAD, LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { dot, leftNormal, shift, subtract } from '../geometry/vector'
import type { Point } from '../model/types'
import type { PlacedRoofBody } from './placed-roof-bodies'
import type { RoofPoint } from './roof-body'
import type { RoofFace } from './roof-faces'
import { sharesSurface } from './roof-hidden-regions'
import {
  bodySurfacesOf,
  visibleSurfaceHolding,
  type BodySurfaces,
  type SampledSurface,
} from './roof-line-surfaces'
import { facesSplitAtCorners, joinedCollinearLines } from './roof-line-segments'
import { creaseKind, type RoofLine, type RoofLineKind, roofLines } from './roof-lines'

const SAMPLE_LENGTH_TOLERANCES = 10

/**
 * How far to each side of an edge's middle the surface is sampled to name the edge. The sample
 * stands for "at the edge": ten length tolerances is clear of the tolerance and of the derived
 * grid, and a visible piece narrower than this at the middle of its edge is jumped.
 */
export const ROOF_LINE_SAMPLE_MM = SAMPLE_LENGTH_TOLERANCES * LENGTH_TOLERANCE_MM

/**
 * Two planes of one body that hold one edge coincide when their gradients differ by less than
 * this, so the gap between them stays within the length tolerance for 100 m from the edge. A
 * looser limit would drop the shallow crease where an out-of-square eave bends by a few
 * millimeters. Planes of two bodies use `sharesSurface`, as the hidden regions do, so a line never
 * falls on a surface the two bodies share.
 */
const COINCIDENT_GRADIENT_TOLERANCE = ANGLE_TOLERANCE_RAD

const FOOTPRINT_LINE_KINDS: ReadonlySet<RoofLineKind> = new Set(['eave', 'rake', 'abutment'])

/** The surfaces to the left and right of an edge, and its left unit normal. */
interface EdgeSides {
  left: SampledSurface
  right: SampledSurface
  normal: Point
}

/** Whether two sampled surfaces are one surface: coincident within a body, shared across two. */
function coincident(left: SampledSurface, right: SampledSurface): boolean {
  if (left.order !== right.order) return sharesSurface(left.plane, right.plane)
  const difference = subtract(left.plane.gradient, right.plane.gradient)
  return Math.hypot(difference.x, difference.y) < COINCIDENT_GRADIENT_TOLERANCE
}

/**
 * The kind of the crease between the two sides, or undefined where the edge is no line of this
 * body: one surface on both sides, or a crease that a body earlier in the pass lists.
 */
function kindAcross(sides: EdgeSides, line: RoofLine, order: number): RoofLineKind | undefined {
  const { left, right, normal } = sides
  if (coincident(left, right)) return undefined
  if (Math.min(left.order, right.order) < order) return undefined
  const rise = dot(left.plane.gradient, normal) - dot(right.plane.gradient, normal)
  return rise > 0 ? 'valley' : creaseKind(line.from, line.to)
}

function inWorld(point: RoofPoint, elevation: number): RoofPoint {
  return { ...point, height: point.height + elevation }
}

/** The edge named by the visible surface that holds it to each side of its middle. */
function sampledLine(
  line: RoofLine,
  bodies: readonly BodySurfaces[],
  placed: PlacedRoofBody,
): RoofLine[] {
  const middle = midpoint(line.from, line.to)
  const normal = leftNormal(line.from, line.to)
  const worldEdge = [
    inWorld(line.from, placed.elevation),
    inWorld(line.to, placed.elevation),
  ] as const
  const left = visibleSurfaceHolding(bodies, worldEdge, shift(middle, normal, ROOF_LINE_SAMPLE_MM))
  const right = visibleSurfaceHolding(
    bodies,
    worldEdge,
    shift(middle, normal, -ROOF_LINE_SAMPLE_MM),
  )
  if (left === undefined || right === undefined) return [{ ...line, kind: 'abutment' }]
  const kind = kindAcross({ left, right, normal }, line, placed.order)
  return kind === undefined ? [] : [{ ...line, kind }]
}

/** The lines of one body among the others, from its visible faces (section 6.3). */
export function joinedRoofLines(
  placed: PlacedRoofBody,
  others: readonly PlacedRoofBody[],
  faces: readonly RoofFace[],
): RoofLine[] {
  const bodies = [placed, ...others].map(bodySurfacesOf)
  const lines = roofLines(placed.body, facesSplitAtCorners(faces)).flatMap((line) =>
    FOOTPRINT_LINE_KINDS.has(line.kind) ? [line] : sampledLine(line, bodies, placed),
  )
  return joinedCollinearLines(lines)
}
