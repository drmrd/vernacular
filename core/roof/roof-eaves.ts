import { clipConvexPolygon, type HalfPlane, halfPlaneLeftOf } from '../geometry/convex-clip'
import { previousOf } from '../geometry/convex-loop-rules'
import { LENGTH_TOLERANCE_MM, pointsCoincide } from '../geometry/tolerance'
import { dot, leftPerp, shift } from '../geometry/vector'
import type { RoofEdge } from '../model/roof'
import type { Point } from '../model/types'
import { nextEdge, outsetHalfPlane, type RoofBody, type RoofPoint } from './roof-body'
import { type RoofFace, roofFaces } from './roof-faces'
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

/** The four corners of an eave end, a planar convex quad. */
export type RoofEaveEndCorners = readonly [RoofPoint, RoofPoint, RoofPoint, RoofPoint]

/**
 * A vertical face that closes the side of an eave box where the eave meets a rake: an `end` on
 * the rake's outset line, from the eave line to the plate line, or a `return` along the plate
 * line, from the wall corner out to the rake's outset line. Both run from the soffit up to the
 * roof's top surface, and the corners run counterclockwise seen from outside the box.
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

/** The plan points of one corner where an eave edge meets a rake. */
interface RakeCorner {
  /** The wall corner, where the eave's plate line meets the rake's. */
  plate: Point
  /** Where the eave's plate line crosses the rake's outset line. */
  plateAtRake: Point
  /** Where the eave line crosses the rake's outset line. */
  eaveAtRake: Point
  /** Whether the rake follows the eave edge in the outline, rather than precedes it. */
  rakeFollows: boolean
}

function planPoint(point: RoofPoint): Point {
  return { x: point.x, y: point.y }
}

function at(point: Point, height: number): RoofPoint {
  return { x: point.x, y: point.y, height }
}

/** Where the line through `point` along the unit `along` crosses the boundary of `line`. */
function crossing(line: HalfPlane, point: Point, along: Point): Point {
  return shift(point, along, (line.offset - dot(point, line.normal)) / dot(along, line.normal))
}

/** The corners where the eave edge at `index` meets a rake edge before or after it. */
function rakeCornersOf(body: RoofBody, edge: RoofEdge, index: number): RakeCorner[] {
  const { roof } = body
  const count = roof.outline.length
  const next = nextEdge(roof, index, edge)
  const previous = previousOf(roof.outline, index, edge)
  const eaveLine = outsetHalfPlane(roof, edge, index)
  const along = leftPerp(eaveLine.normal)
  const corner = (plate: Point, rake: HalfPlane, rakeFollows: boolean): RakeCorner => ({
    plate,
    plateAtRake: crossing(rake, plate, along),
    eaveAtRake: crossing(rake, shift(plate, eaveLine.normal, -roof.overhang), along),
    rakeFollows,
  })
  return [
    ...(next.kind === 'gable'
      ? [corner(next.start, outsetHalfPlane(roof, next, (index + 1) % count), true)]
      : []),
    ...(previous.kind === 'gable'
      ? [corner(edge.start, outsetHalfPlane(roof, previous, (index + count - 1) % count), false)]
      : []),
  ]
}

/**
 * The end that closes the eave box of the edge at one rake corner, and the return, which is left
 * out when it would have no width (a flush rake).
 */
function eaveEndsAt(body: RoofBody, edgeId: string, corner: RakeCorner): RoofEaveEnd[] {
  const top = eaveLineHeight(body)
  const bottom = soffitHeight(body)
  const { plate, plateAtRake, eaveAtRake } = corner
  const { plateHeight } = body
  const outward = (...[a, b, c, d]: RoofEaveEndCorners): RoofEaveEndCorners =>
    corner.rakeFollows ? [a, b, c, d] : [d, c, b, a]
  const roofId = body.roof.id
  const end: RoofEaveEnd = {
    roofId,
    edgeId,
    kind: 'end',
    corners: outward(
      at(eaveAtRake, bottom),
      at(plateAtRake, bottom),
      at(plateAtRake, plateHeight),
      at(eaveAtRake, top),
    ),
  }
  if (pointsCoincide(plate, plateAtRake)) return [end]
  const returnFace: RoofEaveEnd = {
    roofId,
    edgeId,
    kind: 'return',
    corners: outward(
      at(plateAtRake, bottom),
      at(plate, bottom),
      at(plate, plateHeight),
      at(plateAtRake, plateHeight),
    ),
  }
  return [end, returnFace]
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
 * Known limit: where the outset lines of an eave's neighbors meet before its own outset line,
 * the face never reaches the eave line, so that eave gets a level soffit and no fascia.
 * Pass the faces of the body when they are already derived; they default to `roofFaces(body)`.
 */
export function roofEaves(body: RoofBody, faces: readonly RoofFace[] = roofFaces(body)): RoofEaves {
  const eaves = body.roof.outline.flatMap((edge, index) => {
    const face = faces.find(
      (candidate) => candidate.edgeId === edge.id && candidate.tier === undefined,
    )
    // Only eave edges have lower faces.
    if (!face) return []
    const beyondPlate = halfPlaneLeftOf(nextEdge(body.roof, index, edge).start, edge.start)
    const corners = clipConvexPolygon(face.corners.map(planPoint), beyondPlate)
    if (corners.length === 0) return []
    const height = soffitHeight(body)
    const soffit = { roofId: body.roof.id, edgeId: edge.id, height, corners }
    const eaveLine = { edgeId: edge.id, line: outsetHalfPlane(body.roof, edge, index) }
    const ends = rakeCornersOf(body, edge, index).flatMap((corner) =>
      eaveEndsAt(body, edge.id, corner),
    )
    return [{ soffit, fascias: fasciasOn(body, face, eaveLine), ends }]
  })
  const fascias = eaves.flatMap((eave) => eave.fascias)
  return {
    soffits: eaves.map((eave) => eave.soffit),
    fascias,
    eaveEnds: eaves.flatMap((eave) => eave.ends),
    gutters: roofGutters(body, faces, fascias),
  }
}
