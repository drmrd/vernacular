import { clipConvexPolygon, type HalfPlane, halfPlaneLeftOf } from '../geometry/convex-clip'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { dot } from '../geometry/vector'
import type { Point } from '../model/types'
import { nextEdge, outsetHalfPlane, type RoofBody, type RoofPoint } from './roof-body'
import { type RoofFace, roofFaces } from './roof-faces'
import { roofThickness } from './roof-thickness'

/**
 * The level underside of an eave overhang, between the plate line and the eave line. The
 * corners run counterclockwise seen from above.
 */
export interface RoofSoffit {
  roofId: string
  edgeId: string
  height: number
  corners: Point[]
}

/** The board that closes an eave line, from the soffit up to the roof's top surface. */
export interface RoofFascia {
  roofId: string
  edgeId: string
  from: Point
  to: Point
  bottom: number
  top: number
}

/** The boxed eave of a roof body: one soffit and fascia for each overhanging eave edge. */
export interface RoofEaves {
  soffits: RoofSoffit[]
  fascias: RoofFascia[]
}

function planPoint(point: RoofPoint): Point {
  return { x: point.x, y: point.y }
}

/** The height of the roof's top surface along an eave line, the overhang out from the plate. */
function eaveLineHeight(body: RoofBody): number {
  return body.plateHeight - body.roof.pitch * body.roof.overhang
}

/** A fascia on each edge of the face that lies on the eave edge's outset line, in face order. */
function fasciasOn(body: RoofBody, face: RoofFace, eaveLine: HalfPlane): RoofFascia[] {
  // Only the boundary of the eave line's half-plane is used.
  const onEaveLine = (point: RoofPoint): boolean =>
    Math.abs(dot(point, eaveLine.normal) - eaveLine.offset) <= LENGTH_TOLERANCE_MM
  const top = eaveLineHeight(body)
  return face.corners.flatMap((from, index) => {
    // `from` only satisfies the type checker: the index is always within the corners.
    const to = face.corners[(index + 1) % face.corners.length] ?? from
    if (!onEaveLine(from) || !onEaveLine(to)) return []
    const { roofId, edgeId } = face
    const fascia = { roofId, edgeId, from: planPoint(from), to: planPoint(to) }
    return [{ ...fascia, bottom: top - roofThickness(), top }]
  })
}

/**
 * The soffit and fascias of each eave edge with an overhang. The soffit is the edge's face
 * clipped to the outer side of its plate line; an overhang of 0 leaves no soffit and no fascia.
 * Known limit: where the outset lines of an eave's neighbors meet before its own outset line,
 * the face never reaches the eave line, so that eave gets a level soffit and no fascia.
 * Pass the faces of the body when they are already derived; they default to `roofFaces(body)`.
 */
export function roofEaves(body: RoofBody, faces: readonly RoofFace[] = roofFaces(body)): RoofEaves {
  const eaves = body.roof.outline.flatMap((edge, index) => {
    const face = faces.find((candidate) => candidate.edgeId === edge.id)
    // Only eave edges have faces.
    if (!face) return []
    const beyondPlate = halfPlaneLeftOf(nextEdge(body.roof, index, edge).start, edge.start)
    const corners = clipConvexPolygon(face.corners.map(planPoint), beyondPlate)
    if (corners.length === 0) return []
    const height = eaveLineHeight(body) - roofThickness()
    const soffit = { roofId: body.roof.id, edgeId: edge.id, height, corners }
    const eaveLine = outsetHalfPlane(body.roof, edge, index)
    return [{ soffit, fascias: fasciasOn(body, face, eaveLine) }]
  })
  return {
    soffits: eaves.map((eave) => eave.soffit),
    fascias: eaves.flatMap((eave) => eave.fascias),
  }
}
