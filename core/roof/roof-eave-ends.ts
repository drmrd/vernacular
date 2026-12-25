import { type HalfPlane, halfPlaneLeftOf, signedDistance } from '../geometry/convex-clip'
import { nextOf } from '../geometry/convex-loop-rules'
import { type Segment, segmentPartsOutside } from '../geometry/segment-parts'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { dot, subtract } from '../geometry/vector'
import type { Point } from '../model/types'
import { atHeight, nextEdge, outsetHalfPlane, type RoofBody, type RoofPoint } from './roof-body'
import type { RoofEaveEnd, RoofSoffit } from './roof-eaves'
import { soffitHeight } from './soffit-height'

/** An eave edge's wall from its start to its end, and the plan beyond its plate line. */
interface EaveWall {
  edgeId: string
  start: Point
  end: Point
  beyondPlate: HalfPlane
}

/** A side of a soffit, or a part of one, in the soffit's counterclockwise order. */
interface OpenSide extends Segment {
  kind: RoofEaveEnd['kind']
  /** Whether the side starts at the end that is farther out from the wall. */
  startsOutside: boolean
}

function liesOn({ from, to }: Segment, line: HalfPlane): boolean {
  return [from, to].every((point) => Math.abs(signedDistance(point, line)) <= LENGTH_TOLERANCE_MM)
}

/** The parts of a side on the plate line that run past an end of the wall. */
function partsPastTheWall(side: Segment, { start, end }: EaveWall): OpenSide[] {
  const direction = subtract(side.to, side.from)
  const fractionAt = (point: Point): number =>
    dot(subtract(point, side.from), direction) / dot(direction, direction)
  const wall = { from: fractionAt(end), to: fractionAt(start) }
  return segmentPartsOutside(side, [wall]).map((part) => ({
    ...part,
    kind: 'return',
    startsOutside: part.from === side.from,
  }))
}

/**
 * The parts of the soffit's side that leave the eave box open. The fascia closes the eave line, the
 * wall closes its part of the plate line, and the box runs on through a hip into the next eave.
 */
function openPartsOf({ roof }: RoofBody, wall: EaveWall, side: Segment): OpenSide[] {
  const { beyondPlate } = wall
  if (liesOn(side, beyondPlate)) return partsPastTheWall(side, wall)
  const roofStops = roof.outline.some(
    (edge, index) => edge.kind !== 'eave' && liesOn(side, outsetHalfPlane(roof, edge, index)),
  )
  if (!roofStops) return []
  const startsOutside =
    signedDistance(side.from, beyondPlate) > signedDistance(side.to, beyondPlate)
  return [{ ...side, kind: 'end', startsOutside }]
}

/** The upright face on the open side, from the soffit up to the plane of the eave. */
function closingFace(
  body: RoofBody,
  { edgeId, beyondPlate }: EaveWall,
  side: OpenSide,
): RoofEaveEnd {
  const { from, to, kind, startsOutside } = side
  const bottomAt = (point: Point): RoofPoint => atHeight(point, soffitHeight(body))
  const topAt = (point: Point): RoofPoint =>
    atHeight(point, body.plateHeight - body.roof.pitch * signedDistance(point, beyondPlate))
  return {
    roofId: body.roof.id,
    edgeId,
    kind,
    corners: startsOutside
      ? [bottomAt(from), bottomAt(to), topAt(to), topAt(from)]
      : [topAt(to), topAt(from), bottomAt(from), bottomAt(to)],
  }
}

/** The faces that close the eave box over the soffit wherever the roof stops. */
export function eaveEndsOf(body: RoofBody, { edgeId, corners }: RoofSoffit): RoofEaveEnd[] {
  return body.roof.outline.flatMap((edge, index) => {
    if (edge.id !== edgeId) return []
    const { start } = edge
    const end = nextEdge(body.roof, index, edge).start
    const wall = { edgeId, start, end, beyondPlate: halfPlaneLeftOf(end, start) }
    return corners
      .map((from, corner) => ({ from, to: nextOf(corners, corner, from) }))
      .flatMap((side) => openPartsOf(body, wall, side))
      .map((side) => closingFace(body, wall, side))
  })
}
