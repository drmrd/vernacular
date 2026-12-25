import type { ElementSceneNode } from '../elements/element-scene-node'
import type { SurfaceRef } from '../model/paint'
import type { GutterLiner, Roof } from '../model/roof'
import type { Floor, Point } from '../model/types'
import { abuttingSides } from '../roof/abutting-sides'
import { gableEndWalls, type GableEndWall } from '../roof/gable-end-walls'
import type { JoinedBodySet } from '../roof/joined-body-set'
import { joinedGableEndWalls } from '../roof/joined-gable-end-walls'
import { deriveJoinedRoofGeometry } from '../roof/joined-roof-geometry'
import { placedRoofBodyOf, type PlacedRoofBody } from '../roof/placed-roof-bodies'
import type { RoofPoint } from '../roof/roof-body'
import type { RoofEaveEnd, RoofEaveEndCorners, RoofFascia, RoofSoffit } from '../roof/roof-eaves'
import { deriveRoofGeometry, type RoofGeometry } from '../roof/roof-geometry'
import type { RoofGutterParts } from '../roof/roof-gutters'
import type { RoofLine } from '../roof/roof-lines'
import { gableEdgesAboveAnotherRoof } from '../roof/roof-notices'
import { acceptedRoof } from '../roof/roof-rules'
import { wallCoverLimits, wallCoverOf, type WallCover } from '../roof/wall-cover'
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
  gutters: RoofGutterParts
  /** The liner of each edge that has gutter parts, by edge id. */
  gutterLiners: Readonly<Record<string, GutterLiner>>
  /** The lining of every gutter of the roof: a `roof-gutter` reference, `porch-gutter` on a porch. */
  gutterSurface: SurfaceRef
  /** The surface that walls under the roof are cut to; a node built by hand can leave it out. */
  wallCover?: WallCover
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

function snappedLevelFace<Face extends Pick<RoofSoffit, 'height' | 'corners'>>(face: Face): Face {
  return {
    ...face,
    height: snapToDerivedGrid(face.height),
    corners: face.corners.map(snapPointToDerivedGrid),
  }
}

function snappedUprightFace<Face extends Pick<RoofFascia, 'from' | 'to' | 'bottom' | 'top'>>(
  face: Face,
): Face {
  return {
    ...face,
    from: snapPointToDerivedGrid(face.from),
    to: snapPointToDerivedGrid(face.to),
    bottom: snapToDerivedGrid(face.bottom),
    top: snapToDerivedGrid(face.top),
  }
}

function snappedEnd<End extends { corners: RoofEaveEndCorners }>(end: End): End {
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

function snappedGutters({ floors, sides, ends }: RoofGutterParts): RoofGutterParts {
  return {
    floors: floors.map(snappedLevelFace),
    sides: sides.map(snappedUprightFace),
    ends: ends.map(snappedEnd),
  }
}

function linersOfGutters(
  { outline }: Roof,
  { floors, sides, ends }: RoofGutterParts,
): Record<string, GutterLiner> {
  const edgeIds = new Set([...floors, ...sides, ...ends].map(({ edgeId }) => edgeId))
  return Object.fromEntries(
    outline.flatMap(({ id, gutter }) =>
      gutter !== undefined && edgeIds.has(id) ? [[id, gutter.liner]] : [],
    ),
  )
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
  const bodies = joined ?? {
    placed: placedRoofBodyOf({ source: roof, roof: acceptedRoof(roof) ?? roof }, floor, 0),
    others: [],
  }
  const planes = roofPlanesOf(roof, geometry)
  const gutters = snappedGutters(geometry.gutters)
  const heights = planes.flatMap((plane) => plane.pieces.flat().map((point) => point.height))
  return {
    id: `${ROOF_NODE_PREFIX}${roof.id}`,
    kind: 'roof',
    element: { kind: 'roof', id: roof.id },
    floorId: floor.id,
    roofId: roof.id,
    plateHeight: geometry.plateHeight,
    planes,
    gableWalls: gableWallNodesOf(geometry.gableEndWalls, floor, bodies),
    soffits: geometry.soffits.map(snappedLevelFace),
    fascias: geometry.fascias.map(snappedUprightFace),
    eaveEnds: geometry.eaveEnds.map(snappedEnd),
    trimSurface: { kind: 'roof-trim', roofId: roof.id },
    gutters,
    gutterLiners: linersOfGutters(roof, geometry.gutters),
    gutterSurface: { kind: 'roof-gutter', roofId: roof.id },
    wallCover: wallCoverOf(
      { planes, gutters },
      wallCoverLimits(abuttingSides(roof), geometry.footprint, floor.walls),
    ),
    lines: geometry.lines,
    footprint: geometry.footprint,
    edgesAboveAnotherRoof: gableEdgesAboveAnotherRoof(geometry),
    top: Math.max(geometry.plateHeight, ...heights),
  }
}

/** The gable-end walls of `geometryAmong`, without the rest of the geometry. */
function gableEndWallsAmong({ placed, others }: JoinedRoofBodies): GableEndWall[] {
  return others.length === 0 ? gableEndWalls(placed.body) : joinedGableEndWalls(placed, others)
}

/**
 * The node with its gable walls on the walls of the floor as they are now. The rest of the node
 * reads only the walls that the roof ends against, so it stays as it is after an edit of the others.
 */
export function withGableWallsOn(
  floor: Floor,
  node: RoofSceneNode,
  joined: JoinedRoofBodies,
): RoofSceneNode {
  return { ...node, gableWalls: gableWallNodesOf(gableEndWallsAmong(joined), floor, joined) }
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
