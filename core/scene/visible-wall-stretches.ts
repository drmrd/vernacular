import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { projectOntoPath, type WallPath } from '../geometry/wall-path'
import type { WallFaceId } from '../model/finish-regions'
import type { FloorPlanGeometry, NetworkEdge, WallNetwork } from '../topology/floor-plan-geometry'
import { getOrCreate } from '../topology/get-or-create'
import { wallFaceOffsets } from '../topology/wall-face-offsets'
import { edgesByWallId } from '../topology/wall-face-records'
import type { WallFootprint } from '../topology/wall-footprint'
import { distanceAlongWall } from './wall-room-sides'

/** A stretch along a wall from its start, in millimeters. */
export interface AlongRange {
  fromMm: number
  toMm: number
}

/** A stretch of one side of a wall, toward a room or outdoors. */
export interface WallSideStretch extends WallFaceId, AlongRange {}

function edgeLiesIn(range: AlongRange, path: WallPath, edge: NetworkEdge): boolean {
  const middleMm =
    (projectOntoPath(path, edge.path.start).along + projectOntoPath(path, edge.path.end).along) / 2
  return range.fromMm <= middleMm && middleMm <= range.toMm
}

const shownFacesByNetwork = new WeakMap<WallNetwork, readonly WallFootprint[]>()

/**
 * The ends of both faces of each edge, past every wall that stands on them. A thin wall can end on
 * the face of a thicker one beside their corner (ADR-0331), and the piece behind it is not seen from
 * the same room. Kept for each network.
 */
function shownFaces(network: WallNetwork): readonly WallFootprint[] {
  return getOrCreate(shownFacesByNetwork, network, () => {
    const { junctions, edges, thickness } = network
    const graph = {
      vertices: [...junctions],
      edges: edges.map(({ from, to, wallId }) => ({ a: from, b: to, wallId })),
    }
    return wallFaceOffsets(
      graph,
      edges.map(({ wallId }) => thickness.get(wallId) as number),
      0,
    )
  })
}

/** The face between the corners of each edge in it, or the whole face where it has no edge. */
function rangesOfFace(
  face: WallSideStretch,
  path: WallPath,
  footprints: readonly WallFootprint[],
): AlongRange[] {
  if (footprints.length === 0) return [face]
  // An edge runs in the direction of its wall, so the left of the edge is the left of the wall.
  return footprints.map(({ aPlus, bPlus, aMinus, bMinus }) => {
    const [from, to] = face.side === 'left' ? [aPlus, bPlus] : [aMinus, bMinus]
    return { fromMm: distanceAlongWall({ path }, from), toMm: distanceAlongWall({ path }, to) }
  })
}

/**
 * The stretches of the wall faces that a person sees, up to the mitered corners of the walls. A
 * face is split where another wall meets it. A face across an open stretch has no wall edge, so it
 * keeps its own ends. A face inside another wall shows nothing.
 */
export function visibleStretches<Face extends WallSideStretch>(
  { network }: FloorPlanGeometry,
  faces: readonly Face[],
): Face[] {
  const shown = shownFaces(network)
  const edgesOfWall = edgesByWallId(network.edges)
  const pathOfWall = new Map(network.walls.map(({ id, path }) => [id, path]))
  return faces.flatMap((face) => {
    // Each face of a story is on a wall of its network.
    const path = pathOfWall.get(face.wallId) as WallPath
    const footprints = (edgesOfWall.get(face.wallId) ?? [])
      .filter((edge) => edgeLiesIn(face, path, edge))
      .map((edge) => shown[edge.index] as WallFootprint)
    return rangesOfFace(face, path, footprints)
      .filter(({ fromMm, toMm }) => toMm - fromMm > LENGTH_TOLERANCE_MM)
      .map(({ fromMm, toMm }) => ({ ...face, fromMm, toMm }))
  })
}
