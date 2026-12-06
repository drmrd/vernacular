import { LENGTH_TOLERANCE_MM, pointsCoincide } from '../geometry/tolerance'
import { dot } from '../geometry/vector'
import type { Point } from '../model/types'
import {
  eavePlaneHeightAt,
  eavePlanes,
  outsetHalfPlane,
  type RoofBody,
  type RoofPoint,
} from './roof-body'
import { roofFaces } from './roof-faces'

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

function midpointOf(from: RoofPoint, to: RoofPoint): RoofPoint {
  return { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2, height: (from.height + to.height) / 2 }
}

type FootprintKindAt = (point: Point) => RoofLineKind

/** Classifies a plan point by the kind of the outline edge whose outset line is nearest to it. */
function footprintKindAtFor(body: RoofBody): FootprintKindAt {
  const outsetLines = body.roof.outline.map((edge, index) => ({
    kind: edge.kind,
    ...outsetHalfPlane(body.roof, edge, index),
  }))
  return (point) => {
    const candidates = outsetLines.map(({ kind, normal, offset }) => ({
      kind,
      distance: Math.abs(dot(point, normal) - offset),
    }))
    const nearest = candidates.reduce((best, next) => (next.distance < best.distance ? next : best))
    return FOOTPRINT_LINE_KIND[nearest.kind]
  }
}

/** Whether another eave plane than the face's own is as high as the face at the midpoint. */
function isCrease(body: RoofBody, edgeId: string, midpoint: RoofPoint): boolean {
  return eavePlanes(body.roof).some(
    (plane) =>
      plane.edgeId !== edgeId &&
      Math.abs(eavePlaneHeightAt(body, plane, midpoint) - midpoint.height) <= LENGTH_TOLERANCE_MM,
  )
}

function creaseKind(from: RoofPoint, to: RoofPoint): RoofLineKind {
  return Math.abs(from.height - to.height) <= LENGTH_TOLERANCE_MM ? 'ridge' : 'hip'
}

function isSameLine(first: RoofLine, second: RoofLine): boolean {
  return pointsCoincide(first.from, second.to) && pointsCoincide(first.to, second.from)
}

interface FaceEdge {
  edgeId: string
  from: RoofPoint
  to: RoofPoint
}

function lineOfEdge(body: RoofBody, footprintKindAt: FootprintKindAt, edge: FaceEdge): RoofLine {
  const { edgeId, from, to } = edge
  const midpoint = midpointOf(from, to)
  if (isCrease(body, edgeId, midpoint)) return { kind: creaseKind(from, to), from, to }
  return { kind: footprintKindAt(midpoint), from, to }
}

/**
 * The eave, rake, abutment, ridge, and hip lines of the body, each crease listed once.
 * No valley appears: one body is the lowest of its eave planes, so every crease is convex, a hip
 * or a ridge. `valley` stays in the type for a later slice.
 */
export function roofLines(body: RoofBody): RoofLine[] {
  const footprintKindAt = footprintKindAtFor(body)
  const lines: RoofLine[] = []
  for (const face of roofFaces(body)) {
    face.corners.forEach((from, index) => {
      // `from` only satisfies the type checker: the index is always within the corners.
      const to = face.corners[(index + 1) % face.corners.length] ?? from
      const line = lineOfEdge(body, footprintKindAt, { edgeId: face.edgeId, from, to })
      if (!lines.some((existing) => isSameLine(existing, line))) lines.push(line)
    })
  }
  return lines
}
