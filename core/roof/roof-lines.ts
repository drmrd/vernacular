import { LENGTH_TOLERANCE_MM, pointsCoincide } from '../geometry/tolerance'
import type { Point } from '../model/types'
import { dot } from '../geometry/vector'
import { outsetHalfPlane, type RoofBody, type RoofPoint } from './roof-body'
import { type RoofFace, roofFaces } from './roof-faces'

export type RoofLineKind = 'eave' | 'rake' | 'abutment' | 'ridge' | 'hip' | 'valley'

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

function midpointOf(from: RoofPoint, to: RoofPoint): Point {
  return { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }
}

function creaseKind(from: RoofPoint, to: RoofPoint): RoofLineKind {
  return Math.abs(from.height - to.height) <= LENGTH_TOLERANCE_MM ? 'ridge' : 'hip'
}

type LineKindOf = (from: RoofPoint, to: RoofPoint) => RoofLineKind

/**
 * Names a face edge by the outline edge whose outset line is nearest to its midpoint when the
 * midpoint lies on that line; every other edge is a crease between two faces.
 */
function lineKindOfFor(body: RoofBody): LineKindOf {
  const outsetLines = body.roof.outline.map((edge, index) => ({
    kind: edge.kind,
    ...outsetHalfPlane(body.roof, edge, index),
  }))
  return (from, to) => {
    const midpoint = midpointOf(from, to)
    const candidates = outsetLines.map(({ kind, normal, offset }) => ({
      kind,
      distance: Math.abs(dot(midpoint, normal) - offset),
    }))
    const nearest = candidates.reduce((best, next) => (next.distance < best.distance ? next : best))
    if (nearest.distance <= LENGTH_TOLERANCE_MM) return FOOTPRINT_LINE_KIND[nearest.kind]
    return creaseKind(from, to)
  }
}

function isSameLine(first: RoofLine, second: RoofLine): boolean {
  return pointsCoincide(first.from, second.to) && pointsCoincide(first.to, second.from)
}

/**
 * The eave, rake, abutment, ridge, and hip lines of the body, each crease listed once.
 * No valley appears: one body is the lowest of its eave planes, so every crease is convex, a hip
 * or a ridge. `valley` stays in the type for a later slice.
 * Pass the faces of the body when they are already derived; they default to `roofFaces(body)`.
 */
export function roofLines(
  body: RoofBody,
  faces: readonly RoofFace[] = roofFaces(body),
): RoofLine[] {
  const lineKindOf = lineKindOfFor(body)
  const lines: RoofLine[] = []
  for (const face of faces) {
    face.corners.forEach((from, index) => {
      // `from` only satisfies the type checker: the index is always within the corners.
      const to = face.corners[(index + 1) % face.corners.length] ?? from
      const line = { kind: lineKindOf(from, to), from, to }
      if (!lines.some((existing) => isSameLine(existing, line))) lines.push(line)
    })
  }
  return lines
}
