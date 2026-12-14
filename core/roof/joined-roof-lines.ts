import { midpoint } from '../geometry/point'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { dot, leftNormal, shift, subtract } from '../geometry/vector'
import type { Point } from '../model/types'
import type { PlacedRoofBody } from './placed-roof-bodies'
import type { RoofFace } from './roof-faces'
import { SHARED_SURFACE_SLOPE_TOLERANCE } from './roof-hidden-regions'
import {
  bodySurfacesOf,
  heightPlaneAt,
  highestSurfaceAt,
  type BodySurfaces,
  type SampledSurface,
} from './roof-line-surfaces'
import { facesSplitAtCorners, joinedCollinearLines } from './roof-line-segments'
import { creaseKind, type RoofLine, type RoofLineKind, roofLines } from './roof-lines'

/** How far to each side of an edge's middle the surface is sampled to name the edge. */
export const ROOF_LINE_SAMPLE_MM = 1

const FOOTPRINT_LINE_KINDS: ReadonlySet<RoofLineKind> = new Set(['eave', 'rake', 'abutment'])

/** The surfaces to the left and right of an edge, the edge's middle, and its left unit normal. */
interface EdgeSides {
  left: SampledSurface
  right: SampledSurface
  middle: Point
  normal: Point
}

/**
 * The kind of a crease or step between the two sides, or undefined where the edge is no line of
 * this body: one plane on both sides, or a crease that a body earlier in the pass lists.
 */
function kindAcross(sides: EdgeSides, line: RoofLine, order: number): RoofLineKind | undefined {
  const { left, right, middle, normal } = sides
  const step = heightPlaneAt(left.plane, middle) - heightPlaneAt(right.plane, middle)
  if (Math.abs(step) > LENGTH_TOLERANCE_MM) return 'abutment'
  const gradientDifference = subtract(left.plane.gradient, right.plane.gradient)
  if (Math.hypot(gradientDifference.x, gradientDifference.y) < SHARED_SURFACE_SLOPE_TOLERANCE) {
    return undefined
  }
  if (Math.min(left.order, right.order) < order) return undefined
  const rise = dot(left.plane.gradient, normal) - dot(right.plane.gradient, normal)
  return rise > 0 ? 'valley' : creaseKind(line.from, line.to)
}

/** The edge named by sampling the highest body surface to each side of its middle. */
function sampledLine(line: RoofLine, bodies: readonly BodySurfaces[], order: number): RoofLine[] {
  const middle = midpoint(line.from, line.to)
  const normal = leftNormal(line.from, line.to)
  const left = highestSurfaceAt(bodies, shift(middle, normal, ROOF_LINE_SAMPLE_MM))
  const right = highestSurfaceAt(bodies, shift(middle, normal, -ROOF_LINE_SAMPLE_MM))
  if (left === undefined || right === undefined) return [{ ...line, kind: 'abutment' }]
  const kind = kindAcross({ left, right, middle, normal }, line, order)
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
    FOOTPRINT_LINE_KINDS.has(line.kind) ? [line] : sampledLine(line, bodies, placed.order),
  )
  return joinedCollinearLines(lines)
}
