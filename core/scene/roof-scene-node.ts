import type { ElementSceneNode } from '../elements/element-scene-node'
import type { SurfaceRef } from '../model/paint'
import type { Roof } from '../model/roof'
import type { Floor } from '../model/types'
import type { RoofPoint } from '../roof/roof-body'
import type { RoofEaveEnd, RoofFascia, RoofSoffit } from '../roof/roof-eaves'
import { deriveRoofGeometry } from '../roof/roof-geometry'
import type { RoofLine } from '../roof/roof-lines'
import { snapPointToDerivedGrid, snapToDerivedGrid } from '../geometry/tolerance'
import { type GableWallNode, gableWallNodesOf } from './roof-gable-walls'
import { roofPlanesOf } from './roof-planes'
import type { SurfaceFrame } from './surface-frame'

export const ROOF_NODE_PREFIX = 'roof:'

export interface RoofPlaneNode {
  edgeId: string
  /** The `roof-plane` reference with the roof id and the edge id. */
  surface: SurfaceRef
  /** The `roof-plane` reference with the roof id only: the whole roof. */
  fallbackSurface: SurfaceRef
  frame: SurfaceFrame
  /** Convex pieces, heights in millimeters above the host floor. */
  pieces: readonly (readonly RoofPoint[])[]
}

export interface RoofSceneNode extends ElementSceneNode {
  kind: 'roof'
  roofId: string
  plateHeight: number
  planes: readonly RoofPlaneNode[]
  gableWalls: readonly GableWallNode[]
  soffits: readonly RoofSoffit[]
  fascias: readonly RoofFascia[]
  eaveEnds: readonly RoofEaveEnd[]
  trimSurface: SurfaceRef
  lines: readonly RoofLine[]
  /** The highest point, in millimeters above the host floor. */
  top: number
}

function snappedSoffit(soffit: RoofSoffit): RoofSoffit {
  return {
    ...soffit,
    height: snapToDerivedGrid(soffit.height),
    corners: soffit.corners.map(snapPointToDerivedGrid),
  }
}

function snappedFascia(fascia: RoofFascia): RoofFascia {
  return {
    ...fascia,
    from: snapPointToDerivedGrid(fascia.from),
    to: snapPointToDerivedGrid(fascia.to),
    bottom: snapToDerivedGrid(fascia.bottom),
    top: snapToDerivedGrid(fascia.top),
  }
}

function snappedEaveEnd(end: RoofEaveEnd): RoofEaveEnd {
  const snapped = (corner: RoofPoint): RoofPoint => ({
    ...snapPointToDerivedGrid(corner),
    height: snapToDerivedGrid(corner.height),
  })
  const [first, second, third, fourth] = end.corners
  return { ...end, corners: [snapped(first), snapped(second), snapped(third), snapped(fourth)] }
}

export function roofSceneNode(roof: Roof, floor: Floor): RoofSceneNode {
  const geometry = deriveRoofGeometry(roof, floor)
  const planes = roofPlanesOf(roof, geometry)
  const heights = planes.flatMap((plane) => plane.pieces.flat().map((point) => point.height))
  return {
    id: `${ROOF_NODE_PREFIX}${roof.id}`,
    kind: 'roof',
    element: { kind: 'roof', id: roof.id },
    floorId: floor.id,
    roofId: roof.id,
    plateHeight: geometry.plateHeight,
    planes,
    gableWalls: gableWallNodesOf(geometry.gableEndWalls, floor),
    soffits: geometry.soffits.map(snappedSoffit),
    fascias: geometry.fascias.map(snappedFascia),
    eaveEnds: geometry.eaveEnds.map(snappedEaveEnd),
    trimSurface: { kind: 'roof-trim', roofId: roof.id },
    lines: geometry.lines,
    top: Math.max(geometry.plateHeight, ...heights),
  }
}
