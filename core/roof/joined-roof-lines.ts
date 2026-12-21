import { midpoint } from '../geometry/point'
import { COINCIDENT_GRADIENT_TOLERANCE, LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { dot, leftNormal, shift, subtract } from '../geometry/vector'
import type { Point } from '../model/types'
import type { PlacedRoofBody } from './placed-roof-bodies'
import type { RoofPoint } from './roof-body'
import { creasePairLines, type CreasePart } from './roof-crease-pairs'
import type { RoofFace } from './roof-faces'
import { sharesSurface } from './roof-hidden-regions'
import {
  bodySurfacesOf,
  visibleSurfaceHolding,
  type BodySurfaces,
  type SampledSurface,
} from './roof-line-surfaces'
import { facesSplitAtCorners, isCutBetweenPieces, joinedCollinearLines } from './roof-line-segments'
import { creaseKind, type RoofLine, type RoofLineKind, roofLines } from './roof-lines'
import { visibleRoofFaces } from './visible-roof-faces'

const SAMPLE_LENGTH_TOLERANCES = 10

/**
 * How far to each side of an edge's middle the surface is sampled to name the edge. The sample
 * stands for "at the edge": ten length tolerances is clear of the tolerance and of the derived
 * grid, and a visible piece narrower than this at the middle of its edge is jumped.
 */
export const ROOF_LINE_SAMPLE_MM = SAMPLE_LENGTH_TOLERANCES * LENGTH_TOLERANCE_MM

/**
 * The kinds the body names alone: its footprint lines, and a break between two of its own visible
 * pieces, which no other body's surface takes part in.
 */
const LINE_KINDS_OF_THE_BODY_ALONE: ReadonlySet<RoofLineKind> = new Set([
  'eave',
  'rake',
  'abutment',
  'break',
])

/** The surfaces to the left and right of an edge, its left unit normal, and its world ends. */
interface EdgeSides {
  left: SampledSurface
  right: SampledSurface
  normal: Point
  worldEdge: readonly [RoofPoint, RoofPoint]
}

/** What the edges of one body's visible pieces name: lines of the body, and crease parts. */
export interface NamedEdges {
  lines: RoofLine[]
  creaseParts: CreasePart[]
}

const NO_LINE: NamedEdges = { lines: [], creaseParts: [] }

/** Whether two sampled surfaces are one surface: coincident within a body, shared across two. */
function coincident(left: SampledSurface, right: SampledSurface): boolean {
  if (left.order !== right.order) return sharesSurface(left.plane, right.plane)
  const difference = subtract(left.plane.gradient, right.plane.gradient)
  return Math.hypot(difference.x, difference.y) < COINCIDENT_GRADIENT_TOLERANCE
}

/**
 * The crease named by the slope on each side, never by the order of the bodies: a valley where
 * both sides rise away from it, a ridge or hip where both fall away, else a break.
 */
function kindAcross({ left, right, normal }: EdgeSides, line: RoofLine): RoofLineKind {
  const leftSlope = dot(left.plane.gradient, normal)
  const rightSlope = dot(right.plane.gradient, normal)
  if (leftSlope - rightSlope > 0) return 'valley'
  const fallsAwayOnBothSides =
    leftSlope < -COINCIDENT_GRADIENT_TOLERANCE && rightSlope > COINCIDENT_GRADIENT_TOLERANCE
  return fallsAwayOnBothSides ? creaseKind(line.from, line.to) : 'break'
}

function inWorld(point: RoofPoint, elevation: number): RoofPoint {
  return { ...point, height: point.height + elevation }
}

/** The visible surface that holds the edge to each side of its middle, where both sides have one. */
function edgeSides(
  line: RoofLine,
  bodies: readonly BodySurfaces[],
  placed: PlacedRoofBody,
): EdgeSides | undefined {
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
  if (left === undefined || right === undefined) return undefined
  return { left, right, normal, worldEdge }
}

/**
 * The edge named by the surfaces to its sides: a step where a side has none, nothing on one
 * surface, a crease part between two bodies, and a line of this body only between its own planes.
 */
function namedEdge(
  line: RoofLine,
  bodies: readonly BodySurfaces[],
  placed: PlacedRoofBody,
): NamedEdges {
  const sides = edgeSides(line, bodies, placed)
  if (sides === undefined) return { lines: [{ ...line, kind: 'abutment' }], creaseParts: [] }
  const { left, right, worldEdge } = sides
  if (coincident(left, right)) return NO_LINE
  const kind = kindAcross(sides, line)
  if (left.order !== right.order)
    return { lines: [], creaseParts: [{ kind, worldEdge, left, right }] }
  return left.order === placed.order ? { lines: [{ ...line, kind }], creaseParts: [] } : NO_LINE
}

/** A body with its visible faces. */
export interface BodyFaces {
  placed: PlacedRoofBody
  faces: readonly RoofFace[]
}

/** A body with its visible faces and what the edges of those faces name. */
export interface BodyEdges extends BodyFaces {
  edges: NamedEdges
}

/**
 * The edges of the body's visible pieces, split at the corners of every body's pieces, named. A
 * cut between two pieces of one plane is no line.
 */
function namedEdgesAmong(
  body: BodyFaces,
  allFaces: readonly BodyFaces[],
  bodies: readonly BodySurfaces[],
): NamedEdges {
  const otherFaces = allFaces.filter((other) => other !== body).flatMap((other) => other.faces)
  const pieces = facesSplitAtCorners(body.faces, otherFaces)
  const named = roofLines(body.placed.body, pieces).map((line) => {
    if (LINE_KINDS_OF_THE_BODY_ALONE.has(line.kind)) return { lines: [line], creaseParts: [] }
    if (isCutBetweenPieces(line, pieces)) return NO_LINE
    return namedEdge(line, bodies, body.placed)
  })
  return {
    lines: named.flatMap((edges) => edges.lines),
    creaseParts: named.flatMap((edges) => edges.creaseParts),
  }
}

/**
 * Every body in pass order with its visible faces among the others, so each body's pieces are the
 * same ones whichever body is asked about.
 */
export function visibleFacesOfEach(bodies: readonly PlacedRoofBody[]): BodyFaces[] {
  const inOrder = [...bodies].sort((first, second) => first.order - second.order)
  return inOrder.map((placed) => ({
    placed,
    faces: visibleRoofFaces(
      placed,
      inOrder.filter((other) => other !== placed),
    ),
  }))
}

/** The bodies, each with what its edges name among the faces of all of them. */
export function withNamedEdges(bodies: readonly BodyFaces[]): BodyEdges[] {
  const surfaces = bodies.map(({ placed }) => bodySurfacesOf(placed))
  return bodies.map((body) => ({ ...body, edges: namedEdgesAmong(body, bodies, surfaces) }))
}

/**
 * The lines of the placed body, one of the given bodies (section 6.3). A crease between two bodies
 * runs over the parts that the pieces of any body trace, and the body with the lower order lists it.
 */
export function linesAmong(bodies: readonly BodyEdges[], placed: PlacedRoofBody): RoofLine[] {
  const own = bodies.filter((body) => body.placed === placed)
  const others = bodies.filter((body) => body.placed !== placed)
  const ownedParts = [...own, ...others]
    .flatMap((body) => body.edges.creaseParts)
    .filter((part) => Math.min(part.left.order, part.right.order) === placed.order)
  return joinedCollinearLines([
    ...own.flatMap((body) => body.edges.lines),
    ...creasePairLines(ownedParts, placed.elevation),
  ])
}

/** The lines of one body among the others, from its visible faces. */
export function joinedRoofLines(
  placed: PlacedRoofBody,
  others: readonly PlacedRoofBody[],
  faces: readonly RoofFace[],
): RoofLine[] {
  const bodies = visibleFacesOfEach([placed, ...others]).map((body) =>
    body.placed === placed ? { placed, faces } : body,
  )
  return linesAmong(withNamedEdges(bodies), placed)
}
