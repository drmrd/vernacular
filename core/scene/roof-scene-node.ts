import type { ElementSceneNode } from '../elements/element-scene-node'
import type { SurfaceRef } from '../model/paint'
import type { Roof } from '../model/roof'
import type { Floor } from '../model/types'
import { deriveJoinedRoofGeometry } from '../roof/joined-roof-geometry'
import type { PlacedRoofBody } from '../roof/placed-roof-bodies'
import { roofBody, type RoofPoint } from '../roof/roof-body'
import type { RoofEaveEnd, RoofFascia, RoofSoffit } from '../roof/roof-eaves'
import { deriveRoofGeometry, type RoofGeometry } from '../roof/roof-geometry'
import { acceptedRoof } from '../roof/roof-rules'
import type { RoofLine } from '../roof/roof-lines'
import { snapPointToDerivedGrid, snapToDerivedGrid } from '../geometry/tolerance'
import { type GableWallNode, gableWallNodesOf } from './roof-gable-walls'
import { roofPlanesOf, snappedRoofPoint } from './roof-planes'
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
  const [first, second, third, fourth] = end.corners
  return {
    ...end,
    corners: [
      snappedRoofPoint(first),
      snappedRoofPoint(second),
      snappedRoofPoint(third),
      snappedRoofPoint(fourth),
    ],
  }
}

/** The roof's place in the pass: the first order that none of the others holds. */
function passOrderAmong(others: readonly PlacedRoofBody[]): number {
  const gap = others.findIndex((other, index) => other.order !== index)
  return gap === -1 ? others.length : gap
}

/** The roof's geometry joined with the other bodies; alone, the geometry of the roof by itself. */
function geometryAmong(roof: Roof, floor: Floor, others: readonly PlacedRoofBody[]): RoofGeometry {
  const accepted = acceptedRoof(roof)
  if (others.length === 0 || accepted === undefined) return deriveRoofGeometry(roof, floor)
  const placed: PlacedRoofBody = {
    body: roofBody(accepted, floor),
    elevation: floor.elevation,
    floorId: floor.id,
    order: passOrderAmong(others),
  }
  return deriveJoinedRoofGeometry(placed, others)
}

export function roofSceneNode(
  roof: Roof,
  floor: Floor,
  others: readonly PlacedRoofBody[] = [],
): RoofSceneNode {
  const geometry = geometryAmong(roof, floor, others)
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
