import {
  clipConvexPolygon,
  type HalfPlane,
  reversed,
  signedDistance,
} from '../geometry/convex-clip'
import { nextOf } from '../geometry/convex-loop-rules'
import { LENGTH_TOLERANCE_MM, pointsCoincide } from '../geometry/tolerance'
import type { Point } from '../model/types'
import { atHeight, outsetHalfPlane, type RoofBody } from './roof-body'
import type { RoofEaveEndCorners, RoofFascia } from './roof-eaves'
import { lowerFaceOf, type RoofFace } from './roof-faces'
import type { RoofLine } from './roof-lines'
import { eaveLineHeight } from './soffit-height'

/** The level floor of a trough. The corners run counterclockwise seen from above; it faces up. */
export interface RoofGutterFloor {
  roofId: string
  edgeId: string
  height: number
  corners: Point[]
}

/**
 * An upright lining of a trough with a level top. It faces the right-hand side of `from` to `to`,
 * into the trough: `front` lies on the eave line behind the fascia, `back` on the back line.
 */
export interface RoofGutterSide {
  roofId: string
  edgeId: string
  kind: 'front' | 'back'
  from: Point
  to: Point
  bottom: number
  top: number
}

/**
 * The face that closes a trough where it stops. The corners run counterclockwise seen from inside
 * the trough.
 */
export interface RoofGutterEnd {
  roofId: string
  edgeId: string
  /** Whether the trough stops at a gable rake, so the end lies in the plane of the eave end there. */
  atRake: boolean
  corners: RoofEaveEndCorners
}

/** The lined troughs set into the top of a roof along its eave edges (ADR-0291). */
export interface RoofGutterParts {
  readonly floors: readonly RoofGutterFloor[]
  readonly sides: readonly RoofGutterSide[]
  readonly ends: readonly RoofGutterEnd[]
}

export const NO_GUTTER_PARTS: RoofGutterParts = Object.freeze({
  floors: Object.freeze([]),
  sides: Object.freeze([]),
  ends: Object.freeze([]),
})

/** The trough of one eave edge. Both lines keep the inside of the roof on their inner side. */
export interface Trough {
  edgeId: string
  /** The plan of the trough: the eave's lower face between the eave line and the back line. */
  region: Point[]
  /** From the eave line to the back line. */
  width: number
  eaveLine: HalfPlane
  backLine: HalfPlane
  floorHeight: number
  /** The height of the roof surface on the back line. */
  backTop: number
}

export function troughsOf(
  body: RoofBody,
  faces: readonly RoofFace[],
  fascias: readonly RoofFascia[],
): Trough[] {
  const { roof } = body
  return roof.outline.flatMap((edge, index) => {
    const { id: edgeId, gutter } = edge
    const face = lowerFaceOf(faces, edgeId)
    const hasFascia = fascias.some((fascia) => fascia.edgeId === edgeId)
    if (gutter === undefined || face === undefined || !hasFascia) return []
    const width = Math.min(gutter.width, roof.overhang)
    const eaveLine = outsetHalfPlane(roof, edge, index)
    const backLine = { ...eaveLine, offset: eaveLine.offset + width }
    const facePlan = face.corners.map(({ x, y }) => ({ x, y }))
    return [
      {
        edgeId,
        region: clipConvexPolygon(facePlan, reversed(backLine)),
        width,
        eaveLine,
        backLine,
        floorHeight: eaveLineHeight(body) - gutter.depth,
        backTop: eaveLineHeight(body) + roof.pitch * width,
      },
    ]
  })
}

/** An edge of a trough's region with the trough on its right, so a lining on it faces the trough. */
export interface TroughEdge {
  from: Point
  to: Point
}

export function troughEdges(region: readonly Point[]): TroughEdge[] {
  return region.map((corner, index) => ({ from: nextOf(region, index, corner), to: corner }))
}

function liesOn({ from, to }: TroughEdge, line: HalfPlane): boolean {
  return [from, to].every((point) => Math.abs(signedDistance(point, line)) <= LENGTH_TOLERANCE_MM)
}

/** Whether the edge carries a side of the trough, and not an end. */
export function isAlongTrough(edge: TroughEdge, { eaveLine, backLine }: Trough): boolean {
  return liesOn(edge, eaveLine) || liesOn(edge, backLine)
}

/** The front and back sides along those of the edges that lie on the eave line or the back line. */
export function sidesOf(
  body: RoofBody,
  trough: Trough,
  edges: readonly TroughEdge[],
): RoofGutterSide[] {
  const { edgeId, eaveLine, backLine, floorHeight, backTop } = trough
  const sidesOn = (line: HalfPlane, kind: RoofGutterSide['kind'], top: number): RoofGutterSide[] =>
    edges
      .filter((edge) => liesOn(edge, line))
      .map((edge) => ({
        roofId: body.roof.id,
        edgeId,
        kind,
        ...edge,
        bottom: floorHeight,
        top,
      }))
  return [
    ...sidesOn(eaveLine, 'front', eaveLineHeight(body)),
    ...sidesOn(backLine, 'back', backTop),
  ]
}

/** The height, over the point, of the roof plane that the trough is set into. */
function surfaceHeightAt(body: RoofBody, { eaveLine }: Trough, point: Point): number {
  return eaveLineHeight(body) + body.roof.pitch * signedDistance(point, eaveLine)
}

/** Whether the edge lies on the outset line of a gable edge, the plane of the eave ends there. */
function liesAtRake({ roof }: RoofBody, edge: TroughEdge): boolean {
  return roof.outline.some(
    (outlineEdge, index) =>
      outlineEdge.kind === 'gable' && liesOn(edge, outsetHalfPlane(roof, outlineEdge, index)),
  )
}

/** The face that closes the trough along the edge, from the floor up to the roof surface. */
export function endAlong(body: RoofBody, trough: Trough, edge: TroughEdge): RoofGutterEnd {
  const { from, to } = edge
  const { edgeId, floorHeight } = trough
  return {
    roofId: body.roof.id,
    edgeId,
    atRake: liesAtRake(body, edge),
    corners: [
      atHeight(from, floorHeight),
      atHeight(to, floorHeight),
      atHeight(to, surfaceHeightAt(body, trough, to)),
      atHeight(from, surfaceHeightAt(body, trough, from)),
    ],
  }
}

/** Whether the region lies on the other side of the edge and has the whole edge as its own. */
export function sharesEdge(region: readonly Point[], { from, to }: TroughEdge): boolean {
  return troughEdges(region).some(
    (edge) => pointsCoincide(edge.from, to) && pointsCoincide(edge.to, from),
  )
}

/**
 * Whether the trough runs on through the edge, a hip, into the trough of the next eave. The body has
 * one pitch, so two troughs share the whole edge only where they are equally wide.
 */
function isOpenMiter(trough: Trough, edge: TroughEdge, troughs: readonly Trough[]): boolean {
  return troughs.some(
    ({ floorHeight, region }) =>
      Math.abs(floorHeight - trough.floorHeight) <= LENGTH_TOLERANCE_MM && sharesEdge(region, edge),
  )
}

/** An end on each edge across the trough, at a rake, a wall, or a hip, that is no open miter. */
function endsOf(body: RoofBody, trough: Trough, troughs: readonly Trough[]): RoofGutterEnd[] {
  return troughEdges(trough.region)
    .filter((edge) => !isAlongTrough(edge, trough) && !isOpenMiter(trough, edge, troughs))
    .map((edge) => endAlong(body, trough, edge))
}

/**
 * The troughs of the body, one for each eave edge that has a box gutter and a fascia. A trough
 * never reaches in past the plate line, so an overhang narrower than the gutter narrows it. The
 * faces and the fascias are the body's own, not cut by another body.
 */
export function roofGutters(
  body: RoofBody,
  faces: readonly RoofFace[],
  fascias: readonly RoofFascia[],
): RoofGutterParts {
  const troughs = troughsOf(body, faces, fascias)
  return {
    floors: troughs.map(({ edgeId, floorHeight, region }) => ({
      roofId: body.roof.id,
      edgeId,
      height: floorHeight,
      corners: region,
    })),
    sides: troughs.flatMap((trough) => sidesOf(body, trough, troughEdges(trough.region))),
    ends: troughs.flatMap((trough) => endsOf(body, trough, troughs)),
  }
}

/**
 * The faces, each lower face of an eave with a trough cut off at the trough's back line. A corner
 * that the cut keeps also keeps its height, which it shares with the faces that meet there.
 */
export function facesBehindTroughs(
  faces: readonly RoofFace[],
  troughs: readonly Trough[],
): RoofFace[] {
  return faces.flatMap((face) => {
    const trough = troughs.find(({ edgeId }) => edgeId === face.edgeId)
    if (trough === undefined || face.tier !== undefined) return [face]
    const corners = clipConvexPolygon(face.corners, trough.backLine).map(
      (point) =>
        face.corners.find((corner) => corner === point) ?? { ...point, height: trough.backTop },
    )
    return corners.length === 0 ? [] : [{ ...face, corners }]
  })
}

/** A line along the top of the back side of each trough, where the roof face starts. */
export function gutterLines({ sides }: RoofGutterParts): RoofLine[] {
  return sides
    .filter(({ kind }) => kind === 'back')
    .map(({ from, to, top }) => ({
      kind: 'gutter',
      from: atHeight(from, top),
      to: atHeight(to, top),
    }))
}
