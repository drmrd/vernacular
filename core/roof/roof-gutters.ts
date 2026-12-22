import { clipConvexPolygon, type HalfPlane, signedDistance } from '../geometry/convex-clip'
import { nextOf } from '../geometry/convex-loop-rules'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { negate } from '../geometry/vector'
import type { Point } from '../model/types'
import { outsetHalfPlane, type RoofBody } from './roof-body'
import type { RoofEaveEndCorners } from './roof-eaves'
import type { RoofFace } from './roof-faces'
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
interface Trough {
  edgeId: string
  /** The plan of the trough: the eave's lower face between the eave line and the back line. */
  region: Point[]
  eaveLine: HalfPlane
  backLine: HalfPlane
  floorHeight: number
  /** The height of the roof surface on the back line. */
  backTop: number
}

function outerSideOf({ normal, offset }: HalfPlane): HalfPlane {
  return { normal: negate(normal), offset: -offset }
}

function troughsOf(body: RoofBody, faces: readonly RoofFace[]): Trough[] {
  const { roof } = body
  return roof.outline.flatMap((edge, index) => {
    const { id: edgeId, gutter } = edge
    const face = faces.find(
      (candidate) => candidate.edgeId === edgeId && candidate.tier === undefined,
    )
    if (gutter === undefined || face === undefined) return []
    const eaveLine = outsetHalfPlane(roof, edge, index)
    const backLine = { ...eaveLine, offset: eaveLine.offset + gutter.width }
    const facePlan = face.corners.map(({ x, y }) => ({ x, y }))
    return [
      {
        edgeId,
        region: clipConvexPolygon(facePlan, outerSideOf(backLine)),
        eaveLine,
        backLine,
        floorHeight: eaveLineHeight(body) - gutter.depth,
        backTop: eaveLineHeight(body) + roof.pitch * gutter.width,
      },
    ]
  })
}

/** An edge of a trough's region with the trough on its right, so a lining on it faces the trough. */
interface TroughEdge {
  from: Point
  to: Point
}

function troughEdges(region: readonly Point[]): TroughEdge[] {
  return region.map((corner, index) => ({ from: nextOf(region, index, corner), to: corner }))
}

function liesOn({ from, to }: TroughEdge, line: HalfPlane): boolean {
  return [from, to].every((point) => Math.abs(signedDistance(point, line)) <= LENGTH_TOLERANCE_MM)
}

function sidesOf(body: RoofBody, trough: Trough): RoofGutterSide[] {
  const { edgeId, region, eaveLine, backLine, floorHeight, backTop } = trough
  const sidesOn = (line: HalfPlane, kind: RoofGutterSide['kind'], top: number): RoofGutterSide[] =>
    troughEdges(region)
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

/** The troughs of the body, one for each eave edge with a box gutter. `faces` are the body's own. */
export function roofGutters(body: RoofBody, faces: readonly RoofFace[]): RoofGutterParts {
  const troughs = troughsOf(body, faces)
  return {
    floors: troughs.map(({ edgeId, floorHeight, region }) => ({
      roofId: body.roof.id,
      edgeId,
      height: floorHeight,
      corners: region,
    })),
    sides: troughs.flatMap((trough) => sidesOf(body, trough)),
    ends: [],
  }
}
