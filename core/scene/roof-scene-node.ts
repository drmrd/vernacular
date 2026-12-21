import type { ElementSceneNode } from '../elements/element-scene-node'
import type { SurfaceRef } from '../model/paint'
import type { Roof } from '../model/roof'
import type { Floor, Point } from '../model/types'
import type { JoinedBodySet } from '../roof/joined-body-set'
import { deriveJoinedRoofGeometry } from '../roof/joined-roof-geometry'
import type { PlacedRoofBody } from '../roof/placed-roof-bodies'
import type { RoofPoint } from '../roof/roof-body'
import type { RoofEaveEnd, RoofFascia, RoofSoffit } from '../roof/roof-eaves'
import { deriveRoofGeometry, type RoofGeometry } from '../roof/roof-geometry'
import type { RoofLine } from '../roof/roof-lines'
import { gableEdgesAboveAnotherRoof } from '../roof/roof-notices'
import { snapPointToDerivedGrid, snapToDerivedGrid } from '../geometry/tolerance'
import { type GableWallNode, gableWallNodesOf } from './roof-gable-walls'
import { roofPlanesOf, snappedRoofPoint } from './roof-planes'
import type { SurfaceFrame } from './surface-frame'

export const ROOF_NODE_PREFIX = 'roof:'

export interface RoofPlaneNode {
  /** The eave edge the plane rises from; the deck belongs to no edge and leaves it out. */
  edgeId?: string
  /** Set on the one level plane above a break with no pitch. */
  deck?: true
  /** The count of breaks below the plane; a lower plane leaves it out. */
  tier?: number
  /**
   * The `roof-plane` reference with the roof id, the edge id, and the tier of an upper plane; the
   * `roof-deck` reference for the deck.
   */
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
  /**
   * The corners of the eave outline in plan millimeters: the stored outline moved out by each
   * edge's overhang. A porch roof of several bodies lists the corners of all of them, so only the
   * bounds of the corners mean the same for every roof. A roof that other roofs cover has no lines
   * but keeps its footprint.
   */
  footprint: readonly Point[]
  /** The gable edges whose gable-end wall rises above another roof body (roofs spec section 12.4). */
  edgesAboveAnotherRoof: readonly string[]
  /** The highest point, in millimeters above the host floor. */
  top: number
  /** The floor next above the host floor, which draws the roof seen from above; absent on the top floor. */
  floorAboveId?: string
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

/** A roof's own placed body and the bodies near it, for the joined geometry. */
export interface JoinedRoofBodies {
  readonly placed: PlacedRoofBody
  readonly others: readonly PlacedRoofBody[]
  /** The set of the placed body and the others, shared with every body that is joined with the same ones. */
  readonly sharedSet?: () => JoinedBodySet
}

/** The roof's geometry joined with the bodies near it; alone, the geometry of the roof by itself. */
function geometryAmong(roof: Roof, floor: Floor, joined?: JoinedRoofBodies): RoofGeometry {
  if (joined === undefined || joined.others.length === 0) return deriveRoofGeometry(roof, floor)
  return deriveJoinedRoofGeometry(joined.placed, joined.others, joined.sharedSet?.())
}

export function roofSceneNode(roof: Roof, floor: Floor, joined?: JoinedRoofBodies): RoofSceneNode {
  const geometry = geometryAmong(roof, floor, joined)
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
    footprint: geometry.footprint,
    edgesAboveAnotherRoof: gableEdgesAboveAnotherRoof(geometry),
    top: Math.max(geometry.plateHeight, ...heights),
  }
}

export function withFloorAbove(
  node: RoofSceneNode,
  floorAboveId: string | undefined,
): RoofSceneNode {
  return floorAboveId === undefined ? node : { ...node, floorAboveId }
}

export function isRoofSceneNode(node: ElementSceneNode): node is RoofSceneNode {
  return node.kind === 'roof'
}

/**
 * The lines' ends, or the footprint's corners for a roof that other roofs cover and that has no
 * lines.
 */
export function roofBoundingPoints(node: RoofSceneNode): readonly Point[] {
  return node.lines.length > 0 ? node.lines.flatMap((line) => [line.from, line.to]) : node.footprint
}
