import type { ElementSceneNode } from '../elements/element-scene-node'
import type { SurfaceRef } from '../model/paint'
import type { Roof } from '../model/roof'
import type { Floor } from '../model/types'
import type { GableEndWall } from '../roof/gable-end-walls'
import type { RoofPoint } from '../roof/roof-body'
import type { RoofFascia, RoofSoffit } from '../roof/roof-eaves'
import { deriveRoofGeometry } from '../roof/roof-geometry'
import type { RoofLine } from '../roof/roof-lines'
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
  gableWalls: readonly GableEndWall[]
  soffits: readonly RoofSoffit[]
  fascias: readonly RoofFascia[]
  trimSurface: SurfaceRef
  lines: readonly RoofLine[]
  /** The highest point, in millimeters above the host floor. */
  top: number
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
    gableWalls: [],
    soffits: [],
    fascias: [],
    trimSurface: { kind: 'roof-trim', roofId: roof.id },
    lines: [],
    top: Math.max(geometry.plateHeight, ...heights),
  }
}
