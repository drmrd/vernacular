import { clipConvexPolygon, type HalfPlane, halfPlaneLeftOf } from '../geometry/convex-clip'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { dot } from '../geometry/vector'
import type { Point } from '../model/types'
import { nextEdge, outsetHalfPlane, type RoofBody, type RoofPoint } from './roof-body'
import { eaveEndsOf } from './roof-eave-ends'
import { lowerFaceOf, type RoofFace, roofFaces } from './roof-faces'
import { roofGutters, type RoofGutterParts } from './roof-gutters'
import { eaveLineHeight, soffitHeight } from './soffit-height'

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

/**
 * The four corners of an eave end, a planar convex quad. A part cut out of a whole end can start at
 * any corner, and a triangular part repeats its last corner.
 */
export type RoofEaveEndCorners = readonly [RoofPoint, RoofPoint, RoofPoint, RoofPoint]

/**
 * A vertical face that closes the side of an eave box where the roof stops: an `end` on the outset
 * line of a gable or an abutting edge, or a `return` along the plate line past an end of the wall.
 * A whole face runs from the soffit up to the roof's top surface. An `end` can also be a part of one,
 * where a fascia or a return of another body covers the rest: it need not reach the soffit or the
 * roof surface, and its foot can slope. The corners run counterclockwise seen from outside the box.
 */
export interface RoofEaveEnd {
  roofId: string
  edgeId: string
  kind: 'end' | 'return'
  corners: RoofEaveEndCorners
}

/**
 * The boxed eave of a roof body: one soffit and fascia for each overhanging eave edge, and the
 * troughs set into the top of the roof along the eave edges with a gutter.
 */
export interface RoofEaves {
  soffits: RoofSoffit[]
  fascias: RoofFascia[]
  eaveEnds: RoofEaveEnd[]
  gutters: RoofGutterParts
}

function planPoint(point: RoofPoint): Point {
  return { x: point.x, y: point.y }
}

/** An eave edge with its outset line. */
interface EaveLine {
  edgeId: string
  line: HalfPlane
}

/** A fascia on each edge of the face that lies on the eave edge's outset line, in face order. */
function fasciasOn(body: RoofBody, face: RoofFace, { edgeId, line }: EaveLine): RoofFascia[] {
  // Only the boundary of the eave line's half-plane is used.
  const onEaveLine = (point: RoofPoint): boolean =>
    Math.abs(dot(point, line.normal) - line.offset) <= LENGTH_TOLERANCE_MM
  const top = eaveLineHeight(body)
  return face.corners.flatMap((from, index) => {
    // `from` only satisfies the type checker: the index is always within the corners.
    const to = face.corners[(index + 1) % face.corners.length] ?? from
    if (!onEaveLine(from) || !onEaveLine(to)) return []
    const fascia = { roofId: face.roofId, edgeId, from: planPoint(from), to: planPoint(to) }
    return [{ ...fascia, bottom: soffitHeight(body), top }]
  })
}

/**
 * The soffit and fascias of each eave edge with an overhang. The soffit is the edge's lower face
 * clipped to the outer side of its plate line; an overhang of 0 leaves no soffit and no fascia.
 * Where the outset lines of an eave's neighbors meet before its own outset line, the face never
 * reaches the eave line, so that eave has a level soffit and no fascia.
 * Pass the faces of the body when they are already derived; they default to `roofFaces(body)`.
 */
export function roofEaves(body: RoofBody, faces: readonly RoofFace[] = roofFaces(body)): RoofEaves {
  const eaves = body.roof.outline.flatMap((edge, index) => {
    const face = lowerFaceOf(faces, edge.id)
    // Only eave edges have lower faces.
    if (!face) return []
    const beyondPlate = halfPlaneLeftOf(nextEdge(body.roof, index, edge).start, edge.start)
    const corners = clipConvexPolygon(face.corners.map(planPoint), beyondPlate)
    if (corners.length === 0) return []
    const height = soffitHeight(body)
    const soffit = { roofId: body.roof.id, edgeId: edge.id, height, corners }
    const eaveLine = { edgeId: edge.id, line: outsetHalfPlane(body.roof, edge, index) }
    return [{ soffit, fascias: fasciasOn(body, face, eaveLine), ends: eaveEndsOf(body, soffit) }]
  })
  const fascias = eaves.flatMap((eave) => eave.fascias)
  return {
    soffits: eaves.map((eave) => eave.soffit),
    fascias,
    eaveEnds: eaves.flatMap((eave) => eave.ends),
    gutters: roofGutters(body, faces, fascias),
  }
}
