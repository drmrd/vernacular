import { polygonArea, polygonPerimeter } from '../geometry/polygon'
import { isDegenerateFace, snapToDerivedGrid } from '../geometry/tolerance'
import { dot, leftPerp, subtract, unit } from '../geometry/vector'
import type { Roof } from '../model/roof'
import { nextEdge, type RoofPoint } from '../roof/roof-body'
import type { RoofFace } from '../roof/roof-faces'
import type { RoofGeometry } from '../roof/roof-geometry'
import type { RoofPlaneNode } from './roof-scene-node'
import type { SurfaceFrame } from './surface-frame'

function snappedRoofPoint(point: RoofPoint): RoofPoint {
  return {
    x: snapToDerivedGrid(point.x),
    y: snapToDerivedGrid(point.y),
    height: snapToDerivedGrid(point.height),
  }
}

/** A face whose plan corners all lie within the length tolerance of one line. */
function isSliver(face: RoofFace): boolean {
  return isDegenerateFace(Math.abs(polygonArea(face.corners)), polygonPerimeter(face.corners))
}

/**
 * The origin is the foot of the plan origin on the edge's plate line, at plate height; `uAxis`
 * runs along the edge as stored and `vAxis` up the slope.
 */
function planeFrame(roof: Roof, edgeIndex: number, plateHeight: number): SurfaceFrame {
  const edge = roof.outline[edgeIndex]
  if (edge === undefined) throw new Error(`roof ${roof.id} has no edge ${String(edgeIndex)}`)
  const along = unit(subtract(nextEdge(roof, edgeIndex, edge).start, edge.start))
  const inward = leftPerp(along)
  const offset = dot(edge.start, along)
  const slopeLength = Math.hypot(1, roof.pitch)
  return {
    origin: {
      x: edge.start.x - along.x * offset,
      y: edge.start.y - along.y * offset,
      height: plateHeight,
    },
    uAxis: { x: along.x, y: along.y, height: 0 },
    vAxis: {
      x: inward.x / slopeLength,
      y: inward.y / slopeLength,
      height: roof.pitch / slopeLength,
    },
  }
}

/** One plane for each edge that keeps a face, in the order of the faces; sliver faces are dropped. */
export function roofPlanesOf(roof: Roof, geometry: RoofGeometry): RoofPlaneNode[] {
  const faces = geometry.faces.filter((face) => !isSliver(face))
  const edgeIds = [...new Set(faces.map((face) => face.edgeId))]
  return edgeIds.map((edgeId) => ({
    edgeId,
    surface: { kind: 'roof-plane', roofId: roof.id, edgeId },
    fallbackSurface: { kind: 'roof-plane', roofId: roof.id },
    frame: planeFrame(
      roof,
      roof.outline.findIndex((edge) => edge.id === edgeId),
      geometry.plateHeight,
    ),
    pieces: faces
      .filter((face) => face.edgeId === edgeId)
      .map((face) => face.corners.map(snappedRoofPoint)),
  }))
}
