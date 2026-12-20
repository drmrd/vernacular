import { isDegeneratePolygon } from '../geometry/polygon'
import { snapToDerivedGrid } from '../geometry/tolerance'
import { dot, leftPerp, subtract } from '../geometry/vector'
import type { Roof } from '../model/roof'
import {
  type RoofBodyPlane,
  nextEdge,
  type RoofBody,
  roofBodyPlanes,
  type RoofPoint,
} from '../roof/roof-body'
import { onSamePlane, type RoofFace } from '../roof/roof-faces'
import type { RoofGeometry } from '../roof/roof-geometry'
import { acceptedRoof } from '../roof/roof-rules'
import type { RoofPlaneNode } from './roof-scene-node'
import { edgeLineFrameBase, type SurfaceFrame } from './surface-frame'

/** A roof face on a plane that rises from an eave edge. */
type EdgeFace = RoofFace & { edgeId: string }

/** A roof point with its plan position and height snapped to the derived grid. */
export function snappedRoofPoint(point: RoofPoint): RoofPoint {
  return {
    x: snapToDerivedGrid(point.x),
    y: snapToDerivedGrid(point.y),
    height: snapToDerivedGrid(point.height),
  }
}

/** The surface plane of the face, and the outline edge it rises from with the edge after it. */
function planeOnItsEdge(roof: Roof, planes: readonly RoofBodyPlane[], face: EdgeFace) {
  const edgeIndex = roof.outline.findIndex((candidate) => candidate.id === face.edgeId)
  const edge = roof.outline[edgeIndex]
  if (edge === undefined) throw new Error(`roof ${roof.id} has no edge ${face.edgeId}`)
  const plane = planes.find((candidate) => onSamePlane(candidate, face))
  if (plane === undefined) {
    throw new Error(`roof ${roof.id} has no plane of tier ${face.tier ?? 0} on edge ${face.edgeId}`)
  }
  return { plane, edge, next: nextEdge(roof, edgeIndex, edge) }
}

/**
 * `uAxis` runs along the edge of the wound roof and `vAxis` up the plane. The lower plane's origin
 * is the foot of the plan origin on the edge's plate line, at plate height. A plane above a break
 * runs on from the frame below: its origin sits one lower slope length below the break line, down
 * the plane, so a point on the break line has the same v in both frames.
 */
function planeFrame(
  body: RoofBody,
  planes: readonly RoofBodyPlane[],
  face: EdgeFace,
): SurfaceFrame {
  const { roof, plateHeight } = body
  const { plane, edge, next } = planeOnItsEdge(roof, planes, face)
  const base = edgeLineFrameBase(edge.start, next.start, plateHeight)
  const inward = leftPerp(base.uAxis)
  const slopeLength = Math.hypot(1, plane.pitch)
  const vAxis = {
    x: inward.x / slopeLength,
    y: inward.y / slopeLength,
    height: plane.pitch / slopeLength,
  }
  const run = dot(subtract(plane.origin, edge.start), inward)
  const lowerSlopeLength = run * Math.hypot(1, roof.pitch)
  return {
    ...base,
    origin: {
      x: base.origin.x + inward.x * run - vAxis.x * lowerSlopeLength,
      y: base.origin.y + inward.y * run - vAxis.y * lowerSlopeLength,
      height: base.origin.height + plane.rise - vAxis.height * lowerSlopeLength,
    },
    vAxis,
  }
}

/**
 * The frame of the deck, which is level: its origin is the plan origin at the height of the deck,
 * `uAxis` runs along the first eave edge in outline order of the wound roof, and `vAxis` is that
 * edge's inward normal.
 */
function deckFrame(roof: Roof, height: number): SurfaceFrame {
  const index = roof.outline.findIndex((candidate) => candidate.kind === 'eave')
  const edge = roof.outline[index]
  if (edge === undefined) throw new Error(`roof ${roof.id} has no eave edge`)
  const { uAxis } = edgeLineFrameBase(edge.start, nextEdge(roof, index, edge).start, height)
  const inward = leftPerp(uAxis)
  return {
    origin: { x: 0, y: 0, height },
    uAxis,
    vAxis: { x: inward.x, y: inward.y, height: 0 },
  }
}

type PlaneFaces = [EdgeFace, ...EdgeFace[]]

/**
 * The faces of each plane, one plane for each edge and tier, in the order each plane's first face
 * appears.
 */
function groupFacesByPlane(faces: readonly EdgeFace[]): PlaneFaces[] {
  const planes = new Map<string, PlaneFaces>()
  for (const face of faces) {
    const key = `${face.edgeId}:${face.tier ?? 0}`
    const plane = planes.get(key)
    if (plane === undefined) planes.set(key, [face])
    else plane.push(face)
  }
  return [...planes.values()]
}

/**
 * The one node of the deck, whose pieces are all the faces of the deck, or none when it has no
 * face. The deck lies at the plate height plus the rise of its plane.
 */
function deckNodeOf(
  roof: Roof,
  deckFaces: readonly RoofFace[],
  deckHeight: number | undefined,
): RoofPlaneNode[] {
  if (deckHeight === undefined || deckFaces.length === 0) return []
  return [
    {
      deck: true,
      surface: { kind: 'roof-deck', roofId: roof.id },
      fallbackSurface: { kind: 'roof-plane', roofId: roof.id },
      frame: deckFrame(roof, deckHeight),
      pieces: deckFaces.map((face) => face.corners.map(snappedRoofPoint)),
    },
  ]
}

/**
 * One plane for each edge and tier that keeps a face, in the order of the faces, then the one deck
 * plane when the roof has a deck; sliver faces are dropped.
 */
export function roofPlanesOf(roof: Roof, geometry: RoofGeometry): RoofPlaneNode[] {
  const woundRoof = acceptedRoof(roof)
  if (woundRoof === undefined) return []
  const solidFaces = geometry.faces.filter((face) => !isDegeneratePolygon(face.corners))
  const edgeFaces = solidFaces.filter((face): face is EdgeFace => face.edgeId !== undefined)
  const deckFaces = solidFaces.filter((face) => face.deck === true)
  const body = { roof: woundRoof, plateHeight: geometry.plateHeight }
  const bodyPlanes = roofBodyPlanes(woundRoof)
  const edgePlanes = groupFacesByPlane(edgeFaces).map((planeFaces): RoofPlaneNode => {
    const { edgeId, tier } = planeFaces[0]
    const tierPart = tier === undefined ? {} : { tier }
    return {
      edgeId,
      ...tierPart,
      surface: { kind: 'roof-plane', roofId: roof.id, edgeId, ...tierPart },
      fallbackSurface: { kind: 'roof-plane', roofId: roof.id },
      frame: planeFrame(body, bodyPlanes, planeFaces[0]),
      pieces: planeFaces.map((face) => face.corners.map(snappedRoofPoint)),
    }
  })
  const deckPlane = bodyPlanes.find((plane) => plane.deck === true)
  const deckHeight = deckPlane === undefined ? undefined : body.plateHeight + deckPlane.rise
  return [...edgePlanes, ...deckNodeOf(woundRoof, deckFaces, deckHeight)]
}
