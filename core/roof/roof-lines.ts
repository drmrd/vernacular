import { LENGTH_TOLERANCE_MM, pointsCoincide } from '../geometry/tolerance'
import { midpoint } from '../geometry/point'
import { dot } from '../geometry/vector'
import { outsetHalfPlane, type RoofBody, type RoofPoint } from './roof-body'
import { type RoofFace, roofFaces } from './roof-faces'

export type RoofLineKind = 'eave' | 'rake' | 'abutment' | 'ridge' | 'hip' | 'valley' | 'break'

export interface RoofLine {
  kind: RoofLineKind
  from: RoofPoint
  to: RoofPoint
}

const FOOTPRINT_LINE_KIND = {
  eave: 'eave',
  gable: 'rake',
  abutting: 'abutment',
} as const

export function creaseKind(from: RoofPoint, to: RoofPoint): RoofLineKind {
  return Math.abs(from.height - to.height) <= LENGTH_TOLERANCE_MM ? 'ridge' : 'hip'
}

type LineKindOf = (face: RoofFace, from: RoofPoint, to: RoofPoint) => RoofLineKind

/** Whether the face has an edge from `from` to `to`, in that direction. */
function hasEdge(face: RoofFace, from: RoofPoint, to: RoofPoint): boolean {
  return face.corners.some((corner, index) => {
    const next = face.corners[(index + 1) % face.corners.length] ?? corner
    return pointsCoincide(corner, from) && pointsCoincide(next, to)
  })
}

/** Whether the face edge meets a plane of the same eave across a break, above or below it. */
function isBreakEdge(
  faces: readonly RoofFace[],
  face: RoofFace,
  [from, to]: readonly [RoofPoint, RoofPoint],
): boolean {
  return faces.some(
    (other) => other.edgeId === face.edgeId && other.tier !== face.tier && hasEdge(other, to, from),
  )
}

/**
 * Names a face edge by the outline edge whose outset line is nearest to its midpoint when the
 * midpoint lies on that line; every other edge is a crease between two faces, a break where the
 * faces are the planes of one eave below and above a break.
 */
function lineKindOfFor(body: RoofBody, faces: readonly RoofFace[]): LineKindOf {
  const outsetLines = body.roof.outline.map((edge, index) => ({
    kind: edge.kind,
    ...outsetHalfPlane(body.roof, edge, index),
  }))
  return (face, from, to) => {
    const middle = midpoint(from, to)
    const candidates = outsetLines.map(({ kind, normal, offset }) => ({
      kind,
      distance: Math.abs(dot(middle, normal) - offset),
    }))
    const nearest = candidates.reduce((best, next) => (next.distance < best.distance ? next : best))
    if (nearest.distance <= LENGTH_TOLERANCE_MM) return FOOTPRINT_LINE_KIND[nearest.kind]
    if (isBreakEdge(faces, face, [from, to])) return 'break'
    return creaseKind(from, to)
  }
}

function isSameLine(first: RoofLine, second: RoofLine): boolean {
  return pointsCoincide(first.from, second.to) && pointsCoincide(first.to, second.from)
}

/**
 * The eave, rake, abutment, ridge, hip, and break lines of the body, each crease listed once.
 * No valley appears: one body is the lowest of its surface planes, so every crease is convex, a
 * hip, a ridge, or a break. `valley` stays in the type for a later slice.
 * Pass the faces of the body when they are already derived; they default to `roofFaces(body)`.
 */
export function roofLines(
  body: RoofBody,
  faces: readonly RoofFace[] = roofFaces(body),
): RoofLine[] {
  const lineKindOf = lineKindOfFor(body, faces)
  const lines: RoofLine[] = []
  for (const face of faces) {
    face.corners.forEach((from, index) => {
      // `from` only satisfies the type checker: the index is always within the corners.
      const to = face.corners[(index + 1) % face.corners.length] ?? from
      const line = { kind: lineKindOf(face, from, to), from, to }
      if (!lines.some((existing) => isSameLine(existing, line))) lines.push(line)
    })
  }
  return lines
}
