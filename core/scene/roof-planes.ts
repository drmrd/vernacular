import { isDegeneratePolygon } from '../geometry/polygon'
import { snapToDerivedGrid } from '../geometry/tolerance'
import { leftPerp } from '../geometry/vector'
import type { Roof } from '../model/roof'
import { nextEdge, type RoofPoint } from '../roof/roof-body'
import type { RoofFace } from '../roof/roof-faces'
import type { RoofGeometry } from '../roof/roof-geometry'
import { acceptedRoof } from '../roof/roof-rules'
import type { RoofPlaneNode } from './roof-scene-node'
import { edgeLineFrameBase, type SurfaceFrame } from './surface-frame'

/** A roof point with its plan position and height snapped to the derived grid. */
export function snappedRoofPoint(point: RoofPoint): RoofPoint {
  return {
    x: snapToDerivedGrid(point.x),
    y: snapToDerivedGrid(point.y),
    height: snapToDerivedGrid(point.height),
  }
}

/**
 * The origin is the foot of the plan origin on the edge's plate line, at plate height; `uAxis`
 * runs along the edge of the wound roof and `vAxis` up the slope.
 */
function planeFrame(roof: Roof, edgeId: string, plateHeight: number): SurfaceFrame {
  const edgeIndex = roof.outline.findIndex((candidate) => candidate.id === edgeId)
  const edge = roof.outline[edgeIndex]
  if (edge === undefined) throw new Error(`roof ${roof.id} has no edge ${edgeId}`)
  const base = edgeLineFrameBase(edge.start, nextEdge(roof, edgeIndex, edge).start, plateHeight)
  const inward = leftPerp(base.uAxis)
  const slopeLength = Math.hypot(1, roof.pitch)
  return {
    ...base,
    vAxis: {
      x: inward.x / slopeLength,
      y: inward.y / slopeLength,
      height: roof.pitch / slopeLength,
    },
  }
}

type PlaneFaces = [RoofFace, ...RoofFace[]]

/** The faces of each plane, one plane for each edge and tier, in the order each plane's first face appears. */
function groupFacesByPlane(faces: readonly RoofFace[]): PlaneFaces[] {
  const planes = new Map<string, PlaneFaces>()
  for (const face of faces) {
    const key = `${face.edgeId}:${face.tier ?? 0}`
    const plane = planes.get(key)
    if (plane === undefined) planes.set(key, [face])
    else plane.push(face)
  }
  return [...planes.values()]
}

/** One plane for each edge and tier that keeps a face, in the order of the faces; sliver faces are dropped. */
export function roofPlanesOf(roof: Roof, geometry: RoofGeometry): RoofPlaneNode[] {
  const woundRoof = acceptedRoof(roof)
  if (woundRoof === undefined) return []
  const solidFaces = geometry.faces.filter((face) => !isDegeneratePolygon(face.corners))
  return groupFacesByPlane(solidFaces).map((planeFaces) => {
    const { edgeId, tier } = planeFaces[0]
    const tierPart = tier === undefined ? {} : { tier }
    return {
      edgeId,
      ...tierPart,
      surface: { kind: 'roof-plane', roofId: roof.id, edgeId, ...tierPart },
      fallbackSurface: { kind: 'roof-plane', roofId: roof.id },
      frame: planeFrame(woundRoof, edgeId, geometry.plateHeight),
      pieces: planeFaces.map((face) => face.corners.map(snappedRoofPoint)),
    }
  })
}
